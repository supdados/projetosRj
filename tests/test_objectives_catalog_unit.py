"""Regressão: os textos da EEGD saem com acento sem depender do banco.

Os bancos em uso guardam objetivo, resultado e indicador sem acento. O texto exibido
vem de ``catalogs/objectives.py``, casado pelo ID (``catalogs/objectives_texts.py``).
"""

from __future__ import annotations

import csv
import io
import json
import re
import unicodedata

import pytest

from catalogs.objectives import GOAL_CATALOG
from catalogs.objectives_texts import descricao_eegd
from models import Indicador, IndicadorProjeto, Objetivo, Project, ResultadoEsperado, db
from services.project_export import EXPORT_COLUMNS

# Cópia congelada do catálogo antes da acentuação (o que está nos bancos):
# (id, objetivo, [(id, resultado, [(id, indicador)])]).
CATALOGO_SEM_ACENTO = [
    (
        1,
        "1- Fortalecer governanca digital colaborativa",
        [
            (
                1,
                "Gestao e governanca da politica de governo digital estadual qualificadas",
                [
                    (
                        1,
                        "N de orgaos/entidades com pontos focais de governo digital indicados",
                    ),
                ],
            ),
            (
                2,
                "Colaboracao interfederativa promovida",
                [
                    (2, "% de municipios no Programa RJ Digital"),
                    (
                        3,
                        "% de orgaos e entidades com nivel de maturidade digital intermediario ou avancado",
                    ),
                ],
            ),
            (
                3,
                "Beneficios ambientais e economicos alcancados",
                [
                    (
                        4,
                        "Valor financeiro economizado em razao da transformacao digital",
                    ),
                    (5, "Quantidade de CO2 evitado em razao da transformacao digital"),
                ],
            ),
        ],
    ),
    (
        2,
        "2- Melhorar qualidade dos servicos publicos",
        [
            (
                4,
                "Qualidade dos servicos publicos aprimorada",
                [
                    (
                        6,
                        "Media da nota obtida na avaliacao da satisfacao do cidadao com os servicos",
                    ),
                    (7, "Tempo medio de atendimento de demandas do cidadao"),
                ],
            ),
        ],
    ),
    (
        3,
        "3- Implementar identidade e autenticacao unicas",
        [
            (
                5,
                "Identificacao e autenticacao unicas implementadas",
                [
                    (8, "N de sistemas autenticados via Portal RJ Digital"),
                    (9, "N de identificacoes unicas realizadas"),
                ],
            ),
        ],
    ),
    (
        4,
        "4- Fortalecer seguranca e privacidade digital",
        [
            (
                6,
                "Seguranca da informacao e privacidade de dados fortalecidas",
                [
                    (
                        10,
                        "% de orgaos e entidades com nivel de maturidade intermediario ou avancado em seguranca da informacao",
                    ),
                    (
                        11,
                        "% de orgaos e entidades com nivel de maturidade intermediario ou avancado na implementacao da LGPD",
                    ),
                ],
            ),
        ],
    ),
    (
        5,
        "5- Utilizar dados para decisoes publicas",
        [
            (
                7,
                "Compartilhamento e interoperabilidade de dados ampliados",
                [
                    (
                        12,
                        "N de sistemas integrados recebendo dados de repositorio central de dados",
                    ),
                ],
            ),
            (
                8,
                "Produtos de dados e analises desenvolvidos",
                [
                    (
                        13,
                        "% de orgaos e entidades com nivel de maturidade intermediario ou avancado em governanca de dados",
                    ),
                ],
            ),
        ],
    ),
    (
        6,
        "6- Modernizar infraestrutura de governo digital",
        [
            (
                9,
                "Integracao tecnologica entre Estado e municipios fortalecida",
                [
                    (14, "% de municipios com solucoes fornecidas pelo Estado"),
                ],
            ),
        ],
    ),
    (
        7,
        "7- Fomentar inovacao em governo digital",
        [
            (
                10,
                "Ecossistema de inovacao em governo digital desenvolvido",
                [
                    (15, "Indice de maturidade do ecossistema de inovacao"),
                ],
            ),
        ],
    ),
    (
        8,
        "8- Otimizar processos organizacionais publicos",
        [
            (
                11,
                "Processos organizacionais otimizados",
                [
                    (16, "Tempo medio dos processos (em dias)"),
                    (17, "Custo medio dos processos (em reais)"),
                    (18, "N de sistemas e servicos integrados ao sistema SEI"),
                    (
                        19,
                        "% de municipios com tempo de abertura de empresas inferior a 15 horas",
                    ),
                ],
            ),
        ],
    ),
    (
        9,
        "9- Ampliar transparencia e controle social",
        [
            (
                12,
                "Abertura e transparencia governamental ampliadas",
                [
                    (
                        20,
                        "N de conjuntos de dados disponibilizados no Portal de Dados Abertos",
                    ),
                    (
                        21,
                        "N de orgaos/entidades/municipios que disponibilizam dados no Portal de Dados Abertos",
                    ),
                ],
            ),
            (
                13,
                "Participacao e controle social fortalecidos",
                [
                    (22, "N de manifestacoes do cidadao na Ouvidoria RJ"),
                ],
            ),
        ],
    ),
    (
        10,
        "10- Capacitar servidores em governo digital",
        [
            (
                14,
                "Competencias em governo digital e inovacao desenvolvidas nos servidores",
                [
                    (23, "N de servidores capacitados"),
                ],
            ),
        ],
    ),
    (
        11,
        "11- Desenvolver cidadania digital no RJ",
        [
            (
                15,
                "Competencias digitais desenvolvidas nos cidadaos",
                [
                    (24, "N de cidadaos capacitados"),
                ],
            ),
            (
                16,
                "Engajamento do cidadao com o Portal RJ Digital ampliado",
                [
                    (25, "N de cidadaos acessando o Portal RJ Digital"),
                    (26, "N de cidadaos demandando servicos no Portal RJ Digital"),
                ],
            ),
        ],
    ),
]


def _sem_acento(texto: str) -> str:
    """Desfaz só o que a correção podia mudar: acento, cedilha, til e o "Nº"."""
    decomposto = unicodedata.normalize("NFD", texto.replace("Nº ", "N "))
    return "".join(letra for letra in decomposto if not unicodedata.combining(letra))


def _catalogo_atual_sem_acento() -> list[tuple]:
    return [
        (
            objetivo["id"],
            _sem_acento(objetivo["descricao"]),
            [
                (
                    resultado["id"],
                    _sem_acento(resultado["descricao"]),
                    [
                        (indicador["id"], _sem_acento(indicador["descricao"]))
                        for indicador in resultado["indicadores"]
                    ],
                )
                for resultado in objetivo["resultados"]
            ],
        )
        for objetivo in GOAL_CATALOG
    ]


def _gravar_textos_sem_acento() -> None:
    """Deixa o banco de teste como os bancos em uso."""
    for objetivo_id, objetivo, resultados in CATALOGO_SEM_ACENTO:
        db.session.get(Objetivo, objetivo_id).descricao = objetivo
        for resultado_id, resultado, indicadores in resultados:
            db.session.get(ResultadoEsperado, resultado_id).descricao = resultado
            for indicador_id, indicador in indicadores:
                db.session.get(Indicador, indicador_id).descricao = indicador
    db.session.commit()


def _classificar(
    project_id: int, objetivo_id: int, resultado_id: int, indicadores: list[int]
) -> None:
    projeto = db.session.get(Project, project_id)
    projeto.objetivo_id = objetivo_id
    projeto.resultado_esperado_id = resultado_id
    IndicadorProjeto.query.filter_by(project_id=project_id).delete()
    for indicador_id in indicadores:
        db.session.add(
            IndicadorProjeto(project_id=project_id, indicador_id=indicador_id)
        )
    db.session.commit()


def _linha_do_csv(resposta, project_id: int) -> dict[str, str]:
    texto = resposta.get_data(as_text=True).lstrip("\ufeff")
    linhas = csv.DictReader(io.StringIO(texto), delimiter=";")
    return next(linha for linha in linhas if linha["ID"] == str(project_id))


@pytest.fixture()
def projeto_com_banco_sem_acento(app, seed_data) -> int:
    with app.app_context():
        _gravar_textos_sem_acento()
        _classificar(seed_data["project_id"], 8, 11, [16, 18])
    return seed_data["project_id"]


@pytest.fixture()
def projeto_fora_do_catalogo(app, seed_data) -> int:
    """Objetivo, resultado e indicador que só existem no banco."""
    with app.app_context():
        db.session.add(Objetivo(id=99, descricao="99- Objetivo so do banco"))
        db.session.add(
            ResultadoEsperado(id=99, descricao="Resultado so do banco", objetivo_id=99)
        )
        db.session.add(
            Indicador(
                id=99, descricao="Indicador so do banco", resultado_esperado_id=99
            )
        )
        db.session.commit()
        _classificar(seed_data["project_id"], 99, 99, [99])
    return seed_data["project_id"]


def test_catalogo_so_ganhou_acento_e_manteve_ids_e_hierarquia():
    assert _catalogo_atual_sem_acento() == CATALOGO_SEM_ACENTO


def test_catalogo_nao_tem_mais_palavra_sem_acento():
    textos = re.findall(
        r'"descricao": "([^"]+)"', json.dumps(GOAL_CATALOG, ensure_ascii=False)
    )
    assert len(textos) == 53
    sem_acento = re.compile(r"\w*(?:cao|coes|orgao|municipi|servico|publico)\w*")
    assert sem_acento.findall(" ".join(textos).lower()) == []


def test_descricao_eegd_nao_confunde_tabelas_com_o_mesmo_id():
    antigo = "texto do banco"
    assert descricao_eegd(Objetivo(id=1, descricao=antigo)) == (
        "1- Fortalecer governança digital colaborativa"
    )
    assert descricao_eegd(ResultadoEsperado(id=1, descricao=antigo)) == (
        "Gestão e governança da política de governo digital estadual qualificadas"
    )
    assert descricao_eegd(Indicador(id=1, descricao=antigo)) == (
        "Nº de órgãos/entidades com pontos focais de governo digital indicados"
    )


def test_detalhe_devolve_o_texto_acentuado(client_admin, projeto_com_banco_sem_acento):
    resposta = client_admin.get(f"/api/projetos/{projeto_com_banco_sem_acento}/detalhe")
    projeto = resposta.get_json()["data"]["project"]
    assert projeto["objetivo_descricao"] == (
        "8- Otimizar processos organizacionais públicos"
    )
    assert projeto["resultado_esperado_descricao"] == (
        "Processos organizacionais otimizados"
    )
    assert projeto["indicadores_descricoes"] == [
        "Tempo médio dos processos (em dias)",
        "Nº de sistemas e serviços integrados ao sistema SEI",
    ]


@pytest.mark.parametrize(
    ("url", "coluna_indicadores"),
    [
        ("/api/projetos/exportar", "Indicadores EEGD"),
        ("/projects/download", "Indicador EEGD"),
    ],
)
def test_csv_devolve_o_texto_acentuado(
    client_admin, projeto_com_banco_sem_acento, url, coluna_indicadores
):
    linha = _linha_do_csv(client_admin.get(url), projeto_com_banco_sem_acento)
    assert linha["Objetivo EEGD"] == "8- Otimizar processos organizacionais públicos"
    assert linha["Resultado EEGD"] == "Processos organizacionais otimizados"
    assert linha[coluna_indicadores] == (
        "Tempo médio dos processos (em dias); "
        "Nº de sistemas e serviços integrados ao sistema SEI"
    )


def test_id_fora_do_catalogo_mantem_o_texto_do_banco(
    app, client_admin, projeto_fora_do_catalogo
):
    resposta = client_admin.get(f"/api/projetos/{projeto_fora_do_catalogo}/detalhe")
    projeto = resposta.get_json()["data"]["project"]
    assert projeto["objetivo_descricao"] == "99- Objetivo so do banco"
    assert projeto["resultado_esperado_descricao"] == "Resultado so do banco"
    assert projeto["indicadores_descricoes"] == ["Indicador so do banco"]
    with app.app_context():
        no_csv = db.session.get(Project, projeto_fora_do_catalogo)
        assert EXPORT_COLUMNS["objetivo"].render(no_csv) == "99- Objetivo so do banco"
        assert EXPORT_COLUMNS["indicadores"].render(no_csv) == "Indicador so do banco"
