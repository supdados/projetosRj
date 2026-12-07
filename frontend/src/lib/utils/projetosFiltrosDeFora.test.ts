import { describe, expect, it } from 'vitest';
import {
	contarFiltrosDeFora,
	filtrosDeForaAtivos,
	linhasDosFiltrosDeFora,
	rotuloAcessivelDaPilulaDeFora,
	rotuloDaPilulaDeFora,
	semFiltrosDeFora,
	type NomesDosFiltrosDeFora
} from './projetosFiltrosDeFora';
import type { FiltrosDeFora } from './projetosMobile';

const TODOS: FiltrosDeFora = {
	status: 'Finalizado',
	apenas_orgao: true,
	delivery_type: 'Sistema',
	objetivo: '3',
	colecao: 12,
	special_project: 'TCE',
	abep_indicator: '1.2'
};

const NOMES: NomesDosFiltrosDeFora = {
	siglaDaArea: 'GERII',
	colecoes: [{ id: 12, nome: 'Transformação digital' }],
	objetivos: [{ id: 3, descricao: 'Ampliar a oferta de serviços digitais' }],
	abep: [{ code: '1.2', title: 'Serviços digitais', value: '1.2', label: '1.2 - Serviços digitais' }]
};

describe('filtrosDeForaAtivos / contarFiltrosDeFora', () => {
	it('sem filtros de fora, nada a contar (a pílula some)', () => {
		expect(filtrosDeForaAtivos({}, 61)).toEqual([]);
		expect(contarFiltrosDeFora({}, null)).toBe(0);
	});

	it('lista na ordem do desktop', () => {
		expect(filtrosDeForaAtivos(TODOS, 61)).toEqual([
			'apenas_orgao',
			'status',
			'delivery_type',
			'colecao',
			'objetivo',
			'special_project',
			'abep_indicator'
		]);
		expect(contarFiltrosDeFora(TODOS, 61)).toBe(7);
	});

	it('status "Vigente" é o padrão da API e não conta; "" (todos os status) conta', () => {
		expect(contarFiltrosDeFora({ status: 'Vigente' }, null)).toBe(0);
		expect(contarFiltrosDeFora({ status: '' }, null)).toBe(1);
	});

	it('"Apenas a área" só conta com uma área escolhida', () => {
		expect(contarFiltrosDeFora({ apenas_orgao: true }, null)).toBe(0);
		expect(contarFiltrosDeFora({ apenas_orgao: true }, 61)).toBe(1);
	});

	it('o link do painel com tipo de entrega e coleção dá "+2 filtros"', () => {
		const total = contarFiltrosDeFora({ delivery_type: 'Painel', colecao: 7 }, null);
		expect(rotuloDaPilulaDeFora(total)).toBe('+2 filtros');
	});
});

describe('semFiltrosDeFora', () => {
	it('tira tudo o que a pílula conta', () => {
		expect(semFiltrosDeFora(TODOS, 61)).toEqual({});
	});

	it('mantém o que não muda a lista e não mexe no original', () => {
		const deFora: FiltrosDeFora = { status: 'Vigente', apenas_orgao: true, objetivo: '3' };
		expect(semFiltrosDeFora(deFora, null)).toEqual({ status: 'Vigente', apenas_orgao: true });
		expect(deFora.objetivo).toBe('3');
	});
});

describe('rótulos da pílula', () => {
	it('singular e plural', () => {
		expect(rotuloDaPilulaDeFora(1)).toBe('+1 filtro');
		expect(rotuloDaPilulaDeFora(3)).toBe('+3 filtros');
		expect(rotuloAcessivelDaPilulaDeFora(1)).toBe('Mais filtros, 1 ativo');
		expect(rotuloAcessivelDaPilulaDeFora(2)).toBe('Mais filtros, 2 ativos');
	});
});

describe('linhasDosFiltrosDeFora', () => {
	it('rótulo e valor como no desktop (nomes no lugar de ids)', () => {
		expect(linhasDosFiltrosDeFora(TODOS, 61, NOMES)).toEqual([
			{ chave: 'apenas_orgao', rotulo: 'Apenas a área', valor: 'GERII' },
			{ chave: 'status', rotulo: 'Status', valor: 'Finalizado' },
			{ chave: 'delivery_type', rotulo: 'Tipo de entrega', valor: 'Sistema' },
			{ chave: 'colecao', rotulo: 'Coleção', valor: 'Transformação digital' },
			{ chave: 'objetivo', rotulo: 'Objetivo EEGD', valor: 'Ampliar a oferta de serviços digitais' },
			{ chave: 'special_project', rotulo: 'Projeto especial', valor: 'TCE' },
			{ chave: 'abep_indicator', rotulo: 'Indicador ABEP', valor: '1.2 - Serviços digitais' }
		]);
	});

	it('status vazio é "Todos os status", como no seletor do desktop', () => {
		expect(linhasDosFiltrosDeFora({ status: '' }, null, NOMES)).toEqual([
			{ chave: 'status', rotulo: 'Status', valor: 'Todos os status' }
		]);
	});

	it('catálogo carregando deixa o valor vazio; sem o item, mostra o id', () => {
		const carregando = { ...NOMES, colecoes: null, objetivos: null };
		const valores = (nomes: NomesDosFiltrosDeFora): string[] =>
			linhasDosFiltrosDeFora({ colecao: 99, objetivo: '8', abep_indicator: '9.9' }, null, nomes).map(
				(linha) => linha.valor
			);
		expect(valores(carregando)).toEqual(['', '', '9.9']);
		expect(valores(NOMES)).toEqual(['99', '8', '9.9']);
	});
});
