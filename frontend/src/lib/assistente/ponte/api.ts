/** As gravações, uma por rota: as mesmas do clique (`$lib/api`). A resposta entra na página, como lá. */
import { saveEtapaResponsaveis } from '$lib/api/areas';
import { updateTaskStatus } from '$lib/api/board';
import { ApiClientError } from '$lib/api/client';
import {
	addEtapa,
	deleteEtapa,
	editarEtapa,
	fetchProjectDetail,
	reorderEtapas,
	saveEtapaComentario,
	toggleEtapaDone,
	toggleEtapaIniciada,
	updateEtapaField,
	updateProjectInline
} from '$lib/api/projectDetail';
import { excluirDocumento, restaurarDocumento } from '$lib/api/projetoConteudo';
import { saveFields } from '$lib/api/taskDrawer';
import { createTarefa, deleteTarefa, moverEtapa, saveTaskAssignees } from '$lib/api/tasks';
import type { EtapaDetail } from '$lib/types/projectDetail';
import { situacaoDe } from './codigos';
import type { CopiaDoProjeto } from './copia';
import type { TarefasDoProjeto } from './tarefas';
import { juntarTexto } from './texto';
import type { AcessoDaPagina, CartaoDeTarefa, GravacoesDoProjeto, SituacaoDaEtapa } from './tipos';

export interface PecasDaGravacao {
	acesso: AcessoDaPagina;
	copia: CopiaDoProjeto;
	tarefas: TarefasDoProjeto;
	/** As tarefas desta etapa mudaram: a gaveta e o que está guardado precisam acompanhar. */
	mexeuNaEtapa(etapaId: number): Promise<void>;
}

/** Do status em que está, qual das duas rotas (que só alternam) chega mais perto do que se quer. */
export function proximoPasso(etapa: Pick<EtapaDetail, 'iniciada' | 'done'>, alvo: SituacaoDaEtapa): 'iniciada' | 'done' {
	if (alvo === 'Não iniciada') return etapa.iniciada ? 'iniciada' : 'done';
	if (!etapa.iniciada) return 'iniciada';
	return 'done';
}
const chegou = (e: EtapaDetail, alvo: SituacaoDaEtapa): boolean =>
	situacaoDe(e) === alvo && (alvo !== 'Concluída' || e.iniciada);

/** As rotas alternam, não definem: se outra pessoa mexeu no meio, a resposta mostra e o próximo passo conserta. */
async function levarA(copia: CopiaDoProjeto, id: number, alvo: SituacaoDaEtapa): Promise<void> {
	let etapa = copia.ler().etapas.find((e) => e.id === id);
	for (let passos = 0; passos < 4; passos++) {
		if (etapa && chegou(etapa, alvo)) return;
		const qual = etapa ? proximoPasso(etapa, alvo) : 'iniciada';
		etapa = (await (qual === 'iniciada' ? toggleEtapaIniciada(id) : toggleEtapaDone(id))).etapa;
		copia.porEtapa(etapa);
	}
	if (!etapa || !chegou(etapa, alvo)) throw new Error('A situação da etapa mudou no meio do caminho. Tente de novo.');
}

/** Já não existe: excluir o que outra pessoa excluiu dá no mesmo. */
async function seExistir(excluir: Promise<unknown>): Promise<void> {
	await excluir.catch((erro: unknown) => {
		if (!(erro instanceof ApiClientError && erro.status === 404)) throw erro;
	});
}

type DasEtapas = 'criarEtapa' | 'campoDaEtapa' | 'datasExatas' | 'comentarioDaEtapa' | 'areasDaEtapa' | 'situacaoDaEtapa' | 'ordemDasEtapas' | 'excluirEtapa';
type DasTarefas = 'criarTarefa' | 'camposDaTarefa' | 'statusDaTarefa' | 'pessoasDaTarefa' | 'moverTarefa' | 'excluirTarefa';
type DoProjeto = Exclude<keyof GravacoesDoProjeto, DasEtapas | DasTarefas>;

function gravacoesDasEtapas({ acesso, copia }: PecasDaGravacao): Pick<GravacoesDoProjeto, DasEtapas> {
	const { projetoId } = acesso;
	const guardar = async (resposta: Promise<{ etapa: EtapaDetail }>): Promise<number> => {
		const { etapa } = await resposta;
		copia.porEtapa(etapa);
		return etapa.id;
	};
	return {
		criarEtapa: (etapa) => guardar(addEtapa(projetoId, etapa)),
		campoDaEtapa: async (id, campo, valor) => void (await guardar(updateEtapaField(id, campo, valor))),
		async datasExatas(id, datas) {
			/* Esta rota grava a etapa inteira: os outros campos vão como o servidor os tem agora. */
			const { etapas } = await fetchProjectDetail(projetoId);
			const agora = etapas.find((e) => e.id === id);
			if (!agora) throw new Error('Esta etapa não existe mais.');
			const { descricao, comentarios, iniciada, done } = agora;
			await guardar(editarEtapa(id, { descricao, comentarios, iniciada, done, ...datas }));
		},
		comentarioDaEtapa: async (id, texto) => void (await guardar(saveEtapaComentario(id, texto))),
		areasDaEtapa: async (id, areas) => void (await guardar(saveEtapaResponsaveis(id, areas))),
		situacaoDaEtapa: (id, situacao) => levarA(copia, id, situacao),
		ordemDasEtapas: async (ids) => copia.trocarEtapas((await reorderEtapas(projetoId, ids)).etapas),
		async excluirEtapa(id) {
			await seExistir(deleteEtapa(id));
			copia.tirarEtapa(id);
		}
	};
}

function gravacoesDasTarefas({ copia, tarefas, mexeuNaEtapa }: PecasDaGravacao): Pick<GravacoesDoProjeto, DasTarefas> {
	const contar = async (etapaId: number | null | undefined): Promise<void> => {
		if (!etapaId) return;
		const { feitas, total } = tarefas.contagem(etapaId);
		copia.contarTarefas(etapaId, feitas, total);
		await mexeuNaEtapa(etapaId);
	};
	const guardar = async (resposta: Promise<{ task: CartaoDeTarefa }>): Promise<number> => {
		const { task } = await resposta;
		tarefas.por(task);
		await contar(task.etapa_id);
		return task.id;
	};
	return {
		criarTarefa: (tarefa) => guardar(createTarefa(tarefa)),
		camposDaTarefa: async (id, campos) => void (await guardar(saveFields(id, campos))),
		statusDaTarefa: async (id, status) => void (await guardar(updateTaskStatus(id, status))),
		pessoasDaTarefa: async (id, ids) => void (await guardar(saveTaskAssignees(id, ids))),
		async moverTarefa(id, etapaId) {
			const { previous_etapa_id } = await moverEtapa(id, etapaId);
			tarefas.mover(id, etapaId);
			await Promise.all([previous_etapa_id, etapaId].map(contar));
		},
		async excluirTarefa(id) {
			const etapaId = tarefas.card(id)?.etapa_id;
			await seExistir(deleteTarefa(id));
			tarefas.tirar(id);
			await contar(etapaId);
		}
	};
}

function gravacoesDoProjeto({ acesso, copia }: PecasDaGravacao): Pick<GravacoesDoProjeto, DoProjeto> {
	const { projetoId } = acesso;
	const daTela = (): NonNullable<ReturnType<AcessoDaPagina['observacao']>> => {
		const observacao = acesso.valendo() ? acesso.observacao() : null;
		if (!observacao) throw new Error('A observação não está mais na tela.');
		return observacao;
	};
	return {
		projeto: async (campos) => copia.trocarProjeto((await updateProjectInline(projetoId, campos)).project),
		async concluir() {
			/* A última etapa pode ter sido concluída agora há pouco, e a página ainda não releu. */
			if (!copia.ler().derived.todas_etapas_concluidas) await acesso.reler();
			if (!acesso.valendo()) throw new Error('O projeto não está mais na tela.');
			await new Promise<void>((ok, falhar) => {
				acesso.concluir((motivo) => (motivo ? falhar(new Error(motivo)) : ok()));
			});
		},
		async observacao(doc, antes) {
			const tela = daTela();
			await tela.escrever(juntarTexto(tela.texto(), antes, doc));
		},
		excluirDocumento: async (id) => copia.trocarDocumentos((await excluirDocumento(id)).documentos),
		restaurarDocumento: async (id) => copia.trocarDocumentos((await restaurarDocumento(id)).documentos)
	};
}

export const criarGravacoes = (pecas: PecasDaGravacao): GravacoesDoProjeto => ({
	...gravacoesDoProjeto(pecas),
	...gravacoesDasEtapas(pecas),
	...gravacoesDasTarefas(pecas)
});
