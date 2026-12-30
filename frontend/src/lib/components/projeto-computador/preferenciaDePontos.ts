/**
 * Se a pessoa quer os pontos no fundo da Observação expandida. É dela e vale para todos os projetos.
 */

type Guarda = Pick<Storage, 'getItem' | 'setItem'>;

const CHAVE = 'projetosrj.observacao.pontos';

/** Quem nunca escolheu vê os pontos. */
export function lerPontos(guarda?: Guarda): boolean {
	try {
		return (guarda ?? localStorage).getItem(CHAVE) !== 'nao';
	} catch {
		return true;
	}
}

export function guardarPontos(comPontos: boolean, guarda?: Guarda): void {
	try {
		(guarda ?? localStorage).setItem(CHAVE, comPontos ? 'sim' : 'nao');
	} catch {
		// Sem espaço no navegador: vale só até sair da página.
	}
}
