/**
 * Atraso por projeto nos cartões da lista mobile, SEM dado novo da API.
 *
 * O cartão de `GET /api/projetos` traz etapas concluídas/total, mas nem o
 * número de etapas vencidas nem se o projeto está atrasado. O que a API tem é
 * o filtro `?atraso=atrasado` (regra única de `services/atraso.py`, só
 * vigentes). Como as duas listas vêm na MESMA ordem (por id), a tela pede a
 * lista de atrasados com os mesmos filtros, em páginas, e sabe: um projeto
 * vigente com id até o último atrasado já lido está atrasado se apareceu nela,
 * e no prazo se não apareceu. Acima disso ainda não se sabe (`null`).
 *
 * Exemplo:
 *   let mapa = MAPA_VAZIO;
 *   mapa = somarPaginaDeAtrasados(mapa, [{ id: 3 }, { id: 9 }], { page: 1, total_pages: 3 });
 *   atrasoDoProjeto({ id: 5, status: 'Vigente' }, '', mapa) // → false (no prazo)
 *   atrasoDoProjeto({ id: 12, status: 'Vigente' }, '', mapa) // → null (ainda não lido)
 */

import type { SituacaoDoFiltro } from './projetosMobile';

export interface MapaDeAtraso {
	/** Ids dos atrasados já lidos. */
	ids: ReadonlySet<number>;
	/** Maior id coberto pela leitura (`Infinity` = lista de atrasados inteira). */
	cobertoAte: number;
	/** Última página de atrasados lida (0 = nenhuma). */
	pagina: number;
}

export const MAPA_VAZIO: MapaDeAtraso = { ids: new Set(), cobertoAte: 0, pagina: 0 };

/** Só vigentes têm atraso (o filtro da API força `status = Vigente`). */
const STATUS_COM_ATRASO = 'Vigente';

/** Junta a página `pagina.page` da lista de atrasados (ordenada por id). */
export function somarPaginaDeAtrasados(
	mapa: MapaDeAtraso,
	atrasados: readonly { id: number }[],
	pagina: { page: number; total_pages: number }
): MapaDeAtraso {
	const ids = new Set(mapa.ids);
	let maior = mapa.cobertoAte;
	for (const projeto of atrasados) {
		ids.add(projeto.id);
		maior = Math.max(maior, projeto.id);
	}
	const ultima = pagina.page >= pagina.total_pages || atrasados.length === 0;
	return { ids, cobertoAte: ultima ? Infinity : maior, pagina: pagina.page };
}

/** Falta ler mais atrasados para cobrir os cartões carregados? */
export function faltaLerAtrasados(mapa: MapaDeAtraso, maiorIdNaTela: number): boolean {
	return maiorIdNaTela > mapa.cobertoAte;
}

/**
 * `true` = atrasado, `false` = no prazo, `null` = não se sabe (ou não se aplica:
 * projeto não vigente). Com a Situação filtrada, a resposta é o próprio filtro.
 */
export function atrasoDoProjeto(
	projeto: { id: number; status: string | null },
	situacao: SituacaoDoFiltro,
	mapa: MapaDeAtraso
): boolean | null {
	if (situacao === 'atrasado') return true;
	if (situacao === 'no_prazo') return false;
	if (projeto.status !== STATUS_COM_ATRASO) return null;
	if (projeto.id > mapa.cobertoAte) return null;
	return mapa.ids.has(projeto.id);
}
