/** Junta o que o assistente quis mudar com o que está lá agora: a mudança de outra pessoa não se perde. */

const chaveDe = (x: unknown): string => JSON.stringify(x);

/**
 * Lista em que só importa quem está nela (SEI, responsáveis, links): entra o que ele pôs, sai o que ele tirou.
 *
 * Exemplo: `juntarValores(['a'], ['a', 'b'], ['a', 'c'])` → ['a', 'b', 'c']
 */
export function juntarValores<T>(antes: readonly T[], depois: readonly T[], agora: readonly T[]): T[] {
	const chaves = (l: readonly T[]): Set<string> => new Set(l.map(chaveDe));
	const [tinha, tem, ha] = [chaves(antes), chaves(depois), chaves(agora)];
	if (chaveDe(antes) === chaveDe(agora)) return [...depois];
	const r = agora.filter((x) => !tinha.has(chaveDe(x)) || tem.has(chaveDe(x)));
	depois.forEach((x, i) => {
		if (!tinha.has(chaveDe(x)) && !ha.has(chaveDe(x))) r.splice(Math.min(i, r.length), 0, x);
	});
	return r;
}

/**
 * Lista de itens em ordem: vale a ordem que ele deixou, e quem chegou por fora entra depois do vizinho que tinha.
 * `existe` tira o que já não está lá.
 */
export function juntarOrdem(
	antes: readonly string[],
	depois: readonly string[],
	agora: readonly string[],
	existe: (id: string) => boolean
): string[] {
	const r = depois.filter(existe);
	agora.forEach((id, i) => {
		if (r.includes(id) || antes.includes(id) || !existe(id)) return;
		const vizinho = agora.slice(0, i).findLast((x) => r.includes(x));
		r.splice(vizinho === undefined ? 0 : r.indexOf(vizinho) + 1, 0, id);
	});
	return r;
}
