/**
 * Action `use:encaixeNaAltura` — faz o Início mobile fechar EXATO na altura do
 * aparelho, sem rolar e sem sobra (aprovado no iPhone, protótipo hi-fi).
 *
 * Mede o conteúdo compacto (`--e: 0`, sem a altura mínima) e grava em `--e` a
 * sobra até a altura da janela; o CSS reparte `--e` entre os espaços em
 * proporções fixas. Conteúdo maior que a tela dá `--e: 0` e a página rola até o
 * fim do conteúdo — nunca se força altura extra.
 *
 * A altura de referência é a ESTÁVEL do aparelho (`100svh`: barras do navegador
 * abertas), não `innerHeight`: no iPhone as barras do Safari/web app aparecem e
 * somem, a janela muda de altura e o encaixe refeito a cada mudança fazia a tela
 * pular (vão acima do menu, número cortado sob o topo). Por isso o `resize` só
 * refaz o encaixe quando a LARGURA muda (giro de tela, janela redimensionada).
 *
 * O parâmetro é uma chave do que muda a altura compacta (dado carregou, coleções
 * apareceram); quando ela muda, mede de novo. Também mede quando a fonte termina
 * de carregar (a Chivo muda as larguras).
 *
 * Exemplo:
 *   <div class="inicio" use:encaixeNaAltura={`${loadState}|${temColecoes}`}>…</div>
 */

import { larguraMudou, sobraDaTela } from '$lib/utils/encaixeNaTela';

interface EncaixeReturn {
	update(chave: string): void;
	destroy(): void;
}

/**
 * Altura VISÍVEL e estável da tela: a menor entre `100svh` (não muda quando as
 * barras do navegador somem) e `innerHeight` (no app instalado do iPhone, com a
 * barra de status sólida, `100svh` inclui a altura da barra de status e passa da
 * área visível em ~62px). Medida por uma sonda invisível.
 */
export function alturaVisivelDaTela(): number {
	const sonda = document.createElement('div');
	sonda.style.cssText =
		'position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
	document.body.appendChild(sonda);
	const altura = sonda.getBoundingClientRect().height;
	sonda.remove();
	return altura > 0 ? Math.min(altura, window.innerHeight) : window.innerHeight;
}

export function encaixeNaAltura(node: HTMLElement, _chave: string): EncaixeReturn {
	let quadro = 0;
	let larguraMedida = window.innerWidth;

	function encaixar(): void {
		larguraMedida = window.innerWidth;
		node.style.setProperty('--e', '0px');
		node.style.minHeight = '0px';
		const compacto = node.getBoundingClientRect().height;
		node.style.minHeight = '';
		node.style.setProperty('--e', `${sobraDaTela(alturaVisivelDaTela(), compacto)}px`);
	}

	function agendar(): void {
		cancelAnimationFrame(quadro);
		quadro = requestAnimationFrame(encaixar);
	}

	function aoRedimensionar(): void {
		if (larguraMudou(larguraMedida, window.innerWidth)) agendar();
	}

	encaixar();
	window.addEventListener('resize', aoRedimensionar);
	window.addEventListener('orientationchange', agendar);
	void document.fonts?.ready.then(agendar);

	return {
		update: agendar,
		destroy(): void {
			cancelAnimationFrame(quadro);
			window.removeEventListener('resize', aoRedimensionar);
			window.removeEventListener('orientationchange', agendar);
		}
	};
}
