/**
 * O tempo em que o assistente está na tela. O cérebro (nucleo/) nasceu para uma página que nunca desmonta: aqui os ouvintes e os
 * temporizadores dele ficam presos ao projeto aberto, e o estado dos módulos volta ao começo na saída.
 *
 * Ouvinte posto enquanto os módulos carregam é fixo: volta a cada entrada. Posto com o assistente na tela, vale até a saída.
 */
type Tarefa = () => void;
interface Fixo {
	alvo: EventTarget;
	tipo: string;
	ouvir: EventListenerOrEventListenerObject;
	opcoes: AddEventListenerOptions;
}

let mesa: AbortController | null = null;
let carregando = true;
const fixos: Fixo[] = [];
const naSaida: Tarefa[] = [];
let destaVez: Tarefa[] = [];
const relogios = new Set<number>();
const repetidos = new Set<number>();
const quadros = new Set<number>();

const emOpcoes = (o?: boolean | AddEventListenerOptions): AddEventListenerOptions =>
	typeof o === 'object' ? o : { capture: !!o };

/** Como `alvo.addEventListener`, mas o ouvinte sai com o assistente. */
export function noAlvo(
	alvo: EventTarget,
	tipo: string,
	ouvir: EventListenerOrEventListenerObject,
	opcoes?: boolean | AddEventListenerOptions
): void {
	const o = emOpcoes(opcoes);
	if (mesa) alvo.addEventListener(tipo, ouvir, { ...o, signal: o.signal ?? mesa.signal });
	else if (carregando) fixos.push({ alvo, tipo, ouvir, opcoes: o });
}

export function addEventListener(
	tipo: string,
	ouvir: EventListenerOrEventListenerObject,
	opcoes?: boolean | AddEventListenerOptions
): void {
	noAlvo(window, tipo, ouvir, opcoes);
}

/** Depois da saída, não agenda mais nada: o que sobrou de um pedido interrompido para ali. */
export function setTimeout(f: Tarefa, ms = 0): number {
	if (!mesa) return 0;
	const id = window.setTimeout(() => {
		relogios.delete(id);
		f();
	}, ms);
	relogios.add(id);
	return id;
}

export function clearTimeout(id?: number): void {
	window.clearTimeout(id);
	if (id) relogios.delete(id);
}

export function setInterval(f: Tarefa, ms: number): number {
	if (!mesa) return 0;
	const id = window.setInterval(f, ms);
	repetidos.add(id);
	return id;
}

export function clearInterval(id?: number): void {
	window.clearInterval(id);
	if (id) repetidos.delete(id);
}

export function requestAnimationFrame(f: FrameRequestCallback): number {
	if (!mesa) return 0;
	const id = window.requestAnimationFrame((t) => {
		quadros.delete(id);
		f(t);
	});
	quadros.add(id);
	return id;
}

export function cancelAnimationFrame(id: number): void {
	window.cancelAnimationFrame(id);
	quadros.delete(id);
}

/** Roda em toda saída: é onde cada módulo devolve o seu estado ao começo. */
export function aoSair(f: Tarefa): void {
	naSaida.push(f);
}

/** Roda só na próxima saída: desfaz o que foi ligado nesta entrada. */
export function nestaVez(f: Tarefa): void {
	destaVez.push(f);
}

/** Interrompe o que ainda estiver a caminho do servidor quando o assistente sai. */
export const sinalDoCiclo = (): AbortSignal | undefined => mesa?.signal;

export function comecar(): void {
	if (mesa) throw new Error('O assistente já está na tela: chame acabar() antes de comecar().');
	carregando = false;
	mesa = new AbortController();
	const { signal } = mesa;
	for (const { alvo, tipo, ouvir, opcoes } of fixos)
		alvo.addEventListener(tipo, ouvir, { ...opcoes, signal });
}

function emSeguranca(f: Tarefa): void {
	try {
		f();
	} catch (erro) {
		console.error(erro);
	}
}

/** Uma volta do navegador: os pedidos interrompidos terminam de cair antes de o estado voltar ao começo. */
const umaVolta = (): Promise<void> => new Promise((ok) => window.setTimeout(ok, 0));

/** Desliga tudo já; a promessa se cumpre quando dá para começar de novo. */
export async function acabar(): Promise<void> {
	if (!mesa) return;
	destaVez.splice(0).reverse().forEach(emSeguranca);
	mesa.abort();
	mesa = null;
	relogios.forEach((id) => window.clearTimeout(id));
	repetidos.forEach((id) => window.clearInterval(id));
	quadros.forEach((id) => window.cancelAnimationFrame(id));
	[relogios, repetidos, quadros].forEach((l) => l.clear());
	await umaVolta();
	naSaida.forEach(emSeguranca);
}

/** Para os testes: o que ainda está agendado. */
export const pendentes = (): number => relogios.size + repetidos.size + quadros.size;
