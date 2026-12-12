/**
 * Regras do cadastro de projeto compartilhadas pelo modal do desktop
 * (`CriarProjetoModal`) e pelo fluxo do celular (`NovoProjetoMobile`): as
 * prioridades, as 4 seções complementares (com os MESMOS títulos), as listas
 * padrão de tipo de entrega e projeto especial, os limites e a prévia das
 * datas de um modelo de etapas (em dias ÚTEIS, como `import_template_stages`
 * grava no servidor).
 *
 * Exemplo:
 *   const previa = previaDoModelo(etapasDoModelo, '2026-12-07');
 *   previa.termino; // '22/01/2027'
 */

import { addBusinessDays, nextBusinessDay } from '$lib/utils/businessDays';
import type { TemplateStage } from '$lib/api/projects';

export interface OpcaoDePrioridade {
	value: string;
	label: string;
}

export const PRIORIDADES_DO_PROJETO: readonly OpcaoDePrioridade[] = [
	{ value: 'baixa', label: 'Baixa' },
	{ value: 'media', label: 'Média' },
	{ value: 'alta', label: 'Alta' },
	{ value: 'urgente', label: 'Urgente' }
];

export interface SecaoDoCadastro {
	title: string;
	subtitle: string;
}

/** Seções complementares do "Resumo do cadastro", na ordem numerada (01..04). */
export const SECOES_DO_CADASTRO: readonly SecaoDoCadastro[] = [
	{
		title: 'Objetivos e indicadores da Estratégia Estadual de Governo Digital',
		subtitle: 'Resultados esperados e medição'
	},
	{ title: 'Detalhes', subtitle: 'Órgão, tipo de entrega, processo SEI e observações' },
	{ title: 'Links', subtitle: 'Documentos e links do projeto' },
	{ title: 'Etapas', subtitle: 'Marcos e prazos' }
];

/** Fallback offline: a lista real vem de `options.delivery_types_options`. */
export const TIPOS_DE_ENTREGA_PADRAO: readonly string[] = [
	'Sistema',
	'Painel',
	'Norma',
	'Instrumento de parceria',
	'Fluxo Processual',
	'Eventos',
	'Outro'
];

// Fallback offline: a lista REAL vem de `options.special_projects_options`
// (routes/projects/views.py). "Inventário" não entra aqui de propósito — é
// liberado por órgão no servidor e sanitizado na criação.
export const PROJETOS_ESPECIAIS_PADRAO: readonly string[] = ['ABEP', 'TCE', 'Fórum de simplificação'];

export const MAX_INDICADORES = 4;
export const MAX_LINKS_PERSONALIZADOS = 3;
export const AVISO_LIMITE_INDICADORES = 'Você pode selecionar no máximo 4 indicadores';

/**
 * Projetos especiais oferecidos na criação: "Inventário" entra por outro
 * caminho (banco), nunca pela criação manual.
 *
 * Exemplo: `projetosEspeciaisDaCriacao(['ABEP', 'Inventário'])` → `['ABEP']`
 */
export function projetosEspeciaisDaCriacao(lista: readonly string[] | null | undefined): string[] {
	return (lista ?? PROJETOS_ESPECIAIS_PADRAO).filter(
		(item) => item.trim().toLowerCase() !== 'inventário'
	);
}

/**
 * Tira a numeração do começo da descrição do objetivo (o número já aparece
 * ao lado, como "Objetivo 05").
 *
 * Exemplo: `semNumeroInicial('5- Utilizar dados')` → `'Utilizar dados'`
 */
export function semNumeroInicial(descricao: string): string {
	return descricao.replace(/^\s*\d+\s*[.)\-–—:]*\s*/, '');
}

/** Rótulo da prioridade; valor desconhecido cai em "Baixa" (o padrão da criação). */
export function rotuloDaPrioridade(valor: string): string {
	return PRIORIDADES_DO_PROJETO.find((p) => p.value === valor)?.label ?? 'Baixa';
}

/** Etapa da prévia do modelo: "início DD mmm" cumulativo (vazio sem data). */
export interface EtapaDaPrevia {
	name: string;
	startText: string;
	duration: number;
}

export interface PreviaDoModelo {
	etapas: EtapaDaPrevia[];
	/** Soma das durações, em dias úteis. */
	totalDias: number;
	/** "DD/MM/AAAA" do 1º dia útil a partir da data escolhida; `null` sem data. */
	inicio: string | null;
	/** "DD/MM/AAAA" do fim da última etapa; `null` sem data ou sem etapas. */
	termino: string | null;
}

const MESES_ABREVIADOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "AAAA-MM-DD" → Date em UTC; `null` se não for uma data ISO. */
function dataIsoEmUtc(iso: string): Date | null {
	if (!iso) return null;
	const partes = iso.split('-').map(Number);
	if (partes.length !== 3 || partes.some(Number.isNaN)) return null;
	return new Date(Date.UTC(partes[0], partes[1] - 1, partes[2]));
}

function dataBr(data: Date): string {
	const dia = String(data.getUTCDate()).padStart(2, '0');
	const mes = String(data.getUTCMonth() + 1).padStart(2, '0');
	return `${dia}/${mes}/${data.getUTCFullYear()}`;
}

function dataCurta(data: Date): string {
	return `${String(data.getUTCDate()).padStart(2, '0')} ${MESES_ABREVIADOS[data.getUTCMonth()]}`;
}

function duracaoDaEtapa(etapa: TemplateStage): number {
	return Math.max(1, Number.parseInt(String(etapa.duration), 10) || 1);
}

/**
 * Prévia das etapas de um modelo com as datas que o servidor vai gravar
 * (dias ÚTEIS a partir do 1º dia útil de `inicioIso`). As etapas já chegam
 * na ordem do modelo.
 *
 * Exemplo: `previaDoModelo([{ name: 'A', order: 1, duration: 7 }], '2026-12-05')`
 *          → início 07/12/2026 (sábado vira segunda), término 15/12/2026.
 */
export function previaDoModelo(etapas: readonly TemplateStage[], inicioIso: string): PreviaDoModelo {
	const inicio = dataIsoEmUtc(inicioIso);
	const linhas: EtapaDaPrevia[] = [];
	let cursor = inicio ? nextBusinessDay(inicio) : null;
	let termino: Date | null = null;
	for (const etapa of etapas) {
		const duration = duracaoDaEtapa(etapa);
		if (!cursor) {
			linhas.push({ name: etapa.name, startText: '', duration });
			continue;
		}
		linhas.push({ name: etapa.name, startText: `início ${dataCurta(cursor)}`, duration });
		termino = addBusinessDays(cursor, duration - 1);
		cursor = addBusinessDays(termino, 1);
	}
	return {
		etapas: linhas,
		totalDias: linhas.reduce((soma, etapa) => soma + etapa.duration, 0),
		inicio: inicio ? dataBr(nextBusinessDay(inicio)) : null,
		termino: termino ? dataBr(termino) : null
	};
}

/**
 * Linha de resumo da seção Links: vazia sem nada preenchido; avisa quando o
 * limite de links personalizados foi atingido.
 *
 * Exemplo: `resumoDosLinks(2, 4, 1)` → `'2 de 4 itens preenchidos.'`
 */
export function resumoDosLinks(preenchidos: number, total: number, personalizados: number): string {
	if (preenchidos === 0) return '';
	const base = `${preenchidos} de ${total} itens preenchidos.`;
	if (personalizados < MAX_LINKS_PERSONALIZADOS) return base;
	return `${base} Limite de ${MAX_LINKS_PERSONALIZADOS} links personalizados atingido.`;
}

/** Título e placeholder de um dos 3 links fixos (GitHub, documentação, produto). */
export interface TextoDoLinkFixo {
	titulo: string;
	placeholder: string;
}

/**
 * Textos da seção de links do celular (`SecaoLinksMobile`): os do Novo projeto
 * (`CriarProjetoModal`) ou os do detalhe do desktop ("Editar projeto").
 */
export interface TextosDosLinks {
	github: TextoDoLinkFixo;
	documentacao: TextoDoLinkFixo;
	produto: TextoDoLinkFixo;
	/** Título do cartão de um link personalizado ainda sem nome. */
	personalizado: string;
	nomePlaceholder: string;
	adicionar: string;
	/** Linha "N de M itens preenchidos." (só o modal de criação tem). */
	comResumo: boolean;
}

/** Os textos do Novo projeto (seção 3 de 4 do `CriarProjetoModal`). */
export const TEXTOS_DOS_LINKS_DO_CADASTRO: TextosDosLinks = {
	github: { titulo: 'Link GitHub', placeholder: 'https://github.com/...' },
	documentacao: { titulo: 'Link documentação', placeholder: 'https://...' },
	produto: { titulo: 'Link para o produto', placeholder: 'https://...' },
	personalizado: 'Link personalizado',
	nomePlaceholder: 'Nome do link (ex.: Painel de BI)',
	adicionar: 'Adicionar link personalizado',
	comResumo: true
};

/** O que foi gravado no cadastro, para a ficha do "Cadastro concluído". */
export interface DadosDaFicha {
	area: string;
	prioridade: string;
	/** "05" quando há objetivo; `null` sem objetivo. */
	objetivo: string | null;
	tipoDeEntrega: string;
	processosSei: readonly string[];
	projetoEspecial: string;
	links: number;
	/** Etapas criadas pelo modelo; `null` = não importou. */
	etapas: number | null;
}

export interface LinhaDaFichaDoCadastro {
	rotulo: string;
	valor: string;
	/** Valor comprido (número SEI): vai na 2ª linha, inteiro, em vez de à direita. */
	longo?: boolean;
}

/**
 * Linhas da ficha do fim do cadastro, com os rótulos do desktop; o que ficou
 * vazio não aparece. Vários processos SEI: o primeiro e "+N", numa 2ª linha
 * (`longo`), porque o número não cabe ao lado do rótulo.
 *
 * Exemplo:
 *   fichaDoCadastro({ area: 'SUPDADOS', prioridade: 'Alta', objetivo: '05', tipoDeEntrega: '',
 *     processosSei: [], projetoEspecial: '', links: 0, etapas: 5 })
 *   // → Área responsável SUPDADOS · Prioridade Alta · Objetivo 05 · Etapas 5
 */
export function fichaDoCadastro(dados: DadosDaFicha): LinhaDaFichaDoCadastro[] {
	const [primeiroSei, ...outrosSei] = dados.processosSei;
	const sei = primeiroSei ? `${primeiroSei}${outrosSei.length ? ` +${outrosSei.length}` : ''}` : '';
	const linhas: [string, string][] = [
		['Área responsável', dados.area],
		['Prioridade', dados.prioridade],
		['Objetivo', dados.objetivo ?? ''],
		['Tipo de entrega', dados.tipoDeEntrega],
		['Processo SEI-RJ', sei],
		['Projetos especiais', dados.projetoEspecial],
		['Links', dados.links > 0 ? String(dados.links) : ''],
		['Etapas', dados.etapas ? String(dados.etapas) : '']
	];
	return linhas
		.filter(([, valor]) => valor !== '')
		.map(([rotulo, valor]) => (rotulo === 'Processo SEI-RJ' ? { rotulo, valor, longo: true } : { rotulo, valor }));
}
