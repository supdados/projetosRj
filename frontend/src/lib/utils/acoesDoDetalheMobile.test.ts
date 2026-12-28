import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	AVISO_DE_DESARQUIVADA,
	AVISO_DE_ETAPA_EXCLUIDA,
	AVISO_DE_TAREFA_ATUALIZADA,
	AVISO_DE_TAREFA_EXCLUIDA,
	CONFIRMACAO_DE_EXCLUIR_TAREFA,
	ERRO_AO_DESARQUIVAR,
	ROTULOS_DAS_ACOES_DA_ETAPA,
	ROTULOS_DAS_ACOES_DA_TAREFA,
	acoesDaEtapa,
	acoesDaTarefa,
	acoesPelasPermissoes,
	confirmacaoDeExcluirEtapa,
	itensDaFolha,
	rotuloDaEtapaNaConfirmacao,
	saidaDaEtapaExcluida
} from './acoesDoDetalheMobile';

const ETAPA_ABERTA = { done: false, is_google_meeting: false };

describe('acoesDaEtapa', () => {
	it('quem edita vê Editar e Excluir numa etapa aberta', () => {
		expect(acoesDaEtapa(ETAPA_ABERTA, true)).toEqual(['editar', 'excluir']);
	});

	it('etapa concluída só pode ser excluída (nome, datas e áreas travam)', () => {
		expect(acoesDaEtapa({ ...ETAPA_ABERTA, done: true }, true)).toEqual(['excluir']);
	});

	it('quem só lê (ou projeto Finalizado) não vê nada', () => {
		expect(acoesDaEtapa(ETAPA_ABERTA, false)).toEqual([]);
	});

	it('reunião Google fica fora (o desktop usa o fluxo de calendário)', () => {
		expect(acoesDaEtapa({ ...ETAPA_ABERTA, is_google_meeting: true }, true)).toEqual([]);
	});
});

describe('acoesDaTarefa', () => {
	const AUTOR = { can_edit: true, can_edit_project: true, can_delete: true };
	const OUTRO_EDITOR = { can_edit: false, can_edit_project: true, can_delete: false };
	const LEITOR = { can_edit: false, can_edit_project: false, can_delete: false };

	it('autor ou admin vê as duas ações', () => {
		expect(acoesDaTarefa(AUTOR)).toEqual(['editar', 'excluir']);
	});

	it('cada ação segue a sua permissão', () => {
		expect(acoesDaTarefa({ ...AUTOR, can_delete: false })).toEqual(['editar']);
		expect(acoesDaTarefa({ ...AUTOR, can_edit: false })).toEqual(['excluir']);
	});

	it('sem permissão, nenhuma ação (o "⋯" some)', () => {
		expect(acoesDaTarefa(OUTRO_EDITOR)).toEqual([]);
	});

	it('arquivada: "Desarquivar tarefa" primeiro, para o autor; Excluir segue por último', () => {
		expect(acoesDaTarefa(AUTOR, true)).toEqual(['desarquivar', 'editar', 'excluir']);
	});

	it('arquivada: quem o servidor recusa não vê "Desarquivar tarefa"', () => {
		expect(acoesDaTarefa(OUTRO_EDITOR, true)).toEqual([]);
		expect(acoesDaTarefa(LEITOR, true)).toEqual([]);
		// Autor que virou leitor do projeto: o servidor também recusa.
		expect(acoesDaTarefa({ ...AUTOR, can_edit_project: false }, true)).not.toContain('desarquivar');
	});
});

describe('avisos de excluir e editar', () => {
	it('sem ponto no fim, e cada um sai no seu sucesso', () => {
		expect(AVISO_DE_ETAPA_EXCLUIDA).toBe('Etapa excluída');
		expect(AVISO_DE_TAREFA_EXCLUIDA).toBe('Tarefa excluída');
		expect(AVISO_DE_TAREFA_ATUALIZADA).toBe('Tarefa atualizada');
		const fonte = (caminho: string): string =>
			readFileSync(new URL(`../components/${caminho}`, import.meta.url), 'utf8');
		const daTarefa = fonte('tarefa-mobile/TarefaAcoesMobile.svelte');
		expect(daTarefa).toMatch(/onExcluida\(\);\s*avisoMobile\.mostrar\(\{ texto: AVISO_DE_TAREFA_EXCLUIDA/);
		expect(daTarefa).toMatch(/if \(erro\) return;\s*vista = null;\s*avisoMobile\.mostrar\(\{ texto: AVISO_DE_TAREFA_ATUALIZADA/);
		expect(fonte('projeto-mobile/EtapaAcoesMobile.svelte')).toMatch(
			/sairDaEtapaExcluida\(\);\s*avisoMobile\.mostrar\(\{ texto: AVISO_DE_ETAPA_EXCLUIDA/
		);
	});
});

describe('rótulos e textos do desktop', () => {
	it('usa os rótulos de exclusão do desktop', () => {
		expect(ROTULOS_DAS_ACOES_DA_ETAPA.excluir).toBe('Excluir etapa');
		expect(ROTULOS_DAS_ACOES_DA_TAREFA).toEqual({
			editar: 'Editar descrição',
			desarquivar: 'Desarquivar tarefa',
			excluir: 'Excluir tarefa'
		});
	});

	it('a confirmação da tarefa é a do drawer', () => {
		expect(CONFIRMACAO_DE_EXCLUIR_TAREFA.titulo).toBe('Excluir esta tarefa?');
		expect(CONFIRMACAO_DE_EXCLUIR_TAREFA.mensagem).toBe('Comentários e anexos serão apagados.');
	});
});

describe('rotuloDaEtapaNaConfirmacao', () => {
	it('código e nome, como o etapaLabel do desktop', () => {
		expect(rotuloDaEtapaNaConfirmacao('114.3', ' Homologação ')).toBe('114.3 — Homologação');
	});

	it('sem nome: "Etapa <código>"', () => {
		expect(rotuloDaEtapaNaConfirmacao('114.3', '  ')).toBe('Etapa 114.3');
	});

	it('sem código: só o nome', () => {
		expect(rotuloDaEtapaNaConfirmacao(null, 'Homologação')).toBe('Homologação');
	});
});

describe('confirmacaoDeExcluirEtapa', () => {
	it('sem tarefas: renumeração e "não pode ser desfeita"', () => {
		expect(confirmacaoDeExcluirEtapa('114.3', 'Homologação', 0)).toEqual({
			titulo: 'Excluir esta etapa?',
			mensagem:
				'"114.3 — Homologação" sai do projeto e as etapas seguintes são renumeradas. Esta ação não pode ser desfeita.',
			rotuloConfirmar: 'Excluir etapa',
			rotuloCancelar: 'Cancelar'
		});
	});

	it('com tarefas: avisa que elas ficam sem etapa', () => {
		expect(confirmacaoDeExcluirEtapa('114.3', 'Homologação', 2).mensagem).toBe(
			'"114.3 — Homologação" sai do projeto e as etapas seguintes são renumeradas. As 2 tarefa(s) vinculadas não são excluídas, mas ficam sem etapa. Esta ação não pode ser desfeita.'
		);
	});
});

describe('saidaDaEtapaExcluida', () => {
	it('aberta pela aba Etapas: volta pelo histórico', () => {
		expect(saidaDaEtapaExcluida(new URLSearchParams('aba=etapas&etapa=9'), true)).toEqual({
			tipo: 'voltar'
		});
	});

	it('aberta pelo Resumo: troca a entrada pela aba Etapas', () => {
		expect(saidaDaEtapaExcluida(new URLSearchParams('etapa=9'), true)).toEqual({
			tipo: 'trocar',
			busca: '?aba=etapas'
		});
	});

	it('link direto: troca, mantendo os outros parâmetros', () => {
		expect(saidaDaEtapaExcluida(new URLSearchParams('aba=etapas&etapa=9&historico=1'), false)).toEqual({
			tipo: 'trocar',
			busca: '?aba=etapas&historico=1'
		});
	});
});

describe('acoesPelasPermissoes', () => {
	it('serve a qualquer item com can_edit/can_delete (ex.: comentário)', () => {
		expect(acoesPelasPermissoes({ can_edit: false, can_delete: true })).toEqual(['excluir']);
	});
});

describe('itensDaFolha', () => {
	it('mantém a ordem e pinta só o Excluir', () => {
		expect(itensDaFolha(['editar', 'excluir'], ROTULOS_DAS_ACOES_DA_TAREFA)).toEqual([
			{ acao: 'editar', rotulo: 'Editar descrição', perigo: false },
			{ acao: 'excluir', rotulo: 'Excluir tarefa', perigo: true }
		]);
	});
});

describe('desarquivar: textos da gaveta de arquivadas do desktop', () => {
	it('rótulo, aviso e erro existem, iguais, no `ArchivedTasksDrawer`', () => {
		const gaveta = readFileSync(new URL('../components/ArchivedTasksDrawer.svelte', import.meta.url), 'utf8');
		expect(gaveta).toContain(`title="${ROTULOS_DAS_ACOES_DA_TAREFA.desarquivar}"`);
		expect(gaveta).toContain(`'${AVISO_DE_DESARQUIVADA}'`);
		expect(gaveta).toContain(`'${ERRO_AO_DESARQUIVAR}'`);
	});
});
