/**
 * Grade do índice de Coleções — fonte única para a página e o skeleton (a
 * troca loading → pronto não pode saltar de layout).
 *
 * Por quê colunas automáticas e não `lg:grid-cols-4`: com número fixo de
 * colunas o card só estica quando a tela cresce (vira faixa larga e
 * vazia); aqui a LARGURA do card é que manda e a tela larga ganha colunas.
 * `auto-fill` (e não `auto-fit`) mantém as trilhas vazias, então com poucas
 * coleções o card fica na largura normal em vez de esticar até a borda.
 * `min(100%, …)` deixa a coluna única caber no celular sem overflow.
 *
 * Mínimo de 20.5rem (328px) + gap de 1rem: notebook de 1470px fica com 3 colunas
 * de ~404px (a referência do design) e monitor de 1920px com 4 da mesma largura.
 * É também a largura em que os ícones do cartão "Nova coleção" ainda não
 * encostam no texto: mudou aqui, confira lá.
 *
 * Ex.: `<div class={COLECOES_GRID_CLS}>…cards…</div>`.
 */
export const COLECOES_GRID_CLS =
	'grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,20.5rem),1fr))]';

/**
 * Só Favoritos (estado vazio): as MESMAS colunas da grade cheia, com Favoritos
 * na primeira e o convite da segunda até a última (`2/-1`), então Favoritos tem a
 * largura que teria ao lado de outras coleções. Abaixo de `md` empilha; entre
 * `md` e 820px as duas colunas são fixas, porque ali a grade automática pode
 * cair para uma só e `2/-1` criaria uma coluna fora da tela.
 *
 * Ex.: `<div class={COLECOES_GRID_VAZIO_CLS}><Favoritos/><ColecoesVazio/></div>`.
 */
export const COLECOES_GRID_VAZIO_CLS =
	'grid gap-4 grid-cols-1 items-start md:grid-cols-2 min-[820px]:grid-cols-[repeat(auto-fill,minmax(20.5rem,1fr))] min-[820px]:[&>:last-child]:col-[2/-1]';
