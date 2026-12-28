/**
 * O que cada seção do Novo projeto no celular grava (Objetivos, Detalhes e
 * Links) e a regra de quem sai dela: só vai ao servidor o que mudou desde a
 * última gravação, e item digitado pela metade não some calado.
 *
 * A seção Etapas fica fora: ela não grava campos, importa um modelo.
 *
 * Exemplo:
 *   secaoMudou(gravado, retratar(), 1) // Detalhes: há o que salvar?
 *   pendenciaDaSecao(1, '38000', [])   // { aviso: 'O número…', aoSair: '…' }
 */

import type {
	DetailsSectionPayload,
	GoalsSectionPayload,
	LinksSectionPayload
} from '$lib/api/projectSections';
import { hasMinimumSeiDigits, seiDigitsOnly } from '$lib/utils/seiFormat';

export interface ObjetivosDoCadastro {
	objetivoId: string;
	resultadoId: string;
	indicadoresMarcados: number[];
}

export interface DetalhesDoCadastro {
	orgao: string;
	tipoDeEntrega: string;
	projetoEspecial: string;
	processosSei: string[];
	observacao: string;
}

export interface LinkDigitado {
	label: string;
	url: string;
}

export interface LinksDoCadastro {
	github: string;
	documentacao: string;
	produto: string;
	personalizados: LinkDigitado[];
}

/** Os campos das três seções num momento (o último gravado ou o da tela). */
export interface RetratoDasSecoes {
	objetivos: ObjetivosDoCadastro;
	detalhes: DetalhesDoCadastro;
	links: LinksDoCadastro;
}

/** Nome, no retrato, da seção em cada posição de `SECOES_DO_CADASTRO`. */
export const CAMPOS_DAS_SECOES = ['objetivos', 'detalhes', 'links'] as const;

export function corpoDosObjetivos(campos: ObjetivosDoCadastro): GoalsSectionPayload {
	return {
		objetivo_id: campos.objetivoId ? Number(campos.objetivoId) : null,
		resultado_esperado_id: campos.resultadoId ? Number(campos.resultadoId) : null,
		indicadores_ids: campos.indicadoresMarcados,
		abep_indicator: ''
	};
}

export function corpoDosDetalhes(campos: DetalhesDoCadastro): DetailsSectionPayload {
	return {
		orgao: campos.orgao.trim(),
		delivery_type: campos.tipoDeEntrega,
		special_project: campos.projetoEspecial,
		sei_processes: campos.processosSei,
		observacao: campos.observacao.trim()
	};
}

const linkCompleto = (link: LinkDigitado): boolean => link.label.trim() !== '' && link.url.trim() !== '';
const linkPelaMetade = (link: LinkDigitado): boolean => (link.label.trim() !== '') !== (link.url.trim() !== '');

/** Só os links com nome E endereço (o servidor recusa os outros). */
export function linksCompletos<T extends LinkDigitado>(links: readonly T[]): T[] {
	return links.filter(linkCompleto);
}

export function corpoDosLinks(campos: LinksDoCadastro): LinksSectionPayload {
	return {
		github_link: campos.github.trim(),
		documentation_link: campos.documentacao.trim(),
		product_link: campos.produto.trim(),
		custom_links: linksCompletos(campos.personalizados).map((link) => ({
			label: link.label.trim(),
			url: link.url.trim()
		}))
	};
}

function corpoDaSecao(retrato: RetratoDasSecoes, secao: number): object | null {
	if (secao === 0) return corpoDosObjetivos(retrato.objetivos);
	if (secao === 1) return corpoDosDetalhes(retrato.detalhes);
	if (secao === 2) return corpoDosLinks(retrato.links);
	return null;
}

/**
 * A seção tem o que gravar? Compara o que IRIA ao servidor, então espaço
 * sobrando ou link em branco não contam. Etapas (3) nunca muda.
 */
export function secaoMudou(gravado: RetratoDasSecoes, atual: RetratoDasSecoes, secao: number): boolean {
	return JSON.stringify(corpoDaSecao(gravado, secao)) !== JSON.stringify(corpoDaSecao(atual, secao));
}

export interface PendenciaDaSecao {
	/** Ao tocar em "Continuar": o que falta. */
	aviso: string;
	/** Ao sair: o que fica de fora. */
	aoSair: string;
}

/** Item digitado pela metade, que não dá para gravar; `null` = nada pendente. */
export function pendenciaDaSecao(
	secao: number,
	seiDigitado: string,
	personalizados: readonly LinkDigitado[]
): PendenciaDaSecao | null {
	if (secao === 1 && seiDigitsOnly(seiDigitado) !== '' && !hasMinimumSeiDigits(seiDigitado)) {
		return {
			aviso: 'O número do processo SEI está incompleto.',
			aoSair: 'O número do processo SEI está incompleto e não será salvo.'
		};
	}
	if (secao === 2 && personalizados.some(linkPelaMetade)) {
		return {
			aviso: 'Falta o nome ou o endereço do link personalizado.',
			aoSair: 'Falta o nome ou o endereço do link personalizado, e ele não será salvo.'
		};
	}
	return null;
}
