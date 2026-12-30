/**
 * A ponte do projeto aberto, para quem não está dentro da página (o assistente mora fora dela).
 *
 * Exemplo: `aoTrocarPonte((ponte) => ponte ? comecar(ponte) : acabar())`
 */
import type { PonteDoProjeto } from './tipos';

let atual: PonteDoProjeto | null = null;
const ouvintes = new Set<(ponte: PonteDoProjeto | null) => void>();

/** A ponte do projeto que está na tela; `null` fora de um projeto, no celular ou com o assistente desligado. */
export const ponteAtual = (): PonteDoProjeto | null => atual;

/** Chama na hora com a de agora e a cada troca; devolve como parar. */
export function aoTrocarPonte(f: (ponte: PonteDoProjeto | null) => void): () => void {
	ouvintes.add(f);
	f(atual);
	return () => ouvintes.delete(f);
}

/** Só `ligar.ts` usa. */
export function porPonte(ponte: PonteDoProjeto | null): void {
	if (ponte === atual) return;
	atual = ponte;
	ouvintes.forEach((f) => f(ponte));
}
