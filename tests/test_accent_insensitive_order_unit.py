"""Unidade de services.accent_insensitive_order: mesmo resultado que o Python e
SQL aceito pelos dois bancos do projeto."""

import re
import sqlite3

import pytest
from sqlalchemy import column, select
from sqlalchemy.dialects import mysql, sqlite

from services.accent_insensitive_order import accent_insensitive_order


def _compile(dialect) -> str:
    statement = select(accent_insensitive_order(column("name")))
    return str(
        statement.compile(dialect=dialect, compile_kwargs={"literal_binds": True})
    )


@pytest.mark.parametrize(
    ("name", "folded"),
    [
        ("Ágatha Conceição", "agatha conceicao"),
        ("ÉRICA MUÑOZ", "erica munoz"),
        ("João Araújo Lôbo Güell", "joao araujo lobo guell"),
        ("Ana", "ana"),
        ("", ""),
    ],
)
def test_folds_accent_and_case_in_sqlite(name, folded):
    sql = _compile(sqlite.dialect())
    with sqlite3.connect(":memory:") as connection:
        row = connection.execute(f"{sql} FROM (SELECT ? AS name)", (name,)).fetchone()
    assert row == (folded,)


def test_uses_only_functions_that_exist_in_mysql_too():
    sql = _compile(mysql.dialect())
    assert set(re.findall(r"(\w+)\(", sql)) == {"lower", "replace"}
