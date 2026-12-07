/**
 * Quem cria e muda coisas no detalhe do projeto no celular, com a MESMA regra
 * do desktop: `fieldsLocked = !canEdit || isFinalizado`
 * (`routes/(app)/projetos/[id]/+page.svelte`). Com os campos travados o
 * desktop não mostra "Adicionar nova etapa" (`StageList` com `readonly`) nem a
 * pílula que abre as tarefas da etapa ("Adicionar nova tarefa", `StageRow`);
 * no celular somem o "+" da barra, "Nova etapa +" e "Nova tarefa +".
 *
 * Exemplo:
 *   projetoEditavel({ permissions: { can_edit: true }, project: { status: 'Finalizado' } })
 *   // → false
 *   estadoDoMaisDoProjeto(null) // → 'carregando'
 */

import type { ProjectDetailData } from '$lib/types/projectDetail';

/** O que a regra lê do detalhe (só o necessário, para testar sem o payload todo). */
export interface ProjetoParaEdicao {
	permissions: Pick<ProjectDetailData['permissions'], 'can_edit'>;
	project: Pick<ProjectDetailData['project'], 'status'>;
}

/**
 * O "+" da barra de abas do detalhe: parado enquanto o detalhe carrega (ainda
 * não se sabe a permissão), fora da tela para quem não edita e ativo para
 * quem edita.
 */
export type EstadoDoMaisDoProjeto = 'carregando' | 'escondido' | 'ativo';

/** O inverso do `fieldsLocked` do desktop: edita e o projeto não está Finalizado. */
export function projetoEditavel(dados: ProjetoParaEdicao): boolean {
	return dados.permissions.can_edit === true && dados.project.status !== 'Finalizado';
}

/**
 * Estado do "+" conforme o detalhe carregado (`null` = ainda carregando ou
 * falhou sem cache).
 *
 * Exemplo:
 *   estadoDoMaisDoProjeto({ permissions: { can_edit: false }, project: { status: 'Vigente' } })
 *   // → 'escondido'
 */
export function estadoDoMaisDoProjeto(dados: ProjetoParaEdicao | null): EstadoDoMaisDoProjeto {
	if (dados === null) return 'carregando';
	return projetoEditavel(dados) ? 'ativo' : 'escondido';
}
