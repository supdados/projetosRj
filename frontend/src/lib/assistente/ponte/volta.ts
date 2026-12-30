/** O que dá para desfazer de verdade. `antes` é o valor a que se quer voltar: o servidor tem de aceitá-lo de novo. */
import { tab } from '../portas/loja';
import { tipoGravavel } from './codigos';
import type { Gente } from './gente';
import type { EtapaEspelhada, Mudanca } from './tabelas';
import type { PonteDoProjeto } from './tipos';

export interface QuemSabeVoltar {
	ponte: PonteDoProjeto;
	gente(): Gente;
	/** O assistente criou este item, e ninguém mandou excluir. */
	criadoAqui(ref: string): boolean;
}

function registro(m: Mudanca, todas: readonly Mudanca[], q: QuemSabeVoltar): string | null {
	if (m.t !== 'etapas' && m.t !== 'tarefas') return null;
	if (!m.depois) return q.criadoAqui(m.id) ? null : 'Exclusão não tem volta.';
	if (m.t === 'tarefas') return null;
	const deFora = (tab.etapas[m.id]?.tarefas ?? []).some((t) => !todas.some((x) => x.id === t && !x.campo));
	return deFora ? `“${(m.depois as EtapaEspelhada).nome}” já tem tarefas: exclua a etapa se quiser tirá-la.` : null;
}

function daEtapa(m: Mudanca, gente: Gente): string | null {
	if (m.campo !== 'responsaveis') return null;
	const areas = m.antes as string[];
	const vale = areas.length > 0 && areas.every((a) => gente.idDaArea(a) !== undefined);
	return vale ? null : 'A etapa estava sem área responsável cadastrada, e o sistema não aceita voltar a isso.';
}

function daTarefa(m: Mudanca, gente: Gente): string | null {
	if (m.campo === 'tipo' && !tipoGravavel(m.antes as string | null)) return `O tipo “${m.antes}” não existe mais.`;
	if (m.campo === 'status' && m.antes === 'Finalizada' && !tab.tarefas[m.id]?.minha)
		return 'Apenas o criador da tarefa pode movê-la para Finalizada.';
	if (m.campo !== 'responsaveis') return null;
	const fora = (m.antes as string[]).find((p) => !gente.podeAtribuir(p));
	return fora ? `${fora} não pode mais ser responsável neste projeto.` : null;
}

function doProjeto(m: Mudanca, { pode }: PonteDoProjeto): string | null {
	if (m.campo === 'status' && m.antes === 'Finalizado' && !pode.concluir)
		return 'Você não tem permissão para concluir este projeto.';
	if (m.campo === 'area' && !pode.areasDoProjeto.some((a) => a.sigla === m.antes))
		return 'Você não tem permissão para mover o projeto para este órgão.';
	return null;
}

/** O motivo que a pessoa lê, ou `null` quando volta. */
export function motivoParaNaoVoltar(m: Mudanca, todas: readonly Mudanca[], q: QuemSabeVoltar): string | null {
	if (!m.campo) return registro(m, todas, q);
	if (m.t === 'etapas') return daEtapa(m, q.gente());
	if (m.t === 'tarefas') return daTarefa(m, q.gente());
	return m.t === 'projetos' ? doProjeto(m, q.ponte) : null;
}
