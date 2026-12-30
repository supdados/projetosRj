/** O detalhe do app no formato do espelho, e as mudanças que ainda estão a caminho do servidor por cima dele. */

import { tipoDe } from '$lib/documentos/arquivos';
import type { DocumentoDoProjeto } from '$lib/documentos/tipos';
import type { DocObservacao } from '$lib/observacao/tipos';
import type { EtapaDetail, ProjectDetail, ProjectDetailData } from '$lib/types/projectDetail';
import { prioridadeLabel, statusLabel, tipoLabel } from '$lib/utils/taskLabels';
import { situacaoDe } from './codigos';
import type { Gente } from './gente';
import { juntarOrdem, juntarValores } from './juntar';
import {
	refDe,
	type DocumentoEspelhado,
	type EtapaEspelhada,
	type LinkFixo,
	type Mudanca,
	type ProjetoEspelhado,
	type Tabelas,
	type TarefaEspelhada
} from './tabelas';
import type { CartaoDeTarefa } from './tipos';

export interface FonteDoEspelho {
	detalhe: ProjectDetailData;
	tarefas: readonly CartaoDeTarefa[];
	gente: Gente;
	/** O texto que está na tela; pode estar à frente do gravado. */
	observacao: DocObservacao | null;
}

export const CAMPO_DO_LINK: Record<LinkFixo, 'github_link' | 'documentation_link' | 'product_link'> = {
	github: 'github_link',
	documentacao: 'documentation_link',
	produto: 'product_link'
};

function linksDo(p: ProjectDetail): ProjetoEspelhado['links'] {
	const pares = Object.entries(CAMPO_DO_LINK).flatMap(([k, campo]) => (p[campo] ? [[k, p[campo]]] : []));
	return Object.fromEntries(pares) as ProjetoEspelhado['links'];
}

function projetoDe({ detalhe, gente, observacao }: FonteDoEspelho): ProjetoEspelhado {
	const p = detalhe.project;
	return {
		id: refDe('projetos', p.id),
		numero: p.id,
		titulo: p.titulo ?? '',
		descricao: p.short_description ?? '',
		status: p.status,
		prioridade: prioridadeLabel(p.prioridade),
		tipo: p.delivery_type || null,
		especial: p.special_project || null,
		area: p.orgao_id ? gente.area(p.orgao_id, p.orgao_sigla ?? '') : '',
		orgao: p.orgao ?? '',
		abep: p.abep_indicator || null,
		sei: p.sei_processes ?? (p.sei_process ? [p.sei_process] : []),
		objetivo: p.objetivo_descricao,
		resultado: p.resultado_esperado_descricao,
		indicadores: p.indicadores_descricoes ?? [],
		links: linksDo(p),
		personalizados: (p.custom_links ?? []).map(({ label, url }) => ({ nome: label, url })),
		observacao,
		documentos: (detalhe.documentos ?? []).map((d) => refDe('documentos', d.id)),
		etapas: detalhe.etapas.map((e) => refDe('etapas', e.id))
	};
}

function etapaDe(e: EtapaDetail, i: number, gente: Gente, tarefas: string[]): EtapaEspelhada {
	const areas = e.responsaveis.map((r) => gente.area(r.area_id, r.label));
	return {
		id: refDe('etapas', e.id),
		numero: `${e.project_id}.${i + 1}`,
		nome: e.descricao ?? '',
		comentario: e.comentarios ?? '',
		inicio: e.data_inicio,
		fim: e.data_fim,
		/* Etapa antiga só tem o texto; ele conta como responsável para concluir. */
		responsaveis: areas.length || !e.responsavel?.trim() ? areas : [e.responsavel.trim()],
		status: situacaoDe(e),
		reuniao: e.is_google_meeting,
		tarefas
	};
}

function pessoasDa(t: CartaoDeTarefa, gente: Gente): string[] {
	const nomes = (t.assignees ?? []).map((a) => gente.pessoa(a.id, a.name));
	return nomes.length || !t.responsavel?.trim() ? nomes : [t.responsavel.trim()];
}

function tarefaDe(t: CartaoDeTarefa, gente: Gente): TarefaEspelhada {
	return {
		id: refDe('tarefas', t.id),
		titulo: t.descricao,
		prioridade: prioridadeLabel(t.prioridade),
		tipo: tipoLabel(t.tipo_pedido),
		status: statusLabel(t.status),
		responsaveis: pessoasDa(t, gente),
		minha: t.permissions?.can_finalize ?? false
	};
}

function documentoDe(d: DocumentoDoProjeto): DocumentoEspelhado {
	const dia = new Date(d.enviado_em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
	return {
		id: refDe('documentos', d.id),
		nome: d.nome,
		tipo: tipoDe(d.nome),
		tam: d.tamanho,
		quem: d.enviado_por_mim ? 'Você' : d.enviado_por,
		dia,
		url: d.url,
		pode_excluir: d.pode_excluir
	};
}

const PESO: Record<string, number> = { urgente: 0, alta: 1, media: 2, baixa: 3 };
/** A ordem da gaveta (`task_priority_sort_rank` e, no empate, a manual). */
const naOrdemDaGaveta = (a: CartaoDeTarefa, b: CartaoDeTarefa): number =>
	(PESO[a.prioridade ?? ''] ?? 4) - (PESO[b.prioridade ?? ''] ?? 4) || (a.ordem ?? 0) - (b.ordem ?? 0) || a.id - b.id;

const porRef = <T extends { id: string }>(l: readonly T[]): Record<string, T> =>
	Object.fromEntries(l.map((x) => [x.id, x]));

export function montarEspelho(fonte: FonteDoEspelho): Tabelas {
	const { detalhe, gente } = fonte;
	const projeto = projetoDe(fonte);
	const vivas = fonte.tarefas
		.filter((t) => !t.is_archived && detalhe.etapas.some((e) => e.id === t.etapa_id))
		.sort(naOrdemDaGaveta);
	const daEtapa = (id: number): string[] =>
		vivas.filter((t) => t.etapa_id === id).map((t) => refDe('tarefas', t.id));
	return {
		projetos: porRef([projeto]),
		etapas: porRef(detalhe.etapas.map((e, i) => etapaDe(e, i, gente, daEtapa(e.id)))),
		tarefas: porRef(vivas.map((t) => tarefaDe(t, gente))),
		documentos: porRef((detalhe.documentos ?? []).map(documentoDe)),
		geral: { g: { atual: projeto.id, anterior: null } }
	};
}

/* ---- O que ainda está a caminho ---- */

const LISTA_DE: Record<string, 'etapas' | 'tarefas' | 'documentos'> = {
	etapas: 'etapas', tarefas: 'tarefas', documentos: 'documentos'
};
const VALORES = new Set(['sei', 'personalizados', 'responsaveis']);

function juntarCampo(m: Mudanca, agora: unknown): unknown {
	if (VALORES.has(m.campo!)) return juntarValores(m.antes as unknown[], m.depois as unknown[], agora as unknown[]);
	if (m.campo === 'links') return juntarLinks(m, agora as ProjetoEspelhado['links']);
	return m.depois;
}

/** Só o link que ele mudou: os outros ficam como estão. */
export function juntarLinks(m: Mudanca, agora: ProjetoEspelhado['links']): ProjetoEspelhado['links'] {
	const [antes, depois] = [m.antes, m.depois] as ProjetoEspelhado['links'][];
	const r = { ...agora };
	for (const k of Object.keys(CAMPO_DO_LINK) as LinkFixo[]) {
		if (antes[k] === depois[k]) continue;
		if (depois[k]) r[k] = depois[k];
		else delete r[k];
	}
	return r;
}

/** Põe as mudanças pendentes por cima de tabelas recém-montadas (e só delas: muda no lugar). */
export function aplicarPendentes(tabelas: Tabelas, pendentes: readonly Mudanca[]): Tabelas {
	const t = tabelas as unknown as Record<string, Record<string, Record<string, unknown>>>;
	const listas = pendentes.filter((m) => m.campo && m.campo in LISTA_DE);
	for (const m of pendentes) {
		if (!m.campo) {
			if (!m.depois) delete t[m.t][m.id];
			else t[m.t][m.id] ??= { ...(m.depois as object) };
		} else if (t[m.t][m.id] && !listas.includes(m)) {
			t[m.t][m.id][m.campo] = juntarCampo(m, t[m.t][m.id][m.campo]);
		}
	}
	for (const m of listas) {
		const dono = t[m.t][m.id];
		if (!dono) continue;
		const [antes, depois, agora] = [m.antes, m.depois, dono[m.campo!]] as string[][];
		dono[m.campo!] = juntarOrdem(antes, depois, agora, (id) => id in t[LISTA_DE[m.campo!]]);
	}
	return semFantasmas(tabelas);
}

/** Um item a caminho pode ter sumido por fora: ninguém fica apontando para o que não existe. */
function semFantasmas(t: Tabelas): Tabelas {
	for (const p of Object.values(t.projetos)) {
		p.etapas = p.etapas.filter((id) => id in t.etapas);
		p.documentos = p.documentos.filter((id) => id in t.documentos);
	}
	for (const e of Object.values(t.etapas)) e.tarefas = e.tarefas.filter((id) => id in t.tarefas);
	return t;
}
