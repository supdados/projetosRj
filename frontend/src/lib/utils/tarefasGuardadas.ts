/**
 * Tarefas por etapa, buscadas antes do clique e guardadas para reabrir na hora.
 * Quem abre mostra o que está guardado e confere com o servidor.
 */
export interface TarefasGuardadas<T> {
	/** O que já chegou; `undefined` = ainda nada. */
	ler(etapaId: number): T | undefined;
	/** Mouse ou foco na pílula: busca sem ninguém esperando; falha fica em silêncio. */
	antecipar(etapaId: number): void;
	/** Para a abertura: aproveita o pedido em curso ou a busca que acabou de chegar. */
	obter(etapaId: number): Promise<T>;
	/** Pedido novo, que vale mais que os anteriores (depois de criar, editar, excluir). */
	buscar(etapaId: number): Promise<T>;
	esquecer(): void;
}

/** Por quanto tempo uma busca antecipada dispensa outra na abertura. */
const VALIDADE_MS = 5000;

/**
 * @example
 * const guardadas = guardarTarefas((id) => fetchStageTasks(projectId, id));
 * guardadas.antecipar(12); // o mouse chegou à pílula
 * await guardadas.obter(12); // o clique usa o mesmo pedido
 */
export function guardarTarefas<T>(
	pedir: (etapaId: number) => Promise<T>,
	agora: () => number = Date.now,
	/** Avisa o que ficou guardado; a resposta atrasada, que não fica, não conta. */
	aoGuardar?: (etapaId: number, valor: T) => void
): TarefasGuardadas<T> {
	const prontas = new Map<number, { valor: T; em: number; antecipada: boolean }>();
	const emCurso = new Map<number, Promise<T>>();

	function iniciar(etapaId: number, antecipada: boolean): Promise<T> {
		const pedido: Promise<T> = pedir(etapaId).then(
			(valor) => {
				// Só o último pedido guarda: resposta atrasada não apaga a mais nova.
				if (emCurso.get(etapaId) === pedido) {
					emCurso.delete(etapaId);
					prontas.set(etapaId, { valor, em: agora(), antecipada });
					aoGuardar?.(etapaId, valor);
				}
				return valor;
			},
			(erro) => {
				if (emCurso.get(etapaId) === pedido) emCurso.delete(etapaId);
				throw erro;
			}
		);
		emCurso.set(etapaId, pedido);
		return pedido;
	}

	/** Busca recente que nenhuma abertura usou ainda. */
	function fresca(etapaId: number): T | undefined {
		const pronta = prontas.get(etapaId);
		if (!pronta?.antecipada || agora() - pronta.em > VALIDADE_MS) return undefined;
		return pronta.valor;
	}

	function marcarUso(etapaId: number): void {
		const pronta = prontas.get(etapaId);
		if (pronta) pronta.antecipada = false;
	}

	return {
		buscar: (etapaId) => iniciar(etapaId, false),
		ler: (etapaId) => prontas.get(etapaId)?.valor,
		antecipar(etapaId) {
			if (emCurso.has(etapaId) || fresca(etapaId) !== undefined) return;
			iniciar(etapaId, true).catch(() => undefined);
		},
		async obter(etapaId) {
			const valor = fresca(etapaId) ?? (await (emCurso.get(etapaId) ?? iniciar(etapaId, false)));
			marcarUso(etapaId);
			return valor;
		},
		esquecer() {
			prontas.clear();
			emCurso.clear();
		}
	};
}
