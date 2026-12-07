import { describe, expect, it } from 'vitest';
import {
	AVATARES_NA_GRADE,
	codigoDaEtapa,
	codigoDaEtapaNoProjeto,
	codigoDaTarefa,
	corDaPilulaDaEtapa,
	corDaPilulaDaTarefa,
	etapasVizinhas,
	responsaveisDaGrade,
	rolagemAoAlternarTexto,
	textoDoTopo
} from './topoDoDetalheMobile';
import { mancheteDoTexto } from './mancheteDoTexto';
import { fluxoDaEtapa } from './etapasMobile';
import { chipClass, statusTone } from './taskLabels';
import { TASK_STATUS_ORDER } from './taskStatus';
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

describe('textoDoTopo', () => {
	it('tarefa: o texto como foi gravado, sem nome derivado (o ":" e a quebra de linha ficam)', () => {
		const texto =
			'Substituir saudação inicial pelo texto: "Olá! Como posso ajudar?\r\nSou o Guia, assistente virtual."';
		expect(textoDoTopo(texto, false)).toEqual({ chapeu: null, nome: null, corpo: texto, corte: 'sem_corte' });
	});

	it('tarefa: sem chapéu do " | " (o texto fica inteiro)', () => {
		const texto = 'LGPD | Mapear os dados pessoais do sistema';
		expect(textoDoTopo(texto, false).corpo).toBe(texto);
		expect(textoDoTopo(texto, false).chapeu).toBeNull();
	});

	it('tarefa: só os espaços das pontas saem; vazio não mostra nada', () => {
		expect(textoDoTopo('  Testeee \n', false).corpo).toBe('Testeee');
		expect(textoDoTopo(null, false)).toEqual({ chapeu: null, nome: null, corpo: '', corte: 'vazio' });
		expect(textoDoTopo('   ', false).corte).toBe('vazio');
	});

	it('etapa: segue a manchete (chapéu, nome e corpo)', () => {
		const texto = 'Incluir o status Complementação: sem suspensão do prazo';
		expect(textoDoTopo(texto, true)).toEqual(mancheteDoTexto(texto));
		expect(textoDoTopo(texto, true).nome).toBe('Incluir o status Complementação');
	});
});

describe('corDaPilulaDaTarefa', () => {
	it('é a família do chip de status do desktop, status a status', () => {
		for (const status of TASK_STATUS_ORDER) {
			expect(chipClass(statusTone(status))).toBe(`chip chip--${corDaPilulaDaTarefa(status)}`);
		}
	});

	it('cada status com a sua cor', () => {
		expect(corDaPilulaDaTarefa('nao_iniciada')).toBe('neutral');
		expect(corDaPilulaDaTarefa('em_andamento')).toBe('brand');
		expect(corDaPilulaDaTarefa('para_validacao')).toBe('warning');
		expect(corDaPilulaDaTarefa('para_ajustes')).toBe('attention');
		expect(corDaPilulaDaTarefa('finalizada')).toBe('success');
	});

	it('status desconhecido ou vazio: a cor de "Não iniciada", como o rótulo', () => {
		expect(corDaPilulaDaTarefa('legado')).toBe('neutral');
		expect(corDaPilulaDaTarefa(null)).toBe('neutral');
	});
});

describe('corDaPilulaDaEtapa', () => {
	it('as cores do botão de situação da tabela de etapas do desktop', () => {
		expect(corDaPilulaDaEtapa('nao_iniciada')).toBe('neutral');
		expect(corDaPilulaDaEtapa('em_andamento')).toBe('brand');
		expect(corDaPilulaDaEtapa('concluida')).toBe('success');
	});

	it('etapa iniciada e vencida segue azul de "Em andamento": o atraso não pinta a pílula', () => {
		const vencida = { done: false, iniciada: true, data_fim: '2026-07-21' };
		expect(corDaPilulaDaEtapa(fluxoDaEtapa(vencida))).toBe('brand');
	});

	it('vencida sem iniciar segue cinza de "Não iniciada"', () => {
		expect(corDaPilulaDaEtapa(fluxoDaEtapa({ done: false, iniciada: false }))).toBe('neutral');
	});
});

describe('rolagemAoAlternarTexto', () => {
	it('abrir com o cartão parado: não rola', () => {
		expect(rolagemAoAlternarTexto({ topoAntes: 80, topoDepois: 80, recolheu: false, margem: 12 })).toBe(0);
	});

	it('o navegador empurrou o cartão: rola de volta para o topo ficar onde estava', () => {
		// Topo desceu 40px (ajuste automático de rolagem): rola 40 para baixo.
		expect(rolagemAoAlternarTexto({ topoAntes: 80, topoDepois: 120, recolheu: false, margem: 12 })).toBe(40);
		// Topo subiu 300px ao recolher, mas ainda estava na tela antes: volta para 80.
		expect(rolagemAoAlternarTexto({ topoAntes: 80, topoDepois: -220, recolheu: true, margem: 12 })).toBe(-300);
	});

	it('recolher lendo lá embaixo (topo acima da tela): traz o topo até a margem', () => {
		expect(rolagemAoAlternarTexto({ topoAntes: -800, topoDepois: -800, recolheu: true, margem: 59 })).toBe(-859);
	});

	it('abrir com o topo acima da tela não puxa a página (só recolher traz de volta)', () => {
		expect(rolagemAoAlternarTexto({ topoAntes: -40, topoDepois: -40, recolheu: false, margem: 12 })).toBe(0);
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
	it('mais de 3: empilha 3 avatares, "+N" para o resto e todos os nomes para o leitor de tela', () => {
		const pessoas = [
			pessoaFalsa(1, 'Jose Hudson'),
			pessoaFalsa(2, 'Junior'),
			pessoaFalsa(3, 'Flora Chang'),
			pessoaFalsa(4, 'Gustavo Pereira Lauro'),
			pessoaFalsa(5, 'Murilo Rich')
		];
		const grade = responsaveisDaGrade(pessoas);
		expect(grade.avatares.map((p) => p.id)).toEqual([1, 2, 3]);
		expect(grade.avatares).toHaveLength(AVATARES_NA_GRADE);
		expect(grade.extras).toBe(2);
		expect(grade.nomes).toBe('Jose Hudson, Junior, Flora Chang, Gustavo Pereira Lauro, Murilo Rich');
	});

	it('até 3: todos em avatar, sem "+N"', () => {
		const grade = responsaveisDaGrade([pessoaFalsa(1, 'Ana'), pessoaFalsa(2, 'Bia'), pessoaFalsa(3, 'Caio')]);
		expect(grade.avatares).toHaveLength(3);
		expect(grade.extras).toBe(0);
	});

	it('sem responsáveis: nada a mostrar', () => {
		expect(responsaveisDaGrade([])).toEqual({ avatares: [], extras: 0, nomes: '' });
	});

	it('nome vazio não deixa vírgula sobrando', () => {
		expect(responsaveisDaGrade([pessoaFalsa(1, 'Ana'), pessoaFalsa(2, '  ')]).nomes).toBe('Ana');
	});
});
