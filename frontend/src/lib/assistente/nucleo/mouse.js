// @ts-nocheck
import { aoSair, clearTimeout, noAlvo, setTimeout } from '../ciclo';
/* Para "essa etapa" e "isso aqui": o item sob o mouse. No caminho até a barra o mouse passa por
   outros itens, então vale o último em que ele parou. */
import { refDe, refEm } from './tela.js';
let quando = 0;
/** O mouse andou depois deste instante? */
export const mexeuDesde = (t) => quando > t;
let x = -1, y = -1, relogio = 0, parou = null, fora = false, ultimo = 0, embaixo = null, descanso = null; // descanso: onde ele esteve quieto por um instante, para saiu()
const quieto = () => { const t = performance.now(); if (x >= 0 && t - ultimo > 160) descanso = { el: embaixo, mexeu: quando }; ultimo = t; };
noAlvo(document, 'pointermove', (e) => { if (fora) ultimo = performance.now(); else quieto(); if (Math.abs(e.clientX - x) + Math.abs(e.clientY - y) > 3) quando = performance.now(); fora = false; embaixo = e.target; x = e.clientX; y = e.clientY; clearTimeout(relogio); relogio = setTimeout(() => { const r = refEm(x, y); if (r) parou = { r, quando: Date.now(), mexeu: quando }; }, 350); }, { passive: true });
noAlvo(document.documentElement, 'pointerleave', () => { x = y = -1; });
/** { r, quando } do último item em que ele parou. */ export const ondeParou = () => parou;
/** A mão foi a algo que só mostra (o painel do modo Desenvolvedor): conta como se ela não tivesse saído do último item em que parou. */
export function saiu() {
  if (fora) return; clearTimeout(relogio); quieto(); const r = descanso && descanso.mexeu > (parou?.mexeu || 0) && refDe(descanso.el); if (r) parou = { r, quando: Date.now(), mexeu: descanso.mexeu }; fora = true; quando = parou?.mexeu || 0;
}
/** O elemento sob o mouse, por baixo da seta; null com ele fora da página ou no painel do modo Desenvolvedor. */
export const sobMouse = () => fora || x < 0 ? null : document.elementsFromPoint(x, y).find((e) => !e.closest('.assistente')) || null;
export function ondeMouse() {
  if (fora) return parou?.r || null;
  const el = x >= 0 && document.elementFromPoint(x, y); if (el && !el.closest('.assistente')) { const r = refEm(x, y); if (r) return r; }
  return el && el.closest('.assistente') && parou && Date.now() - parou.quando < 20000 ? parou.r : null;
}

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { quando = 0; x = -1; y = -1; relogio = 0; parou = null; fora = false; ultimo = 0; embaixo = null; descanso = null; });
