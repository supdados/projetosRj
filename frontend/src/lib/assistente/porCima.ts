/** O que a seta precisa saber do que está por cima da página do projeto (as camadas são as de portas/camadas.ts). */
import { aoSair, setTimeout } from './ciclo';
import { camadas, janelas } from './portas/camadas';

/** Abertos na faixa do alto (busca, avisos, conta) ou campo aberto para digitar: o Esc deles também vem antes. */
const DO_APP = '.app-topnav [aria-expanded="true"]';
const EM_EDICAO = 'main input:not([type="checkbox"]), main textarea';

function abertos(): Element[] {
	const foco = document.activeElement?.closest(EM_EDICAO);
	return [...document.querySelectorAll(DO_APP), ...camadas().map((c) => c.el), ...(foco ? [foco] : [])];
}

let naoFechou: Element | null = null;

/**
 * Este Esc é da página? Ela fecha o que está aberto, e só o seguinte desliga a seta. O que não fechou com um Esc não segura o próximo:
 * sem isso, um campo que ignora a tecla deixaria a seta ligada para sempre.
 */
export function escDaPagina(): boolean {
	if (document.activeElement?.matches('.assistente textarea')) return false;
	const topo = abertos().at(-1);
	if (!topo || topo === naoFechou) {
		naoFechou = null;
		return false;
	}
	naoFechou = topo;
	setTimeout(() => {
		if (!abertos().includes(topo)) naoFechou = null;
	}, 600);
	return true;
}

/** A janela mais de cima: `null` quando a página está livre. */
export const janelaAberta = (): Element | null => janelas().at(-1)?.el ?? null;

/** A linha (etapa, tarefa ou documento) em que o elemento está: de `e12.fim` para o elemento de `e12`. */
export function linhaDe(el: Element): Element | null {
	let atual = el.closest<HTMLElement>('[data-ref]');
	while (atual && !/^[etd]\d+$/.test(atual.dataset.ref ?? ''))
		atual = atual.parentElement?.closest<HTMLElement>('[data-ref]') ?? null;
	return atual;
}

/** A coluna do conteúdo do projeto: a seta repousa na margem dela. */
export function conteudo(): Element {
	const alvo =
		document.querySelector('main section[aria-labelledby="project-detail-title"]') ??
		document.querySelector('main');
	if (!alvo) throw new Error('A página do projeto não está na tela: nenhum <main> encontrado.');
	return alvo;
}

aoSair(() => {
	naoFechou = null;
});
