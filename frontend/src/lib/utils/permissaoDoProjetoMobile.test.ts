import { describe, expect, it } from 'vitest';
import {
	estadoDoMaisDoProjeto,
	projetoEditavel,
	type ProjetoParaEdicao
} from './permissaoDoProjetoMobile';

type StatusDoProjeto = ProjetoParaEdicao['project']['status'];

// "Suspenso" existe no backend (`_STATUS_OPTIONS`), mas o tipo do front só lista
// Vigente e Finalizado.
const SUSPENSO = 'Suspenso' as StatusDoProjeto;

function projeto(podeEditar: boolean, status: StatusDoProjeto): ProjetoParaEdicao {
	return { permissions: { can_edit: podeEditar }, project: { status } };
}

describe('projetoEditavel (o inverso do fieldsLocked do desktop)', () => {
	it('quem edita um projeto Vigente ou Suspenso cria e muda', () => {
		expect(projetoEditavel(projeto(true, 'Vigente'))).toBe(true);
		expect(projetoEditavel(projeto(true, SUSPENSO))).toBe(true);
	});

	it('quem só lê não cria nada', () => {
		expect(projetoEditavel(projeto(false, 'Vigente'))).toBe(false);
	});

	it('projeto Finalizado fica só leitura até para quem edita', () => {
		expect(projetoEditavel(projeto(true, 'Finalizado'))).toBe(false);
	});
});

describe('estadoDoMaisDoProjeto', () => {
	it('sem o detalhe ainda, o "+" fica parado', () => {
		expect(estadoDoMaisDoProjeto(null)).toBe('carregando');
	});

	it('quem edita vê o "+" ativo', () => {
		expect(estadoDoMaisDoProjeto(projeto(true, 'Vigente'))).toBe('ativo');
	});

	it('quem só lê não vê o "+"', () => {
		expect(estadoDoMaisDoProjeto(projeto(false, 'Vigente'))).toBe('escondido');
	});

	it('projeto Finalizado não mostra o "+"', () => {
		expect(estadoDoMaisDoProjeto(projeto(true, 'Finalizado'))).toBe('escondido');
	});
});
