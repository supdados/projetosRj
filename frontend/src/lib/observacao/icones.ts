/** Ícone de cada item mencionado. SVG fixo por tipo: pode ir num `{@html}`. */

import { artePequena } from '$lib/documentos/artes';
import { tipoDe } from '$lib/documentos/arquivos';
import { iconeDeTraco } from './comandos';
import type { ItemDeMencao, TipoDeMencao } from './tipos';

const TRACOS_DA_MENCAO: Record<Exclude<TipoDeMencao, 'documento'>, string> = {
	sei: 'M3 6h6l2 3h10v10H3z',
	etapa: 'M5 21V4M5 5h13l-3 4 3 4H5',
	tarefa: 'M4 4h16v16H4zM8 12l3 3 5-6',
	link: 'M10 14a4 4 0 005.700 0l3-3A4 4 0 0013 5.300l-1 1M14 10a4 4 0 00-5.700 0l-3 3A4 4 0 0011 18.700l1-1',
	data: 'M4 6h16v14H4zM4 10.500h16M8 3v4M16 3v4',
	area: 'M5 21V4h10v17M15 10h4v11M3 21h18M9 8h2M9 12h2M9 16h2'
};

export function iconeDaMencao(item: Pick<ItemDeMencao, 'tipo' | 'nome'>): string {
	if (item.tipo === 'documento') return artePequena({ tipo: tipoDe(item.nome) });
	return iconeDeTraco(TRACOS_DA_MENCAO[item.tipo], 14);
}
