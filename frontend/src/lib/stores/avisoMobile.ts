/**
 * Aviso (toast) do app mobile: um de cada vez, escuro, acima da barra de abas,
 * com check verde e um link opcional à direita ("Ver"). Some sozinho. Quem
 * desenha é `components/mobile/AvisoMobile.svelte`, montado uma vez pelo
 * `ShellMobile` — as telas só chamam `mostrar`.
 *
 * O ponto final do texto sai aqui (`utils/pontoFinal`): nenhum aviso do celular
 * termina com ponto, mesmo os que repetem o texto do desktop.
 *
 * Diferente do `flash` (canto superior, pilha, categorias), que continua sendo
 * o aviso do desktop e dos erros do servidor.
 *
 * Exemplo:
 *   import { avisoMobile } from '$lib/stores/avisoMobile';
 *   avisoMobile.mostrar({ texto: 'Etapa adicionada', acao: { rotulo: 'Ver', aoTocar: () => destacar(id) } });
 *   avisoMobile.mostrar({ texto: 'Tarefa criada', acao: { rotulo: 'Ver', href: `/projetos/${id}` } });
 */

import { writable, type Readable } from 'svelte/store';
import { semPontoFinal } from '$lib/utils/pontoFinal';

/** Ação à direita do aviso: um link (`href`) ou um toque na própria tela (`aoTocar`). */
export interface AcaoDoAviso {
	rotulo: string;
	href?: string;
	aoTocar?: () => void;
}

export interface PedidoDeAviso {
	texto: string;
	/**
	 * Fim da frase que nunca é cortado: o `texto` longo é que encolhe
	 * ("Portal de Transpar… excluído").
	 */
	fim?: string;
	acao?: AcaoDoAviso;
	/** Texto que não cabe numa linha: quebra (15) em vez de cortar com reticências. */
	quebra?: boolean;
	/** Tempo na tela (ms); padrão `DURACAO_AVISO_MS`. */
	duracaoMs?: number;
}

/** O aviso na tela; `id` muda a cada `mostrar` (o leitor de tela reanuncia). */
export interface AvisoAtual {
	id: number;
	texto: string;
	fim?: string;
	acao: AcaoDoAviso | null;
	quebra?: boolean;
}

/** Relógio injetável (os testes trocam por um falso). */
export interface RelogioDoAviso {
	agendar: (funcao: () => void, ms: number) => unknown;
	cancelar: (agendamento: unknown) => void;
}

export interface AvisoMobileStore extends Readable<AvisoAtual | null> {
	mostrar: (pedido: PedidoDeAviso) => void;
	fechar: () => void;
}

/** Tempo para ler uma frase curta e alcançar o "Ver". */
export const DURACAO_AVISO_MS = 4000;

const RELOGIO_DO_NAVEGADOR: RelogioDoAviso = {
	agendar: (funcao, ms) => setTimeout(funcao, ms),
	cancelar: (agendamento) => clearTimeout(agendamento as ReturnType<typeof setTimeout>)
};

/** Cria o store; o app usa a instância única `avisoMobile`. */
export function criarAvisoMobile(relogio: RelogioDoAviso = RELOGIO_DO_NAVEGADOR): AvisoMobileStore {
	const atual = writable<AvisoAtual | null>(null);
	let proximoId = 1;
	let agendamento: unknown = null;

	function cancelarSaida(): void {
		if (agendamento !== null) relogio.cancelar(agendamento);
		agendamento = null;
	}

	function fechar(): void {
		cancelarSaida();
		atual.set(null);
	}

	function mostrar(pedido: PedidoDeAviso): void {
		cancelarSaida();
		atual.set({
			id: proximoId++,
			texto: pedido.fim ? pedido.texto : semPontoFinal(pedido.texto),
			fim: pedido.fim,
			acao: pedido.acao ?? null,
			quebra: pedido.quebra
		});
		agendamento = relogio.agendar(fechar, pedido.duracaoMs ?? DURACAO_AVISO_MS);
	}

	return { subscribe: atual.subscribe, mostrar, fechar };
}

export const avisoMobile: AvisoMobileStore = criarAvisoMobile();
