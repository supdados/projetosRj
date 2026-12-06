import { describe, expect, it } from 'vitest';
import {
	alternarTipoDaBusca,
	metaDoResultado,
	paginaDoParametro,
	rotuloDosTiposEscolhidos,
	segmentosDaMeta,
	termoBuscavel,
	textoDeReferencias,
	tipoTravado,
	tiposDoParametro,
	tiposParaAConsulta,
	TIPOS_DA_BUSCA
} from './buscaGlobal';

describe('termoBuscavel', () => {
	it('pede ao menos dois caracteres, sem contar os espaços das pontas', () => {
		expect(termoBuscavel('a')).toBe(false);
		expect(termoBuscavel('  a  ')).toBe(false);
		expect(termoBuscavel('ab')).toBe(true);
		expect(termoBuscavel(' ab ')).toBe(true);
	});
});

describe('tiposDoParametro', () => {
	it('sem parâmetro (ou vazio) são todos os tipos', () => {
		expect(tiposDoParametro(null)).toEqual([...TIPOS_DA_BUSCA]);
		expect(tiposDoParametro('')).toEqual([...TIPOS_DA_BUSCA]);
	});

	it('devolve os válidos na ordem canônica', () => {
		expect(tiposDoParametro('tasks, projects')).toEqual(['projects', 'tasks']);
		expect(tiposDoParametro('events,xyz')).toEqual(['events']);
	});

	it('só inválidos viram todos', () => {
		expect(tiposDoParametro('xyz,abc')).toEqual([...TIPOS_DA_BUSCA]);
	});
});

describe('paginaDoParametro', () => {
	it.each([
		['3', 3],
		[null, 1],
		['', 1],
		['0', 1],
		['-2', 1],
		['abc', 1]
	])('%s → %i', (bruto, esperada) => {
		expect(paginaDoParametro(bruto)).toBe(esperada);
	});
});

describe('tiposParaAConsulta', () => {
	it('todos os tipos não filtram', () => {
		expect(tiposParaAConsulta(TIPOS_DA_BUSCA)).toBeUndefined();
	});

	it('um subconjunto vai como está', () => {
		expect(tiposParaAConsulta(['stages', 'tasks'])).toEqual(['stages', 'tasks']);
	});
});

describe('rotuloDosTiposEscolhidos', () => {
	it('todos, um só ou a contagem', () => {
		expect(rotuloDosTiposEscolhidos(TIPOS_DA_BUSCA)).toBe('Todos os tipos');
		expect(rotuloDosTiposEscolhidos(['stages'])).toBe('Etapas');
		expect(rotuloDosTiposEscolhidos(['projects', 'events'])).toBe('2 tipos');
	});
});

describe('alternarTipoDaBusca', () => {
	it('desliga um tipo ligado', () => {
		expect(alternarTipoDaBusca(['projects', 'tasks'], 'tasks')).toEqual(['projects']);
	});

	it('liga um tipo na ordem canônica', () => {
		expect(alternarTipoDaBusca(['events'], 'projects')).toEqual(['projects', 'events']);
	});

	it('nunca zera a seleção: o último fica', () => {
		expect(alternarTipoDaBusca(['stages'], 'stages')).toEqual(['stages']);
		expect(tipoTravado(['stages'], 'stages')).toBe(true);
		expect(tipoTravado(['stages', 'tasks'], 'stages')).toBe(false);
	});
});

describe('segmentosDaMeta', () => {
	it('separa "Rótulo: valor" e mantém o texto solto', () => {
		expect(segmentosDaMeta('Status: Em andamento | Sem projeto')).toEqual([
			{ rotulo: 'Status', valor: 'Em andamento' },
			{ rotulo: null, valor: 'Sem projeto' }
		]);
	});

	it('descarta pedaços vazios', () => {
		expect(segmentosDaMeta(' | Prioridade: alta | ')).toEqual([{ rotulo: 'Prioridade', valor: 'alta' }]);
	});

	it('só o primeiro ": " separa (o valor pode ter dois-pontos)', () => {
		expect(segmentosDaMeta('Quando: 06/12/2026 14:00 - 15:00')).toEqual([
			{ rotulo: 'Quando', valor: '06/12/2026 14:00 - 15:00' }
		]);
	});
});

describe('metaDoResultado', () => {
	it('junta subtitle e meta sem os vazios', () => {
		expect(metaDoResultado({ subtitle: 'Projeto: X', meta: 'Responsável: Ana' })).toBe(
			'Projeto: X | Responsável: Ana'
		);
		expect(metaDoResultado({ subtitle: '', meta: 'Responsável não informado' })).toBe(
			'Responsável não informado'
		);
	});
});

describe('textoDeReferencias', () => {
	it('singular e plural', () => {
		expect(textoDeReferencias(1)).toBe('1 referência');
		expect(textoDeReferencias(0)).toBe('0 referências');
		expect(textoDeReferencias(37)).toBe('37 referências');
	});
});
