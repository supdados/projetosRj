/**
 * Tudo o que a Observação pode mencionar, tirado do detalhe do projeto. A menção guarda só tipo e
 * identificador; o nome mostrado é sempre o de agora. O que não está aqui (excluído ou fora do
 * alcance de quem lê) aparece como texto comum, com o último nome conhecido.
 */

import type { EtapaDetail, ProjectDetail, ProjectDetailData } from '$lib/types/projectDetail';
import { formatIsoDatePartsBR } from '$lib/utils/dateFormat';
import { codigosDasEtapas } from '$lib/utils/etapasMobile';
import type { ItemDeMencao, RefDaMencao, TipoDeMencao } from './tipos';

export const GRUPOS: readonly { tipo: TipoDeMencao; titulo: string }[] = [
	{ tipo: 'sei', titulo: 'SEI' },
	{ tipo: 'documento', titulo: 'Documentos' },
	{ tipo: 'etapa', titulo: 'Etapas' },
	{ tipo: 'tarefa', titulo: 'Tarefas' },
	{ tipo: 'link', titulo: 'Links' },
	{ tipo: 'data', titulo: 'Datas' },
	{ tipo: 'area', titulo: 'Áreas' }
];

/** Limite do servidor para o nome guardado na menção. */
const MAXIMO_DO_NOME = 300;

/** Espaços viram um só; o corte não deixa meio emoji no fim. */
const umaLinha = (texto: string | null | undefined): string =>
	(texto ?? '')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, MAXIMO_DO_NOME)
		.replace(/[\uD800-\uDBFF]$/, '')
		.trimEnd();

function seis(projeto: ProjectDetail): ItemDeMencao[] {
	const numeros = projeto.sei_processes ?? (projeto.sei_process ? [projeto.sei_process] : []);
	return numeros.map((numero) => ({ tipo: 'sei', id: numero, nome: numero }));
}

function documentos(dados: ProjectDetailData): ItemDeMencao[] {
	return (dados.documentos ?? []).map((documento) => ({
		tipo: 'documento',
		id: String(documento.id),
		nome: umaLinha(documento.nome),
		documento
	}));
}

function tarefas(dados: ProjectDetailData, codigos: ReadonlyMap<number, string>): ItemDeMencao[] {
	return (dados.tarefas_para_mencao ?? []).map(({ id, nome, etapa_id, arquivada }) => ({
		tipo: 'tarefa',
		id: String(id),
		nome: umaLinha(nome),
		detalhe: etapa_id === null ? undefined : codigos.get(etapa_id),
		oculto: arquivada
	}));
}

function links(projeto: ProjectDetail): ItemDeMencao[] {
	const fixos: [string, string, string | null][] = [
		['github', 'GitHub', projeto.github_link],
		['documentacao', 'Documentação', projeto.documentation_link],
		['produto', 'Produto', projeto.product_link]
	];
	const personalizados = (projeto.custom_links ?? []).map(
		({ label, url }): [string, string, string] => [`url:${url}`, umaLinha(label) || 'Link', url]
	);
	return [...fixos, ...personalizados].flatMap(([id, nome, url]) =>
		url?.trim() ? [{ tipo: 'link' as const, id, nome, detalhe: url }] : []
	);
}

function data(id: string, iso: string | null, detalhe: string): ItemDeMencao[] {
	return iso ? [{ tipo: 'data', id, nome: formatIsoDatePartsBR(iso), detalhe }] : [];
}

const nomeDaEtapa = (etapa: EtapaDetail, codigos: ReadonlyMap<number, string>): string =>
	umaLinha(etapa.descricao) || `Etapa ${codigos.get(etapa.id) ?? etapa.id}`;

/** Responsáveis de uma etapa como itens de área; sem lista, o texto legado. */
function areasDaEtapa(etapa: EtapaDetail): ItemDeMencao[] {
	const lista = etapa.responsaveis?.length
		? etapa.responsaveis
		: [{ area_id: null, label: etapa.responsavel ?? '' }];
	return lista.flatMap(({ area_id, label }) => {
		const nome = umaLinha(label);
		if (!nome) return [];
		const id = area_id === null ? `nome:${nome}` : `area:${area_id}`;
		return [{ tipo: 'area' as const, id, nome, detalhe: 'Responsável' }];
	});
}

function areas(dados: ProjectDetailData): ItemDeMencao[] {
	const doProjeto: [string, string | null, string][] = [
		['area', dados.project.orgao_sigla, 'Área Responsável'],
		['orgao', dados.project.orgao, 'Órgão']
	];
	return [
		...doProjeto.flatMap(([id, nome, detalhe]) =>
			umaLinha(nome) ? [{ tipo: 'area' as const, id, nome: umaLinha(nome), detalhe }] : []
		),
		...dados.etapas.flatMap(areasDaEtapa)
	];
}

/** Repetidos (a mesma área em várias etapas, dois links iguais) entram uma vez. */
function semRepetir(itens: readonly ItemDeMencao[]): ItemDeMencao[] {
	const vistos = new Set<string>();
	return itens.filter(({ tipo, id }) => {
		const chave = `${tipo} ${id}`;
		if (vistos.has(chave)) return false;
		vistos.add(chave);
		return true;
	});
}

/** Todos os itens do projeto, na ordem dos grupos do menu. */
export function itensDeMencao(dados: ProjectDetailData): ItemDeMencao[] {
	const { project, etapas, derived } = dados;
	const codigos = codigosDasEtapas(project.id, etapas);
	return semRepetir([
		...seis(project),
		...documentos(dados),
		...etapas.map(
			(etapa): ItemDeMencao => ({
				tipo: 'etapa',
				id: String(etapa.id),
				nome: nomeDaEtapa(etapa, codigos),
				detalhe: codigos.get(etapa.id)
			})
		),
		...tarefas(dados, codigos).filter((tarefa) => tarefa.nome),
		...links(project),
		...data('inicio', derived.data_inicio_projeto, 'Início do projeto'),
		...data('fim', derived.data_fim_projeto, 'Fim do projeto'),
		...etapas.flatMap((etapa) => {
			const nome = nomeDaEtapa(etapa, codigos);
			return [
				...data(`inicio-${etapa.id}`, etapa.data_inicio, `Início de ${nome}`),
				...data(`fim-${etapa.id}`, etapa.data_fim, `Fim de ${nome}`)
			];
		}),
		...areas(dados)
	]);
}

export function acharItem(
	itens: readonly ItemDeMencao[],
	ref: RefDaMencao
): ItemDeMencao | undefined {
	if (ref.tipo !== 'sei') return itens.find((i) => i.tipo === ref.tipo && i.id === ref.id);
	const numero = ref.id.toLowerCase();
	return itens.find((i) => i.tipo === 'sei' && i.id.toLowerCase() === numero);
}

const limpo = (texto: string): string => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const digitos = (texto: string): string => texto.replace(/\D/g, '');

/**
 * Lista do "@": filtra por nome, detalhe e título do grupo; número acha SEI sem olhar as barras.
 *
 * Exemplo: `buscarItens(itens, 'prot')` → a etapa "Protótipo" e as datas dela
 */
export function buscarItens(itens: readonly ItemDeMencao[], texto: string): ItemDeMencao[] {
	if (/^\s/.test(texto)) return [];
	const busca = limpo(texto);
	const palavras = busca.split(/\s+/).filter(Boolean);
	const numero = /^(sei)?[\s\d/.-]*$/.test(busca) ? digitos(busca) : '';
	return GRUPOS.flatMap(({ tipo, titulo }) =>
		itens.filter((item) => {
			if (item.tipo !== tipo || item.oculto) return false;
			const alvo = limpo(`${item.nome} ${item.detalhe ?? ''} ${titulo}`);
			if (palavras.every((palavra) => alvo.includes(palavra))) return true;
			return tipo === 'sei' && numero !== '' && digitos(item.nome).includes(numero);
		})
	);
}

/** SEIs cujo número começa pelos dígitos escritos, sem olhar "SEI-" nem barras. */
export function buscarSei(itens: readonly ItemDeMencao[], texto: string): ItemDeMencao[] {
	return itens.filter((i) => i.tipo === 'sei' && digitos(i.nome).startsWith(digitos(texto)));
}

/**
 * A etapa a que a menção leva: ela mesma, a da data ou a primeira com aquela área; `null` nos
 * outros casos e quando a etapa não existe mais.
 */
export function etapaDaMencao(dados: ProjectDetailData, ref: RefDaMencao): number | null {
	const { etapas } = dados;
	if (ref.tipo === 'area') {
		return etapas.find((e) => areasDaEtapa(e).some((area) => area.id === ref.id))?.id ?? null;
	}
	const numero =
		ref.tipo === 'etapa' ? ref.id : ref.tipo === 'data' ? /^(?:inicio|fim)-(\d+)$/.exec(ref.id)?.[1] : null;
	if (!numero) return null;
	return etapas.find((etapa) => String(etapa.id) === numero)?.id ?? null;
}
