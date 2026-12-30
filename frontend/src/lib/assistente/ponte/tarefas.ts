/**
 * Os cards de tarefa do projeto. Um pedido só traz todos (`/api/tarefas?project=`), feito quando a ponte liga: o
 * cérebro acha "a tarefa preparar o roteiro" sem a gaveta aberta e sem um pedido por etapa. Depois, cada resposta que
 * passa pela página (gaveta, gravação) atualiza o que é dela.
 */
import type { StageTasksResult } from '$lib/types/pendentes';
import type { ProjectDetailData } from '$lib/types/projectDetail';
import type { CartaoDeTarefa } from './tipos';

export class TarefasDoProjeto {
	#cards = new Map<number, CartaoDeTarefa>();
	#chegaram = false;

	/** `null` até a primeira busca. */
	get lista(): readonly CartaoDeTarefa[] | null {
		return this.#chegaram ? [...this.#cards.values()] : null;
	}
	card(id: number): CartaoDeTarefa | undefined {
		return this.#cards.get(id);
	}
	receberTodas(cards: readonly CartaoDeTarefa[]): void {
		this.#cards = new Map(cards.filter((c) => !c.is_archived).map((c) => [c.id, c]));
		this.#chegaram = true;
	}
	/** A lista de uma etapa vale inteira: quem não veio nela saiu de lá. */
	receberDaEtapa(etapaId: number, { tarefas }: StageTasksResult): void {
		for (const [id, c] of this.#cards) if (c.etapa_id === etapaId) this.#cards.delete(id);
		tarefas.forEach((c) => this.#cards.set(c.id, c));
	}
	por(card: CartaoDeTarefa): void {
		this.#cards.set(card.id, card);
	}
	mover(id: number, etapaId: number): void {
		const card = this.#cards.get(id);
		if (card) this.#cards.set(id, { ...card, etapa_id: etapaId });
	}
	tirar(id: number): void {
		this.#cards.delete(id);
	}
	contagem(etapaId: number): { feitas: number; total: number } {
		const dela = [...this.#cards.values()].filter((c) => c.etapa_id === etapaId);
		return { feitas: dela.filter((c) => c.status === 'finalizada').length, total: dela.length };
	}
	/**
	 * O detalhe já traz quais tarefas existem, com nome e etapa, e quantas estão feitas. Se não bate com os cards,
	 * alguém mexeu por fora e é hora de buscar de novo.
	 */
	confere({ tarefas_para_mencao, etapas }: ProjectDetailData): boolean {
		const vivas = (tarefas_para_mencao ?? []).filter((t) => !t.arquivada);
		if (vivas.length !== this.#cards.size) return false;
		const iguais = vivas.every((t) => this.#cards.get(t.id)?.etapa_id === t.etapa_id);
		return iguais && etapas.every(({ id, task_count: c }) => {
			const { feitas, total } = this.contagem(id);
			return feitas === c.done && total === c.total;
		});
	}
}
