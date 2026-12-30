/** Medidas em px, a partir do alto da janela. */
export interface MedidasDoCartao {
	topo: number;
	fim: number;
	/** Onde começa a área que rola, logo abaixo do menu do sistema. */
	area: number;
	janela: number;
	/** Onde termina o resumo do projeto, que aparece quando o cabeçalho grande sai de vista. */
	fimDoResumo: number;
	fimDoCabecalho: number;
	/** Quanto a página já rolou e quanto ainda pode rolar. */
	rolado: number;
	aRolar: number;
}

/**
 * A menor rolagem que deixa o cartão inteiro à vista (negativa sobe a página), ou `null` se ele não
 * cabe na janela. Rolar demais faz surgir o resumo do projeto, que cobre o alto.
 *
 * @example
 * // cartão de 306 a 926 numa janela de 871: rola 55
 * rolagemParaMostrar({ topo: 306, fim: 926, area: 49, janela: 871, fimDoResumo: 158, fimDoCabecalho: 235, rolado: 0, aRolar: 900 });
 */
export function rolagemParaMostrar(m: MedidasDoCartao): number | null {
	const cabe = (rolagem: number): boolean => {
		const comResumo = m.fimDoCabecalho - rolagem <= m.area;
		return (
			m.topo - rolagem >= (comResumo ? m.fimDoResumo : m.area) &&
			m.fim - rolagem <= m.janela &&
			rolagem >= -m.rolado &&
			rolagem <= m.aRolar
		);
	};
	const tentativas = [
		0,
		Math.ceil(m.fim - m.janela),
		Math.floor(m.topo - m.fimDoResumo),
		// Até o último ponto em que o cabeçalho grande ainda aparece, e o resumo não.
		Math.ceil(m.fimDoCabecalho - m.area) - 1
	];
	return tentativas.filter(cabe).sort((a, b) => Math.abs(a) - Math.abs(b))[0] ?? null;
}
