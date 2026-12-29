/**
 * Regras PURAS do que o Resumo do projeto no celular mostra além das etapas
 * (proposta D, "EEGD primeiro", escolhida em 28/12/2026;
 * `components/projeto-mobile/ProjetoResumo.svelte`): a trilha da EEGD, a grade
 * de dados e os links. Rótulos do detalhe do desktop.
 *
 * Exemplo:
 *   trilhaDaEegd(projeto); // [{ rotulo: 'Objetivo 05', textos: ['Utilizar dados…'] }, …]
 *   camposDaFicha(dados);  // [{ rotulo: 'Status', valor: 'Vigente', posicao: 'esquerda', … }, …]
 *   linksDoProjeto(projeto); // [{ rotulo: 'Produto', texto: 'atendesei.rj.gov.br', href: 'https://…' }]
 */

import { ancora } from '$lib/observacao/mencoesNaTela';
import type { ProjectDetail, ProjectDetailData } from '$lib/types/projectDetail';
import { semNumeroInicial } from './cadastroProjeto';
import { TEXTOS_DOS_LINKS_DO_DETALHE, VAZIOS_DO_PROJETO } from './edicaoProjetoMobile';
import { periodoDoProjeto } from './etapasMobile';
import { prioridadeLabel } from './taskLabels';

const aparado = (valor: string | null | undefined): string => (valor ?? '').trim();

// --- EEGD ---------------------------------------------------------------------

/** O vazio da placa EEGD do desktop (`EeggInlineEditor`). */
const EEGD_VAZIA = 'Não definido';

/** Um ponto da trilha: Objetivo, Resultado esperado ou Indicadores (até 4 textos). */
export interface ParteDaEegd {
	rotulo: string;
	textos: string[];
}

type CamposDaEegd = Pick<
	ProjectDetail,
	'objetivo_descricao' | 'resultado_esperado_descricao' | 'indicadores_descricoes'
>;

/** "5- Utilizar dados" → "Objetivo 05", como no cadastro; sem número gravado, só "Objetivo". */
function rotuloDoObjetivo(descricao: string): string {
	const numero = /^\s*(\d+)/.exec(descricao)?.[1];
	return numero ? `Objetivo ${numero.padStart(2, '0')}` : 'Objetivo';
}

/** Só as partes preenchidas, na ordem da cascata; lista vazia = projeto sem EEGD. */
export function trilhaDaEegd(projeto: CamposDaEegd): ParteDaEegd[] {
	const objetivo = aparado(projeto.objetivo_descricao);
	const partes = [
		{ rotulo: rotuloDoObjetivo(objetivo), textos: [semNumeroInicial(objetivo)] },
		{ rotulo: 'Resultado esperado', textos: [aparado(projeto.resultado_esperado_descricao)] },
		{ rotulo: 'Indicadores', textos: projeto.indicadores_descricoes.map(aparado) }
	];
	return partes
		.map((parte) => ({ ...parte, textos: parte.textos.filter((texto) => texto !== '') }))
		.filter((parte) => parte.textos.length > 0);
}

// --- Grade --------------------------------------------------------------------

/** Célula da `GradeDeCampos`. */
export interface CampoDaFicha {
	rotulo: string;
	valor: string;
	/** `valor` é o texto de vazio ("Não informado", "Sem prioridade", "Não definido"). */
	vazio: boolean;
	posicao: 'esquerda' | 'direita' | 'larga';
	/** Itens que a menção da Observação destaca aqui (`ancora`). */
	mencao?: string;
}

type DadosDaFicha = Pick<ProjectDetailData, 'project' | 'derived'>;
type CampoSemLugar = Omit<CampoDaFicha, 'posicao'>;

/**
 * O que cabe em 2 linhas de meia coluna num celular de 320 ("Instrumento de
 * parceria" = 23). Órgão é texto livre: na base vai até 100 letras.
 */
export const MAXIMO_EM_MEIA_COLUNA = 23;

function campo(rotulo: string, valor: string, vazio: string = VAZIOS_DO_PROJETO.campo): CampoSemLugar {
	return { rotulo, valor: valor || vazio, vazio: valor === '' };
}

function cabeEmMeiaColuna({ valor }: CampoSemLugar): boolean {
	return valor.length <= MAXIMO_EM_MEIA_COLUNA && !valor.includes('\n');
}

/** Dois a dois; o que sobra ocupa a linha inteira, para não ficar meia linha vazia. */
function emPares(campos: readonly CampoSemLugar[]): CampoDaFicha[] {
	return campos.map((item, i) => {
		if (i % 2 === 1) return { ...item, posicao: 'direita' };
		return { ...item, posicao: i === campos.length - 1 ? 'larga' : 'esquerda' };
	});
}

const processosSei = (projeto: ProjectDetail): string[] =>
	projeto.sei_processes ?? (projeto.sei_process ? [projeto.sei_process] : []);

/** O primeiro número e "+N" para os outros. */
function processoSei(projeto: ProjectDetail): string {
	const lista = processosSei(projeto);
	if (lista.length <= 1) return aparado(lista[0]);
	return `${lista[0]} +${lista.length - 1}`;
}

/**
 * Dados do projeto na ordem da tela. Status, Prioridade, Tipo de entrega,
 * Processo SEI e Período aparecem sempre; Órgão e Projeto especial, só
 * preenchidos; EEGD, só quando falta (preenchida, é a trilha do alto).
 */
export function camposDaFicha({ project, derived }: DadosDaFicha): CampoDaFicha[] {
	const orgao = { ...campo('Órgão', aparado(project.orgao)), mencao: ancora({ tipo: 'area', id: 'orgao' }) };
	const especial = campo('Projeto especial', aparado(project.special_project));
	const curtos = [
		campo('Status', aparado(project.status)),
		// Rótulo pelo valor gravado ("media" → "Média"), como o chip do desktop.
		campo('Prioridade', prioridadeLabel(project.prioridade) ?? '', VAZIOS_DO_PROJETO.prioridade),
		campo('Tipo de entrega', aparado(project.delivery_type))
	];
	if (!orgao.vazio && cabeEmMeiaColuna(orgao)) curtos.push(orgao);
	if (!especial.vazio) curtos.push(especial);
	if (trilhaDaEegd(project).length === 0) curtos.push(campo('EEGD', '', EEGD_VAZIA));

	const longos = [
		{
			...campo('Processo SEI', processoSei(project)),
			mencao: ancora(...processosSei(project).map((id) => ({ tipo: 'sei' as const, id })))
		},
		{
			...campo('Período', periodoDoProjeto(derived.data_inicio_projeto, derived.data_fim_projeto)),
			mencao: ancora({ tipo: 'data', id: 'inicio' }, { tipo: 'data', id: 'fim' })
		}
	];
	if (!orgao.vazio && !cabeEmMeiaColuna(orgao)) longos.unshift(orgao);
	return [...emPares(curtos), ...longos.map((item) => ({ ...item, posicao: 'larga' as const }))];
}

// --- Links --------------------------------------------------------------------

export interface LinkDoProjeto {
	rotulo: string;
	/** O site ("atendesei.rj.gov.br"); sem `href`, o texto como foi gravado. */
	texto: string;
	/** `null` = o valor não é um endereço: aparece como texto, sem toque. */
	href: string | null;
	/** O link que a menção da Observação destaca aqui (`ancora`). */
	mencao: string;
}

const COM_PROTOCOLO = /^https?:\/\//i;
/** "github.com/orgao": sem protocolo, mas é endereço (o desktop também completa com https). */
const SO_O_DOMINIO = /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?$/i;

/** Só http(s): qualquer outro esquema ("javascript:") é texto. */
function endereco(valor: string): URL | null {
	const completo = SO_O_DOMINIO.test(valor) ? `https://${valor}` : valor;
	if (!COM_PROTOCOLO.test(completo)) return null;
	try {
		return new URL(completo);
	} catch {
		return null;
	}
}

/** Um campo pode guardar dois endereços ("https://… , https://…"): cada um vira um link. */
function linksDoCampo(rotulo: string, gravado: string | null | undefined, id: string): LinkDoProjeto[] {
	const valor = aparado(gravado);
	if (valor === '') return [];
	const mencao = ancora({ tipo: 'link', id });
	const pedacos = valor.split(/\s+/).map((pedaco) => pedaco.replace(/[,;]+$/, '')).filter(Boolean);
	const enderecos = pedacos.map(endereco);
	if (enderecos.includes(null)) return [{ rotulo, texto: valor, href: null, mencao }];
	return enderecos.flatMap((url) =>
		url ? [{ rotulo, texto: url.host.replace(/^www\./, ''), href: url.href, mencao }] : []
	);
}

/** Links preenchidos, na ordem e com os rótulos do desktop; personalizados por último. */
export function linksDoProjeto(
	projeto: Pick<ProjectDetail, 'github_link' | 'documentation_link' | 'product_link' | 'custom_links'>
): LinkDoProjeto[] {
	const { github, documentacao, produto, personalizado } = TEXTOS_DOS_LINKS_DO_DETALHE;
	return [
		...linksDoCampo(github.titulo, projeto.github_link, 'github'),
		...linksDoCampo(documentacao.titulo, projeto.documentation_link, 'documentacao'),
		...linksDoCampo(produto.titulo, projeto.product_link, 'produto'),
		...(projeto.custom_links ?? []).flatMap(({ label, url }) =>
			linksDoCampo(aparado(label) || personalizado, url, `url:${url}`)
		)
	];
}
