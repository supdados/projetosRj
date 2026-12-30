/**
 * A fila entre o espelho e o servidor. O espelho muda na hora; cada conjunto de mudanças vira um lote, e os lotes saem
 * um de cada vez, na ordem. Enquanto um lote anda, o espelho é o que o servidor tem mais o que falta gravar: a mudança
 * que alguém fizer no meio aparece, e a que falhar volta sozinha.
 */
import { ApiClientError } from '$lib/api/client';
import { idReal, ligarGravador, trocarId, trocarTabelas, type Gravador } from '../portas/loja';
import { aplicarPendentes } from './espelho';
import { traduzir, type Contexto, type Operacao } from './operacoes';
import type { Mudanca, Tabelas } from './tabelas';
import type { FalhaAoGravar } from './tipos';

const SEM_CONEXAO = 'Não consegui falar com o servidor. Confira a conexão.';

/** O servidor não diz qual dos dois, de propósito. */
const NAO_EXISTE = 'Este item não existe mais, ou você perdeu o acesso a ele.';

interface Lote {
	operacoes: Operacao[];
	/** O que ainda não está no servidor. */
	faltam: Mudanca[];
	fim: Promise<FalhaAoGravar | null>;
	terminar(falha: FalhaAoGravar | null): void;
}

export interface OpcoesDaFila {
	/** Lido a cada operação: pessoas, áreas e catálogo podem ter mudado. */
	contexto(): Omit<Contexto, 'id' | 'nasceu'>;
	/** O espelho do que o servidor tem, sem nada a caminho; `null` quando o projeto saiu da tela. */
	montar(): Tabelas | null;
	/** Depois da última gravação: relê o que o servidor recalculou. */
	aoEsvaziar(): Promise<void>;
	porQueNaoVolta(m: Mudanca, todas: readonly Mudanca[], criadoAqui: (ref: string) => boolean): string | null;
}

export function motivoDo(erro: unknown): string {
	if (erro instanceof ApiClientError) return erro.code === 'not_found' ? NAO_EXISTE : erro.message;
	/* É assim que cada navegador diz que o pedido não saiu ou não voltou. */
	if (erro instanceof TypeError && /fetch|network|load failed/i.test(erro.message)) return SEM_CONEXAO;
	return erro instanceof Error ? erro.message : String(erro);
}

export class FilaDeGravacao implements Gravador {
	readonly #op: OpcoesDaFila;
	#lotes: Lote[] = [];
	#porMudanca = new WeakMap<Mudanca, Lote>();
	#reais = new Map<string, number>();
	/** Criação recusada: quem dependia dela dá o mesmo motivo. */
	#naoNasceram = new Map<string, string>();
	#criados = new Set<string>();
	#andando: Promise<void> | null = null;
	#naTela = true;

	constructor(op: OpcoesDaFila) {
		this.#op = op;
	}

	/** Passa a receber o que o cérebro muda. */
	ligar(): void {
		ligarGravador(this);
		this.remontar();
	}
	/** O projeto saiu da tela: o que já foi pedido termina de gravar nele, sem tocar no espelho do próximo. */
	soltar(): void {
		this.#naTela = false;
		ligarGravador(null);
	}

	receber(mudancas: Mudanca[], volta: boolean): void {
		if (!volta) for (const m of mudancas) if (!m.campo && !m.depois) this.#criados.delete(m.id);
		let terminar: Lote['terminar'] = () => undefined;
		const fim = new Promise<FalhaAoGravar | null>((ok) => (terminar = ok));
		const lote: Lote = { operacoes: traduzir(mudancas), faltam: [...mudancas], fim, terminar };
		mudancas.forEach((m) => this.#porMudanca.set(m, lote));
		this.#lotes.push(lote);
		this.#andando ??= this.#andar();
	}

	porQueNaoVolta(m: Mudanca, todas: readonly Mudanca[]): string | null {
		return this.#op.porQueNaoVolta(m, todas, (ref) => this.#criados.has(idReal(ref)));
	}

	/** Espera estas mudanças chegarem ao servidor; devolve as que não chegaram, com o motivo dele. */
	async gravou(mudancas: readonly Mudanca[]): Promise<FalhaAoGravar[]> {
		const lotes = [...new Set(mudancas.flatMap((m) => this.#porMudanca.get(m) ?? []))];
		const falhas = await Promise.all(lotes.map((l) => l.fim));
		return falhas.filter((f) => f !== null);
	}
	/** Resolve quando não há mais nada a gravar nem a reler. */
	async parada(): Promise<void> {
		while (this.#andando) await this.#andando;
	}
	get gravando(): boolean {
		return this.#andando !== null;
	}

	/** Refaz o espelho: o que o servidor tem, mais o que está a caminho. */
	remontar(): void {
		const base = this.#naTela && this.#op.montar();
		if (base) trocarTabelas(aplicarPendentes(base, this.#lotes.flatMap((l) => l.faltam)));
	}

	/* ---- A fila ---- */

	async #andar(): Promise<void> {
		await Promise.resolve(); // o cérebro termina a volta dele antes da primeira resposta
		while (this.#lotes.length) {
			while (this.#lotes.length) await this.#gravarLote(this.#lotes[0]);
			await this.#op.aoEsvaziar().catch(() => undefined);
			this.remontar();
		}
		this.#andando = null;
	}

	async #gravarLote(lote: Lote): Promise<void> {
		let falha: FalhaAoGravar | null = null;
		for (const operacao of lote.operacoes) {
			try {
				await operacao.fazer(this.#contexto());
			} catch (erro) {
				falha = { motivo: motivoDo(erro), mudancas: lote.faltam };
				this.#anotarNaoNascidos(falha);
				break;
			}
			lote.faltam = lote.faltam.filter((m) => !operacao.mudancas.includes(m));
			this.remontar();
		}
		this.#lotes.shift();
		lote.faltam = [];
		this.remontar();
		lote.terminar(falha);
	}

	#anotarNaoNascidos({ motivo, mudancas }: FalhaAoGravar): void {
		for (const m of mudancas) if (!m.campo && !m.antes) this.#naoNasceram.set(m.id, motivo);
	}

	#contexto(): Contexto {
		return { ...this.#op.contexto(), id: (ref) => this.#idDe(ref), nasceu: (ref, id) => this.#nasceu(ref, id) };
	}
	#idDe(ref: string): number {
		const motivo = this.#naoNasceram.get(ref);
		if (motivo) throw new Error(motivo);
		return this.#reais.get(ref) ?? Number(ref.slice(1));
	}
	#nasceu(ref: string, id: number): void {
		const real = `${ref[0]}${id}`;
		this.#reais.set(ref, id);
		for (const [de, para] of this.#reais) if (`${ref[0]}${para}` === ref) this.#reais.set(de, id);
		this.#criados.delete(ref);
		this.#criados.add(real);
		if (this.#naTela) trocarId(ref, real);
	}
}

/* ---- Para o cérebro ---- */

let fila: FilaDeGravacao | null = null;
/** Só `ligar.ts` usa. */
export const porFila = (f: FilaDeGravacao | null): void => void (fila = f);

/** O que destas mudanças não foi gravado. Sem ponte (protótipo, testes), tudo vale. */
export const gravou = (mudancas: readonly Mudanca[]): Promise<FalhaAoGravar[]> =>
	fila?.gravou(mudancas) ?? Promise.resolve([]);
export const nadaAGravar = (): Promise<void> => fila?.parada() ?? Promise.resolve();
