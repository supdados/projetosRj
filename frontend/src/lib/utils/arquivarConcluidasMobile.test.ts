import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ApiClientError } from '$lib/api/client';
import type { ArchiveCandidate } from '$lib/types/tasks';
import {
	AVISO_SEM_CANDIDATAS,
	ERRO_AO_ARQUIVAR,
	ERRO_AO_CONSULTAR,
	ROTULO_DA_ENTRADA,
	acaoDeArquivar,
	alternarDesmarcada,
	desmarcadasAoAlternarTodas,
	escopoDaPagina,
	escopoDoProjeto,
	idsParaArquivar,
	mensagemDaApi,
	mostraProjetoNaRevisao,
	projetoDaCandidata,
	resumoDaSelecao,
	rotuloDeArquivar,
	rotuloDeRevisar,
	rotuloDeTodas,
	selecionadasDaRevisao,
	tituloDoArquivamento
} from './arquivarConcluidasMobile';

function candidata(id: number, projeto: string | null = 'Obra'): ArchiveCandidate {
	return { id, descricao: `Tarefa ${id}`, project_titulo: projeto, assignees: [] };
}

function fonteDoDesktop(caminho: string): string {
	return readFileSync(new URL(caminho, import.meta.url), 'utf8');
}

describe('entrada junto das finalizadas', () => {
	it('"Arquivar concluídas" abre a revisão e fica apagada durante a consulta', () => {
		const abrir = (): void => undefined;
		expect(acaoDeArquivar({ consultando: false, onAcionar: abrir })).toEqual({
			rotulo: 'Arquivar concluídas',
			aoTocar: abrir,
			desativada: false,
			abreDialogo: true
		});
		expect(acaoDeArquivar({ consultando: true, onAcionar: abrir }).desativada).toBe(true);
	});
});

describe('o que vai para o lote', () => {
	it('só as finalizadas que ainda não foram arquivadas', () => {
		expect(
			idsParaArquivar([
				{ id: 1, status: 'finalizada', is_archived: false },
				{ id: 2, status: 'finalizada', is_archived: true },
				{ id: 3, status: 'em_andamento', is_archived: false },
				{ id: 4, status: 'finalizada' }
			])
		).toEqual([1, 4]);
	});

	it('página: a área do app e os IDs visíveis; sem área, sem `orgao`', () => {
		expect(escopoDaPagina(7, [3, 4])).toEqual({ orgao: '7', task_ids: [3, 4] });
		expect(escopoDaPagina(null, [3])).toEqual({ orgao: undefined, task_ids: [3] });
	});

	it('projeto e etapa: o projeto e os IDs visíveis, como o desktop', () => {
		expect(escopoDoProjeto(114, [9])).toEqual({ project: '114', task_ids: [9] });
	});

	it('o escopo não guarda a lista da tela (mudar a tela não mexe no lote)', () => {
		const ids = [1, 2];
		const escopo = escopoDoProjeto(5, ids);
		ids.push(3);
		expect(escopo.task_ids).toEqual([1, 2]);
	});
});

describe('seleção da revisão', () => {
	const todas = [candidata(1), candidata(2), candidata(3)];

	it('nasce tudo marcado e guarda só as desmarcadas', () => {
		expect(selecionadasDaRevisao(todas, []).map((c) => c.id)).toEqual([1, 2, 3]);
		expect(selecionadasDaRevisao(todas, [2]).map((c) => c.id)).toEqual([1, 3]);
	});

	it('tocar alterna uma tarefa', () => {
		expect(alternarDesmarcada([], 2)).toEqual([2]);
		expect(alternarDesmarcada([2, 3], 2)).toEqual([3]);
	});

	it('"Desmarcar todas" desmarca tudo; com alguma desmarcada, marca tudo de novo', () => {
		expect(desmarcadasAoAlternarTodas(todas, [])).toEqual([1, 2, 3]);
		expect(desmarcadasAoAlternarTodas(todas, [1])).toEqual([]);
	});

	it('mostra o projeto só quando o lote mistura projetos', () => {
		expect(mostraProjetoNaRevisao(todas)).toBe(false);
		expect(mostraProjetoNaRevisao([candidata(1, 'Obra'), candidata(2, 'Painel')])).toBe(true);
		expect(projetoDaCandidata(candidata(4, null))).toBe('Sem projeto');
	});
});

describe('textos do desktop', () => {
	it('título, barra e botões concordam com o número', () => {
		expect(tituloDoArquivamento(1)).toBe('Arquivar 1 tarefa concluída?');
		expect(tituloDoArquivamento(3)).toBe('Arquivar 3 tarefas concluídas?');
		expect(tituloDoArquivamento(0)).toBe('Arquivar 0 tarefas concluídas?');
		expect(resumoDaSelecao(2, 3)).toBe('2 de 3 selecionadas');
		expect(rotuloDeTodas(true)).toBe('Desmarcar todas');
		expect(rotuloDeTodas(false)).toBe('Selecionar todas');
		expect(rotuloDeRevisar(false)).toBe('Revisar');
		expect(rotuloDeRevisar(true)).toBe('Ocultar');
		expect(rotuloDeArquivar(false)).toBe('Arquivar');
		expect(rotuloDeArquivar(true)).toBe('Arquivando…');
	});

	it('erro: a mensagem do servidor; sem resposta dele, o texto da tela', () => {
		expect(mensagemDaApi(new ApiClientError('forbidden', 'Sem acesso.', 403), ERRO_AO_ARQUIVAR)).toBe(
			'Sem acesso.'
		);
		expect(mensagemDaApi(new TypeError('Load failed'), ERRO_AO_ARQUIVAR)).toBe('Erro ao arquivar tarefas.');
	});

	// Trava contra deriva: se o desktop mudar um texto, o celular precisa mudar junto.
	it('os textos existem, iguais, nos componentes do desktop', () => {
		const card = fonteDoDesktop('../components/ArchiveFinalizadasDialog.svelte');
		const lista = fonteDoDesktop('../../routes/(app)/tarefas/+page.svelte');
		const etapa = fonteDoDesktop('../components/StageTaskQuickAdd.svelte');
		expect(card).toContain("selecionadas.length === 1 ? 'concluída' : 'concluídas'");
		expect(card).toContain('{selecionadas.length} de {candidatas.length} selecionadas');
		expect(card).toContain("todasMarcadas ? 'Desmarcar todas' : 'Selecionar todas'");
		expect(card).toContain("aberto ? 'Ocultar' : 'Revisar'");
		expect(card).toContain("busy ? 'Arquivando…' : 'Arquivar'");
		expect(card).toContain(`'${ERRO_AO_ARQUIVAR}'`);
		expect(card).toContain("task.project_titulo ?? 'Sem projeto'");
		expect(lista).toContain(`'${AVISO_SEM_CANDIDATAS.pagina.titulo}'`);
		expect(lista).toContain(`'${AVISO_SEM_CANDIDATAS.projeto.titulo}'`);
		expect(lista).toContain(`'${ERRO_AO_CONSULTAR}'`);
		expect(etapa).toContain(`'${AVISO_SEM_CANDIDATAS.etapa.titulo}'`);
		expect(etapa).toContain(`'${AVISO_SEM_CANDIDATAS.etapa.descricao}'`);
		expect(etapa).toContain(ROTULO_DA_ENTRADA);
	});
});
