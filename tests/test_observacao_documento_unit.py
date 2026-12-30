"""Observação formatada: esquema aceito, limite de tamanho e texto puro."""

import pytest

from services.observacao_documento import (
    COLUNAS_DA_TABELA_MAX,
    LIMITE_BYTES,
    LINHAS_DA_TABELA_MAX,
    MENSAGEM_GRANDE_DEMAIS,
    MENSAGEM_NAO_RECONHECIDO,
    MENSAGEM_TABELA_GRANDE,
    DocumentoInvalido,
    compactar_documento,
    serializar_documento,
    texto_da_observacao,
    texto_para_documento,
    validar_documento,
)


def _texto(texto: str, *marcas: dict) -> dict:
    no = {"type": "text", "text": texto}
    return {**no, "marks": list(marcas)} if marcas else no


def _paragrafo(*inline: dict) -> dict:
    return {"type": "paragraph", "content": list(inline)}


def _item(*blocos: dict) -> dict:
    return {"type": "listItem", "content": list(blocos)}


def _caixinha(marcada: bool, *blocos: dict) -> dict:
    return {
        "type": "taskItem",
        "attrs": {"checked": marcada},
        "content": list(blocos),
    }


def _mencao(tipo: str, identificador: str, nome: str = "Nome") -> dict:
    return {
        "type": "mencao",
        "attrs": {"tipo": tipo, "id": identificador, "nome": nome},
    }


def _doc(*blocos: dict) -> dict:
    return {"type": "doc", "content": list(blocos)}


def _colunas(*colunas: list[dict]) -> dict:
    return {
        "type": "colunas",
        "content": [{"type": "coluna", "content": blocos} for blocos in colunas],
    }


def _celula(*inline: dict, tipo: str = "tableCell") -> dict:
    return {"type": tipo, "content": [_paragrafo(*inline) if inline else _VAZIO]}


def _tabela(*linhas: list[dict]) -> dict:
    return {
        "type": "table",
        "content": [{"type": "tableRow", "content": celulas} for celulas in linhas],
    }


def _recusado(bruto: object) -> str:
    with pytest.raises(DocumentoInvalido) as erro:
        validar_documento(bruto)
    return str(erro.value)


_VAZIO = {"type": "paragraph"}
TABELA = _tabela(
    [
        _celula(_texto("Etapa"), tipo="tableHeader"),
        _celula(_texto("Prazo"), tipo="tableHeader"),
    ],
    [
        _celula(_mencao("etapa", "7", "Protótipo")),
        _celula(
            _texto("dia 1", {"type": "bold"}), {"type": "hardBreak"}, _texto("ou 2")
        ),
    ],
    [_celula(), _celula()],
    [_celula(), _celula(_texto("fim"))],
)

COMPLETO = _doc(
    _colunas(
        [
            {"type": "heading", "attrs": {"level": 4}, "content": [_texto("Título")]},
            _paragrafo(
                _texto("forte", {"type": "bold"}, {"type": "italic"}),
                {"type": "hardBreak"},
                _mencao("documento", "12", "ata.docx"),
            ),
            {"type": "bulletList", "content": [_item(_paragrafo(_texto("a")))]},
        ],
        [
            {
                "type": "orderedList",
                "attrs": {"start": 3},
                "content": [_item(_paragrafo(_texto("b")))],
            },
            {
                "type": "taskList",
                "content": [
                    _caixinha(True, _paragrafo(_texto("c"))),
                    _caixinha(False, {"type": "paragraph"}),
                ],
            },
        ],
    )
)


# ── Validação ────────────────────────────────────────────────────────────────


def test_aceita_todos_os_nos_sem_mudar_nada():
    assert validar_documento(COMPLETO) == COMPLETO


@pytest.mark.parametrize(
    ("marca", "cor"),
    [("corTexto", c) for c in ("vermelho", "laranja", "verde", "azul")]
    + [("marcaTexto", c) for c in ("amarelo", "verde", "azul", "rosa")],
)
def test_aceita_cada_cor(marca, cor):
    doc = _doc(_paragrafo(_texto("x", {"type": marca, "attrs": {"cor": cor}})))
    assert validar_documento(doc) == doc


@pytest.mark.parametrize(
    ("tipo", "identificador"),
    [
        ("sei", "SEI-430001/000123/2026"),
        ("documento", "1"),
        ("etapa", "22"),
        ("tarefa", "333"),
        ("link", "github"),
        ("link", "url:https://exemplo.org/a?b=c"),
        ("data", "inicio"),
        ("data", "fim-7"),
        ("area", "orgao"),
        ("area", "area:9"),
        ("area", "nome:Outras áreas"),
    ],
)
def test_aceita_cada_tipo_de_mencao(tipo, identificador):
    doc = _doc(_paragrafo(_mencao(tipo, identificador)))
    assert validar_documento(doc) == doc


@pytest.mark.parametrize(
    "bruto",
    [
        "<p>html</p>",
        [],
        {},
        {"type": ["doc"]},
        {"type": "paragraph"},
        {"type": "doc", "content": "x"},
        _doc(None),
        _doc({"type": "image", "attrs": {"src": "x"}}),
        _doc(_texto("solto")),
        _doc(_paragrafo({"type": "paragraph"})),
        _doc({"type": "heading", "attrs": {"level": 1}}),
        _doc({"type": "bulletList"}),
        _doc({"type": "bulletList", "content": [_paragrafo(_texto("x"))]}),
        _doc({"type": "bulletList", "content": [_item({"type": "bulletList"})]}),
        _doc({"type": "taskList", "content": [_item(_paragrafo(_texto("x")))]}),
        _doc(_paragrafo({"type": "text", "text": 1})),
        _doc(_paragrafo(_texto("x", {"type": "link", "attrs": {"href": "x"}}))),
        _doc(_paragrafo(_texto("x", {"type": "bold"}, {"type": "bold"}))),
        _doc(_paragrafo(_texto("x", {"type": "corTexto"}))),
        _doc(
            _paragrafo(_texto("x", {"type": "corTexto", "attrs": {"cor": "amarelo"}}))
        ),
        _doc(
            _paragrafo(_texto("x", {"type": "corTexto", "attrs": {"cor": "red;x:y"}}))
        ),
        _doc(_paragrafo(_mencao("pessoa", "1"))),
        _doc(_paragrafo(_mencao("documento", "../1"))),
        _doc(_paragrafo(_mencao("link", "url:javascript:alert(1)"))),
        _doc(_paragrafo(_mencao("link", "url:https://" + "a" * 510))),
        _doc(_paragrafo(_mencao("sei", "9" * 51))),
        _doc(_paragrafo(_mencao("etapa", "1", nome="  "))),
        _doc(_paragrafo({"type": "mencao", "attrs": {"tipo": "etapa", "id": 1}})),
        _doc(_paragrafo(_texto("x")), _colunas([_paragrafo(_texto("y"))])),
        _doc({"type": "bulletList", "content": [_item(_colunas([_paragrafo()]))]}),
        _doc(_colunas(*[[_paragrafo(_texto("x"))]] * 3)),
        _doc(_colunas([])),
    ],
)
def test_recusa_o_que_nao_conhece(bruto):
    assert _recusado(bruto) == MENSAGEM_NAO_RECONHECIDO


def test_recusa_aninhamento_fundo_demais():
    bloco = _paragrafo(_texto("fundo"))
    for _ in range(50):
        bloco = {"type": "bulletList", "content": [_item(_paragrafo(), bloco)]}
    assert _recusado(_doc(bloco)) == MENSAGEM_NAO_RECONHECIDO


def test_descarta_atributo_a_mais_nul_e_substituto_solto():
    bruto = _doc(
        {
            "type": "orderedList",
            "attrs": {"start": 1, "type": None, "style": "color:red"},
            "onclick": "x",
            "content": [_item(_paragrafo(_texto("a\x00b\ud800"), _texto("\x00")))],
        }
    )
    assert validar_documento(bruto) == _doc(
        {
            "type": "orderedList",
            "attrs": {"start": 1},
            "content": [_item(_paragrafo(_texto("ab")))],
        }
    )


@pytest.mark.parametrize("inicio", [0, -1, 10_000, "3", True, None])
def test_inicio_de_lista_fora_da_faixa_vira_um(inicio):
    doc = _doc(
        {
            "type": "orderedList",
            "attrs": {"start": inicio},
            "content": [_item(_paragrafo(_texto("a")))],
        }
    )
    assert validar_documento(doc)["content"][0]["attrs"] == {"start": 1}


def test_nome_da_mencao_fica_numa_linha_e_e_cortado():
    doc = _doc(_paragrafo(_mencao("etapa", "1", nome=" a \n b" + "c" * 400)))
    nome = validar_documento(doc)["content"][0]["content"][0]["attrs"]["nome"]
    assert nome.startswith("a bc") and len(nome) == 300


@pytest.mark.parametrize(
    "vazio",
    [
        None,
        {"type": "doc"},
        _doc(),
        _doc({"type": "paragraph"}, {"type": "paragraph", "content": []}),
        _doc(_colunas([{"type": "paragraph"}], [{"type": "paragraph"}])),
    ],
)
def test_documento_sem_conteudo_vale_como_vazio(vazio):
    assert validar_documento(vazio) is None


@pytest.mark.parametrize("letra", ["a", "ç"])
def test_limite_de_bytes_conta_acento_como_dois(letra):
    moldura = len(compactar_documento(_doc(_paragrafo(_texto("")))).encode())
    sobra = LIMITE_BYTES - moldura
    texto = letra * (sobra // len(letra.encode()))
    texto += "a" * (sobra - len(texto.encode()))
    cabe = _doc(_paragrafo(_texto(texto)))
    assert len(serializar_documento(cabe).encode()) == LIMITE_BYTES
    with pytest.raises(DocumentoInvalido) as erro:
        serializar_documento(_doc(_paragrafo(_texto(texto + "a"))))
    assert str(erro.value) == MENSAGEM_GRANDE_DEMAIS


# ── Texto puro ───────────────────────────────────────────────────────────────


def test_texto_puro_do_documento_completo():
    assert texto_da_observacao(COMPLETO) == (
        "Título\nforte\nata.docx\n• a\n3. b\n[x] c\n[ ]"
    )


def test_texto_puro_recua_o_que_esta_dentro_do_item():
    doc = _doc(
        {
            "type": "bulletList",
            "content": [
                _item(
                    _paragrafo(_texto("um"), {"type": "hardBreak"}, _texto("dois")),
                    _paragrafo(_texto("segundo bloco")),
                    {
                        "type": "orderedList",
                        "attrs": {"start": 1},
                        "content": [
                            _item(_paragrafo(_texto("dentro"))),
                            _item(
                                _paragrafo(_texto("dentro 2")),
                                _paragrafo(_texto("mais fundo")),
                            ),
                        ],
                    },
                )
            ],
        },
        {"type": "paragraph"},
        _paragrafo(_texto("fim")),
    )
    assert texto_da_observacao(doc) == (
        "• um\n  dois\n  segundo bloco\n  1. dentro\n  2. dentro 2\n"
        "    mais fundo\n\nfim"
    )


def test_texto_antigo_vai_e_volta_igual():
    texto = "- não vira lista\n\n[ ] nem caixinha\nhttps://exemplo.org\n\n\nfim"
    doc = texto_para_documento(texto)
    assert texto_da_observacao(doc) == texto
    assert validar_documento(doc) == doc


def test_texto_antigo_normaliza_quebra_do_windows():
    assert texto_da_observacao(texto_para_documento("a\r\nb\rc")) == "a\nb\nc"


@pytest.mark.parametrize("vazio", [None, "", " \n "])
def test_texto_vazio_nao_vira_documento(vazio):
    assert texto_para_documento(vazio) is None


# ── Tabela ───────────────────────────────────────────────────────────────────


def test_tabela_passa_igual_solta_e_dentro_de_coluna():
    solta = _doc(TABELA, _paragrafo(_texto("depois")))
    em_coluna = _doc(_colunas([TABELA], [_paragrafo(_texto("lado"))]))
    assert validar_documento(solta) == solta
    assert validar_documento(em_coluna) == em_coluna


def test_tabela_perde_atributos_da_celula():
    celula = {**_celula(_texto("a")), "attrs": {"colspan": 3, "style": "x"}}
    assert validar_documento(_doc(_tabela([celula]))) == _doc(
        _tabela([_celula(_texto("a"))])
    )


def test_tabela_so_com_celulas_vazias_nao_e_observacao_vazia():
    doc = _doc(_tabela([_celula(), _celula()]))
    assert validar_documento(doc) == doc
    assert texto_da_observacao(doc) == ""


@pytest.mark.parametrize(
    "tabela",
    [
        {"type": "table"},
        _tabela([]),
        _tabela([_celula(), _celula()], [_celula()]),
        {"type": "table", "content": [_celula()]},
        _tabela([_paragrafo(_texto("x"))]),
        _tabela([{"type": "tableCell"}]),
        _tabela([{"type": "tableCell", "content": [_VAZIO, _VAZIO]}]),
        _tabela([{"type": "tableCell", "content": [TABELA]}]),
        _tabela(
            [
                {
                    "type": "tableCell",
                    "content": [{"type": "bulletList", "content": [_item(_VAZIO)]}],
                }
            ]
        ),
        _item(TABELA),
        {"type": "bulletList", "content": [_item(_VAZIO, TABELA)]},
        _celula(_texto("solta")),
    ],
)
def test_recusa_tabela_fora_do_esquema(tabela):
    assert _recusado(_doc(tabela)) == MENSAGEM_NAO_RECONHECIDO


def test_limite_de_linhas_e_colunas_da_tabela():
    linha = [_celula()]
    no_limite = _tabela(*[linha] * LINHAS_DA_TABELA_MAX)
    assert validar_documento(_doc(no_limite)) == _doc(no_limite)
    largas = _tabela([_celula()] * COLUNAS_DA_TABELA_MAX)
    assert validar_documento(_doc(largas)) == _doc(largas)
    for grande in (
        _tabela(*[linha] * (LINHAS_DA_TABELA_MAX + 1)),
        _tabela([_celula()] * (COLUNAS_DA_TABELA_MAX + 1)),
    ):
        assert _recusado(_doc(grande)) == MENSAGEM_TABELA_GRANDE


def test_texto_da_tabela_tem_uma_linha_por_linha():
    doc = _doc(_paragrafo(_texto("antes")), TABELA, _paragrafo(_texto("depois")))
    assert texto_da_observacao(doc) == (
        "antes\nEtapa | Prazo\nProtótipo | dia 1 ou 2\n\n | fim\ndepois"
    )
