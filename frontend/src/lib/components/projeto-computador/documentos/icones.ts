/** Traços dos botões da prévia, da janela e do leitor, em caixa de 24 × 24. */
const TRACOS = {
	baixar: 'M12 4v11M7 10.500l5 5 5-5M5 20h14',
	lixo: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
	fechar: 'M6 6l12 12M18 6L6 18',
	mais: 'M12 5v14M5 12h14',
	menos: 'M5 12h14',
	expandir: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
	cima: 'M5 15l7-7 7 7',
	baixo: 'M5 9l7 7 7-7',
	lupa: 'M10.500 4a6.500 6.500 0 110 13 6.500 6.500 0 010-13zM15.500 15.500L21 21',
	repetir: 'M20 11a8 8 0 10-2.300 5.700M20 5v6h-6'
} as const;

export type NomeDoIcone = keyof typeof TRACOS;

/** SVG fixo, para `{@html}`: `icone('lixo', 15)` */
export function icone(nome: NomeDoIcone, tamanho = 16, traco = 2): string {
	return `<svg width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${traco}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${TRACOS[nome]}"/></svg>`;
}
