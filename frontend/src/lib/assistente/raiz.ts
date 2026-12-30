/**
 * O elemento em que tudo do assistente mora. Tem de existir antes de os módulos do nucleo/ carregarem: eles procuram `.assistente`
 * e as marcas do registro logo de saída. Por isso é o primeiro import de iniciar.ts.
 */
import { configuracaoDoAssistente } from './configuracao';
import { nestaVez, noAlvo } from './ciclo';

const pagina = document.documentElement;
const configuracao = configuracaoDoAssistente();
if (configuracao?.registro) pagina.dataset.registro = 'completo';
if (configuracao?.registro && configuracao.som) pagina.dataset.audio = '1';

export const raiz = document.createElement('div');
raiz.className = 'assistente';
raiz.setAttribute('role', 'region');
raiz.setAttribute('aria-label', 'Assistente');
/* Popover: as listas e os calendários do app abrem na camada de cima do navegador, e só outra peça de lá passa por cima deles. */
raiz.setAttribute('popover', 'manual');
document.body.append(raiz);

/** Volta ao alto da pilha. Esconder e mostrar tira o foco de quem está dentro: ele é devolvido. */
function subir(): void {
	const foco = document.activeElement;
	if (raiz.matches(':popover-open')) raiz.hidePopover();
	raiz.showPopover();
	if (foco instanceof HTMLElement && raiz.contains(foco)) foco.focus({ preventScroll: true });
}

function aoAbrirAlgo(evento: Event): void {
	if (evento.target !== raiz && (evento as ToggleEvent).newState === 'open') subir();
}

/** Põe o assistente na página, por cima de tudo, até a saída. */
export function mostrarRaiz(): void {
	document.body.append(raiz);
	pagina.classList.add('com-assistente');
	subir();
	noAlvo(document, 'toggle', aoAbrirAlgo, true);
	/* A janela de documentos torna inerte tudo o que está no body (cobrirPagina.ts); o assistente continua valendo por cima dela. */
	const vigia = new MutationObserver(() => {
		if (raiz.inert) raiz.inert = false;
	});
	vigia.observe(raiz, { attributes: true, attributeFilter: ['inert'] });
	nestaVez(() => {
		vigia.disconnect();
		pagina.classList.remove('com-assistente');
		raiz.remove();
	});
}
