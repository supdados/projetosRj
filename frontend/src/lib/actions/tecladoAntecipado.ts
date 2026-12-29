/**
 * Teclado já aberto ao chegar numa tela de escrever: a busca (a lupa do Início → `/busca`) e a
 * Observação do projeto, cujo editor só é baixado depois do toque.
 *
 * Por quê: o Safari do iPhone só abre o teclado quando o `focus()` acontece
 * DENTRO do toque. A tela de busca monta depois da navegação, fora do toque,
 * e o foco dela sozinho não abriria o teclado. Truque conhecido: no toque,
 * foca-se um campo invisível (o teclado sobe); na tela nova, o foco passa ao
 * campo de verdade — trocar de campo com o teclado aberto o mantém aberto.
 *
 * Fora do iOS os dois passos são inofensivos. Se a tela nova não chegar a
 * tempo, a isca some sozinha (e o teclado desce).
 *
 * Exemplo:
 *   // no toque da lupa:
 *   anteciparTeclado(); void goto('/busca');
 *   // na tela de busca, ao montar:
 *   entregarFocoAoCampo(campo);
 */

const MARCA_DA_ISCA = 'data-isca-do-teclado';
/** Tempo máximo para a tela nova montar (1º acesso baixa o código da rota). */
const VIDA_DA_ISCA_MS = 3000;

/** Remove as iscas que sobrarem (a tela nova já tem o foco, ou desistiu). */
function removerIscas(): void {
	document.querySelectorAll(`[${MARCA_DA_ISCA}]`).forEach((isca) => isca.remove());
}

/** Campo invisível, fixo no topo (não rola a tela) e com 16px (o iOS não dá zoom). */
function criarIsca(): HTMLInputElement {
	const isca = document.createElement('input');
	isca.setAttribute(MARCA_DA_ISCA, '');
	isca.setAttribute('aria-hidden', 'true');
	isca.setAttribute('enterkeyhint', 'search');
	isca.type = 'search';
	isca.tabIndex = -1;
	isca.style.cssText =
		'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;border:0;padding:0;font-size:16px;pointer-events:none;';
	return isca;
}

/** Chamar no próprio toque que leva à tela nova: sobe o teclado antes da troca de tela. */
export function anteciparTeclado(): void {
	if (typeof document === 'undefined') return;
	removerIscas();
	const isca = criarIsca();
	document.body.appendChild(isca);
	isca.focus({ preventScroll: true });
	setTimeout(() => isca.remove(), VIDA_DA_ISCA_MS);
}

/** Chamar quando a tela nova montar: o foco (e o teclado) passa ao campo real. */
export function entregarFocoAoCampo(campo: HTMLElement): void {
	campo.focus({ preventScroll: true });
	removerIscas();
}
