import { describe, expect, it } from 'vitest';
import {
	AVATARES_NA_GRADE,
	codigoDaEtapa,
	codigoDaEtapaNoProjeto,
	codigoDaTarefa,
	etapasVizinhas,
	responsaveisDaGrade
} from './topoDoDetalheMobile';
import type { TaskAssignee } from '$lib/types/tasks';

/** Pessoa falsa nomeada para a célula de responsáveis. */
function pessoaFalsa(id: number, name: string): TaskAssignee {
	return { id, name, initials: name.slice(0, 2).toUpperCase() };
}

describe('codigoDaTarefa', () => {
	it('é o rótulo do drawer do desktop', () => {
		expect(codigoDaTarefa(561)).toBe('Tarefa #561');
	});
});

describe('codigoDaEtapaNoProjeto', () => {
	it('conta TODAS as etapas por ordem e depois id (nulo vale 0)', () => {
		const etapas = [
			{ id: 9, ordem: 1 },
			{ id: 4, ordem: null },
			{ id: 2, ordem: 0 },
			{ id: 7, ordem: 1 }
		];
		// Ordem da tabela: 2 (0), 4 (nulo = 0, id maior), 7 (1), 9 (1, id maior).
		expect(codigoDaEtapaNoProjeto(3, etapas, 2)).toBe('3.1');
		expect(codigoDaEtapaNoProjeto(3, etapas, 4)).toBe('3.2');
		expect(codigoDaEtapaNoProjeto(3, etapas, 7)).toBe('3.3');
		expect(codigoDaEtapaNoProjeto(3, etapas, 9)).toBe('3.4');
	});

	it('etapa fora da lista: sem código', () => {
		expect(codigoDaEtapaNoProjeto(3, [{ id: 1, ordem: 0 }], 99)).toBeNull();
	});

	it('não reordena a lista recebida', () => {
		const etapas = [
			{ id: 2, ordem: 5 },
			{ id: 1, ordem: 0 }
		];
		codigoDaEtapaNoProjeto(3, etapas, 1);
		expect(etapas.map((e) => e.id)).toEqual([2, 1]);
	});
});

describe('codigoDaEtapa', () => {
	it('junta "Etapa" ao código projeto.posição', () => {
		expect(codigoDaEtapa('2404.10')).toBe('Etapa 2404.10');
	});

	it('sem código: só "Etapa"', () => {
		expect(codigoDaEtapa(null)).toBe('Etapa');
		expect(codigoDaEtapa('  ')).toBe('Etapa');
	});
});

describe('etapasVizinhas', () => {
	const lista = [{ id: 10 }, { id: 11 }, { id: 12 }];

	it('no meio: a anterior e a próxima', () => {
		expect(etapasVizinhas(lista, 11)).toEqual({ anterior: { id: 10 }, proxima: { id: 12 } });
	});

	it('nas pontas: sem anterior na primeira, sem próxima na última', () => {
		expect(etapasVizinhas(lista, 10)).toEqual({ anterior: null, proxima: { id: 11 } });
		expect(etapasVizinhas(lista, 12)).toEqual({ anterior: { id: 11 }, proxima: null });
	});

	it('etapa única: nenhuma vizinha', () => {
		expect(etapasVizinhas([{ id: 5 }], 5)).toEqual({ anterior: null, proxima: null });
	});

	it('etapa fora da lista (reunião): sem setas', () => {
		expect(etapasVizinhas(lista, 99)).toBeNull();
	});
});

describe('responsaveisDaGrade', () => {
	it('empilha até 3 avatares e lista todos os nomes', () => {
		const pessoas = [
			pessoaFalsa(1, 'Jose Hudson'),
			pessoaFalsa(2, 'Junior'),
			pessoaFalsa(3, 'Flora Chang'),
			pessoaFalsa(4, 'Gustavo Pereira Lauro')
		];
		const grade = responsaveisDaGrade(pessoas);
		expect(grade.avatares.map((p) => p.id)).toEqual([1, 2, 3]);
		expect(grade.avatares).toHaveLength(AVATARES_NA_GRADE);
		expect(grade.nomes).toBe('Jose Hudson, Junior, Flora Chang, Gustavo Pereira Lauro');
	});

	it('sem responsáveis: nada a mostrar', () => {
		expect(responsaveisDaGrade([])).toEqual({ avatares: [], nomes: '' });
	});

	it('nome vazio não deixa vírgula sobrando', () => {
		expect(responsaveisDaGrade([pessoaFalsa(1, 'Ana'), pessoaFalsa(2, '  ')]).nomes).toBe('Ana');
	});
});
