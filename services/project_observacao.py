"""Gravação da Observação do projeto: texto puro, documento e versão.

``project.observacao`` continua sendo o texto puro que busca, CSV e telas antigas
leem; ``observacao_doc`` guarda a formatação. O documento só vale enquanto o hash
do texto gravado confere: importação, SQL direto ou uma versão antiga do sistema
podem mudar o texto sem saber do documento, e os dois nunca divergem na tela.
"""

from __future__ import annotations

import datetime
import hashlib
import json

from sqlalchemy import update

from models import Project, ProjectHistory, db
from routes.shared import log_project_action
from services.notifications import _truncate_text
from services.observacao_documento import (
    MENSAGEM_GRANDE_DEMAIS,
    DocumentoInvalido,
    NoDoDocumento,
    compactar_documento,
    serializar_documento,
    texto_da_observacao,
    texto_para_documento,
    validar_documento,
)
from time_utils import utc_now

#: Gravações da mesma pessoa dentro deste intervalo são uma linha só no histórico.
JANELA_DA_SESSAO = datetime.timedelta(minutes=30)
ACAO_EDITAR_OBSERVACAO = "edit_observacao"
_RESUMO_MAX = 500
_TEXT_DO_MYSQL_BYTES = 65_535


class ConflitoDeObservacao(Exception):
    """A observação mudou depois que a pessoa a abriu; nada foi gravado."""


def documento_para_leitura(project: Project) -> NoDoDocumento | None:
    """Documento vigente, ou o texto puro como documento quando não há um válido.

    Exemplo: observação antiga ``"a\\nb"`` sai com dois parágrafos, sem gravar nada.
    """
    guardado = project.observacao_doc
    if guardado and project.observacao_doc_hash == _hash_do_texto(project.observacao):
        try:
            return json.loads(guardado)
        except ValueError:
            # JSON adulterado fora do sistema: o texto puro continua legível.
            pass
    return texto_para_documento(project.observacao)


def definir_observacao_texto(project: Project, texto: str | None) -> bool:
    """Troca a observação por texto puro, derrubando a formatação; ``True`` se mudou.

    Para projeto já gravado (``/inline``). Texto igual não muda nada e a
    formatação continua valendo.
    """
    novo = texto or None
    if novo == (project.observacao or None):
        return False
    project.observacao = novo
    project.observacao_doc = None
    project.observacao_doc_hash = None
    # Soma no banco: com o valor lido antes, uma gravação concorrente deixaria a
    # mesma versão nas duas e o conflito passaria em silêncio.
    project.observacao_versao = Project.observacao_versao + 1
    return True


def salvar_observacao(
    project: Project, bruto: object, versao: int, *, user_id: int
) -> bool:
    """Grava o documento da pessoa se ``versao`` ainda é a atual (sem ``commit``).

    Devolve ``False`` quando nada mudou, inclusive com versão velha: é o reenvio
    depois de uma resposta que se perdeu no caminho.

    Raises:
        DocumentoInvalido: conteúdo desconhecido ou grande demais.
        ConflitoDeObservacao: outra gravação entrou antes.
    """
    doc = validar_documento(bruto)
    serializado = serializar_documento(doc) if doc else None
    texto = _texto_que_cabe(doc)
    vigente = documento_para_leitura(project)
    if serializado == (compactar_documento(vigente) if vigente else None):
        return False
    if versao != project.observacao_versao:
        raise ConflitoDeObservacao
    texto_antes = texto_da_observacao(vigente) if vigente else ""
    _gravar_se_versao_atual(project, texto, serializado, versao)
    if texto != texto_antes:
        _registrar_no_historico(project.id, user_id, texto_antes, texto)
    return True


def _hash_do_texto(texto: str | None) -> str:
    return hashlib.sha256((texto or "").encode("utf-8")).hexdigest()


def _texto_que_cabe(doc: NoDoDocumento | None) -> str:
    texto = texto_da_observacao(doc) if doc else ""
    # O recuo das listas pode deixar o texto maior que o próprio documento.
    if len(texto.encode("utf-8")) > _TEXT_DO_MYSQL_BYTES:
        raise DocumentoInvalido(MENSAGEM_GRANDE_DEMAIS)
    return texto


def _gravar_se_versao_atual(
    project: Project, texto: str, serializado: str | None, versao: int
) -> None:
    """A versão no ``WHERE`` torna a conferência atômica em MySQL e SQLite."""
    resultado = db.session.execute(
        update(Project)
        .where(Project.id == project.id, Project.observacao_versao == versao)
        .values(
            observacao=texto or None,
            observacao_doc=serializado,
            observacao_doc_hash=_hash_do_texto(texto) if serializado else None,
            observacao_versao=versao + 1,
        )
        .execution_options(synchronize_session=False)
    )
    if resultado.rowcount == 0:
        raise ConflitoDeObservacao
    db.session.refresh(project)


def _registrar_no_historico(
    project_id: int, user_id: int, antes: str, depois: str
) -> None:
    """Uma linha por sessão de escrita: a gravação automática não inunda o histórico."""
    resumo = _resumo(depois)
    ultima = (
        ProjectHistory.query.filter_by(
            project_id=project_id, action_type=ACAO_EDITAR_OBSERVACAO
        )
        .order_by(ProjectHistory.timestamp.desc(), ProjectHistory.id.desc())
        .first()
    )
    agora = utc_now()
    if (
        ultima is not None
        and ultima.user_id == user_id
        and agora - ultima.timestamp < JANELA_DA_SESSAO
    ):
        ultima.new_value = resumo
        ultima.timestamp = agora
        return
    log_project_action(
        project_id=project_id,
        action_type=ACAO_EDITAR_OBSERVACAO,
        description="Editou a observação do projeto",
        old_value=_resumo(antes),
        new_value=resumo,
        actor_user_id=user_id,
    )


def _resumo(texto: str) -> str | None:
    return _truncate_text(texto, _RESUMO_MAX) or None
