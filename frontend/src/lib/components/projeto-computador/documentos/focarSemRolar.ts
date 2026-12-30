/** O Safari leva a rolagem um quadro depois do foco; passado isto, quem rola é a pessoa. */
const SEGURAR_MS = 100;

/**
 * Foca e deixa toda rolagem em volta onde estava. `preventScroll` sozinho não basta: em texto
 * editável, o Safari rola até o cursor mesmo assim.
 */
export function focarSemRolar(alvo: HTMLElement): void {
	const lugares: [Element, number][] = [];
	for (let no = alvo.parentElement; no; no = no.parentElement) lugares.push([no, no.scrollTop]);
	const devolver = (): void =>
		lugares.forEach(([no, topo]) => {
			if (no.scrollTop !== topo) no.scrollTop = topo;
		});
	document.addEventListener('scroll', devolver, true);
	alvo.focus({ preventScroll: true });
	setTimeout(() => document.removeEventListener('scroll', devolver, true), SEGURAR_MS);
}
