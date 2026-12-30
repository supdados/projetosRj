/** As mudanças do projeto em chamadas: os campos num pedido só (`/inline`), a observação e a conclusão à parte. */
import type { DocObservacao } from '$lib/observacao/tipos';
import type { ProjectInlinePayload } from '$lib/types/projectDetail';
import { prioridadeDe } from './codigos';
import { CAMPO_DO_LINK, juntarLinks } from './espelho';
import { juntarValores } from './juntar';
import type { Contexto, Operacao } from './operacoes';
import type { LinkFixo, LinkPersonalizado, Mudanca, ProjetoEspelhado } from './tabelas';

type Payload = ProjectInlinePayload;

/** `''` e `null` apagam o campo no servidor. */
const TEXTOS: Record<string, string> = {
	titulo: 'titulo', descricao: 'short_description', status: 'status', tipo: 'delivery_type', especial: 'special_project', orgao: 'orgao'
};
const DA_EEGD = ['objetivo', 'resultado', 'indicadores'];
/** Listas que acompanham outra tabela: quem grava é a operação dela. */
const ACOMPANHAM = ['etapas', 'documentos', 'observacao'];

function idDaArea(c: Contexto, sigla: string): number {
	const area = c.ponte.pode.areasDoProjeto.find((a) => a.sigla === sigla);
	if (!area) throw new Error('Você não tem permissão para mover o projeto para este órgão.');
	return area.id;
}

/** Os nomes escolhidos → os ids do catálogo. Objetivo vazio limpa a cascata, como na tela. */
export function idsDaEegd(c: Contexto, objetivo: string | null, resultado: string | null, indicadores: readonly string[]): Payload {
	const o = c.eegd.find((x) => x.nome === objetivo);
	const r = o?.resultados.find((x) => x.nome === resultado);
	const ids = r?.indicadores.filter((x) => indicadores.includes(x.nome)).map((x) => x.id) ?? [];
	if ((objetivo && !o) || (resultado && !r) || ids.length < indicadores.length) {
		throw new Error('Esta meta não está mais no catálogo da EEGD.');
	}
	return { objetivo_id: o?.id ?? null, resultado_esperado_id: r?.id ?? null, indicadores_ids: ids };
}

function metas(c: Contexto, l: readonly Mudanca[]): Payload {
	const p = c.detalhe().project;
	const agora = { objetivo: p.objetivo_descricao, resultado: p.resultado_esperado_descricao, indicadores: p.indicadores_descricoes };
	const novo = { ...agora, ...Object.fromEntries(l.map((m) => [m.campo, m.depois])) };
	return idsDaEegd(c, novo.objetivo, novo.resultado, novo.indicadores);
}

function links(c: Contexto, m: Mudanca): Payload {
	const p = c.detalhe().project;
	const agora = Object.fromEntries(
		Object.entries(CAMPO_DO_LINK).flatMap(([k, campo]) => (p[campo] ? [[k, p[campo]]] : []))
	) as ProjetoEspelhado['links'];
	const novos = juntarLinks(m, agora);
	const mudaram = (Object.keys(CAMPO_DO_LINK) as LinkFixo[]).filter((k) => novos[k] !== agora[k]);
	return Object.fromEntries(mudaram.map((k) => [CAMPO_DO_LINK[k], novos[k] ?? null]));
}

function personalizados(c: Contexto, m: Mudanca): Payload {
	const [antes, depois] = [m.antes, m.depois] as LinkPersonalizado[][];
	const agora = c.detalhe().project.custom_links.map(({ label, url }) => ({ nome: label, url }));
	return { custom_links: juntarValores(antes, depois, agora).map(({ nome, url }) => ({ label: nome, url })) };
}

function sei(c: Contexto, m: Mudanca): Payload {
	const [antes, depois] = [m.antes, m.depois] as string[][];
	return { sei_processes: juntarValores(antes, depois, c.detalhe().project.sei_processes ?? antes) };
}

function umCampo(c: Contexto, m: Mudanca): Payload {
	const k = m.campo ?? '';
	if (k in TEXTOS) return { [TEXTOS[k]]: (m.depois as string | null) || null };
	if (k === 'prioridade') return { prioridade: prioridadeDe(m.depois as string | null) };
	if (k === 'area') return { orgao_id: idDaArea(c, String(m.depois)) };
	if (k === 'sei') return sei(c, m);
	if (k === 'links') return links(c, m);
	if (k === 'personalizados') return personalizados(c, m);
	throw new Error(`O campo "${k}" do projeto não tem gravação.`);
}

function campos(mudancas: Mudanca[]): Operacao {
	return {
		mudancas,
		async fazer(c) {
			const daEegd = mudancas.filter((m) => DA_EEGD.includes(m.campo ?? ''));
			const outros = mudancas.filter((m) => !daEegd.includes(m));
			const payload = Object.assign({}, ...outros.map((m) => umCampo(c, m)), daEegd.length ? metas(c, daEegd) : {}) as Payload;
			if (Object.keys(payload).length) await c.ponte.gravar.projeto(payload);
		}
	};
}

const observacao = (m: Mudanca): Operacao => ({
	mudancas: [m],
	fazer: (c) => c.ponte.gravar.observacao(m.depois as DocObservacao | null, m.antes as DocObservacao | null)
});

export function operacoesDoProjeto(mudancas: readonly Mudanca[]): { reabre: Operacao[]; muda: Operacao[]; conclui: Operacao[] } {
	const status = mudancas.find((m) => m.campo === 'status');
	const conclui = status?.depois === 'Finalizado' ? status : undefined;
	/* Finalizado só aceita voltar a Vigente, sozinho; o que mais mudar vem depois. */
	const reabre = status?.antes === 'Finalizado' ? status : undefined;
	const obs = mudancas.find((m) => m.campo === 'observacao');
	const resto = mudancas.filter((m) => m.campo && m !== conclui && m !== reabre && !ACOMPANHAM.includes(m.campo));
	return {
		reabre: reabre ? [{ mudancas: [reabre], fazer: (c) => c.ponte.gravar.projeto({ status: 'Vigente' }) }] : [],
		muda: [...(resto.length ? [campos(resto)] : []), ...(obs ? [observacao(obs)] : [])],
		conclui: conclui ? [{ mudancas: [conclui], fazer: (c) => c.ponte.gravar.concluir() }] : []
	};
}
