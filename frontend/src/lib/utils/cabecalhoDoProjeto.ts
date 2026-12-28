/**
 * Nome e área de um projeto que o app JÁ tem em memória (a lista de Projetos ou
 * uma coleção aberta), para o topo nascer com o texto certo enquanto o detalhe
 * carrega. `null` = nenhuma delas o trouxe (link direto, Pendentes, Busca…).
 *
 * Exemplo: `cabecalhoConhecido(3)` → `{ titulo: 'Painel DEGASE', area: 'SUPDADOS' }`
 */
import { peekProjetoEmColecao } from '$lib/api/collections';
import { peekProjetoListado } from '$lib/api/projects';
import { siglaDaAreaDoCartao } from './projetosMobile';

export interface CabecalhoDoProjeto {
	titulo: string;
	area: string;
}

export function cabecalhoConhecido(projetoId: number): CabecalhoDoProjeto | null {
	const listado = peekProjetoListado(projetoId);
	if (listado) return { titulo: listado.titulo, area: siglaDaAreaDoCartao(listado) };
	const naColecao = peekProjetoEmColecao(projetoId);
	return naColecao && { titulo: naColecao.nome, area: naColecao.orgao_sigla?.trim() ?? '' };
}
