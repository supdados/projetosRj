import { describe, expect, it } from 'vitest';
import {
	MAPA_VAZIO,
	atrasoDoProjeto,
	faltaLerAtrasados,
	somarPaginaDeAtrasados
} from './atrasoDosCartoes';

const vigente = (id: number) => ({ id, status: 'Vigente' });

describe('somarPaginaDeAtrasados', () => {
	it('cobre até o maior id lido enquanto houver mais páginas', () => {
		const mapa = somarPaginaDeAtrasados(MAPA_VAZIO, [{ id: 3 }, { id: 9 }], { page: 1, total_pages: 3 });
		expect([...mapa.ids]).toEqual([3, 9]);
		expect(mapa.cobertoAte).toBe(9);
		expect(mapa.pagina).toBe(1);
	});

	it('na última página (ou lista vazia) cobre tudo', () => {
		const ultima = somarPaginaDeAtrasados(MAPA_VAZIO, [{ id: 4 }], { page: 2, total_pages: 2 });
		expect(ultima.cobertoAte).toBe(Infinity);
		const vazia = somarPaginaDeAtrasados(MAPA_VAZIO, [], { page: 1, total_pages: 0 });
		expect(vazia.cobertoAte).toBe(Infinity);
	});

	it('não perde o que já foi lido', () => {
		const um = somarPaginaDeAtrasados(MAPA_VAZIO, [{ id: 3 }], { page: 1, total_pages: 2 });
		const dois = somarPaginaDeAtrasados(um, [{ id: 20 }], { page: 2, total_pages: 2 });
		expect([...dois.ids]).toEqual([3, 20]);
		expect(um.ids.has(20)).toBe(false);
	});
});

describe('faltaLerAtrasados', () => {
	it('falta quando há cartão acima do coberto', () => {
		const mapa = somarPaginaDeAtrasados(MAPA_VAZIO, [{ id: 9 }], { page: 1, total_pages: 2 });
		expect(faltaLerAtrasados(mapa, 12)).toBe(true);
		expect(faltaLerAtrasados(mapa, 9)).toBe(false);
		expect(faltaLerAtrasados(MAPA_VAZIO, 1)).toBe(true);
	});
});

describe('atrasoDoProjeto', () => {
	const mapa = somarPaginaDeAtrasados(MAPA_VAZIO, [{ id: 3 }, { id: 9 }], { page: 1, total_pages: 3 });

	it('com a Situação filtrada, vale o filtro', () => {
		expect(atrasoDoProjeto(vigente(50), 'atrasado', MAPA_VAZIO)).toBe(true);
		expect(atrasoDoProjeto(vigente(3), 'no_prazo', mapa)).toBe(false);
	});

	it('dentro do coberto: atrasado se leu, no prazo se não', () => {
		expect(atrasoDoProjeto(vigente(3), '', mapa)).toBe(true);
		expect(atrasoDoProjeto(vigente(5), '', mapa)).toBe(false);
	});

	it('acima do coberto ou fora de vigente: não se sabe', () => {
		expect(atrasoDoProjeto(vigente(12), '', mapa)).toBeNull();
		expect(atrasoDoProjeto({ id: 3, status: 'Finalizado' }, '', mapa)).toBeNull();
	});
});
