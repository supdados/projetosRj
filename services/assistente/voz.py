"""Os arquivos do reconhecimento de voz (TinyASR), que roda no navegador da pessoa."""

from __future__ import annotations

from typing import NamedTuple

_UM_ANO = 31536000
_JS = "text/javascript; charset=utf-8"
_WASM = "application/wasm"
_COMPRIMIDO = "application/octet-stream"

# Só na resposta destes arquivos. O trabalhador obedece à CSP com que ele mesmo foi
# servido, então a página não precisa poder compilar WebAssembly.
CSP_DA_VOZ = (
    "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; "
    "base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
)


class ArquivoDeVoz(NamedTuple):
    """Tipo e tempo de guarda; ``None`` faz o navegador perguntar a cada vez."""

    tipo: str
    guarda: int | None


# Lista fechada: nenhum outro nome tem endereço, mesmo estando na pasta.
ARQUIVOS_DE_VOZ: dict[str, ArquivoDeVoz] = {
    "trabalhador.js": ArquivoDeVoz(_JS, None),
    "faixa.js": ArquivoDeVoz(_JS, None),
    "tinyasr.wasm": ArquivoDeVoz(_WASM, _UM_ANO),
    "tinyasr-relaxed.wasm": ArquivoDeVoz(_WASM, _UM_ANO),
    "en-es-it-pt.tzf.gz": ArquivoDeVoz(_COMPRIMIDO, _UM_ANO),
    "silero_vad.onnx.gz": ArquivoDeVoz(_COMPRIMIDO, _UM_ANO),
}
