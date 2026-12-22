/**
 * Abre e fecha, no toque, os objetos animados de `components/micro` (no desktop
 * quem faz isso é o hover do cartão). O elemento é o ancestral `.objeto-vivo` do
 * objeto: `.toque-ativo` move o CSS e os eventos avisam quem tem sequência em JS
 * (o carimbo).
 *
 * Exemplo: `abrirObjeto(link)` quando a página entra no palco do Início.
 */

export function abrirObjeto(no: HTMLElement): void {
	if (no.classList.contains('toque-ativo')) return;
	no.classList.add('toque-ativo');
	no.dispatchEvent(new CustomEvent('micro:entrar'));
}

export function fecharObjeto(no: HTMLElement): void {
	if (!no.classList.contains('toque-ativo')) return;
	no.classList.remove('toque-ativo');
	no.dispatchEvent(new CustomEvent('micro:sair'));
}
