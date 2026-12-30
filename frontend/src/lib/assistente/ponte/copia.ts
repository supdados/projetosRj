/**
 * O detalhe do projeto para quem grava. Com a página aberta é o dela, e a resposta de cada gravação entra nela; depois
 * que ela saiu, é a última cópia: o que já estava na fila termina de gravar no projeto certo.
 */
import type { DocumentoDoProjeto } from '$lib/documentos/tipos';
import type { EtapaDetail, ProjectDetail, ProjectDetailData } from '$lib/types/projectDetail';
import type { AcessoDaPagina } from './tipos';

type Muda = (d: ProjectDetailData) => ProjectDetailData;

export class CopiaDoProjeto {
	readonly #acesso: AcessoDaPagina;
	#ultima: ProjectDetailData | null = null;

	constructor(acesso: AcessoDaPagina) {
		this.#acesso = acesso;
	}
	/** `null` se a página já mostra outra coisa. */
	naTela(): ProjectDetailData | null {
		const agora = this.#acesso.valendo() ? this.#acesso.detalhe() : null;
		if (agora) this.#ultima = agora;
		return agora;
	}
	ler(): ProjectDetailData {
		const d = this.naTela() ?? this.#ultima;
		if (!d) throw new Error('O projeto ainda não carregou.');
		return d;
	}
	#mudar(muda: Muda): void {
		if (this.naTela()) this.#acesso.mudar(muda);
		else this.#ultima &&= muda(this.#ultima);
	}
	trocarProjeto(project: ProjectDetail): void {
		this.#mudar((d) => ({ ...d, project }));
	}
	/** Troca a etapa ou, se é nova, põe no fim. */
	porEtapa(etapa: EtapaDetail): void {
		this.#mudar((d) => {
			const ha = d.etapas.some((e) => e.id === etapa.id);
			return { ...d, etapas: ha ? d.etapas.map((e) => (e.id === etapa.id ? etapa : e)) : [...d.etapas, etapa] };
		});
	}
	trocarEtapas(etapas: EtapaDetail[]): void {
		this.#mudar((d) => ({ ...d, etapas }));
	}
	tirarEtapa(id: number): void {
		this.#mudar((d) => ({ ...d, etapas: d.etapas.filter((e) => e.id !== id) }));
	}
	trocarDocumentos(documentos: DocumentoDoProjeto[]): void {
		this.#mudar((d) => ({ ...d, documentos }));
	}
	contarTarefas(etapaId: number, done: number, total: number): void {
		this.#mudar((d) => {
			const c = d.etapas.find((e) => e.id === etapaId)?.task_count;
			if (!c || (c.done === done && c.total === total)) return d;
			return { ...d, etapas: d.etapas.map((e) => (e.id === etapaId ? { ...e, task_count: { done, total } } : e)) };
		});
	}
}
