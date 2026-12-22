/**
 * Regras PURAS de Admin › Novidades (`/admin/novidades`). `percentualDeVistas` e
 * `dataDaPublicacao` servem ao desktop e ao celular; as frases são só do celular,
 * que corrige o plural ("para 1 pessoa") sem mexer nos textos do desktop.
 *
 * Exemplo:
 *   alcanceDaNovidade({ vistas: 1, concluidas: 1 }, 68) // → '1 de 68 pessoas viram · 1 até o fim'
 */

import type { NovidadeAdmin } from '$lib/types/novidades';

const DATA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });

/** ISO → "5 de nov. de 2026". */
export function dataDaPublicacao(iso: string): string {
	return DATA.format(new Date(iso));
}

/** Largura da barra de alcance (0 a 100); sem usuários ativos, 0. */
export function percentualDeVistas(item: Pick<NovidadeAdmin, 'vistas'>, total: number): number {
	return total > 0 ? Math.min(100, Math.round((item.vistas / total) * 100)) : 0;
}

export function contagemDeNovidades(total: number): string {
	return `${total} ${total === 1 ? 'novidade' : 'novidades'}`;
}

/** "1 de 68 pessoas viram · 1 até o fim". */
export function alcanceDaNovidade(
	item: Pick<NovidadeAdmin, 'vistas' | 'concluidas'>,
	total: number
): string {
	const viram = total === 1 ? 'pessoa viu' : 'pessoas viram';
	return `${item.vistas} de ${total} ${viram} · ${item.concluidas} até o fim`;
}

/** Texto da pergunta de "Mostrar de novo". */
export function mensagemDeMostrarDeNovo(vistas: number): string {
	if (vistas === 1) {
		return 'Ela volta a abrir sozinha para 1 pessoa que já viu, na próxima vez que entrar.';
	}
	return `Ela volta a abrir sozinha para as ${vistas} pessoas que já viram, na próxima vez que entrarem.`;
}

/** Aviso depois de "Mostrar de novo". */
export function avisoDeMostradaDeNovo(titulo: string, pessoas: number): string {
	return `"${titulo}" vai aparecer de novo para ${pessoas} ${pessoas === 1 ? 'pessoa' : 'pessoas'}.`;
}
