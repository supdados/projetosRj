// @ts-nocheck
import { addEventListener, aoSair, noAlvo } from '../../ciclo';
/* Os dois modos: Normal, o assistente como sempre, e Desenvolvedor, com o painel que mostra o que ele considera e decide.
   Aqui só moram a troca e a escolha guardada. No Normal, nada do painel existe na página. */
import { $ } from '../base.js';
import { saiu } from '../mouse.js';
import { abrirPainel, fecharPainel } from './painel.js';
import { nestaVez } from '../../ciclo';

const CHAVE = 'assistente-modo', MODOS = [['normal', 'Normal'], ['desenvolvedor', 'Desenvolvedor']], mac = /Mac/.test(navigator.platform), DICA = mac ? '⌘⇧E' : 'Ctrl+Shift+E';
let modo = 'normal', naFaixa;
export const modoAtual = () => modo;
/** As duas opções, com a de agora marcada. É a mesma peça na faixa do alto e no painel. */
export const opcoes = () => MODOS.map(([id, nome]) => `<button type="button" data-modo="${id}" aria-pressed="${id === modo}" title="${nome} (${DICA})">${nome}</button>`).join('');
export function mudarModo(novo) {
  if (novo === modo || !MODOS.some(([id]) => id === novo)) return; modo = novo; try { localStorage.setItem(CHAVE, novo); } catch { /* sem armazenamento, vale até recarregar */ }
  naFaixa.innerHTML = opcoes(); if (novo === 'desenvolvedor') abrirPainel({ opcoes, mudarModo }); else fecharPainel();
}
/** O que só mostra não é lugar da pessoa: nem o mouse passando nem o clique chegam à página. */
export function soMostra(el) {
  noAlvo(el, 'pointerenter', saiu); for (const t of ['pointermove', 'pointerdown', 'pointerup', 'mouseup', 'click', 'dblclick']) noAlvo(el, t, (e) => { if (t === 'pointermove') saiu(); e.stopPropagation(); });
  noAlvo(el, 'mousedown', (e) => { e.preventDefault(); e.stopPropagation(); }); // o cursor continua no campo em que estava
}
export function iniciarModo() {
  naFaixa = Object.assign(document.createElement('div'), { className: 'assistente-modos' }); naFaixa.setAttribute('role', 'group'); naFaixa.setAttribute('aria-label', 'Modo do assistente'); naFaixa.innerHTML = opcoes();
  soMostra(naFaixa); noAlvo(naFaixa, 'click', (e) => { const b = e.target.closest('[data-modo]'); if (b) mudarModo(b.dataset.modo); }); $('.app-global-search').before(naFaixa); nestaVez(() => { fecharPainel(); naFaixa.remove(); }); // a escolha guardada continua
  addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'e') { e.preventDefault(); e.stopPropagation(); mudarModo(modo === 'normal' ? 'desenvolvedor' : 'normal'); } }, true);
  let guardado = null; try { guardado = localStorage.getItem(CHAVE); } catch { /* idem */ } if (guardado) mudarModo(guardado);
}

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { modo = 'normal'; naFaixa = undefined; });
