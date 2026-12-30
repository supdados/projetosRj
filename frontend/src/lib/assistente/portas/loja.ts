/**
 * Porta dos dados: o espelho do projeto aberto, com os nomes e o comportamento do protótipo. Nenhum registro é
 * alterado no lugar: uma foto custa quase nada, e a diferença entre duas diz o que o assistente mudou.
 *
 * O espelho muda na hora. O que `gravando` e `voltar` mudam vai para o gravador (`ponte/gravar.ts`), que leva ao
 * servidor; o que `espiar` muda não vai a lugar nenhum. Sem gravador, isto é só memória.
 */
import { mesmoDocumento } from '$lib/observacao/documento';
import type { DocObservacao } from '$lib/observacao/tipos';
import { juntarValores } from '../ponte/juntar';
import type { Mudanca, NomeDaTabela, Tabelas } from '../ponte/tabelas';

export interface Gravador {
	/** `volta`: é um Desfazer ou um Refazer, e não uma ordem nova. */
	receber(mudancas: Mudanca[], volta: boolean): void;
	/** Dá para voltar esta mudança de verdade? O motivo quando não dá. */
	porQueNaoVolta(mudanca: Mudanca, todas: readonly Mudanca[]): string | null;
}

type Solta = Record<string, Record<string, unknown>>;
const vazias = (): Tabelas => ({
	projetos: {}, etapas: {}, tarefas: {}, documentos: {}, geral: { g: { atual: null, anterior: null } }
});

export const tab: Tabelas = vazias();
const solta = tab as unknown as Record<NomeDaTabela, Solta>;

/* ---- Id provisório e id de verdade ---- */

/** De "e900000001" para "e57": quem guardou o provisório continua achando o item. */
const apelidos = new Map<string, string>();
/** O protótipo de cada tabela tem um leitor por apelido: `tab.etapas[provisório]` acha, e listar não repete. */
const raizes = new Map<NomeDaTabela, object>();
const LETRA: Record<string, NomeDaTabela> = { p: 'projetos', e: 'etapas', t: 'tarefas', d: 'documentos' };
const PRIMEIRO_PROVISORIO = 900_000_001;
let proximo = PRIMEIRO_PROVISORIO;

export const provisorio = (ref: string): boolean => /^[petd]9\d{8}$/.test(ref) && !apelidos.has(ref);

/** `idReal('e900000001.fim')` → 'e57.fim'; o que não tem apelido volta igual. */
export const idReal = (ref: string): string =>
	ref.replace(/^[petd]\d+/, (id) => apelidos.get(id) ?? id);

function raizDe(t: NomeDaTabela): object {
	if (!raizes.has(t)) raizes.set(t, {});
	return raizes.get(t)!;
}
const tabela = (t: NomeDaTabela, registros: Solta): Solta =>
	Object.assign(Object.create(raizDe(t)) as Solta, registros);

/** Tudo o que já saiu daqui como mudança: a troca de id alcança também o que o cérebro guardou. */
let emitidas: Mudanca[] = [];

const trocarNaLista = (v: unknown, de: string, para: string): unknown =>
	Array.isArray(v) && v.includes(de) ? v.map((x) => (x === de ? para : x)) : v;

function trocarNoRegistro(v: unknown, de: string, para: string): unknown {
	if (typeof v !== 'object' || v === null || Array.isArray(v)) return trocarNaLista(v, de, para);
	const pares = Object.entries(v).map(([k, x]) => [k, k === 'id' && x === de ? para : trocarNaLista(x, de, para)]);
	return Object.fromEntries(pares);
}

/** O servidor respondeu: o item criado passa a ter o id de verdade, em todo lugar. */
export function trocarId(de: string, para: string): void {
	if (de === para) return;
	for (const [apelido, id] of apelidos) if (id === de) apelidos.set(apelido, para);
	apelidos.set(de, para);
	const t = LETRA[de[0]];
	Object.defineProperty(raizDe(t), de, { configurable: true, get: () => solta[t][idReal(de)] });
	for (const m of emitidas) {
		if (m.id === de) m.id = para;
		m.antes = trocarNoRegistro(m.antes, de, para);
		m.depois = trocarNoRegistro(m.depois, de, para);
	}
	for (const nome of ['projetos', 'etapas', 'tarefas', 'documentos'] as const) {
		const novos = Object.entries(solta[nome]).map(([id, r]) => [id === de ? para : id, trocarNoRegistro(r, de, para)]);
		solta[nome] = tabela(nome, Object.fromEntries(novos) as Solta);
	}
	avisarTodos();
}

/* ---- Avisos ---- */

const ouvintes = new Set<() => void>();
export const aoMudar = (f: () => void): (() => void) => {
	ouvintes.add(f);
	return () => ouvintes.delete(f);
};
let grupo = 0;
let mudou = false;
/** Dentro de `espiar`, nada sai; dentro de `gravando`, quem entrega é ele. */
let espiando = 0;
let anotando = 0;
let voltando = false;
let gravador: Gravador | null = null;

function avisarTodos(): void {
	if (grupo) {
		mudou = true;
		return;
	}
	ouvintes.forEach((f) => f());
}

type Foto = Record<NomeDaTabela, Solta>;
const foto = (): Foto => ({ ...solta });
const repor = (f: Foto): void => void Object.assign(tab, f);

/** Mexe nas tabelas só para olhar como ficaria: ao sair, tudo volta ao que era e ninguém é avisado. */
export function espiar<T>(f: () => T): T {
	const antes = foto();
	const tinha = mudou;
	grupo++;
	espiando++;
	try {
		return f();
	} finally {
		repor(antes);
		grupo--;
		espiando--;
		mudou = tinha;
	}
}
/** Muda sem pintar: a tela só acompanha na próxima mudança. */
export function calado<T>(f: () => T): T {
	const tinha = mudou;
	grupo++;
	try {
		return f();
	} finally {
		grupo--;
		mudou = tinha;
	}
}
/** Várias mudanças, uma pintura só. */
export function juntas<T>(f: () => T): T {
	grupo++;
	try {
		return f();
	} finally {
		if (!--grupo && mudou) {
			mudou = false;
			avisarTodos();
		}
	}
}

/* ---- Registros ---- */

export function por(t: NomeDaTabela, id: string, campos: object): void {
	const real = idReal(id);
	solta[t] = tabela(t, { ...solta[t], [real]: { ...solta[t][real], ...campos } });
	avisarTodos();
}
export function tirar(t: NomeDaTabela, id: string): void {
	const { [idReal(id)]: _, ...resto } = solta[t];
	solta[t] = tabela(t, resto);
	avisarTodos();
}
/** O id é provisório até o servidor responder. */
export function criar(t: 'etapas' | 'tarefas' | 'documentos', campos: object): string {
	const id = `${t[0]}${proximo++}`;
	por(t, id, { id, ...campos });
	return id;
}

export const atual = () => tab.projetos[tab.geral.g.atual ?? ''];
export const etapasDe = (p = atual()) => p.etapas.map((id) => tab.etapas[id]);
export const tarefasDe = (e: { tarefas: string[] }) => e.tarefas.map((id) => tab.tarefas[id]);
export const documentosDe = (p = atual()) => p.documentos.map((id) => tab.documentos[id]);
export const etapaDaTarefa = (id: string) => {
	const real = idReal(id);
	return Object.values(tab.etapas).find((e) => e.tarefas.includes(real));
};

/* ---- Diferença entre duas fotos e volta ---- */

function diferenca(a: Foto, b: Foto): Mudanca[] {
	const d: Mudanca[] = [];
	for (const t of Object.keys(b) as NomeDaTabela[]) {
		if (a[t] === b[t]) continue;
		for (const id of new Set([...Object.keys(a[t]), ...Object.keys(b[t])])) {
			const x = Object.hasOwn(a[t], id) ? a[t][id] : undefined;
			const y = Object.hasOwn(b[t], id) ? b[t][id] : undefined;
			if (x === y) continue;
			if (!x || !y) {
				d.push({ t, id, antes: x, depois: y });
				continue;
			}
			for (const c of new Set([...Object.keys(x), ...Object.keys(y)]))
				if (x[c] !== y[c]) d.push({ t, id, campo: c, antes: x[c], depois: y[c] });
		}
	}
	return d;
}

/** Executa, devolve o que mudou e o manda gravar. Uma recusa no meio não deixa nada pela metade. */
export function gravando(f: () => void): Mudanca[] {
	const antes = foto();
	anotando++;
	try {
		juntas(() => {
			try {
				f();
			} catch (erro) {
				repor(antes);
				throw erro;
			}
		});
	} finally {
		anotando--;
	}
	const mudancas = diferenca(antes, foto());
	if (mudancas.length && !espiando && !anotando && gravador) {
		emitidas.push(...mudancas);
		gravador.receber(mudancas, voltando);
	}
	return mudancas;
}

const igual = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);
const mesmoTexto = (a: unknown, b: unknown): boolean => mesmoDocumento(a as DocObservacao | null, b as DocObservacao | null);
/** Listas em que a ordem é do servidor: importa quem está nelas. */
const VALORES = new Set(['responsaveis', 'sei', 'personalizados', 'indicadores']);
const mesmosValores = (a: unknown[], b: unknown[]): boolean => {
	const emOrdem = (l: unknown[]): string => JSON.stringify(l.map((x) => JSON.stringify(x)).sort());
	return emOrdem(a) === emOrdem(b);
};

/** O valor de antes por cima do de agora; `undefined` quando outra pessoa já mudou isto depois. */
function valorDeVolta({ campo, antes, depois }: Mudanca, agora: unknown): unknown {
	if (campo === 'observacao') return mesmoTexto(agora, depois) ? antes : undefined;
	if (campo === 'links') return linksDeVolta(antes as Links, depois as Links, agora as Links);
	if (!VALORES.has(campo ?? '')) return igual(agora, depois) ? antes : undefined;
	const [a, d, g] = [antes, depois, agora] as unknown[][];
	return mesmosValores(g, d) ? a : juntarValores(d, a, g);
}
type Links = Record<string, string | undefined>;
/** Cada link por si: o que outra pessoa trocou depois fica. */
function linksDeVolta(antes: Links, depois: Links, agora: Links): Links {
	const r = { ...agora };
	for (const k of new Set([...Object.keys(antes), ...Object.keys(depois)])) if (agora[k] === depois[k]) r[k] = antes[k];
	return Object.fromEntries(Object.entries(r).filter(([, url]) => url));
}
/* Lista de ids mexida também pela pessoa: tira o que a IA pôs, devolve o que ela tirou, e o resto fica. */
function juntarLista(agora: string[], antes: string[], depois: string[]): string[] {
	const r = agora.filter((x) => antes.includes(x) || !depois.includes(x));
	antes.forEach((x, i) => {
		if (!depois.includes(x) && !r.includes(x)) r.splice(i, 0, x);
	});
	return r;
}
const FILHOS: Record<string, NomeDaTabela> = { etapas: 'etapas', tarefas: 'tarefas', documentos: 'documentos' };
/** Item que não voltou (exclusão não tem volta) não pode ficar na lista de quem o tinha. */
const queExistem = (campo: string, lista: string[]): string[] =>
	lista.filter((id) => !!solta[FILHOS[campo]][id]);

const criterio = (m: Mudanca, todas: readonly Mudanca[]): string | null =>
	gravador?.porQueNaoVolta(m, todas) ?? null;
const temRegistro = (m: Mudanca): boolean => m.campo !== undefined && m.campo in FILHOS;

/** Alguma parte disto dá para desfazer? */
export const temVolta = (mudancas: readonly Mudanca[]): boolean =>
	mudancas.some((m) => !temRegistro(m) && !criterio(m, mudancas)) ||
	(mudancas.length > 0 && mudancas.every(temRegistro));
/** O motivo do que não volta, para dizer à pessoa; `null` quando tudo volta. */
export const porQueNaoVolta = (mudancas: readonly Mudanca[]): string | null =>
	mudancas.map((m) => criterio(m, mudancas)).find(Boolean) ?? null;

function voltarUma(m: Mudanca): void {
	if (!m.campo) {
		if (m.antes) por(m.t, m.id, m.antes as object);
		else tirar(m.t, m.id);
		return;
	}
	const { campo } = m;
	const r = solta[m.t][m.id];
	if (!r) return;
	if (temRegistro(m)) {
		const [agora, antes, depois] = [r[campo], m.antes, m.depois] as string[][];
		const lista = igual(agora, depois) ? antes : juntarLista(agora, antes, depois);
		const nova = queExistem(campo, lista);
		if (!igual(nova, agora)) por(m.t, m.id, { [campo]: nova });
		return;
	}
	const valor = valorDeVolta(m, r[campo]);
	if (valor !== undefined && !igual(valor, r[campo])) por(m.t, m.id, { [campo]: valor });
}

/** Quem nasceu e saiu de novo não fica na lista de ninguém. */
function limparListas(): void {
	for (const t of ['projetos', 'etapas'] as const)
		for (const [id, r] of Object.entries(solta[t]))
			for (const campo of Object.keys(FILHOS)) {
				const lista = r[campo];
				if (Array.isArray(lista) && queExistem(campo, lista).length < lista.length)
					por(t, id, { [campo]: queExistem(campo, lista) });
			}
}

/** Põe de volta o que dá, sem passar por cima do que mudou depois. Devolve o que mudou, para esperar a gravação. */
export function voltar(mudancas: readonly Mudanca[]): Mudanca[] {
	const volta = (): void => {
		const dao = mudancas.filter((m) => !criterio(m, mudancas));
		for (const m of dao.reverse()) voltarUma(m);
		limparListas();
	};
	if (espiando || anotando) {
		juntas(volta);
		return [];
	}
	voltando = true;
	try {
		return gravando(volta);
	} finally {
		voltando = false;
	}
}

/* ---- Só para a ponte ---- */

export function ligarGravador(g: Gravador | null): void {
	gravador = g;
}

const congelado = (r: unknown): string => JSON.stringify(r);
/** Troca o espelho inteiro. Registro que não mudou continua sendo o mesmo objeto. */
export function trocarTabelas(novas: Tabelas): void {
	let trocou = false;
	for (const t of Object.keys(novas) as NomeDaTabela[]) {
		const velhos = solta[t];
		const recebidos = novas[t] as unknown as Solta;
		const ids = Object.keys(recebidos);
		const juntos = Object.fromEntries(
			ids.map((id) => {
				const mesmo = velhos[id] && congelado(velhos[id]) === congelado(recebidos[id]);
				return [id, mesmo ? velhos[id] : recebidos[id]];
			})
		) as Solta;
		const antes = Object.keys(velhos);
		if (antes.length === ids.length && ids.every((id, i) => antes[i] === id && velhos[id] === juntos[id])) continue;
		solta[t] = tabela(t, juntos);
		trocou = true;
	}
	if (trocou) avisarTodos();
}

/** Outro projeto: nada do anterior sobra. */
export function esvaziar(): void {
	gravador = null;
	emitidas = [];
	apelidos.clear();
	raizes.clear();
	proximo = PRIMEIRO_PROVISORIO;
	Object.assign(tab, vazias());
}
