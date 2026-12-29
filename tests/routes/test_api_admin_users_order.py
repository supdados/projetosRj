"""Ordem da lista de usuários do Admin: sem acento nem caixa, estável entre páginas."""

from __future__ import annotations

from sqlalchemy import event

from models import User, db
from routes.api.admin_users import _PER_PAGE

_NOMES_DE_TESTE = [
    "Zulmira Ordem",
    "Ágatha Ordem",
    "ana Ordem",
    "Érica Ordem",
    "Bruno Ordem",
    "Eduardo Ordem",
    "Álvaro Ordem",
    "Çelina Ordem",
    "Caio Ordem",
    "Fábio Ordem",
    "Fabiana Ordem",
]


class SqlRecorder:
    """Guarda os statements enviados ao banco."""

    def __init__(self) -> None:
        self.statements: list[str] = []

    def __call__(self, _conn, _cursor, statement: str, *_rest) -> None:
        self.statements.append(statement)


def _add_users(app, names: list[str]) -> None:
    with app.app_context():
        for index, name in enumerate(names):
            user = User(username=f"ordem{index}", name=name)
            user.password_hash = "sem-login"
            db.session.add(user)
        db.session.commit()


def _fetch_page(client, page: int, query: str = "ordem") -> list[dict]:
    response = client.get(f"/api/admin/usuarios?q={query}&page={page}")
    return response.get_json()["data"]["usuarios"]


def test_list_ignores_accent_and_case_in_order(app, client_admin):
    _add_users(app, _NOMES_DE_TESTE)

    names = [user["name"].split()[0] for user in _fetch_page(client_admin, 1)]

    assert names == [
        "Ágatha",
        "Álvaro",
        "ana",
        "Bruno",
        "Caio",
        "Çelina",
        "Eduardo",
        "Érica",
        "Fabiana",
        "Fábio",
        "Zulmira",
    ]


def test_pages_neither_repeat_nor_skip_and_keep_the_order(app, client_admin):
    """Vários nomes empatados sem acento atravessam a virada de página."""
    _add_users(app, ["Zeca Ordem"] + ["José Ordem", "Jose Ordem", "JOSÉ Ordem"] * 12)

    pages = [_fetch_page(client_admin, page) for page in (1, 2)]

    ids = [user["id"] for page in pages for user in page]
    assert [len(page) for page in pages] == [_PER_PAGE, 17]
    assert len(set(ids)) == 37
    assert ids[:-1] == sorted(ids[:-1])
    assert pages[1][-1]["name"] == "Zeca Ordem"


def test_accented_name_comes_on_the_first_page(app, client_admin):
    _add_users(app, [f"Bia {n:02d} Ordem" for n in range(_PER_PAGE)] + ["Ágatha Ordem"])

    assert _fetch_page(client_admin, 1)[0]["name"] == "Ágatha Ordem"


def test_unique_id_breaks_ties_in_the_database(app, client_admin):
    """O SQLite devolve empates por id mesmo sem pedir; o MySQL não garante."""
    recorder = SqlRecorder()
    with app.app_context():
        engine = db.engine
    event.listen(engine, "before_cursor_execute", recorder)
    try:
        client_admin.get("/api/admin/usuarios")
    finally:
        event.remove(engine, "before_cursor_execute", recorder)

    paged = [sql for sql in recorder.statements if "ORDER BY" in sql and "LIMIT" in sql]
    assert len(paged) == 1
    order = paged[0].rsplit("ORDER BY", 1)[1].split("LIMIT")[0]
    assert order.strip().endswith(", user.id")
