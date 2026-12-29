/**
 * "Editar projeto" no celular (`projeto-mobile/EditarProjetoFolha`): o rascunho
 * dos campos que o desktop edita inline no detalhe (`routes/(app)/projetos/[id]`)
 * e a conta do que mudou, com a MESMA normalização de lá.
 *
 * O desktop grava campo a campo (`POST /api/projetos/<id>/inline`); a folha do
 * celular junta as mudanças num pedido só ao tocar "Salvar". O endpoint aceita
 * vários campos de uma vez (`apply_project_inline_changes`), então só entra no
 * corpo o que a pessoa mudou — o histórico do projeto registra as mesmas linhas.
 * O que o servidor recusa fica na folha: `utils/gravacaoParcialProjeto`.
 *
 * A Observação fica de fora de propósito: ela tem formatação e tela própria
 * (`projeto-mobile/ObservacaoTelaCheia`), e um texto puro mandado por aqui a apagaria.
 *
 * Normalização igual à do desktop:
 * - texto é aparado e vazio vira `null` (`saveProjectField`), exceto o título,
 *   que é obrigatório (o desktop cancela a edição com o título vazio);
 * - Status não oferece "Finalizado" (só o Concluir finaliza);
 * - a cascata EEGD vai inteira (objetivo, resultado, indicadores) quando
 *   qualquer um dos três muda, como `saveProjectGoals`;
 * - link personalizado com endereço vazio sai da lista e nome vazio mantém o
 *   nome que estava gravado (`saveCustomLinkUrl` / `saveCustomLinkLabel`).
 *
 * Exemplo:
 *   const original = rascunhoDoProjeto(dados.project);
 *   const corpo = mudancasDoProjeto(original, { ...original, prioridade: 'alta' });
 *   // → { prioridade: 'alta' }
 */

import type { ProjectDetail, ProjectInlinePayload } from '$lib/types/projectDetail';
import type { ValueLabelOption } from '$lib/types/projects';
import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
import { SEM_PRIORIDADE } from '$lib/utils/taskLabels';
import type { TextosDosLinks } from '$lib/utils/cadastroProjeto';

/** Link personalizado no rascunho; `nomeAnterior` = o nome gravado (links que já existiam). */
export interface LinkDoRascunho {
	label: string;
	url: string;
	nomeAnterior?: string;
}

/** Os campos editáveis do detalhe do desktop, no formato dos controles do celular. */
export interface RascunhoDoProjeto {
	titulo: string;
	descricao: string;
	status: string;
	/** '' = "Sem prioridade". */
	prioridade: string;
	/** '' = "Sem tipo". */
	tipoDeEntrega: string;
	/** '' = "Sem categoria". */
	projetoEspecial: string;
	areaId: number | null;
	orgao: string;
	processosSei: string[];
	objetivoId: number | null;
	resultadoId: number | null;
	indicadoresIds: number[];
	github: string;
	documentacao: string;
	produto: string;
	personalizados: LinkDoRascunho[];
}

/** Textos de valor vazio do desktop (chips do `ProjectHeader` e células do detalhe). */
export const VAZIOS_DO_PROJETO = {
	prioridade: SEM_PRIORIDADE,
	tipoDeEntrega: 'Sem tipo',
	projetoEspecial: 'Sem categoria',
	campo: 'Não informado'
} as const;

/**
 * Links no "Editar projeto": os rótulos dos links no detalhe do
 * desktop; o vazio dele ("Não informado") é o placeholder.
 */
export const TEXTOS_DOS_LINKS_DO_DETALHE: TextosDosLinks = {
	github: { titulo: 'Github', placeholder: VAZIOS_DO_PROJETO.campo },
	documentacao: { titulo: 'Documentação', placeholder: VAZIOS_DO_PROJETO.campo },
	produto: { titulo: 'Produto', placeholder: VAZIOS_DO_PROJETO.campo },
	personalizado: 'Sem nome',
	nomePlaceholder: 'Nome do link',
	adicionar: 'Adicionar link',
	comResumo: false
};

/** Aviso depois de salvar (o desktop não tem; o mais próximo do app é "Coleção atualizada"). */
export const AVISO_PROJETO_ATUALIZADO = 'Projeto atualizado';

/** Texto de reserva da falha (o `public_message` do `/inline` para erro inesperado). */
export const FALHA_AO_ATUALIZAR_PROJETO = 'Erro ao atualizar projeto.';

const texto = (valor: string | null | undefined): string => valor ?? '';

/** Lista SEI do detalhe (o escalar `sei_process` é o compat de 1 release). */
function processosDoProjeto(projeto: ProjectDetail): string[] {
	if (projeto.sei_processes) return [...projeto.sei_processes];
	return projeto.sei_process ? [projeto.sei_process] : [];
}

/**
 * Rascunho inicial a partir do projeto do detalhe.
 *
 * Exemplo: `rascunhoDoProjeto(dados.project).titulo` → `'Sistema Conselho de Usuários'`
 */
export function rascunhoDoProjeto(projeto: ProjectDetail): RascunhoDoProjeto {
	return {
		titulo: projeto.titulo,
		descricao: texto(projeto.short_description),
		status: texto(projeto.status),
		prioridade: texto(projeto.prioridade),
		tipoDeEntrega: texto(projeto.delivery_type),
		projetoEspecial: texto(projeto.special_project),
		areaId: projeto.orgao_id,
		orgao: texto(projeto.orgao),
		processosSei: processosDoProjeto(projeto),
		objetivoId: projeto.objetivo_id,
		resultadoId: projeto.resultado_esperado_id,
		indicadoresIds: [...projeto.indicadores_ids],
		github: texto(projeto.github_link),
		documentacao: texto(projeto.documentation_link),
		produto: texto(projeto.product_link),
		personalizados: (projeto.custom_links ?? []).map((link) => ({ ...link, nomeAnterior: link.label }))
	};
}

/** Valor que o desktop grava para um campo de texto livre: aparado, vazio = `null`. */
function textoParaGravar(valor: string): string | null {
	const aparado = valor.trim();
	return aparado === '' ? null : aparado;
}

const mesmaLista = <T>(a: readonly T[], b: readonly T[]): boolean =>
	a.length === b.length && a.every((item, indice) => item === b[indice]);

/**
 * Links personalizados como o desktop os grava: sem endereço o link sai; sem
 * nome, fica o nome gravado (link novo sem nome não entra).
 *
 * Exemplo:
 *   linksParaGravar([{ label: '', url: 'https://bi', nomeAnterior: 'BI' }, { label: 'X', url: '' }])
 *   // → [{ label: 'BI', url: 'https://bi' }]
 */
export function linksParaGravar(links: readonly LinkDoRascunho[]): { label: string; url: string }[] {
	return links
		.map((link) => ({ label: link.label.trim() || (link.nomeAnterior ?? ''), url: link.url.trim() }))
		.filter((link) => link.url !== '' && link.label !== '');
}

/**
 * Links novos começados e sem o nome ou o endereço: `linksParaGravar` os deixa de
 * fora, mas a pessoa digitou algo neles.
 */
export function linksPelaMetade(links: readonly LinkDoRascunho[]): LinkDoRascunho[] {
	return links.filter((link) => {
		if (link.nomeAnterior !== undefined) return false;
		return (link.label.trim() === '') !== (link.url.trim() === '');
	});
}

function mesmosLinks(a: readonly { label: string; url: string }[], b: readonly { label: string; url: string }[]): boolean {
	return a.length === b.length && a.every((link, i) => link.label === b[i].label && link.url === b[i].url);
}

/** Campos de texto/escolha simples: chave do `/inline` → leitura do rascunho. */
const CAMPOS_DE_TEXTO: readonly [string, (r: RascunhoDoProjeto) => string][] = [
	['short_description', (r) => r.descricao],
	['status', (r) => r.status],
	['prioridade', (r) => r.prioridade],
	['delivery_type', (r) => r.tipoDeEntrega],
	['special_project', (r) => r.projetoEspecial],
	['orgao', (r) => r.orgao],
	['github_link', (r) => r.github],
	['documentation_link', (r) => r.documentacao],
	['product_link', (r) => r.produto]
];

function mudancasDeTexto(original: RascunhoDoProjeto, rascunho: RascunhoDoProjeto): ProjectInlinePayload {
	const corpo: ProjectInlinePayload = {};
	for (const [campo, ler] of CAMPOS_DE_TEXTO) {
		const novo = textoParaGravar(ler(rascunho));
		if (novo !== textoParaGravar(ler(original))) corpo[campo] = novo;
	}
	const titulo = rascunho.titulo.trim();
	if (titulo !== '' && titulo !== original.titulo.trim()) corpo.titulo = titulo;
	return corpo;
}

/** A ordem dos indicadores não conta: desmarcar e marcar de novo não é mudança. */
const mesmosIndicadores = (a: readonly number[], b: readonly number[]): boolean =>
	a.length === b.length && a.every((id) => b.includes(id));

/** A cascata EEGD é uma unidade: muda um, vão os três (`saveProjectGoals`). */
function mudancasDaEegd(original: RascunhoDoProjeto, rascunho: RascunhoDoProjeto): ProjectInlinePayload {
	const igual =
		original.objetivoId === rascunho.objetivoId &&
		original.resultadoId === rascunho.resultadoId &&
		mesmosIndicadores(original.indicadoresIds, rascunho.indicadoresIds);
	if (igual) return {};
	return {
		objetivo_id: rascunho.objetivoId,
		resultado_esperado_id: rascunho.resultadoId,
		indicadores_ids: [...rascunho.indicadoresIds]
	};
}

function mudancasDeListas(original: RascunhoDoProjeto, rascunho: RascunhoDoProjeto): ProjectInlinePayload {
	const corpo: ProjectInlinePayload = {};
	if (rascunho.areaId !== null && rascunho.areaId !== original.areaId) corpo.orgao_id = rascunho.areaId;
	if (!mesmaLista(original.processosSei, rascunho.processosSei)) corpo.sei_processes = [...rascunho.processosSei];
	const links = linksParaGravar(rascunho.personalizados);
	if (!mesmosLinks(linksParaGravar(original.personalizados), links)) corpo.custom_links = links;
	return corpo;
}

/**
 * Corpo do `POST /inline` só com o que mudou (vazio = nada a salvar).
 *
 * Exemplo:
 *   mudancasDoProjeto(original, { ...original, descricao: '  ' })
 *   // → { short_description: null }   (quando havia descrição)
 */
export function mudancasDoProjeto(original: RascunhoDoProjeto, rascunho: RascunhoDoProjeto): ProjectInlinePayload {
	return {
		...mudancasDeTexto(original, rascunho),
		...mudancasDeListas(original, rascunho),
		...mudancasDaEegd(original, rascunho)
	};
}

/** "Salvar" acende com título preenchido e alguma mudança. */
export function podeSalvarProjeto(original: RascunhoDoProjeto, rascunho: RascunhoDoProjeto): boolean {
	return rascunho.titulo.trim() !== '' && Object.keys(mudancasDoProjeto(original, rascunho)).length > 0;
}

/**
 * O "Cancelar" perderia algo? Além do que o "Salvar" gravaria, conta o que a
 * pessoa mexeu e ele não grava: o título apagado e o link novo pela metade.
 *
 * Exemplo: `temAlgoNaoSalvo(original, { ...original, titulo: '' })` → `true`
 */
export function temAlgoNaoSalvo(original: RascunhoDoProjeto, rascunho: RascunhoDoProjeto): boolean {
	return (
		rascunho.titulo.trim() !== original.titulo.trim() ||
		linksPelaMetade(rascunho.personalizados).length > 0 ||
		Object.keys(mudancasDoProjeto(original, rascunho)).length > 0
	);
}

/**
 * Status oferecidos: os do detalhe sem "Finalizado" (o filtro defensivo do
 * `ProjectHeader`: só o Concluir finaliza).
 */
export function opcoesDeStatus(opcoes: readonly ValueLabelOption[]): ValueLabelOption[] {
	return opcoes.filter((opcao) => opcao.value !== 'Finalizado');
}

/** Rótulo do valor escolhido numa lista `{value,label}`; '' ou desconhecido = `vazio`. */
export function rotuloDaOpcao(opcoes: readonly ValueLabelOption[], valor: string, vazio: string): string {
	if (!valor) return vazio;
	return opcoes.find((opcao) => opcao.value === valor)?.label ?? valor;
}

/**
 * Áreas do detalhe (`options.orgaos`, já no escopo da pessoa) no formato da
 * folha de área — o mesmo mapeamento do `orgaoOptions` da página do desktop.
 */
export function areasDoProjeto(
	orgaos: readonly { id: number; sigla: string; nome: string; pai_id: number | null }[]
): OrgaoSelectOption[] {
	return orgaos.map((orgao) => ({
		value: orgao.id,
		label: orgao.sigla,
		sigla: orgao.sigla,
		nome: orgao.nome,
		pai_id: orgao.pai_id
	}));
}

/**
 * Sigla mostrada na linha "Área responsável": a da lista; fora dela (área de
 * fora do escopo), a sigla gravada, como o `fallbackLabel` do desktop.
 */
export function siglaDaArea(
	areas: readonly OrgaoSelectOption[],
	areaId: number | null,
	siglaGravada: string | null
): string {
	if (areaId === null) return '';
	return areas.find((area) => area.value === areaId)?.label ?? siglaGravada ?? '';
}
