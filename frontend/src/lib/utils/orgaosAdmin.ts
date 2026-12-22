/**
 * Regras PURAS da tela Admin › Órgãos (`/admin/orgaos`), comuns ao desktop e ao
 * celular: quais nós ficam abertos e os textos da sincronização com o SIORG.
 *
 * Exemplo:
 *   idsAbertosAoCarregar(arvore)       // → ids dos níveis 0 e 1
 *   mensagemDoErroDeSync(new SiorgApiError('timeout', 502))
 *   // → 'SIORG indisponível no momento: timeout'
 */

import { SiorgApiError } from '$lib/api/adminOrgaos';
import type { OrgaoNode, SiorgSyncResult } from '$lib/types/adminOrgaos';

type ContagensDaSync = Pick<SiorgSyncResult, 'criadas' | 'atualizadas' | 'desativadas'>;

/** Último nível que já vem aberto: a raiz (0) e os órgãos de 1º nível. */
const ULTIMO_NIVEL_ABERTO = 1;

/** Ids dos nós nos níveis 0 e 1 (estado inicial de expansão). */
export function idsAbertosAoCarregar(nos: readonly OrgaoNode[], nivel = 0): Set<number> {
	const ids = new Set<number>();
	if (nivel > ULTIMO_NIVEL_ABERTO) return ids;
	for (const no of nos) {
		ids.add(no.id);
		for (const id of idsAbertosAoCarregar(no.filhos, nivel + 1)) ids.add(id);
	}
	return ids;
}

/** Ids de todos os nós da árvore ("Expandir tudo"). */
export function idsDaArvore(nos: readonly OrgaoNode[]): Set<number> {
	const ids = new Set<number>();
	const visitar = (lista: readonly OrgaoNode[]): void => {
		for (const no of lista) {
			ids.add(no.id);
			visitar(no.filhos);
		}
	};
	visitar(nos);
	return ids;
}

/** Tira dos abertos os ids que sumiram da árvore (recarga depois da sincronização). */
export function abertosAindaNaArvore(
	nos: readonly OrgaoNode[],
	abertos: ReadonlySet<number>
): Set<number> {
	return new Set([...idsDaArvore(nos)].filter((id) => abertos.has(id)));
}

/** Frase do erro de "Atualizar estrutura", conforme o HTTP status do SIORG. */
export function mensagemDoErroDeSync(erro: unknown): string {
	if (erro instanceof SiorgApiError && erro.status === 409) {
		return `Já existe uma sincronização em andamento: ${erro.message}`;
	}
	if (erro instanceof SiorgApiError && erro.status === 502) {
		return `SIORG indisponível no momento: ${erro.message}`;
	}
	if (erro instanceof SiorgApiError && erro.status === 503) {
		return `Integração SIORG não configurada: ${erro.message}`;
	}
	if (erro instanceof Error) return erro.message;
	return 'Não foi possível sincronizar com o SIORG.';
}

/** ISO em data/hora pt-BR curta; `null` vira travessão e texto inválido volta como veio. */
export function dataHoraDaSync(iso: string | null): string {
	if (!iso) return '—';
	const data = new Date(iso);
	if (Number.isNaN(data.getTime())) return iso;
	return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

/** "3 criadas, 1 atualizada, 0 desativadas". */
export function contagensDaSync(sync: ContagensDaSync): string {
	const contar = (n: number, singular: string): string => `${n} ${singular}${n === 1 ? '' : 's'}`;
	return [
		contar(sync.criadas, 'criada'),
		contar(sync.atualizadas, 'atualizada'),
		contar(sync.desativadas, 'desativada')
	].join(', ');
}
