/**
 * A meta `assistente` do shell: vazia, o assistente não existe para esta página. Fica fora do pacote do assistente: é ela que decide
 * se ele é baixado.
 */
export interface ConfiguracaoDoAssistente {
	registro: boolean;
	som: boolean;
}

/** `'{"registro":true,"som":false}'` → objeto; vazio, `%ASSISTENTE%` (vite dev) ou texto estranho → `null`. */
export function lerConfiguracao(texto: string | null | undefined): ConfiguracaoDoAssistente | null {
	const limpo = texto?.trim();
	if (!limpo?.startsWith('{')) return null;
	try {
		const lido = JSON.parse(limpo) as Partial<ConfiguracaoDoAssistente>;
		return { registro: lido.registro === true, som: lido.som === true };
	} catch {
		return null;
	}
}

export function configuracaoDoAssistente(): ConfiguracaoDoAssistente | null {
	return lerConfiguracao(document.querySelector<HTMLMetaElement>('meta[name="assistente"]')?.content);
}
