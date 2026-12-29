import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ApiClientError } from '$lib/api/client';
import type { HistoryEntry } from '$lib/types/history';
import {
	EVENTOS_POR_VEZ,
	FILTROS_SEM_ESCOLHA,
	agruparEventosPorDia,
	autorDoEvento,
	erroDoHistorico,
	categoriaDoEvento,
	descricaoDoEvento,
	eventoNoPeriodo,
	eventoTemOTermo,
	filtrarEventos,
	horaDoEvento,
	proximoLimiteDeEventos,
	rotuloDaPilulaDePeriodo,
	rotuloDaPilulaDeTipo,
	rotuloDoDia,
	rotuloDoEvento,
	temFiltroNoHistorico,
	textoDaContagemDeEventos,
	voltaPeloHistorico
} from './historicoMobile';

/** Data no fuso do processo (as regras usam o fuso do aparelho, como o desktop). */
function local(ano: number, mes: number, dia: number, hora = 12, minuto = 0): Date {
	return new Date(ano, mes - 1, dia, hora, minuto);
}

/** Evento de histórico com o mínimo; o resto vem por `extra`. */
function evento(extra: Partial<HistoryEntry> = {}): HistoryEntry {
	return {
		id: 1,
		project_id: 7,
		action_type: 'edit_etapa_inline',
		action_description: 'Alterou data de fim da etapa "Contratação"',
		old_value: '08/07/2026',
		new_value: '28/07/2026',
		timestamp: local(2026, 12, 6, 10, 5).toISOString(),
		user: { id: 3, name: 'Beatriz Gomes', username: 'bia' },
		...extra
	};
}

const AGORA = local(2026, 12, 6, 15, 0);

const edicao = (action_description: string, action_type = 'edit'): HistoryEntry =>
	evento({ action_type, action_description, old_value: null, new_value: null });

describe('prioridade na descrição', () => {
	it.each([
		[
			'Editou o projeto (inline): alterou prioridade de "media" para "alta"',
			'Editou o projeto (inline): alterou prioridade de "Média" para "Alta"'
		],
		[
			'Editou o projeto: alterou status de "Suspenso" para "Vigente", prioridade de "baixa" para "urgente", órgão de "vazio" para "CGE"',
			'Editou o projeto: alterou status de "Suspenso" para "Vigente", prioridade de "Baixa" para "Urgente", órgão de "vazio" para "CGE"'
		],
		// Título com o nome de uma prioridade: só o trecho da prioridade muda.
		[
			'Editou o projeto (inline): alterou título de "alta" para "media", prioridade de "None" para "media"',
			'Editou o projeto (inline): alterou título de "alta" para "media", prioridade de "None" para "Média"'
		]
	])('%s', (gravada, naTela) => {
		expect(descricaoDoEvento(edicao(gravada))).toBe(naTela);
	});

	it.each([
		['edit', 'Editou o projeto (inline): alterou título de "prioridade de "media" para "alta"" para "Obra"'],
		['edit', 'Editou o projeto (inline): alterou título de "A" para "B, prioridade de "media" para "alta""'],
		[
			'edit',
			'Editou o projeto (inline): alterou título de "Rever prioridade de "media" para "alta", fase de "teste"" para "Obra"'
		],
		['delete_etapa', 'Excluiu a etapa "Rever prioridade de "media" para "alta""'],
		['edit_etapa_comentario', 'Editou o projeto: alterou prioridade de "media" para "alta"']
	])('texto escrito por alguém fica como está (%s)', (tipo, gravada) => {
		expect(descricaoDoEvento(edicao(gravada, tipo))).toBe(gravada);
	});

	it('a busca acha pelo nome da tela e pelo valor gravado', () => {
		const troca = edicao('Editou o projeto (inline): alterou prioridade de "media" para "alta"');
		expect(['Média', 'média', 'media', 'Alta'].map((termo) => eventoTemOTermo(troca, termo))).toEqual([
			true,
			true,
			true,
			true
		]);
		expect(eventoTemOTermo(troca, 'urgente')).toBe(false);
	});

	it('o celular e o drawer do desktop mostram a descrição tratada', () => {
		const fonte = (caminho: string): string =>
			readFileSync(new URL(`../components/${caminho}`, import.meta.url), 'utf8');
		expect(fonte('historico-mobile/HistoricoEventoMobile.svelte')).toContain('{descricaoDoEvento(evento)}');
		expect(fonte('ProjectHistoryDrawer.svelte')).toContain('{descricaoDoEvento(entry)}');
		expect(fonte('ProjectHistoryDrawer.svelte')).toContain('eventoTemOTermo(entry, searchTerm)');
	});
});

describe('rótulos e categorias do evento', () => {
	it.each([
		['create', 'project', 'Criação de projeto'],
		['finalize', 'project', 'Conclusão de projeto'],
		['edit_observacao', 'project', 'Edição de observação'],
		['add_documento', 'project', 'Novo documento'],
		['delete_documento', 'project', 'Exclusão de documento'],
		['restore_documento', 'project', 'Restauração de documento'],
		['edit_etapa_inline', 'stage', 'Edição rápida de etapa'],
		['toggle_done', 'stage', 'Mudança de conclusão da etapa'],
		['relacionar_projeto', 'system', 'Evento de sistema'],
		['toString', 'system', 'Evento de sistema']
	])('%s → %s / %s', (tipo, categoria, rotulo) => {
		expect(categoriaDoEvento(tipo)).toBe(categoria);
		expect(rotuloDoEvento(tipo)).toBe(rotulo);
	});

	it('autor sem usuário é "Sistema"', () => {
		expect(autorDoEvento(evento())).toBe('Beatriz Gomes');
		expect(autorDoEvento(evento({ user: null }))).toBe('Sistema');
	});
});

describe('filtros do histórico', () => {
	it('período: dentro, fora e sem data', () => {
		expect(eventoNoPeriodo(local(2026, 12, 1).toISOString(), '7d', AGORA)).toBe(true);
		expect(eventoNoPeriodo(local(2026, 11, 20).toISOString(), '7d', AGORA)).toBe(false);
		expect(eventoNoPeriodo(local(2026, 11, 20).toISOString(), '30d', AGORA)).toBe(true);
		expect(eventoNoPeriodo(null, '7d', AGORA)).toBe(true);
		expect(eventoNoPeriodo('lixo', '90d', AGORA)).toBe(true);
		expect(eventoNoPeriodo(local(2020, 1, 1).toISOString(), 'all', AGORA)).toBe(true);
	});

	it('busca procura na descrição, no autor e nos valores, sem caixa', () => {
		expect(eventoTemOTermo(evento(), 'CONTRATAÇÃO')).toBe(true);
		expect(eventoTemOTermo(evento(), 'beatriz')).toBe(true);
		expect(eventoTemOTermo(evento(), '28/07')).toBe(true);
		expect(eventoTemOTermo(evento({ user: null }), 'sistema')).toBe(true);
		expect(eventoTemOTermo(evento(), 'subcom')).toBe(false);
		expect(eventoTemOTermo(evento(), '   ')).toBe(true);
	});

	it('combina tipo, busca e período mantendo a ordem', () => {
		const lista = [
			evento({ id: 1 }),
			evento({ id: 2, action_type: 'create', action_description: 'Criou o projeto "X"' }),
			evento({ id: 3, timestamp: local(2026, 10, 1).toISOString() })
		];
		const ids = (filtros: Parameters<typeof filtrarEventos>[1]) => filtrarEventos(lista, filtros, AGORA).map((e) => e.id);
		expect(ids(FILTROS_SEM_ESCOLHA)).toEqual([1, 2, 3]);
		expect(ids({ ...FILTROS_SEM_ESCOLHA, tipo: 'stage' })).toEqual([1, 3]);
		expect(ids({ ...FILTROS_SEM_ESCOLHA, tipo: 'stage', periodo: '30d' })).toEqual([1]);
		expect(ids({ ...FILTROS_SEM_ESCOLHA, busca: 'criou' })).toEqual([2]);
	});

	it('sabe quando há filtro escolhido', () => {
		expect(temFiltroNoHistorico(FILTROS_SEM_ESCOLHA)).toBe(false);
		expect(temFiltroNoHistorico({ ...FILTROS_SEM_ESCOLHA, busca: '  ' })).toBe(false);
		expect(temFiltroNoHistorico({ ...FILTROS_SEM_ESCOLHA, busca: 'a' })).toBe(true);
		expect(temFiltroNoHistorico({ ...FILTROS_SEM_ESCOLHA, periodo: '7d' })).toBe(true);
	});

	it('pílulas: nome do filtro sem escolha, a opção com escolha', () => {
		expect(rotuloDaPilulaDeTipo('all')).toBe('Tipo de evento');
		expect(rotuloDaPilulaDeTipo('stage')).toBe('Etapas');
		expect(rotuloDaPilulaDePeriodo('all')).toBe('Período');
		expect(rotuloDaPilulaDePeriodo('30d')).toBe('30 dias');
	});
});

describe('agrupamento por dia', () => {
	it('Hoje, Ontem, data e "Sem data"', () => {
		expect(rotuloDoDia(local(2026, 12, 6, 0, 5).toISOString(), AGORA)).toBe('Hoje');
		expect(rotuloDoDia(local(2026, 12, 5, 23, 50).toISOString(), AGORA)).toBe('Ontem');
		expect(rotuloDoDia(local(2026, 11, 16).toISOString(), AGORA)).toBe('16/11/2026');
		expect(rotuloDoDia(null, AGORA)).toBe('Sem data');
	});

	it('junta só os seguidos do mesmo dia, com chave única', () => {
		const grupos = agruparEventosPorDia(
			[
				evento({ id: 1 }),
				evento({ id: 2 }),
				evento({ id: 3, timestamp: local(2026, 12, 5).toISOString() }),
				evento({ id: 4, timestamp: null }),
				evento({ id: 5, timestamp: local(2026, 11, 16).toISOString() }),
				evento({ id: 6, timestamp: null })
			],
			AGORA
		);
		expect(grupos.map((g) => [g.rotulo, g.eventos.map((e) => e.id)])).toEqual([
			['Hoje', [1, 2]],
			['Ontem', [3]],
			['Sem data', [4]],
			['16/11/2026', [5]],
			['Sem data', [6]]
		]);
		expect(new Set(grupos.map((g) => g.chave)).size).toBe(grupos.length);
	});
});

describe('textos e lista', () => {
	it('hora e contagem', () => {
		expect(horaDoEvento(local(2026, 12, 6, 9, 5).toISOString())).toBe('09:05');
		expect(horaDoEvento(null)).toBe('');
		expect(textoDaContagemDeEventos(1)).toBe('1 evento');
		expect(textoDaContagemDeEventos(0)).toBe('0 eventos');
		expect(textoDaContagemDeEventos(207)).toBe('207 eventos');
	});

	it('a lista cresce de EVENTOS_POR_VEZ em EVENTOS_POR_VEZ até o total', () => {
		expect(proximoLimiteDeEventos(EVENTOS_POR_VEZ, 100)).toBe(EVENTOS_POR_VEZ * 2);
		expect(proximoLimiteDeEventos(EVENTOS_POR_VEZ * 2, 100)).toBe(100);
		expect(proximoLimiteDeEventos(EVENTOS_POR_VEZ, 10)).toBe(EVENTOS_POR_VEZ);
	});
});

describe('voltaPeloHistorico', () => {
	it('usa o histórico só quando veio do detalhe do mesmo projeto', () => {
		expect(voltaPeloHistorico('/projetos/7', 'link', 7, '')).toBe(true);
		expect(voltaPeloHistorico('/app/projetos/7', 'goto', 7, '/app')).toBe(true);
		expect(voltaPeloHistorico('/projetos/8', 'link', 7, '')).toBe(false);
		expect(voltaPeloHistorico('/dashboard', 'link', 7, '')).toBe(false);
		expect(voltaPeloHistorico(null, 'enter', 7, '')).toBe(false);
		expect(voltaPeloHistorico('/projetos/7', 'enter', 7, '')).toBe(false);
	});
});

describe('erroDoHistorico', () => {
	it('404 não oferece tentar de novo; falha genérica oferece', () => {
		expect(erroDoHistorico(new ApiClientError('not_found', 'Recurso não encontrado.', 404))).toEqual({
			mensagem: 'Este projeto não existe ou você não tem acesso.',
			podeTentar: false
		});
		expect(erroDoHistorico(new ApiClientError('server', 'Erro interno do servidor. Tente novamente.', 500))).toEqual({
			mensagem: 'Erro interno do servidor. Tente novamente.',
			podeTentar: true
		});
		expect(erroDoHistorico('???')).toEqual({ mensagem: 'Falha ao carregar o histórico do projeto.', podeTentar: true });
	});
});
