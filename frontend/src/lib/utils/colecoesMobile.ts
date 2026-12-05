/**
 * Regras PURAS das Coleções no celular (`components/colecoes-mobile/`): lista
 * (`/colecoes`, desenho 11-B) e detalhe (`/colecoes/<id>`, desenho 11-C com o
 * topo sóbrio e os cartões da lista de Projetos).
 *
 * Tudo sai do que `GET /api/colecoes`, `GET /api/colecoes/convites` e
 * `GET /api/colecoes/<id>/projetos` já devolvem; o papel do ator decide o que a
 * tela oferece, com as MESMAS regras do desktop (o gate real é do backend).
 *
 * Exemplo:
 *   const { minhas, compartilhadas } = separarColecoes(colecoes);
 *   detalheDaColecao(minhas[0]) // → { projetos: '4 projetos', atrasadas: '20 etapas atrasadas' }
 */

import type {
	ColecaoResumo,
	ConviteColecao,
	ProjetoColecaoRow
} from '$lib/types/collections';
import type { ProjectsVisibilidadePicker } from '$lib/types/projects';
import { plural } from '$lib/utils/colecaoCapa';
import { papelColecaoLabel } from '$lib/utils/colecaoShares';
import type { ProjetoDoCartao } from '$lib/utils/projetosMobile';

/** Espelha `NOME_MAX_COLECAO` do backend (o mesmo teto do modal do desktop). */
export const NOME_MAX_COLECAO = 100;

/** Status em que o projeto pode estar atrasado (os outros não mostram prazo). */
const STATUS_COM_PRAZO = 'Vigente';

/** As duas seções da lista: as minhas (Favoritos primeiro) e as que recebi. */
export interface ColecoesSeparadas {
	minhas: ColecaoResumo[];
	compartilhadas: ColecaoResumo[];
}

/** Linha de dados de uma coleção: "9 projetos" + "40 etapas atrasadas" (vermelho). */
export interface DetalheDaColecao {
	projetos: string;
	/** `null` = nada atrasado (a linha fica só com os projetos). */
	atrasadas: string | null;
}

/** Legenda do cartão de andamento do detalhe. */
export interface LegendaDoAndamento {
	/** "55 de 110 etapas concluídas". */
	etapas: string;
	/** "40 atrasadas" ou "No prazo". */
	prazo: string;
	atrasado: boolean;
}

/** O que o "⋯" do detalhe oferece, na ordem da folha. */
export type AcaoDaColecao = 'adicionar' | 'editar' | 'apagar' | 'sair';

/** Texto da confirmação (mesmo formato de `confirmAction`). */
export interface ConfirmacaoDaColecao {
	title: string;
	description: string;
	confirmLabel: string;
}

/** Mais nova primeiro; empate (mesmo instante) pelo id maior. Favoritos à frente. */
function ordemDaLista(a: ColecaoResumo, b: ColecaoResumo): number {
	if (a.tipo !== b.tipo) return a.tipo === 'favoritos' ? -1 : 1;
	const porCriacao = b.created_at.localeCompare(a.created_at);
	return porCriacao !== 0 ? porCriacao : b.id - a.id;
}

/**
 * Separa "Minhas coleções" (sou dono) de "Compartilhadas comigo", na ordem
 * padrão do desktop: Favoritos primeiro, depois as mais novas.
 *
 * Exemplo:
 *   separarColecoes([piaf, favoritos, dados]) // → { minhas: [favoritos, dados], compartilhadas: [piaf] }
 */
export function separarColecoes(colecoes: readonly ColecaoResumo[]): ColecoesSeparadas {
	const ordenadas = [...colecoes].sort(ordemDaLista);
	return {
		minhas: ordenadas.filter((colecao) => colecao.papel === 'dono'),
		compartilhadas: ordenadas.filter((colecao) => colecao.papel !== 'dono')
	};
}

/**
 * Segunda linha da coleção na lista: projetos e, se houver, as etapas
 * atrasadas (o que a pessoa quer ver de relance).
 *
 * Exemplo:
 *   detalheDaColecao({ projetos: 9, etapas_atrasadas: 40 })
 *   // → { projetos: '9 projetos', atrasadas: '40 etapas atrasadas' }
 */
export function detalheDaColecao(
	colecao: Pick<ColecaoResumo, 'projetos' | 'etapas_atrasadas'>
): DetalheDaColecao {
	const atrasadas = Math.max(0, colecao.etapas_atrasadas ?? 0);
	return {
		projetos: plural(colecao.projetos, 'projeto'),
		atrasadas: atrasadas > 0 ? plural(atrasadas, 'etapa atrasada', 'etapas atrasadas') : null
	};
}

/**
 * "Compartilhada por Flora Chang · leitor" — só para coleção alheia; a minha
 * devolve `null`.
 */
export function procedenciaDaColecao(
	colecao: Pick<ColecaoResumo, 'papel' | 'owner'>
): string | null {
	if (colecao.papel === 'dono') return null;
	const papel = papelColecaoLabel(colecao.papel).toLowerCase();
	const quem = colecao.owner?.nome;
	return quem ? `Compartilhada por ${quem} · ${papel}` : `Compartilhada com você · ${papel}`;
}

/**
 * Frase do convite pendente: "Beatriz Gomes convidou você para editar". Antes
 * do aceite a API não diz quantos projetos há (só metadados).
 */
export function fraseDoConvite(convite: Pick<ConviteColecao, 'owner' | 'papel'>): string {
	const quem = convite.owner?.nome ?? 'Alguém';
	const para = convite.papel === 'editor' ? 'para editar' : 'para ver';
	return `${quem} convidou você ${para}`;
}

/**
 * Legenda do cartão de andamento do detalhe: "55 de 110 etapas concluídas" e
 * "40 atrasadas" (vermelho) ou "No prazo".
 *
 * Exemplo:
 *   legendaDoAndamento({ etapas_total: 110, etapas_concluidas: 55, etapas_atrasadas: 40 })
 *   // → { etapas: '55 de 110 etapas concluídas', prazo: '40 atrasadas', atrasado: true }
 */
export function legendaDoAndamento(
	colecao: Pick<ColecaoResumo, 'etapas_total' | 'etapas_concluidas' | 'etapas_atrasadas'>
): LegendaDoAndamento {
	const total = Math.max(0, colecao.etapas_total ?? 0);
	const concluidas = Math.min(Math.max(0, colecao.etapas_concluidas ?? 0), total);
	const atrasadas = Math.max(0, colecao.etapas_atrasadas ?? 0);
	const palavra = total === 1 ? 'etapa concluída' : 'etapas concluídas';
	return {
		etapas: `${concluidas} de ${total} ${palavra}`,
		prazo: atrasadas > 0 ? plural(atrasadas, 'atrasada') : 'No prazo',
		atrasado: atrasadas > 0
	};
}

/** Linha da coleção no formato do cartão da lista de Projetos. */
export function projetoDoCartao(linha: ProjetoColecaoRow): ProjetoDoCartao {
	return {
		id: linha.id,
		titulo: linha.nome,
		etapas_concluidas: linha.etapas_concluidas,
		total_workflow_etapas: linha.etapas_total,
		orgao: null,
		orgao_sigla: linha.orgao_sigla
	};
}

/**
 * Direita da legenda do cartão: como na lista de Projetos, só projeto vigente
 * tem prazo ("Com atraso"/"No prazo"); os outros ficam sem legenda (`null`).
 */
export function atrasoDaLinha(linha: Pick<ProjetoColecaoRow, 'status' | 'atrasado'>): boolean | null {
	if (linha.status !== STATUS_COM_PRAZO) return null;
	return linha.atrasado;
}

/** Dono e editor incluem projetos; leitor só lê. */
export function podeAdicionarProjetos(colecao: Pick<ColecaoResumo, 'papel'>): boolean {
	return colecao.papel === 'dono' || colecao.papel === 'editor';
}

/**
 * Ações do "⋯" por papel: dono adiciona, edita e apaga (Favoritos só
 * adiciona); editor adiciona e sai; leitor só sai.
 *
 * Exemplo:
 *   acoesDaColecao({ papel: 'editor', tipo: 'custom' }) // → ['adicionar', 'sair']
 */
export function acoesDaColecao(colecao: Pick<ColecaoResumo, 'papel' | 'tipo'>): AcaoDaColecao[] {
	const acoes: AcaoDaColecao[] = podeAdicionarProjetos(colecao) ? ['adicionar'] : [];
	if (colecao.tipo === 'favoritos') return acoes;
	if (colecao.papel === 'dono') return [...acoes, 'editar', 'apagar'];
	return [...acoes, 'sair'];
}

/**
 * O que o seletor de projetos pode listar sem o lote falhar no meio (mesma
 * regra do desktop): Favoritos tudo; dono `propria`; editor `area`.
 */
export function visibilidadeDoSeletor(
	colecao: Pick<ColecaoResumo, 'papel' | 'tipo'>
): ProjectsVisibilidadePicker | undefined {
	if (colecao.tipo === 'favoritos') return undefined;
	return colecao.papel === 'dono' ? 'propria' : 'area';
}

/** Marca/desmarca um projeto na seleção múltipla (ordem de toque preservada). */
export function alternarNaSelecao(ids: readonly number[], id: number): number[] {
	return ids.includes(id) ? ids.filter((atual) => atual !== id) : [...ids, id];
}

/** Nome aceitável: algo além de espaço e dentro do teto do backend. */
export function nomeDeColecaoValido(nome: string): boolean {
	const limpo = nome.trim();
	return limpo.length > 0 && limpo.length <= NOME_MAX_COLECAO;
}

/** Aviso depois de incluir: "1 projeto adicionado" / "3 projetos adicionados". */
export function avisoDeAdicionados(quantos: number): string {
	return plural(quantos, 'projeto adicionado', 'projetos adicionados');
}

/** Confirmação de apagar (texto neutro: os projetos ficam intactos). */
export function confirmacaoDeApagar(nome: string): ConfirmacaoDaColecao {
	return {
		title: `Apagar a coleção "${nome}"?`,
		description:
			'Os projetos continuam intactos — apenas a coleção deixa de existir. Esta ação não pode ser desfeita.',
		confirmLabel: 'Apagar coleção'
	};
}
