// @ts-nocheck
import { addEventListener, aoSair, clearTimeout, setTimeout } from '../ciclo';
/* Onde a seta descansa: no último lugar em que trabalhou, como o ponteiro de alguém que está ali junto. Se ali ela tapa um texto, um botão
   ou o campo em que a pessoa escreve, dá um passo para o vão mais próximo. A página rolar não a leva: ela só confere o lugar quando tudo para. */
import * as seta from './seta.js';
import { alvoAtual, pontoDe } from './cursor.js';
import { calmo } from './movimento.js';
import { janelaAberta, linhaDe } from '../porCima';

const ALTO = 56, SOLIDO = 'button,a,input,select,textarea,img,video,audio,canvas,iframe,svg,[role=button]', LARGO = 140;
/* O desenho e a folga de quem está viva: ela balança uns 4 px para cada lado. */
const caixa = (x, y) => ({ l: x - 3, t: y - 3, r: x + 31, b: y + 33 }), toca = (r, c) => r.width > 0 && r.left < c.r && r.right > c.l && r.top < c.b && r.bottom > c.t;
const presoNaTela = (x, y) => ({ x: Math.round(Math.max(8, Math.min(x, innerWidth - 40))), y: Math.round(Math.max(ALTO, Math.min(y, innerHeight - 40))) });
/** Há letra, botão ou imagem embaixo da seta neste ponto? Vão entre as colunas e margem não contam. */
export function tapa(x, y) {
  const c = caixa(x, y), vistos = new Set(), aberto = janelaAberta();
  for (const kx of [0, .25, .5, .75, 1]) for (const ky of [0, .25, .5, .75, 1]) { const px = c.l + (c.r - c.l) * kx, py = c.t + (c.b - c.t) * ky;
    const el = document.elementsFromPoint(px, py).find((e) => !e.closest('.assistente, .marcas')); if (!el || vistos.has(el) || (aberto && !aberto.contains(el))) continue; vistos.add(el);
    const s = el.closest(SOLIDO); if (s && (s.getBoundingClientRect().width < LARGO || /^(?:INPUT|TEXTAREA|IMG|VIDEO|IFRAME|CANVAS)$/.test(s.tagName))) return true;
    const foco = document.activeElement; if (foco !== document.body && foco?.isContentEditable && foco.contains(el)) return true;
    for (const n of el.childNodes) if (n.nodeType === 3 && n.data.trim()) { const r = document.createRange(); r.selectNodeContents(n); if ([...r.getClientRects()].some((q) => toca(q, c))) return true; }
  }
  return false;
}
/** O vão mais próximo; se não houver nenhum por perto, a margem de onde ela saiu. */
export function vaoPerto(x0, y0, reserva) {
  const p = presoNaTela(x0, y0); if (!tapa(p.x, p.y)) return p;
  for (const raio of [12, 22, 34, 48, 64, 84, 108, 136, 170, 210, 260, 320]) for (const g of [0, 45, -45, 90, -90, 135, -135, 180, 22, -22, 68, -68, 112, -112, 158, -158]) { const q = { x: Math.round(p.x + raio * Math.cos(g * Math.PI / 180)), y: Math.round(p.y + raio * Math.sin(g * Math.PI / 180)) }, d = presoNaTela(q.x, q.y); if (d.x === q.x && d.y === q.y && !tapa(q.x, q.y)) return q; }
  return reserva || p;
}
let firme = () => false; /** Na mão da pessoa, a seta não se afasta de texto nem de botão: fica onde a deixaram. */ export const ficarFirme = (f) => { firme = f; };
let reserva = null, aoAndar = () => {}, relogio = 0;
/** Confere se o lugar ainda serve; só anda se estiver tapando algo ou tiver ficado fora da janela. */
export function conferir() { const l = seta.descansando(); if (!l || firme() || (l.x === reserva?.x && l.y === reserva?.y)) return; /* na margem de onde sai, não tapa nada */ const p = vaoPerto(l.x, l.y, reserva); if (Math.hypot(p.x - l.x, p.y - l.y) > 1) { seta.morar({ ...p }); aoAndar(); } }
const depois = (ms) => { clearTimeout(relogio); relogio = setTimeout(conferir, ms); };
/** Leva a seta até um item que só foi mostrado: espera a página parar, aponta e fica ali. */
let ida = 0; export function pousar(el) { clearTimeout(ida); ida = setTimeout(() => { if (!el?.isConnected || !seta.acordada() || seta.estaFora()) return; const { x, y } = pontoDe(el); seta.irAte(x, y, 200); ida = setTimeout(seta.voltar, 520); }, calmo() ? 0 : 270); }
export function iniciarRepouso({ margem, andou }) {
  reserva = margem; aoAndar = andou; seta.comoPousar((x, y) => firme() ? { x, y } : vaoPerto(x, y, reserva));
  addEventListener('scroll', () => depois(180), { capture: true, passive: true }); addEventListener('focusin', () => depois(60)); addEventListener('click', () => depois(220), true); addEventListener('transitionend', () => depois(120));
}
export const mudarMargem = (m) => { reserva = m; };

/* Quantos pontos de uma caixa caem em cima de letra, botão ou imagem. */
function quantoTapa(l, t, w, h) {
  const letras = new Map(); let n = 0; for (let x = l + 4; x < l + w; x += 12) for (let y = t + 4; y < t + h; y += 9) {
    const el = document.elementsFromPoint(x, y).find((e) => !e.closest('.assistente, .marcas')); if (!el) continue; if (!letras.has(el)) letras.set(el, [...el.childNodes].filter((q) => q.nodeType === 3 && q.data.trim()).flatMap((q) => { const r = document.createRange(); r.selectNodeContents(q); return [...r.getClientRects()]; }));
    if (el.matches('img, svg, svg *, input, textarea') || letras.get(el).some((r) => x > r.left - 3 && x < r.right + 3 && y > r.top - 2 && y < r.bottom + 2)) n++;
  }
  return n;
}
/** Um lugar para o balão, junto da seta: dentro da janela, sem cobrir o item de que ele fala e tapando o mínimo do resto. */
export function lugarDoBalao(w, h, inicio) {
  const { x, y } = seta.lugar(), esquerda = [x - 16 - w, y - 4]; if (inicio) return esquerda; const el = alvoAtual(), linha = el?.isConnected && (linhaDe(el) || el), r = linha && linha.getBoundingClientRect(), vale = r && r.width && r.bottom > ALTO && r.top < innerHeight && Math.abs(y - (r.top + r.bottom) / 2) < 160 ? r : null;
  const l = [[x + 6, y + 36], [x + 28 - w, y + 36], [x + 38, y - 2], esquerda, [x + 6, y - h - 8], [x + 28 - w, y - h - 8], [x + 38, y + 16], [x - 16 - w, y + 16], [x + 6, y + 52], [x + 28 - w, y + 52]].filter(([a, b]) => a >= 12 && a + w <= innerWidth - 12 && b >= 52 && b + h <= innerHeight - 12);
  const naLinha = ([, b]) => vale && b < vale.bottom && b + h > vale.top && w > 130, custo = (p, i) => quantoTapa(p[0], p[1], w, h) * 3 + (naLinha(p) ? 40 : 0) + i; // balão grande nunca fica na linha do item; o Desfazer cabe num vão dela
  if (l.length) return l.map((p, i) => [custo(p, i), p]).reduce((m, q) => q[0] < m[0] ? q : m)[1]; return [Math.max(12, Math.min(x + 6, innerWidth - w - 12)), Math.max(52, Math.min(y + 36 + h < innerHeight - 12 ? y + 36 : y - h - 8, innerHeight - h - 12))];
}

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { reserva = null; relogio = 0; ida = 0; });
