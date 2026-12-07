/**
 * Regras da lista de notificações comuns ao menu do sino do desktop
 * (`NotificationBell`) e à página Notificações do celular
 * (`notificacoes-mobile/NotificacoesMobile`): abrir (listar e, em seguida,
 * marcar todas como lidas), o título de reserva, o texto "ator + mensagem"
 * sem o nome repetido, o tempo relativo e a linha dos convites pendentes.
 *
 * Exemplo:
 *   const naoLidas = await abrirNotificacoes(
 *     { listar: fetchNotificacoes, marcarLidas: marcarNotificacoesLidas },
 *     { aoListar: (lista) => (itens = lista.items) }
 *   );
 *   const { ator, mensagem } = textoDaNotificacao(item.actor_name, item.message);
 */

import type {
	NotificacaoConviteResumo,
	NotificacaoListResult,
	NotificacaoMarcarLidasResult
} from '$lib/types/notifications';

/** Título do item que chega sem título (o mesmo do desktop). */
export const TITULO_DE_RESERVA = 'Atualização';

/** Título exibido: o gravado ou, vazio, "Atualização". */
export function tituloDaNotificacao(titulo: string | null | undefined): string {
	return (titulo ?? '').trim() || TITULO_DE_RESERVA;
}

/** O par exibido na linha: o ator em destaque e, depois, a mensagem. */
export interface TextoDaNotificacao {
	/** Nome do ator ("" quando não há ator). */
	ator: string;
	/** A mensagem, sem o nome do ator quando ela já começava com ele. */
	mensagem: string;
}

/** Espaços em sequência viram um só (o backend junta assim ao truncar a mensagem). */
function espacosUnicos(texto: string): string {
	return texto.replace(/\s+/g, ' ').trim();
}

/** Mesmo nome sem diferença de maiúsculas (acento conta: "Jose" ≠ "José"). */
function mesmoNome(a: string, b: string): boolean {
	return a.localeCompare(b, 'pt-BR', { sensitivity: 'accent' }) === 0;
}

/**
 * O que vem depois do nome, se a mensagem começa com o nome INTEIRO
 * ("Ana" não casa com "Anabela alterou…"); senão, `null`.
 */
function restoDepoisDoNome(mensagem: string, nome: string): string | null {
	if (!mesmoNome(mensagem.slice(0, nome.length), nome)) return null;
	const resto = mensagem.slice(nome.length);
	if (resto !== '' && !resto.startsWith(' ')) return null;
	return resto.trimStart();
}

/**
 * "Ator + mensagem" com o nome do ator UMA vez. As notificações de tarefa e de
 * coleção já gravam a frase inteira ("Madalena Alves alterou o status…") E o
 * ator; as de projeto gravam só a ação ("Alterou data de fim…"). Sem isto, a
 * linha dizia "Madalena Alves Madalena Alves alterou…" (defeito 41).
 *
 * Exemplo:
 *   textoDaNotificacao('Ana Lima', 'Ana Lima finalizou a tarefa "X".')
 *   // → { ator: 'Ana Lima', mensagem: 'finalizou a tarefa "X".' }
 */
export function textoDaNotificacao(nomeDoAtor: string, mensagem: string): TextoDaNotificacao {
	const ator = espacosUnicos(nomeDoAtor ?? '');
	const texto = espacosUnicos(mensagem ?? '');
	if (ator === '') return { ator, mensagem: texto };
	return { ator, mensagem: restoDepoisDoNome(texto, ator) ?? texto };
}

/**
 * Tempo relativo em PT a partir de ISO 8601 ("agora mesmo", "há 5 min",
 * "há 2 dias", "há 4 meses"); data ausente ou inválida devolve "".
 */
export function tempoRelativoDaNotificacao(iso: string | null, agora: number = Date.now()): string {
	if (!iso) return '';
	const quando = Date.parse(iso);
	if (Number.isNaN(quando)) return '';
	const segundos = Math.round((agora - quando) / 1000);
	if (segundos < 45) return 'agora mesmo';
	const minutos = Math.round(segundos / 60);
	if (minutos < 60) return `há ${minutos} min`;
	const horas = Math.round(minutos / 60);
	if (horas < 24) return `há ${horas} h`;
	return tempoEmDias(Math.round(horas / 24));
}

/** Dias em diante: dias, semanas, meses e anos, no singular ou no plural. */
function tempoEmDias(dias: number): string {
	if (dias < 7) return `há ${dias} dia${dias > 1 ? 's' : ''}`;
	const semanas = Math.round(dias / 7);
	if (semanas < 5) return `há ${semanas} semana${semanas > 1 ? 's' : ''}`;
	const meses = Math.round(dias / 30);
	if (meses < 12) return `há ${meses} ${meses > 1 ? 'meses' : 'mês'}`;
	const anos = Math.round(dias / 365);
	return `há ${anos} ano${anos > 1 ? 's' : ''}`;
}

/** Texto da linha de convites: "1 convite aguardando resposta". */
export function rotuloDosConvites(quantidade: number): string {
	return quantidade === 1
		? '1 convite aguardando resposta'
		: `${quantidade} convites aguardando resposta`;
}

/** Um convite leva direto à página dele (Aceitar/Recusar); vários, ao índice. */
export function hrefDosConvites(
	convites: readonly NotificacaoConviteResumo[],
	base: string
): string {
	if (convites.length === 1) return `${base}/colecoes/${convites[0].collection_id}`;
	return `${base}/colecoes`;
}

/** As duas chamadas da API que "abrir as notificações" usa (injetáveis no teste). */
export interface AcessoANotificacoes {
	listar(signal?: AbortSignal): Promise<NotificacaoListResult>;
	marcarLidas(signal?: AbortSignal): Promise<NotificacaoMarcarLidasResult>;
}

export interface AberturaDasNotificacoes {
	/** A lista chegou (ainda com `is_unread` de antes): a tela já a mostra. */
	aoListar: (lista: NotificacaoListResult) => void;
	signal?: AbortSignal;
}

/**
 * Abrir = carregar as 20 mais recentes e logo marcar todas como lidas (regra
 * do desktop desde o v4.5). Devolve quantas não lidas sobraram: 0 ou, se
 * marcar falhou, as de antes (a lista já carregada não se perde por isso).
 * Erro ao LISTAR sobe para quem chamou.
 */
export async function abrirNotificacoes(
	acesso: AcessoANotificacoes,
	abertura: AberturaDasNotificacoes
): Promise<number> {
	const lista = await acesso.listar(abertura.signal);
	abertura.aoListar(lista);
	try {
		const marcadas = await acesso.marcarLidas(abertura.signal);
		return marcadas.unread_count;
	} catch {
		return lista.unread_count;
	}
}
