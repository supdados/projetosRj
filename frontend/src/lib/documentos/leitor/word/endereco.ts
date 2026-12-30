/** Só link de internet e de e-mail: `javascript:`, arquivo da máquina e endereço solto não passam. */
export function enderecoSeguro(endereco: string): string | null {
	try {
		const url = new URL(endereco.trim());
		return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null;
	} catch {
		return null;
	}
}
