/**
 * Das diferenças do espelho para as chamadas da API, na ordem em que o servidor as aceita: reabrir antes de editar,
 * criar antes de preencher, finalizar as tarefas antes de concluir a etapa, concluir o projeto por último.
 *
 * Cada operação só olha o servidor na hora de sair: valor de lista é juntado com o que está lá naquele momento.
 */
import type { EtapaDetail, EtapaResponsavelArea, ProjectDetailData } from '$lib/types/projectDetail';
import type { TaskFieldEdits } from '$lib/types/taskDrawer';
import { prioridadeDe, situacaoDe, statusDe, tipoDaTarefaDe } from './codigos';
import { planoDeDatas, type Periodo } from './diasUteis';
import type { Gente } from './gente';
import { juntarOrdem, juntarValores } from './juntar';
import { operacoesDoProjeto } from './operacoesDoProjeto';
import type { EtapaEspelhada, Mudanca, TarefaEspelhada } from './tabelas';
import type { CartaoDeTarefa, ObjetivoDaEegd, PonteDoProjeto } from './tipos';

export interface Contexto {
	ponte: PonteDoProjeto;
	/** O projeto como está agora; fora da tela, o último que ela teve. */
	detalhe(): ProjectDetailData;
	gente: Gente;
	eegd: readonly ObjetivoDaEegd[];
	/** `id('e900000001')` → 57, depois que o servidor respondeu à criação. */
	id(ref: string): number;
	/** O item provisório ganhou o id de verdade. */
	nasceu(ref: string, id: number): void;
	tarefa(ref: string): CartaoDeTarefa | undefined;
}

export interface Operacao {
	mudancas: Mudanca[];
	fazer(c: Contexto): Promise<void>;
}

const etapaAgora = (c: Contexto, id: number): EtapaDetail | undefined => c.detalhe().etapas.find((e) => e.id === id);

const nasceuEm = (m: Mudanca): boolean => !m.campo && !m.antes;
const sumiuEm = (m: Mudanca): boolean => !m.campo && !m.depois;

/** Agrupa pelo item, na ordem em que apareceram. */
function porItem(mudancas: readonly Mudanca[]): Map<string, Mudanca[]> {
	const r = new Map<string, Mudanca[]>();
	for (const m of mudancas) r.set(m.id, [...(r.get(m.id) ?? []), m]);
	return r;
}
const campo = (l: readonly Mudanca[], nome: string): Mudanca | undefined => l.find((m) => m.campo === nome);

/* ---- Etapas ---- */

export function areasDe(rotulos: readonly string[], gente: Gente): EtapaResponsavelArea[] {
	return rotulos.flatMap((label) => {
		const area_id = gente.idDaArea(label);
		return area_id === undefined ? [] : [{ area_id, label }];
	});
}

function criarEtapa(m: Mudanca): Operacao {
	return {
		mudancas: [m],
		async fazer(c) {
			const e = m.depois as EtapaEspelhada;
			const id = await c.ponte.gravar.criarEtapa({
				descricao: e.nome,
				data_inicio: e.inicio,
				data_fim: e.fim,
				responsaveis: areasDe(e.responsaveis, c.gente),
				comentarios: e.comentario || null,
				iniciada: e.status !== 'Não iniciada',
				done: e.status === 'Concluída'
			});
			c.nasceu(m.id, id);
		}
	};
}

const excluirEtapa = (m: Mudanca): Operacao => ({
	mudancas: [m],
	fazer: (c) => c.ponte.gravar.excluirEtapa(c.id(m.id))
});

const situacao = (m: Mudanca): Operacao => ({
	mudancas: [m],
	async fazer(c) {
		const id = c.id(m.id);
		const agora = etapaAgora(c, id);
		if (agora && situacaoDe(agora) === m.depois) return;
		await c.ponte.gravar.situacaoDaEtapa(id, m.depois as EtapaEspelhada['status']);
	}
});

async function gravarDatas(c: Contexto, id: number, de: Periodo, para: Periodo): Promise<void> {
	const plano = planoDeDatas(de, para);
	if (!plano) return c.ponte.gravar.datasExatas(id, { data_inicio: para.inicio, data_fim: para.fim });
	for (const { campo: qual, valor } of plano) await c.ponte.gravar.campoDaEtapa(id, qual, valor);
}

function datas(mudancas: Mudanca[]): Operacao {
	return {
		mudancas,
		async fazer(c) {
			const id = c.id(mudancas[0].id);
			const etapa = etapaAgora(c, id);
			const agora: Periodo = { inicio: etapa?.data_inicio ?? null, fim: etapa?.data_fim ?? null };
			/* A data que ele não mudou fica como está no servidor, mesmo que o início a levasse junto. */
			const para = { ...agora, ...Object.fromEntries(mudancas.map((m) => [m.campo, m.depois])) } as Periodo;
			await gravarDatas(c, id, agora, para);
		}
	};
}

function areas(m: Mudanca): Operacao {
	return {
		mudancas: [m],
		async fazer(c) {
			const id = c.id(m.id);
			const [antes, depois] = [m.antes, m.depois] as string[][];
			const agora = etapaAgora(c, id)?.responsaveis.map((r) => c.gente.area(r.area_id, r.label)) ?? antes;
			await c.ponte.gravar.areasDaEtapa(id, areasDe(juntarValores(antes, depois, agora), c.gente));
		}
	};
}

function camposDaEtapa(l: Mudanca[]): Operacao[] {
	const texto = (nome: string, fazer: (c: Contexto, id: number, valor: string) => Promise<void>): Operacao[] => {
		const m = campo(l, nome);
		return m ? [{ mudancas: [m], fazer: (c) => fazer(c, c.id(m.id), String(m.depois ?? '')) }] : [];
	};
	const comData = l.filter((m) => m.campo === 'inicio' || m.campo === 'fim');
	const responsaveis = campo(l, 'responsaveis');
	return [
		...texto('nome', (c, id, v) => c.ponte.gravar.campoDaEtapa(id, 'descricao', v)),
		...(comData.length ? [datas(comData)] : []),
		...(responsaveis ? [areas(responsaveis)] : []),
		...texto('comentario', (c, id, v) => c.ponte.gravar.comentarioDaEtapa(id, v))
	];
}

/** A ordem é do projeto; criar no fim e excluir já a deixam certa, e aí não há chamada. */
export function ordem(m: Mudanca): Operacao {
	return {
		mudancas: [m],
		async fazer(c) {
			const agora = c.detalhe().etapas.map((e) => `e${e.id}`);
			const reais = (l: unknown): string[] => (l as string[]).map((ref) => `e${c.id(ref)}`);
			const nova = juntarOrdem(reais(m.antes), reais(m.depois), agora, (id) => agora.includes(id));
			if (nova.join() !== agora.join()) await c.ponte.gravar.ordemDasEtapas(nova.map((id) => Number(id.slice(1))));
		}
	};
}

/* ---- Tarefas ---- */

export const pessoasDe = (rotulos: readonly string[], gente: Gente): number[] =>
	rotulos.flatMap((r) => gente.idDaPessoa(r) ?? []);

function criarTarefa(m: Mudanca, etapa: string): Operacao {
	return {
		mudancas: [m],
		async fazer(c) {
			const t = m.depois as TarefaEspelhada;
			const id = await c.ponte.gravar.criarTarefa({
				project_id: c.ponte.projetoId,
				etapa_id: c.id(etapa),
				descricao: t.titulo,
				status: statusDe(t.status),
				prioridade: prioridadeDe(t.prioridade),
				tipo_pedido: tipoDaTarefaDe(t.tipo),
				assignee_ids: pessoasDe(t.responsaveis, c.gente)
			});
			c.nasceu(m.id, id);
		}
	};
}

const excluirTarefa = (m: Mudanca): Operacao => ({
	mudancas: [m],
	fazer: (c) => c.ponte.gravar.excluirTarefa(c.id(m.id))
});
const moverTarefa = (tarefa: string, etapa: string, mudancas: Mudanca[]): Operacao => ({
	mudancas,
	fazer: (c) => c.ponte.gravar.moverTarefa(c.id(tarefa), c.id(etapa))
});

function pessoas(m: Mudanca): Operacao {
	return {
		mudancas: [m],
		async fazer(c) {
			const [antes, depois] = [m.antes, m.depois] as string[][];
			const agora = c.tarefa(m.id)?.assignees.map((a) => c.gente.pessoa(a.id, a.name)) ?? antes;
			const nomes = juntarValores(antes, depois, agora);
			await c.ponte.gravar.pessoasDaTarefa(c.id(m.id), pessoasDe(nomes, c.gente));
		}
	};
}

/** Nome, prioridade e tipo cabem num pedido só; situação e pessoas têm a rota delas. */
function camposDaTarefa(l: Mudanca[]): Operacao[] {
	const juntos = l.filter((m) => ['titulo', 'prioridade', 'tipo'].includes(m.campo ?? ''));
	const [status, gente] = [campo(l, 'status'), campo(l, 'responsaveis')];
	const campos = (): TaskFieldEdits => {
		const r: TaskFieldEdits = {};
		for (const { campo: k, depois } of juntos) {
			if (k === 'titulo') r.descricao = String(depois);
			else if (k === 'prioridade') r.prioridade = prioridadeDe(depois as string | null);
			else r.tipo_pedido = tipoDaTarefaDe(depois as string | null);
		}
		return r;
	};
	return [
		...(juntos.length ? [{ mudancas: juntos, fazer: (c: Contexto) => c.ponte.gravar.camposDaTarefa(c.id(l[0].id), campos()) }] : []),
		...(gente ? [pessoas(gente)] : []),
		...(status
			? [{ mudancas: [status], fazer: (c: Contexto) => c.ponte.gravar.statusDaTarefa(c.id(status.id), statusDe(String(status.depois))) }]
			: [])
	];
}

/** Em que etapa cada tarefa entrou, pelas listas que mudaram e pelas etapas que nasceram com tarefas. */
function chegadas(etapas: readonly Mudanca[]): Map<string, { etapa: string; mudanca: Mudanca }> {
	const r = new Map<string, { etapa: string; mudanca: Mudanca }>();
	for (const m of etapas) {
		const depois = m.campo === 'tarefas' ? (m.depois as string[]) : nasceuEm(m) ? (m.depois as EtapaEspelhada).tarefas : [];
		const antes = m.campo === 'tarefas' ? (m.antes as string[]) : [];
		for (const t of depois) if (!antes.includes(t)) r.set(t, { etapa: m.id, mudanca: m });
	}
	return r;
}

function operacoesDasTarefas(tarefas: readonly Mudanca[], etapas: readonly Mudanca[]): { mudam: Operacao[]; saem: Operacao[] } {
	const entrou = chegadas(etapas);
	const novas = tarefas.filter(nasceuEm);
	const criam = novas.flatMap((m) => {
		const onde = entrou.get(m.id);
		return onde ? [criarTarefa(m, onde.etapa)] : [];
	});
	const movem = [...entrou]
		.filter(([t]) => !novas.some((m) => m.id === t))
		.map(([t, { etapa }]) => moverTarefa(t, etapa, etapas.filter((m) => m.campo === 'tarefas' && envolve(m, t))));
	const campos = [...porItem(tarefas.filter((m) => m.campo)).values()].flatMap(camposDaTarefa);
	return { mudam: [...criam, ...campos, ...movem], saem: tarefas.filter(sumiuEm).map(excluirTarefa) };
}
const envolve = (m: Mudanca, tarefa: string): boolean =>
	[m.antes, m.depois].some((l) => (l as string[]).includes(tarefa));

/* ---- Tudo ---- */

/** `traduzir(gravando(...))` → as operações, na ordem. Lista que só acompanha outra mudança não vira chamada. */
export function traduzir(mudancas: readonly Mudanca[]): Operacao[] {
	const de = (t: Mudanca['t']): Mudanca[] => mudancas.filter((m) => m.t === t);
	const [etapas, projetos] = [de('etapas'), de('projetos')];
	const status = etapas.filter((m) => m.campo === 'status');
	const tarefas = operacoesDasTarefas(de('tarefas'), etapas);
	const lista = projetos.find((m) => m.campo === 'etapas');
	const projeto = operacoesDoProjeto(projetos);
	return [
		...projeto.reabre,
		...status.filter((m) => m.antes === 'Concluída').map(situacao),
		...etapas.filter(nasceuEm).map(criarEtapa),
		...[...porItem(etapas.filter((m) => m.campo)).values()].flatMap(camposDaEtapa),
		...tarefas.mudam,
		...tarefas.saem,
		...status.filter((m) => m.antes !== 'Concluída').map(situacao),
		...etapas.filter(sumiuEm).map(excluirEtapa),
		...(lista ? [ordem(lista)] : []),
		...projeto.muda,
		...operacoesDosDocumentos(de('documentos')),
		...projeto.conclui
	];
}

const operacoesDosDocumentos = (documentos: readonly Mudanca[]): Operacao[] =>
	documentos
		.filter((m) => !m.campo)
		.map((m) => ({
			mudancas: [m],
			fazer: (c) =>
				m.depois ? c.ponte.gravar.restaurarDocumento(c.id(m.id)) : c.ponte.gravar.excluirDocumento(c.id(m.id))
		}));
