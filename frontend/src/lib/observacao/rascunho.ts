/**
 * Cópia local do que ainda não foi gravado. Só existe enquanto a gravação falha ou a página some
 * com texto pendente; gravou, sai. É por pessoa: num computador compartilhado, um não vê o texto
 * do outro.
 */

import { get } from 'svelte/store';
import { auth } from '$lib/stores/auth';
import type { DocObservacao } from './tipos';

export interface Rascunho {
	doc: DocObservacao | null;
	/** Versão do servidor sobre a qual a pessoa escreveu. */
	versao: number;
}

export interface GuardaDoRascunho {
	ler(): Rascunho | null;
	guardar(rascunho: Rascunho): void;
	apagar(): void;
}

function ehRascunho(valor: unknown): valor is Rascunho {
	if (typeof valor !== 'object' || valor === null) return false;
	const { doc, versao } = valor as Partial<Rascunho>;
	return Number.isInteger(versao) && (doc === null || doc?.type === 'doc');
}

/** Sem `localStorage` (modo privado, cota cheia) tudo vira no-op: a gravação normal não depende disto. */
export function rascunhoLocal(projetoId: number): GuardaDoRascunho {
	const chave = (): string =>
		`projetosrj.observacao.rascunho.${get(auth).user?.id ?? 0}.${projetoId}`;
	const tentar = <T>(acao: () => T, senao: T): T => {
		try {
			return acao();
		} catch {
			return senao;
		}
	};
	return {
		ler: () =>
			tentar(() => {
				const valor: unknown = JSON.parse(localStorage.getItem(chave()) ?? 'null');
				return ehRascunho(valor) ? valor : null;
			}, null),
		guardar: (rascunho) =>
			tentar(() => localStorage.setItem(chave(), JSON.stringify(rascunho)), undefined),
		apagar: () => tentar(() => localStorage.removeItem(chave()), undefined)
	};
}
