/**
 * Estado do Detalhe do projeto mobile guardado na URL (`/projetos/<id>?…`),
 * para o voltar do navegador e o link direto funcionarem:
 *
 * - `?aba=etapas|tarefas` — aba do controle segmentado (Resumo é o padrão e
 *   não vai na URL);
 * - `?etapa=<id>` — detalhe da etapa;
 * - `?tarefa=<id>` — detalhe da tarefa (vence a etapa, que fica para o voltar).
 *
 * Os outros parâmetros (ex.: `focus_etapa`, `historico`) ficam intocados.
 *
 * Exemplo:
 *   lerVista(new URLSearchParams('aba=etapas&etapa=6530'))
 *   // → { aba: 'etapas', etapaId: 6530, tarefaId: null }
 *   buscaDaVista(new URLSearchParams('aba=etapas'), { etapaId: 6530 }) // → '?aba=etapas&etapa=6530'
 */

export type AbaDoProjeto = 'resumo' | 'etapas' | 'tarefas';

export interface VistaDoProjeto {
	aba: AbaDoProjeto;
	etapaId: number | null;
	tarefaId: number | null;
}

const ABAS: readonly AbaDoProjeto[] = ['resumo', 'etapas', 'tarefas'];

/** Id positivo do parâmetro; qualquer outra coisa vira `null`. */
function idDoParametro(valor: string | null): number | null {
	if (valor === null || !/^\d+$/.test(valor)) return null;
	const id = Number(valor);
	return id > 0 ? id : null;
}

export function lerVista(busca: URLSearchParams): VistaDoProjeto {
	const aba = busca.get('aba');
	return {
		aba: ABAS.includes(aba as AbaDoProjeto) ? (aba as AbaDoProjeto) : 'resumo',
		etapaId: idDoParametro(busca.get('etapa')),
		tarefaId: idDoParametro(busca.get('tarefa'))
	};
}

/** Nova query (`?…` ou `''`) com as partes trocadas; `null` apaga a parte. */
export function buscaDaVista(atual: URLSearchParams, mudancas: Partial<VistaDoProjeto>): string {
	const busca = new URLSearchParams(atual);
	if (mudancas.aba !== undefined) {
		if (mudancas.aba === 'resumo') busca.delete('aba');
		else busca.set('aba', mudancas.aba);
	}
	if (mudancas.etapaId !== undefined) definirId(busca, 'etapa', mudancas.etapaId);
	if (mudancas.tarefaId !== undefined) definirId(busca, 'tarefa', mudancas.tarefaId);
	const texto = busca.toString();
	return texto ? `?${texto}` : '';
}

function definirId(busca: URLSearchParams, nome: string, id: number | null): void {
	if (id === null) busca.delete(nome);
	else busca.set(nome, String(id));
}
