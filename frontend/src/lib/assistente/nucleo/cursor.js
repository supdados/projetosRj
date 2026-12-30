// @ts-nocheck
import { addEventListener, aoSair, cancelAnimationFrame, clearTimeout, noAlvo, requestAnimationFrame, setTimeout } from '../ciclo';
/* A ida da seta até os itens, as marcas na tela e a confirmação junto do item. */
import { $, esc } from './base.js';
import { areaDe, descobrir, elemento, mostrarDeLado, rolarAte } from './tela.js';
import { calmo } from './movimento.js';
import { anotar } from './sessao.js';
import { estaFora, irAte, voltar } from './seta.js';

export class Parado extends Error {}
export const dormir = (ms, sinal) => new Promise((ok, nao) => {
  if (sinal?.aborted) return nao(new Parado()); const sair = () => { clearTimeout(t); nao(new Parado()); }, t = setTimeout(() => { sinal?.removeEventListener('abort', sair); ok(); }, ms); sinal?.addEventListener('abort', sair, { once: true });
});
const camada = document.createElement('div'); camada.className = 'marcas'; $('.assistente').append(camada);

const TOPO = 72, escrevendo = () => document.activeElement?.closest?.('main input, main textarea, main .ProseMirror');
/* A página anda junto com o cursor, menos quando a pessoa está escrevendo num campo. */
function rolagem(el, ultimo) {
  const area = areaDe(el); if (!area) return 0; const { rolo, topo, topoDepois, fim } = area, dentro = Math.min(fim, innerHeight); // quem rola é a página, a gaveta ou a lista em que o item está
  let r = el.getBoundingClientRect(); if (ultimo && ultimo !== el) { const b = ultimo.getBoundingClientRect().bottom + 60; r = { top: r.top, bottom: b, height: b - r.top }; } // cabe também o balão, embaixo do último
  if (escrevendo() || (r.top >= topo + 8 && r.bottom <= dentro - 24)) return 0;
  const alto = topoDepois + 16, alvo = r.height > dentro - alto - 40 ? r.top - alto : r.top - Math.max(alto, topoDepois + (dentro - topoDepois) * .42 - r.height / 2);
  return Math.max(-rolo.scrollTop, Math.min(alvo, rolo.scrollHeight - rolo.clientHeight - rolo.scrollTop));
}
let alvo_ = null; /** O último item até onde a seta foi. */ export const alvoAtual = () => alvo_;
/** Ponto em que a seta pousa num item, em coordenadas da janela. */
export function pontoDe(el, dy = 0) {
  const nome = $('[data-ref$=".nome"] .etapa-descricao', el), r = (nome || el).getBoundingClientRect(), teto = (areaDe(el)?.topo ?? 0) + 6; // na gaveta e na janela, o alto é o delas
  /* encosta no canto do item, para a seta não tapar o que está escrito nele */
  if (r.width < 320) return { x: Math.min(nome ? r.right + 2 : r.right - Math.min(10, r.width / 2), innerWidth - 40), y: Math.min(Math.max(r.top - dy + (nome ? r.height * .4 : Math.max(r.height - 9, r.height / 2)), teto), innerHeight - 34) };
  return { x: Math.min(r.left + Math.min(r.width * .5, 90), innerWidth - 30), y: Math.min(Math.max(r.top - dy + Math.min(r.height * .6, 40), teto), innerHeight - 34) };
}
/** Leva a seta e, se preciso, a página até o item. `ultimo`: o que mais tem de ficar à vista. */
export async function levar(el, sinal, ms = 200, ultimo = null) {
  if (!el) return; alvo_ = el; descobrir(el); mostrarDeLado(el); const dy = rolagem(el, ultimo), rolo = dy && areaDe(el).rolo, de = dy && rolo.scrollTop; if (Math.abs(dy) > 2) ms += 60;
  if (calmo()) { ms = 0; const { x, y } = pontoDe(el, dy); if (dy) rolo.scrollTop = de + dy; irAte(x, y, 0); return dormir(0, sinal); }
  const { x, y } = pontoDe(el, dy); irAte(x, y, ms);
  if (dy) rolarAte(rolo, de + dy, ms); await dormir(ms, sinal);
}
/** A seta larga o item e descansa ali mesmo, ou volta ao ninho se a sessão acabou. */
export const esconder = voltar;

/** Mostra o que acabou de mudar. */
export function acender(el) {
  if (el && estaFora() && el.closest('.nasce')) { const { x, y } = pontoDe(el); irAte(x, y, 90); } // a linha nasceu agora: a seta encosta no nome, sem ninguém esperar
  if (!el || calmo()) return; const claro = el.closest('.project-header');
  el.animate([{ backgroundColor: claro ? 'rgba(255,255,255,.42)' : 'var(--ds-color-primary-200)' }, { backgroundColor: claro ? 'rgba(255,255,255,.42)' : 'var(--ds-color-primary-200)', offset: .35 }, {}], { duration: 1100, easing: 'ease-out' });
}
export function revelar(el) { if (el && !calmo()) el.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: Math.min(420, 120 + el.textContent.length * 9), easing: 'linear' }); }

/* ---- Marcas: contornos por cima da tela, que seguem o item quando a página anda ---- */
let marcas = [], volta = 0;
function posicionar() {
  cancelAnimationFrame(volta); // chamada direta não pode deixar dois laços rodando
  for (const m of marcas) {
    const el = elemento(m.ref), r = el?.getBoundingClientRect(), dentro = r && r.width && r.bottom > 50 && r.top < innerHeight; m.caixa.hidden = !dentro; if (!dentro) continue;
    const l = Math.max(2, r.left - 3), t = r.top - 3; m.caixa.style.cssText = `left:${l}px;top:${t}px;width:${Math.min(r.right + 3, innerWidth - 2) - l}px;height:${r.height + 6}px`;
  }
  if (balao?.el) ancorar(); quadro.forEach((f) => f()); volta = marcas.length || balao?.el || quadro.size ? requestAnimationFrame(posicionar) : 0;
}
/** Chama `f` a cada quadro enquanto algo está preso a um item; devolve como soltar. */
const quadro = new Set();
export function aCadaQuadro(f) { quadro.add(f); f(); seguir(); return () => quadro.delete(f); }

const seguir = () => { if (!volta) volta = requestAnimationFrame(posicionar); };
/** marcar(['e3', 't4'], { numerar, risco }) */
export function marcar(refs, { numerar = false, risco = false } = {}) {
  desmarcar(); marcas = refs.map((ref, i) => [ref, i]).filter(([r]) => elemento(r)).map(([ref, i]) => { const caixa = document.createElement('div'); caixa.className = 'marca-tela' + (risco ? ' risco' : ''); if (numerar) caixa.innerHTML = `<b>${i + 1}</b>`; camada.append(caixa); return { ref, caixa }; });
  posicionar();
}
export function desmarcar() { marcas.forEach((m) => m.caixa.remove()); marcas = []; }
export const marcadas = () => marcas.map((m) => m.ref);

/* ---- Confirmação ---- */
let balao = null;
function ancorar() {
  const r = elemento(balao.ref)?.getBoundingClientRect(); if (!r) return; const a = balao.el.offsetHeight, l = balao.el.offsetWidth, embaixo = r.bottom + 10 + a < innerHeight;
  balao.el.style.left = Math.max(12, Math.min(r.right - l, innerWidth - l - 12)) + 'px'; balao.el.style.top = Math.max(TOPO, Math.min(embaixo ? r.bottom + 10 : r.top - a - 10, innerHeight - a - 12)) + 'px';
}
/** Pergunta junto do item e espera um sim: true, false ou Parado (Esc).
    mostrar(responder): quem desenha a pergunta é outro (o balão da seta); devolve como tirar. */
export function confirmar({ ref, refs = [ref], texto, sim, risco = true, mostrar }, sinal) {
  if (mostrar) return new Promise((ok, nao) => {
    let tirar = () => {}; const parar = () => fim(() => nao(new Parado())), fim = (f) => { sinal?.removeEventListener('abort', parar); balao = null; desmarcar(); tirar(); f(); };
    sinal?.addEventListener('abort', parar, { once: true }); balao = { texto, em: performance.now(), responder: (r) => fim(() => ok(r)) }; marcar(refs); tirar = mostrar(balao.responder);
  });
  anotar('disse', { texto, opcoes: ['Cancelar', sim], pergunta: true });
  return new Promise((ok, nao) => {
    const el = document.createElement('div'); el.className = 'confirma'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-label', texto);
    el.innerHTML = `<p>${esc(texto)}</p><div><button type="button" class="bt" data-r="nao">Cancelar</button><button type="button" class="bt ${risco ? 'perigo' : 'azul'}" data-r="sim">${esc(sim)}</button></div>`;
    $('.assistente').append(el); marcar(refs, { risco }); balao = { el, ref, texto, em: performance.now(), responder: (r) => fim(() => ok(r)) }; ancorar(); seguir();
    const parar = () => fim(() => nao(new Parado())), fim = (f) => { sinal?.removeEventListener('abort', parar); el.remove(); balao = null; desmarcar(); f(); };
    sinal?.addEventListener('abort', parar, { once: true }); noAlvo(el, 'click', (e) => { const b = e.target.closest('[data-r]'); if (b) balao.responder(b.dataset.r === 'sim'); });
  });
}
export const esperandoSim = () => balao;

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { alvo_ = null; marcas = []; volta = 0; quadro.clear(); balao = null; });
