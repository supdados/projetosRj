/**
 * Liga o assistente à página do projeto. A página só importa isto com ele ligado; quem monta o assistente recebe a
 * ponte por `atual.ts`.
 *
 * Exemplo: `const ligada = ligarPonte(acesso); … ligada.mudou(); … ligada.soltar();`
 */
import { fetchAreas } from '$lib/api/areas';
import { fetchCatalogoDaEegd } from '$lib/api/projects';
import { fetchHubResponsaveis, fetchTarefas } from '$lib/api/tasks';
import type { StageTasksResult } from '$lib/types/pendentes';
import { assigneeCandidatesEpoch } from '$lib/utils/assigneeCandidates';
import { porListas } from '../portas/dados';
import { esvaziar, idReal } from '../portas/loja';
import { criarGravacoes } from './api';
import { porPonte } from './atual';
import { CopiaDoProjeto } from './copia';
import { montarEspelho } from './espelho';
import { Gente, OUTRAS_AREAS } from './gente';
import { FilaDeGravacao, porFila } from './gravar';
import { TarefasDoProjeto } from './tarefas';
import { criarTela } from './tela';
import { motivoParaNaoVoltar } from './volta';
import type { AcessoDaPagina, AreaDoProjeto, ObjetivoDaEegd, PessoaDoProjeto, PonteDoProjeto, PonteLigada } from './tipos';

const FORA_DO_CADASTRO: AreaDoProjeto = { id: null, sigla: OUTRAS_AREAS, nome: 'Área não cadastrada', pai_id: null };

class Ligacao implements PonteLigada {
	readonly #acesso: AcessoDaPagina;
	readonly #copia: CopiaDoProjeto;
	readonly #tarefas = new TarefasDoProjeto();
	readonly #fila: FilaDeGravacao;
	readonly #ponte: PonteDoProjeto;
	readonly #ouvintes = new Set<() => void>();
	readonly #desligar: (() => void)[] = [];
	#pessoas: PessoaDoProjeto[] = [];
	#areas: AreaDoProjeto[] = [];
	#eegd: ObjetivoDaEegd[] = [];
	#gente = new Gente([], []);
	/** De qual lista de pessoas são as de agora: compartilhar o projeto ou trocar a área dele muda quem pode. */
	#dequem = '';
	/** O detalhe em que as tarefas já foram conferidas: o que não bate de novo não é motivo para pedir sem parar. */
	#conferido: unknown = null;
	readonly #etapasMexidas = new Set<number>();
	#carregou: () => void = () => undefined;
	/** A ponte pode ligar antes de o projeto chegar. */
	readonly #comDetalhe = new Promise<void>((ok) => (this.#carregou = ok));
	#solta = false;

	constructor(acesso: AcessoDaPagina) {
		this.#acesso = acesso;
		this.#copia = new CopiaDoProjeto(acesso);
		this.#ponte = this.#criarPonte();
		this.#fila = new FilaDeGravacao({
			contexto: () => ({
				ponte: this.#ponte,
				gente: this.#gente,
				eegd: this.#eegd,
				detalhe: () => this.#copia.ler(),
				tarefa: (ref) => this.#tarefas.card(Number(idReal(ref).slice(1)))
			}),
			montar: () => this.#montar(),
			aoEsvaziar: () => this.#conferirTudo(),
			porQueNaoVolta: (m, todas, criadoAqui) =>
				motivoParaNaoVoltar(m, todas, { ponte: this.#ponte, gente: () => this.#gente, criadoAqui })
		});
	}

	ligar(): this {
		esvaziar();
		this.#fila.ligar();
		porFila(this.#fila);
		let aberta = false;
		this.#desligar.push(
			this.#acesso.drawer.subscribe(({ status }) => {
				const agora = status !== 'closed';
				if (aberta && !agora) void this.#lerTarefas();
				aberta = agora;
			})
		);
		porPonte(this.#ponte);
		return this;
	}

	/* ---- Avisos da página ---- */

	mudou(): void {
		if (this.#solta) return;
		if (this.#copia.naTela()) this.#carregou();
		if (this.#dequem) this.#lerPessoas().catch(() => undefined);
		if (!this.#fila.gravando) this.#conferirTarefas();
		this.#refazer();
	}
	tarefasChegaram(etapaId: number, resultado: StageTasksResult): void {
		if (this.#solta) return;
		this.#tarefas.receberDaEtapa(etapaId, resultado);
		this.#refazer();
	}
	soltar(): void {
		if (this.#solta) return;
		this.#solta = true;
		this.#desligar.forEach((f) => f());
		porPonte(null);
		this.#fila.soltar();
		porFila(null);
		esvaziar();
	}

	/* ---- O que chega do servidor ---- */

	async #carregar(): Promise<void> {
		await this.#comDetalhe;
		const areas = fetchAreas().then((r) => (this.#areas = [...r.areas, FORA_DO_CADASTRO]));
		/* Sem o catálogo só a EEGD fica de fora: a falha dele não segura o resto. */
		const eegd = this.#lerEegd().catch(() => undefined);
		await Promise.all([areas, eegd, this.#lerPessoas(), this.#lerTarefas()]);
		this.#refazer();
	}
	async #lerEegd(): Promise<void> {
		const comNome = <T extends { descricao: string }>({ descricao, ...resto }: T) => ({ ...resto, nome: descricao });
		this.#eegd = (await fetchCatalogoDaEegd()).map((o) => ({
			...comNome(o),
			resultados: o.resultados.map((r) => ({ ...comNome(r), indicadores: r.indicadores.map(comNome) }))
		}));
		this.#refazer();
	}
	/** Só quando a resposta mudaria. */
	async #lerPessoas(): Promise<void> {
		const dequem = `${assigneeCandidatesEpoch()}.${this.#copia.naTela()?.project.orgao_id ?? 0}`;
		if (dequem === this.#dequem) return;
		this.#dequem = dequem;
		const { users } = await fetchHubResponsaveis({ project: String(this.#acesso.projetoId) }).catch((erro: unknown) => {
			this.#dequem = ''; // sem isto, a nova tentativa acharia que as pessoas já vieram
			throw erro;
		});
		if (dequem !== this.#dequem) return;
		this.#pessoas = users.map(({ id, name, subtitle }) => ({ id, name, subtitle: subtitle ?? '' }));
		this.#refazer();
	}
	async #lerTarefas(): Promise<void> {
		const { groups } = await fetchTarefas({ project: String(this.#acesso.projetoId), todas: true });
		this.#tarefas.receberTodas(groups.flatMap((g) => g.tasks));
		this.#refazer();
	}
	#conferirTarefas(): void {
		const detalhe = this.#copia.naTela();
		const lista = detalhe?.tarefas_para_mencao;
		if (!detalhe || !this.#tarefas.lista || this.#conferido === lista) return;
		if (this.#tarefas.confere(detalhe)) return;
		this.#conferido = lista;
		void this.#lerTarefas().catch(() => undefined);
	}
	/** Depois da última gravação: datas em cascata, permissões, contagens e a gaveta vêm do servidor. */
	async #conferirTudo(): Promise<void> {
		if (!this.#ponte.valendo()) return;
		const etapas = [...this.#etapasMexidas];
		this.#etapasMexidas.clear();
		await Promise.all([this.#acesso.reler(), ...etapas.map((id) => this.#relerEtapa(id))]);
		this.#conferirTarefas();
	}
	/** Com a gaveta nesta etapa, quem relê é ela; fechada, atualiza o que ficou guardado para a abertura. */
	async #relerEtapa(id: number): Promise<void> {
		if (this.#acesso.etapaDaGaveta() === id) await this.#acesso.gaveta()?.recarregar();
		else if (this.#acesso.tarefasGuardadas.ler(id)) await this.#acesso.tarefasGuardadas.buscar(id);
	}

	/* ---- O espelho ---- */

	#montar(): ReturnType<typeof montarEspelho> | null {
		const detalhe = this.#copia.naTela();
		if (!detalhe) return null;
		this.#porListas();
		const texto = this.#acesso.observacao();
		return montarEspelho({
			detalhe,
			tarefas: this.#tarefas.lista ?? [],
			gente: this.#gente,
			observacao: texto ? texto.texto() : (detalhe.project.observacao_doc ?? null)
		});
	}
	#porListas(): void {
		this.#gente = new Gente(this.#pessoas, this.#areas);
		const { options } = this.#copia.ler();
		porListas({
			pessoas: this.#gente.pessoas,
			areas: this.#areasDePerto(),
			especiais: options.special_project,
			tiposDeEntrega: options.delivery_type,
			eegd: this.#eegd.map(({ nome, resultados }) => ({
				nome,
				resultados: resultados.map((r) => ({ nome: r.nome, indicadores: r.indicadores.map((i) => i.nome) }))
			}))
		});
	}
	/** O app tem centenas de áreas: as deste projeto e as da pessoa vêm primeiro. */
	#areasDePerto(): string[] {
		const { etapas, options, project } = this.#copia.ler();
		const daqui = etapas.flatMap((e) => e.responsaveis.map((r) => this.#gente.area(r.area_id, r.label)));
		const dela = options.orgaos.map((o) => this.#gente.area(o.id, o.sigla));
		const doProjeto = project.orgao_id ? [this.#gente.area(project.orgao_id, project.orgao_sigla ?? '')] : [];
		const todas = this.#gente.areas;
		return [...new Set([...doProjeto, ...daqui, ...dela, ...todas])].filter((a) => todas.includes(a));
	}
	#refazer(): void {
		if (this.#solta) return;
		this.#fila.remontar();
		this.#ouvintes.forEach((f) => f());
	}

	/* ---- A ponte ---- */

	#criarPonte(): PonteDoProjeto {
		const acesso = this.#acesso;
		const copia = this.#copia;
		return {
			projetoId: acesso.projetoId,
			detalhe: () => copia.naTela(),
			tarefas: () => this.#tarefas.lista,
			pessoas: () => this.#pessoas,
			areas: () => this.#areas,
			eegd: () => this.#eegd,
			aoMudar: (f) => {
				this.#ouvintes.add(f);
				return () => this.#ouvintes.delete(f);
			},
			pronta: this.#carregar(),
			tentarDeNovo: () => this.#carregar(),
			reler: () => acesso.reler(),
			valendo: () => acesso.valendo() && copia.naTela() !== null,
			pode: this.#permissoes(),
			gravar: criarGravacoes({
				acesso,
				copia,
				tarefas: this.#tarefas,
				mexeuNaEtapa: async (id) => {
					this.#etapasMexidas.add(id);
					/* A tarefa nova tem de aparecer já: a seta vai até ela. */
					if (acesso.valendo() && acesso.etapaDaGaveta() === id) await acesso.gaveta()?.recarregar();
				}
			}),
			tela: criarTela(acesso)
		};
	}
	#permissoes(): PonteDoProjeto['pode'] {
		const copia = this.#copia;
		/* O mesmo rótulo da lista de áreas: a sigla sozinha pode ser de duas. */
		const rotular = (id: number, sigla: string): string => this.#gente.area(id, sigla);
		return {
			get editar() {
				return copia.naTela()?.permissions.can_edit ?? false;
			},
			get concluir() {
				return copia.naTela()?.permissions.can_manage ?? false;
			},
			get areasDoProjeto() {
				return (copia.naTela()?.options.orgaos ?? []).map(({ id, sigla }) => ({ id, sigla: rotular(id, sigla) }));
			}
		};
	}
}

export const ligarPonte = (acesso: AcessoDaPagina): PonteLigada => new Ligacao(acesso).ligar();
