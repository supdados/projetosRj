/**
 * Quem pode o quê na tarefa, a partir do que o SERVIDOR manda em
 * `permissions` (ele continua recusando a gravação de quem não pode):
 *
 * - `can_edit`: autor da tarefa ou administrador;
 * - `can_edit_project`: escreve na tarefa, ou seja, edita o projeto dela (o
 *   projeto Finalizado não muda isso, como no servidor).
 *
 * As duas são independentes: o autor que virou leitor do projeto tem a
 * primeira e não a segunda, e o servidor recusa as escritas dele.
 *
 * Exemplo:
 *   podeAnexar({ can_edit_project: true }) // → true
 *   mostraClipeDeAnexo({ can_edit_project: false }, 2) // → true (só para ver)
 */

/** Permissão que falta (lista antiga, detalhe ainda carregando) vale "não pode". */
type EditaOProjeto = { can_edit_project?: boolean } | null | undefined;

function editaOProjeto(permissoes: EditaOProjeto): boolean {
	return permissoes?.can_edit_project === true;
}

/** Mudar a situação da tarefa: qualquer editor do projeto. */
export function podeMudarSituacao(permissoes: EditaOProjeto): boolean {
	return editaOProjeto(permissoes);
}

/** Enviar anexo: qualquer editor do projeto. Excluir é outra regra (`can_edit`). */
export function podeAnexar(permissoes: EditaOProjeto): boolean {
	return editaOProjeto(permissoes);
}

/** Clipe da linha da lista: para anexar (editor) ou para ver os que já existem (todos). */
export function mostraClipeDeAnexo(permissoes: EditaOProjeto, anexos: number): boolean {
	return anexos > 0 || podeAnexar(permissoes);
}

/** Ação de autor que o servidor aceita: autor ou administrador E editor do projeto. */
function ehAutorQueEdita(permissoes: { can_edit: boolean; can_edit_project: boolean }): boolean {
	return permissoes.can_edit && editaOProjeto(permissoes);
}

/** Desarquivar a tarefa: só o autor ou um administrador que edite o projeto. */
export function podeDesarquivar(permissoes: {
	can_edit: boolean;
	can_edit_project: boolean;
}): boolean {
	return ehAutorQueEdita(permissoes);
}

/**
 * Ligar a tarefa a uma etapa: só quando ela ainda não tem uma, e só o autor ou
 * um administrador (como o "Associar etapa" do desktop) que edite o projeto.
 */
export function podeLigarEtapa(tarefa: {
	etapa: unknown;
	project: unknown;
	permissions: { can_edit: boolean; can_edit_project: boolean };
}): boolean {
	const semEtapa = !tarefa.etapa && Boolean(tarefa.project);
	return semEtapa && ehAutorQueEdita(tarefa.permissions);
}
