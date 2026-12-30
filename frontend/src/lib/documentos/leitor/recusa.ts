/**
 * Por que um documento não tem prévia. A tela escolhe o texto pelo motivo.
 *
 * `indisponivel` é o 404, e o servidor não diz qual dos casos foi: excluído, acesso retirado ou
 * arquivo que sumiu do disco.
 */
export type Motivo =
	| 'senha'
	| 'formato'
	| 'grande'
	| 'corrompido'
	| 'indisponivel'
	| 'sessao'
	| 'rede';

export class SemPrevia extends Error {
	constructor(
		readonly motivo: Motivo,
		detalhe = ''
	) {
		super(`Documento sem prévia: ${motivo}${detalhe && ` (${detalhe})`}`);
		this.name = 'SemPrevia';
	}
}

/** O motivo de qualquer erro: o que não foi previsto é arquivo que não abriu. */
export function motivoDe(erro: unknown): Motivo {
	return erro instanceof SemPrevia ? erro.motivo : 'corrompido';
}
