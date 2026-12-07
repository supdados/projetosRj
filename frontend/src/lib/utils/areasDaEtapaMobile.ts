/**
 * Áreas responsáveis da etapa no celular (Nova etapa e Editar etapa): a mesma
 * escolha MÚLTIPLA do `AreaResponsavelPicker` do desktop — a lista vai inteira
 * no payload (`responsaveis` na criação, `POST /api/etapas/<id>/responsaveis`
 * na edição), na ordem em que foi marcada, com `{area_id, label: sigla}`.
 * "Outras áreas" é a área sem cadastro (`area_id: null`).
 *
 * Exemplo:
 *   alternarArea([SUPIM], SES)    // → [SUPIM, SES]
 *   alternarArea([SUPIM, SES], SUPIM) // → [SES]
 *   siglasDasAreas([SUPIM, SES])  // → 'SUPIM, SES'
 */

import type { EtapaResponsavelArea } from '$lib/types/projectDetail';

/** Chave da área como o desktop compara (`area_id ?? -1`): uma só "Outras áreas". */
function chaveDaArea(area: Pick<EtapaResponsavelArea, 'area_id'>): number {
	return area.area_id ?? -1;
}

export function areaMarcada(
	areas: readonly EtapaResponsavelArea[],
	area: Pick<EtapaResponsavelArea, 'area_id'>
): boolean {
	return areas.some((item) => chaveDaArea(item) === chaveDaArea(area));
}

/** Marca no fim (ordem do toque) ou desmarca. */
export function alternarArea(
	areas: readonly EtapaResponsavelArea[],
	area: EtapaResponsavelArea
): EtapaResponsavelArea[] {
	if (areaMarcada(areas, area)) return areas.filter((item) => chaveDaArea(item) !== chaveDaArea(area));
	return [...areas, area];
}

/** Mesmo conjunto de áreas, em qualquer ordem. */
export function mesmasAreas(
	a: readonly EtapaResponsavelArea[],
	b: readonly EtapaResponsavelArea[]
): boolean {
	return a.length === b.length && b.every((area) => areaMarcada(a, area));
}

/** Valor da linha "Responsável" do formulário; vazio sem área. */
export function siglasDasAreas(areas: readonly EtapaResponsavelArea[]): string {
	return areas.map((area) => area.label).join(', ');
}

/**
 * Lista da folha com as áreas que já estavam marcadas ao abrir no topo, como a
 * seção "Selecionadas" do desktop (numa lista de 100 áreas em ordem
 * alfabética, elas sumiam lá embaixo). A ordem é a da abertura: marcar e
 * desmarcar depois não faz a lista pular.
 *
 * Exemplo:
 *   areasComAsMarcadasPrimeiro([ASSESP, SUBEDD, SUPIM], [SUPIM]) // → [SUPIM, ASSESP, SUBEDD]
 */
export function areasComAsMarcadasPrimeiro<T extends { id: number }>(
	areas: readonly T[],
	marcadasAoAbrir: readonly Pick<EtapaResponsavelArea, 'area_id'>[]
): T[] {
	const ids = new Set(marcadasAoAbrir.map((area) => area.area_id));
	return [...areas.filter((area) => ids.has(area.id)), ...areas.filter((area) => !ids.has(area.id))];
}
