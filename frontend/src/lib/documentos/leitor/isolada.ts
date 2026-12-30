/**
 * Raiz isolada (shadow DOM) onde o conteúdo do documento é montado: o CSS dele não alcança a
 * página, nem o da página alcança o documento. `contain` impede que algo desenhe para fora.
 */
export function criarIsolada(css: string): { host: HTMLElement; raiz: ShadowRoot } {
	const host = document.createElement('div');
	host.className = 'documento-isolado';
	const raiz = host.attachShadow({ mode: 'open' });
	const estilo = document.createElement('style');
	estilo.textContent = css;
	raiz.append(estilo);
	return { host, raiz };
}

/** Folhas brancas empilhadas, uma por página. */
export const FOLHAS_CSS = `
:host{display:block;isolation:isolate}
*{box-sizing:border-box}
.folha{position:relative;margin:0 auto 20px;overflow:hidden;contain:paint;background:#fff;box-shadow:0 0 0 1px rgba(28,30,33,.07),0 1px 2px rgba(28,30,33,.07),0 6px 18px rgba(28,30,33,.09)}
.folha:last-child{margin-bottom:0}
.folha>.papel{transform-origin:0 0}
::selection{background:#b7dfff}`;
