import { describe, expect, it } from 'vitest';
import {
	MENSAGEM_SO_O_CRIADOR_FINALIZA,
	alturaDoPassoNoRodape,
	alternarEscolha,
	alternarPessoa,
	contextoDaTarefa,
	dataDoArquivamento,
	erroDeTamanhoDoAnexo,
	filtrarPessoas,
	linhaDeSituacao,
	opcoesDeSituacao,
	podeEnviarComentario,
	prioridadeEmDestaque,
	proximoPassoDaTarefa,
	resumoDosResponsaveis,
	rotuloDosResponsaveis,
	separarPorConclusao,
	tarefasDoProjeto
} from './tarefaMobile';
import type { TaskCard, TaskHubData, TaskHubGroup } from '$lib/types/tasks';

class TarefaFalsa implements TaskCard {
	descricao = 'Tarefa';
	responsavel = null;
	prioridade: string | null = null;
	tipo_pedido = null;
	ordem = null;
	project_id: number | null = 114;
	etapa_id = null;
	created_by_id = null;
	created_at = null;
	is_archived = false;
	archived_at = null;
	assignees = [];
	etapa_titulo = null;
	etapa_display_id = null;
	is_first_of_stage = false;
	comments_count = 0;
	anexos_count = 0;
	constructor(
		public id: number,
		public status: string
	) {}
}

function grupo(projectId: number | null, tasks: TaskCard[]): TaskHubGroup {
	return {
		key: String(projectId),
		project_id: projectId,
		project_value: String(projectId ?? ''),
		project_titulo: 'Projeto',
		project_orgao_sigla: null,
		tasks
	};
}

function hub(groups: TaskHubGroup[]): TaskHubData {
	return {
		groups,
		project_options: [],
		filters: {
			project: '',
			prioridade: '',
			tipo: '',
			status: '',
			responsavel: '',
			search: '',
			selected_orgao: null
		},
		include_archived: false,
		total_items: 0,
		pagination: { page: 1, per_page: 10, total_pages: 1, total_groups: groups.length },
		orgaos_options: []
	};
}

describe('proximoPassoDaTarefa', () => {
	it('não iniciada → Iniciar (Em andamento), mesmo para quem finaliza', () => {
		expect(proximoPassoDaTarefa('nao_iniciada', false)).toEqual({
			rotulo: 'Iniciar',
			destino: 'em_andamento'
		});
		expect(proximoPassoDaTarefa('nao_iniciada', true)?.destino).toBe('em_andamento');
	});

	it('em andamento → Pedir validação para quem não pode finalizar', () => {
		expect(proximoPassoDaTarefa('em_andamento', false)).toEqual({
			rotulo: 'Pedir validação',
			destino: 'para_validacao'
		});
	});

	it('em andamento → Finalizar para quem pode finalizar', () => {
		expect(proximoPassoDaTarefa('em_andamento', true)).toEqual({
			rotulo: 'Finalizar',
			destino: 'finalizada'
		});
	});

	it('para ajustes volta para validação (ou finaliza, se puder)', () => {
		expect(proximoPassoDaTarefa('para_ajustes', false)?.destino).toBe('para_validacao');
		expect(proximoPassoDaTarefa('para_ajustes', true)?.destino).toBe('finalizada');
	});

	it('para validação: só quem pode finalizar tem próximo passo', () => {
		expect(proximoPassoDaTarefa('para_validacao', true)?.destino).toBe('finalizada');
		expect(proximoPassoDaTarefa('para_validacao', false)).toBeNull();
	});

	it('finalizada não tem próximo passo', () => {
		expect(proximoPassoDaTarefa('finalizada', true)).toBeNull();
	});

	it('status legado desconhecido conta como não iniciada', () => {
		expect(proximoPassoDaTarefa('xyz', false)?.rotulo).toBe('Iniciar');
	});
});

describe('opcoesDeSituacao', () => {
	it('lista as 5 situações na ordem do sistema com a atual marcada', () => {
		const opcoes = opcoesDeSituacao('em_andamento', false);
		expect(opcoes.map((o) => o.rotulo)).toEqual([
			'Não iniciada',
			'Em andamento',
			'Para validação',
			'Para ajustes',
			'Finalizada'
		]);
		expect(opcoes.filter((o) => o.marcada).map((o) => o.valor)).toEqual(['em_andamento']);
	});

	it('bloqueia só Finalizada para quem não pode finalizar', () => {
		const bloqueadas = opcoesDeSituacao('em_andamento', false).filter((o) => o.bloqueada);
		expect(bloqueadas.map((o) => o.valor)).toEqual(['finalizada']);
	});

	it('nada bloqueado para quem pode finalizar', () => {
		expect(opcoesDeSituacao('em_andamento', true).some((o) => o.bloqueada)).toBe(false);
	});

	it('tarefa já finalizada não fica bloqueada (mesma regra do backend)', () => {
		expect(opcoesDeSituacao('finalizada', false).some((o) => o.bloqueada)).toBe(false);
	});

	it('mensagem igual à FINALIZE_DENIED_MESSAGE do backend', () => {
		expect(MENSAGEM_SO_O_CRIADOR_FINALIZA).toBe(
			'Apenas o criador da tarefa pode movê-la para Finalizada.'
		);
	});
});

describe('tarefasDoProjeto', () => {
	it('junta as tarefas do grupo do projeto e ignora os outros', () => {
		const dados = hub([
			grupo(114, [new TarefaFalsa(1, 'em_andamento'), new TarefaFalsa(2, 'finalizada')]),
			grupo(7, [new TarefaFalsa(3, 'nao_iniciada')])
		]);
		expect(tarefasDoProjeto(dados, 114).map((t) => t.id)).toEqual([1, 2]);
	});

	it('sem dados devolve lista vazia', () => {
		expect(tarefasDoProjeto(null, 114)).toEqual([]);
	});
});

describe('separarPorConclusao', () => {
	it('finalizadas são concluídas; o resto é aberto, na ordem recebida', () => {
		const lista = [
			new TarefaFalsa(1, 'finalizada'),
			new TarefaFalsa(2, 'para_validacao'),
			new TarefaFalsa(3, 'nao_iniciada')
		];
		const { abertas, concluidas } = separarPorConclusao(lista);
		expect(abertas.map((t) => t.id)).toEqual([2, 3]);
		expect(concluidas.map((t) => t.id)).toEqual([1]);
	});
});

describe('prioridade e linha de situação', () => {
	it('Alta e Urgente ficam em destaque; Média e Baixa não', () => {
		expect(prioridadeEmDestaque('alta')).toBe(true);
		expect(prioridadeEmDestaque('urgente')).toBe(true);
		expect(prioridadeEmDestaque('media')).toBe(false);
		expect(prioridadeEmDestaque(null)).toBe(false);
	});

	it('monta "Em andamento · Alta"', () => {
		expect(linhaDeSituacao('em_andamento', 'alta')).toEqual({
			situacao: 'Em andamento',
			prioridade: 'Alta',
			prioridadeEmDestaque: true
		});
	});

	it('sem prioridade mostra só a situação', () => {
		expect(linhaDeSituacao('nao_iniciada', null).prioridade).toBeNull();
	});
});

describe('responsáveis', () => {
	const ana = { id: 1, name: 'Ana Sá', initials: 'AS', subtitle: 'GERII' };
	const bia = { id: 2, name: 'Beatriz Gomes', initials: 'BG', subtitle: '@bia' };
	const caio = { id: 3, name: 'Caio Lúcio', initials: 'CL' };

	it('um avatar e quantos sobram', () => {
		expect(resumoDosResponsaveis([ana, bia, caio])).toEqual({ primeiro: ana, extras: 2 });
		expect(resumoDosResponsaveis([ana])).toEqual({ primeiro: ana, extras: 0 });
		expect(resumoDosResponsaveis([])).toEqual({ primeiro: null, extras: 0 });
	});

	it('rótulo no singular até um', () => {
		expect(rotuloDosResponsaveis(0)).toBe('Responsável');
		expect(rotuloDosResponsaveis(1)).toBe('Responsável');
		expect(rotuloDosResponsaveis(2)).toBe('Responsáveis');
	});

	it('busca por nome ou linha secundária, sem acento', () => {
		expect(filtrarPessoas([ana, bia, caio], 'lucio').map((p) => p.id)).toEqual([3]);
		expect(filtrarPessoas([ana, bia, caio], 'gerii').map((p) => p.id)).toEqual([1]);
		expect(filtrarPessoas([ana, bia, caio], '  ').length).toBe(3);
	});

	it('alterna a pessoa preservando a ordem de escolha', () => {
		expect(alternarPessoa([2], 1)).toEqual([2, 1]);
		expect(alternarPessoa([2, 1], 2)).toEqual([1]);
	});
});

describe('formulário e comentário', () => {
	it('enviar comentário só com texto e fora de envio', () => {
		expect(podeEnviarComentario('  ', false)).toBe(false);
		expect(podeEnviarComentario('ok', false)).toBe(true);
		expect(podeEnviarComentario('ok', true)).toBe(false);
	});

	it('chip de escolha única desmarca ao tocar de novo', () => {
		expect(alternarEscolha(null, 'alta')).toBe('alta');
		expect(alternarEscolha('alta', 'baixa')).toBe('baixa');
		expect(alternarEscolha('alta', 'alta')).toBeNull();
	});

	it('anexo acima de 10 MB tem mensagem; dentro do limite não', () => {
		expect(erroDeTamanhoDoAnexo(10 * 1024 * 1024)).toBeNull();
		expect(erroDeTamanhoDoAnexo(12.5 * 1024 * 1024)).toBe('O arquivo tem 12,5 MB; o limite é 10 MB.');
	});
});

describe('rodapé do detalhe da tarefa', () => {
	it('com próximo passo, reserva o botão (50) e a folga (12)', () => {
		expect(alturaDoPassoNoRodape(true)).toBe(62);
	});

	it('sem próximo passo, nada fixo embaixo', () => {
		expect(alturaDoPassoNoRodape(false)).toBe(0);
	});
});

describe('contexto da folha de comentário', () => {
	it('junta as linhas da descrição numa só', () => {
		expect(contextoDaTarefa('Revisar edital\n\n  com o   jurídico ')).toBe(
			'Revisar edital com o jurídico'
		);
	});

	it('descrição vazia vira texto vazio', () => {
		expect(contextoDaTarefa('  \n ')).toBe('');
	});
});

describe('dataDoArquivamento', () => {
	it('arquivada: a data, no formato de "Criada em"', () => {
		expect(dataDoArquivamento({ is_archived: true, archived_at: '2026-12-11T15:00:00Z' })).toBe('11/12/2026');
	});

	it('não arquivada: sem a célula, mesmo com data antiga gravada', () => {
		expect(dataDoArquivamento({ is_archived: false, archived_at: '2026-12-11T15:00:00Z' })).toBeNull();
	});

	it('arquivada sem data gravada continua indicada', () => {
		expect(dataDoArquivamento({ is_archived: true, archived_at: null })).toBe('—');
	});
});
