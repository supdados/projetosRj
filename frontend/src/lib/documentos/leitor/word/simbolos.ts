/**
 * O Word grava marcadores como letras das fontes Symbol e Wingdings, numa faixa do Unicode que só
 * elas desenham. Sem a fonte (Mac, Linux, celular), cada um vira um quadradinho vazio.
 */
const SIMBOLOS: Record<string, string> = {
	'\uf0b7': '•', '\uf06c': '●', '\uf06e': '■', '\uf0a7': '▪', '\uf06f': '□', '\uf0a8': '◻',
	'\uf071': '❑', '\uf076': '❖', '\uf0d8': '➢', '\uf0e0': '→', '\uf0fc': '✓', '\uf0fb': '✗',
	'\uf0fe': '☑', '\uf0fd': '☒', '\uf02d': '−', '\uf0ae': '→', '\uf0b0': '°', '\uf0b1': '±'
};
const DAS_FONTES = /[\uf020-\uf0ff]/g;

/** `trocarSimbolos('\uf0b7')` → `'•'`. Com `padrao`, ele entra no lugar dos desconhecidos. */
export function trocarSimbolos(texto: string, padrao?: string): string {
	return texto.replace(DAS_FONTES, (letra) => SIMBOLOS[letra] ?? padrao ?? letra);
}
