"""Ordem alfabética sem acento nem caixa, feita no banco (SQLite e MySQL).

A ordem padrão do SQLite compara bytes: "Ágatha" vai para depois do "Z", e lista
paginada não se conserta na tela. O MySQL já ignora acento quando a coluna usa uma
colação ``_ai_ci``, mas isso depende de como a tabela foi criada. Só ``lower`` e
``replace`` porque existem iguais nos dois, sem função registrada na conexão.
"""

from __future__ import annotations

import unicodedata

from sqlalchemy import func
from sqlalchemy.sql.elements import ColumnElement

_ACCENTED_LETTERS = "áàâãäéèêëíìîïóòôõöúùûüçñ"


def _plain_letter(letter: str) -> str:
    """Letra base minúscula: ``_plain_letter("Ç") == "c"``."""
    return unicodedata.normalize("NFD", letter)[0].lower()


def accent_insensitive_order(column: ColumnElement[str]) -> ColumnElement[str]:
    """Expressão para ``ORDER BY`` que ignora acento e caixa.

    Nomes que só diferem em acento ou caixa empatam: em lista paginada, desempate
    por uma coluna única para ninguém se repetir nem sumir entre páginas.

    Exemplo:
        >>> User.query.order_by(accent_insensitive_order(User.name), User.id)
    """
    folded = func.lower(column)
    # As maiúsculas entram também: o ``lower`` do SQLite só conhece ASCII.
    for letter in _ACCENTED_LETTERS + _ACCENTED_LETTERS.upper():
        folded = func.replace(folded, letter, _plain_letter(letter))
    return folded
