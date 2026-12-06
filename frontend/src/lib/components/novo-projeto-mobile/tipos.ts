/**
 * Tipos do Novo projeto no celular (`components/novo-projeto-mobile/`).
 */

/** Opção da `FolhaEscolhaLista` (tipo de entrega, projeto especial, modelo). */
export interface OpcaoDaFolha {
	valor: string;
	rotulo: string;
}

/** Link personalizado em edição (até 3; só os com nome e endereço são gravados). */
export interface LinkPersonalizado {
	label: string;
	url: string;
}

/** Fases do cadastro: os 3 passos que criam, o resumo, uma seção e o fim. */
export type FaseDoCadastro = 'passo1' | 'passo2' | 'passo3' | 'hub' | 'secao' | 'done';

/** Linha da ficha do "Cadastro concluído" ("Área responsável  SUPDADOS"). */
export type { LinhaDaFichaDoCadastro as LinhaDaFicha } from '$lib/utils/cadastroProjeto';
