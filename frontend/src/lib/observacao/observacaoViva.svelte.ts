/**
 * O estado da Observação de um projeto: o texto que a pessoa vê, a gravação automática e o
 * conflito com outra pessoa. Um por tela aberta; a leitura e o editor mostram `doc`.
 *
 * Regra que manda nas outras: o que a pessoa escreveu nunca sai da tela sem ela pedir.
 *
 * Exemplo:
 *   const viva = new ObservacaoViva({ projetoId, aoSalvar: onObservacaoSalva });
 *   $effect(() => viva.receber(dados.project));
 *   onDestroy(() => viva.destruir());
 */

import { untrack } from 'svelte';
import { ApiClientError } from '$lib/api/client';
import { buscarObservacaoAtual, salvarObservacao } from '$lib/api/projetoConteudo';
import type { ProjectDetail } from '$lib/types/projectDetail';
import { createAutosave, type AutosavePhase } from '$lib/utils/autosave';
import { mesmoDocumento } from './documento';
import { rascunhoLocal, type GuardaDoRascunho } from './rascunho';
import type { DocObservacao, ObservacaoSalva } from './tipos';

export type FaseDaObservacao = 'parada' | 'pendente' | 'salvando' | 'erro' | 'conflito';

const ESPERA_MS = 800;
const SEM_SESSAO = 'Sua sessão expirou. Entre de novo em outra aba e tente salvar.';
const SEM_CONEXAO = 'Verifique a sua conexão.';

export interface OpcoesDaObservacao {
	projetoId: number;
	aoSalvar: (salva: ObservacaoSalva) => void;
	salvar?: typeof salvarObservacao;
	buscarAtual?: typeof buscarObservacaoAtual;
	/** Onde fica o texto que não chegou ao servidor. Padrão: `localStorage`. */
	rascunho?: GuardaDoRascunho;
}

type ProjetoRecebido = Pick<ProjectDetail, 'observacao_doc' | 'observacao_versao'> &
	Partial<Pick<ProjectDetail, 'permissions' | 'status'>>;

type VersaoDoServidor = Awaited<ReturnType<typeof buscarObservacaoAtual>>;

function mensagemPara(erro: unknown): string {
	if (!(erro instanceof ApiClientError)) return SEM_CONEXAO;
	return erro.code === 'unauthenticated' ? SEM_SESSAO : erro.message;
}

const ehConflito = (erro: unknown): boolean =>
	erro instanceof ApiClientError && erro.status === 409;

const podeGravar = ({ permissions, status }: ProjetoRecebido): boolean =>
	permissions?.can_edit !== false && status !== 'Finalizado';

export class ObservacaoViva {
	readonly #projetoId: number;
	readonly #aoSalvar: OpcoesDaObservacao['aoSalvar'];
	readonly #salvar: typeof salvarObservacao;
	readonly #buscarAtual: typeof buscarObservacaoAtual;
	readonly #rascunho: GuardaDoRascunho;

	#doc = $state.raw<DocObservacao | null>(null);
	#versao = $state.raw(0);
	#fase = $state.raw<FaseDaObservacao>('parada');
	#mensagem = $state.raw<string | null>(null);
	#revisao = $state.raw(0);
	#trocaDesfazivel = $state.raw(false);

	#recebeu = false;
	/** Há cópia local: cada mudança nova a atualiza, até uma gravação dar certo. */
	#comRascunho = false;
	#nova: VersaoDoServidor | null = null;

	// O texto vai embrulhado: para o autosave, `null` é "nada a gravar", e observação vazia é `null`.
	readonly #auto = createAutosave<{ doc: DocObservacao | null }, ObservacaoSalva>(
		({ doc }) => this.#gravar(doc),
		{
			debounceMs: ESPERA_MS,
			onError: (erro) => {
				this.#mensagem = mensagemPara(erro);
				this.#guardarRascunho();
			},
			onPhaseChange: (fase) => this.#acompanhar(fase)
		}
	);

	constructor(op: OpcoesDaObservacao) {
		this.#projetoId = op.projetoId;
		this.#aoSalvar = op.aoSalvar;
		this.#salvar = op.salvar ?? salvarObservacao;
		this.#buscarAtual = op.buscarAtual ?? buscarObservacaoAtual;
		this.#rascunho = op.rascunho ?? rascunhoLocal(op.projetoId);
		if (typeof document === 'undefined') return;
		document.addEventListener('visibilitychange', this.#aoEsconder);
		window.addEventListener('pagehide', this.#aoSumir);
		window.addEventListener('beforeunload', this.#aoSair);
	}

	/** Sempre o que a pessoa vê. */
	get doc(): DocObservacao | null {
		return this.#doc;
	}
	get versao(): number {
		return this.#versao;
	}
	get fase(): FaseDaObservacao {
		return this.#fase;
	}
	get mensagem(): string | null {
		return this.#mensagem;
	}
	/** Sobe quando `doc` foi trocado de fora: hora de `editor.trocar(viva.doc)`. */
	get revisao(): number {
		return this.#revisao;
	}
	/** A última troca foi "Usar a dela": o Desfazer do editor devolve o texto da pessoa. */
	get trocaDesfazivel(): boolean {
		return this.#trocaDesfazivel;
	}
	get temPendencia(): boolean {
		return this.#fase === 'conflito' || this.#auto.hasPendingSave || this.#auto.isSaving;
	}

	/**
	 * O projeto que chegou do servidor. Depois da primeira carga só vale versão maior, e nunca por
	 * cima do que a pessoa está escrevendo.
	 */
	receber(projeto: ProjetoRecebido): void {
		untrack(() => {
			const versao = projeto.observacao_versao ?? 0;
			if (this.#recebeu && (versao <= this.#versao || this.temPendencia)) return;
			const primeira = !this.#recebeu;
			this.#recebeu = true;
			this.#versao = versao;
			this.#trocar(projeto.observacao_doc ?? null);
			if (primeira) this.#revisao = 0;
			if (podeGravar(projeto)) this.#retomarRascunho();
		});
	}

	/** Edição da pessoa: guarda e agenda. Em conflito só guarda, até ela escolher. */
	mudar(doc: DocObservacao | null): void {
		this.#doc = doc;
		this.#trocaDesfazivel = false;
		if (this.#comRascunho) this.#guardarRascunho();
		if (this.#fase !== 'conflito') this.#auto.schedule({ doc });
	}

	/** `true` quando não sobrou nada por gravar. */
	async salvarAgora(): Promise<boolean> {
		if (this.#fase === 'conflito') return false;
		await this.#auto.flush();
		return !this.temPendencia;
	}

	async tentarDeNovo(): Promise<boolean> {
		if (this.#fase === 'conflito') return false;
		if (this.#fase === 'erro') this.#fase = 'salvando';
		await this.#auto.retry();
		return !this.temPendencia;
	}

	/** Grava o texto da pessoa por cima do que a outra gravou. */
	async manterMinha(): Promise<boolean> {
		const nova = await this.#versaoNova();
		if (!nova || this.#fase !== 'conflito') return false;
		this.#versao = nova.versao;
		this.#nova = null;
		this.#mensagem = null;
		this.#fase = 'pendente';
		this.#auto.schedule({ doc: this.#doc });
		return this.salvarAgora();
	}

	/** Troca o texto da tela pelo do servidor. */
	usarNova(): void {
		if (this.#nova) this.#aplicarNova(this.#nova);
		else void this.#versaoNova().then((nova) => nova && this.#aplicarNova(nova));
	}

	/** Manda o pendente e solta os ouvintes. */
	destruir(): void {
		this.#aoSumir();
		if (typeof document === 'undefined') return;
		document.removeEventListener('visibilitychange', this.#aoEsconder);
		window.removeEventListener('pagehide', this.#aoSumir);
		window.removeEventListener('beforeunload', this.#aoSair);
	}

	// --- Gravação ---------------------------------------------------------------

	async #gravar(doc: DocObservacao | null): Promise<ObservacaoSalva> {
		try {
			const salva = await this.#salvar(this.#projetoId, doc, this.#versao);
			// Aqui, e não no onSaved: ele é pulado quando já há outra edição na fila, e ela iria
			// com a versão velha.
			this.#versao = salva.observacao_versao;
			if (!this.#auto.hasPendingSave) this.#apagarRascunho();
			else if (this.#comRascunho) this.#guardarRascunho();
			this.#aoSalvar(salva);
			return salva;
		} catch (erro) {
			if (ehConflito(erro)) this.#entrarEmConflito();
			throw erro;
		}
	}

	/** Depois de um erro o aviso fica até uma gravação dar certo: sumir a cada tecla faria piscar. */
	#acompanhar(fase: AutosavePhase): void {
		if (this.#fase === 'conflito') return;
		if (fase === 'saved' || fase === 'idle') {
			this.#fase = 'parada';
			this.#mensagem = null;
		} else if (fase === 'error') this.#fase = 'erro';
		else if (this.#fase !== 'erro') this.#fase = fase === 'pending' ? 'pendente' : 'salvando';
	}

	// --- Conflito ---------------------------------------------------------------

	#entrarEmConflito(): void {
		this.#nova = null;
		this.#mensagem = null;
		this.#fase = 'conflito';
		this.#auto.cancel(); // para de gravar; o texto está em `doc`
		this.#guardarRascunho();
		void this.#versaoNova().then((nova) => {
			// Resposta perdida ou o mesmo texto dos dois lados: não há o que escolher.
			if (nova && mesmoDocumento(nova.doc, this.#doc)) this.#aplicarNova(nova);
		});
	}

	async #versaoNova(): Promise<VersaoDoServidor | null> {
		if (this.#nova) return this.#nova;
		try {
			const nova = await this.#buscarAtual(this.#projetoId);
			if (this.#fase === 'conflito') this.#nova = nova;
			this.#mensagem = null;
			return nova;
		} catch (erro) {
			this.#mensagem = mensagemPara(erro);
			return null;
		}
	}

	#aplicarNova(nova: VersaoDoServidor): void {
		if (this.#fase !== 'conflito') return;
		this.#nova = null;
		this.#versao = nova.versao;
		if (!mesmoDocumento(nova.doc, this.#doc)) {
			this.#trocar(nova.doc);
			this.#trocaDesfazivel = true;
		}
		this.#mensagem = null;
		this.#fase = 'parada';
		this.#apagarRascunho();
		this.#aoSalvar({
			observacao: nova.observacao,
			observacao_doc: nova.doc,
			observacao_versao: nova.versao
		});
	}

	#trocar(doc: DocObservacao | null): void {
		this.#doc = doc;
		this.#trocaDesfazivel = false;
		this.#revisao += 1;
	}

	// --- Rascunho ---------------------------------------------------------------

	#guardarRascunho(): void {
		this.#comRascunho = true;
		this.#rascunho.guardar({ doc: this.#doc, versao: this.#versao });
	}

	#apagarRascunho(): void {
		if (!this.#comRascunho) return;
		this.#comRascunho = false;
		this.#rascunho.apagar();
	}

	/** O texto que ficou de uma visita anterior volta para a tela e segue para o servidor. */
	#retomarRascunho(): void {
		const guardado = this.#rascunho.ler();
		// Versão maior que a recebida: o detalhe veio do cache; o de verdade chega em seguida.
		if (!guardado || guardado.versao > this.#versao) return;
		this.#comRascunho = true;
		if (mesmoDocumento(guardado.doc, this.#doc)) return this.#apagarRascunho();
		this.#trocar(guardado.doc);
		if (guardado.versao === this.#versao) this.#auto.schedule({ doc: guardado.doc });
		else {
			this.#versao = guardado.versao;
			this.#entrarEmConflito();
		}
	}

	// --- Saída da página ----------------------------------------------------------

	#aoEsconder = (): void => {
		if (document.visibilityState === 'hidden') this.#aoSumir();
	};

	/** A cópia local vem antes: a página pode acabar antes de a resposta chegar. */
	#aoSumir = (): void => {
		if (!this.temPendencia) return;
		this.#guardarRascunho();
		if (this.#fase !== 'conflito') void this.#auto.retry(); // última chance, também depois de um erro
	};

	#aoSair = (evento: BeforeUnloadEvent): void => {
		if (!this.temPendencia) return;
		this.#aoSumir();
		evento.preventDefault();
		evento.returnValue = true; // navegador antigo só pergunta com isto
	};
}
