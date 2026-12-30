// @ts-nocheck
import { addEventListener, aoSair, cancelAnimationFrame, clearTimeout, noAlvo, requestAnimationFrame, setTimeout } from '../ciclo';
/* Um ponteiro só: quem pega a seta no campo de busca, com um clique, passa a mover a própria seta. Quem não a pega não nota nada daqui.

   Enquanto a mão mexe, a seta é o cursor do sistema, com o desenho dela (CSS cursor): não há atraso, e clique, hover, seleção, arrastar
   e rolar são os do navegador, no ponto exato da ponta. Parada, o cursor some e a seta animada aparece no mesmo ponto.
   Quando o assistente age, ela sai dali sozinha, e um escudo transparente impede que o cursor escondido acenda ou acione o que está
   embaixo dele. Terminada a ação, ela fica onde parou até a mão mexer; aí desliza até o cursor e vira a mão de novo.

   Não muda seta.js: ela já marca .fora enquanto age, .presa enquanto espera resposta num item e .pensando enquanto a IA pensa. */
import * as seta from './seta.js';
import { calmo } from './movimento.js';
import { refEm } from './tela.js';
import { esperandoSim } from './cursor.js';
import { nestaVez } from '../ciclo';

const T = seta.SOLTA, PONTA = { x: 3 * T, y: 2.5 * T }, PARA = 160, VOLTA = 120, ESQUECIDA = 2500, D = 'M3 2.5l19.5 9.2-8.3 2.7-3.9 8.1z';
/* O sinal ao lado da seta diz o que o cursor comum dizia pelo formato. */
const SINAIS = { default: '', pointer: 'M23.5 20.5a3.2 3.2 0 1 0 .01 0z', text: 'M21 17h5M23.5 17v9M21 26h5', grab: 'M20 18.5h.01M25 18.5h.01M20 22.5h.01M25 22.5h.01M20 26.5h.01M25 26.5h.01' };
const raiz = document.documentElement, camada = document.querySelector('.assistente'), ponta = camada.querySelector('.ponta');
const escudo = Object.assign(document.createElement('div'), { className: 'escudo', hidden: true }), folha = document.createElement('style'), sinal = Object.assign(document.createElement('span'), { className: 'sinal' });

let estado = 'fora', rato = null, dentro = false, toque = false, botao = false, arrastando = false, agiu = false, partida = null, parou = null, mudou = 0, relogio = 0, quadro = 0;
const ponto = () => { const l = seta.lugar(); return { x: l.x + PONTA.x, y: l.y + PONTA.y }; };
/** O mouse é a seta agora? Vale também enquanto ela age longe dele. */
export const naMao = () => estado !== 'fora';
/** estado: 'fora' (cursor comum), 'mao' (mexendo), 'parada', 'agindo', 'pousada' ou 'voltando'. agiu: ela está onde terminou uma ação.
    ref: o item em que a mão a deixou ao sair da página. */
export const ondeEsta = () => ({ estado, agiu, ref: estado === 'pousada' && !agiu ? parou?.ref || null : null });

/* ---- O desenho como cursor ---- */
function desenhar(tipo, vezes, pensa) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), p = new Path2D(D); c.width = c.height = 32 * vezes; x.scale(vezes, vezes); x.save(); x.scale(T, T); x.lineJoin = 'round'; x.lineWidth = pensa ? 2.6 : 2; x.strokeStyle = pensa ? '#8dc6f4' : '#fff';
  x.shadowColor = 'rgba(28,30,33,.3)'; x.shadowBlur = 2 * vezes; x.shadowOffsetY = vezes; x.stroke(p); x.shadowColor = 'transparent'; x.fillStyle = pensa ? '#fff' : '#0b6397'; x.fill(p); x.stroke(p); x.restore();
  if (SINAIS[tipo]) { const s = new Path2D(SINAIS[tipo]); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.lineWidth = 5; x.stroke(s); x.strokeStyle = '#0b6397'; x.lineWidth = 2; x.stroke(s); } return c.toDataURL();
}
/* A palavra do fim é a reserva do navegador e também diz o tipo a quem ler o estilo. */
const cursor = (tipo, pensa) => `image-set(url("${desenhar(tipo, 1, pensa)}") 1x,url("${desenhar(tipo, 2, pensa)}") 2x) ${Math.round(PONTA.x)} ${Math.round(PONTA.y)},${tipo}`;
/* Cada regra de cursor da página ganha a gêmea com o desenho: o que era mãozinha ou barra de texto continua dizendo isso. */
let folhas = 0; // o app carrega estilos aos poucos: com folha nova, os cursores se refazem
function vestir() {
  if (folhas !== document.styleSheets.length) { folha.textContent = ''; folhas = document.styleSheets.length; }
  if (folha.textContent) return; const tipos = Object.keys(SINAIS), v = (c) => `var(--seta-${SINAIS[c] ? c : 'default'})`, cores = (pensa) => tipos.map((t) => `--seta-${t}:${cursor(t, pensa)}`).join(';');
  const l = [`html.com-seta{${cores(false)};cursor:${v('default')}}`, `html.com-seta.seta-pensa{${cores(true)}}`, `html.com-seta :where(input:not([type=checkbox],[type=file]),textarea,[contenteditable=true]){cursor:${v('text')}}`, `html.com-seta :where(a[href]){cursor:${v('pointer')}}`, `html.com-seta :where(button,label,select){cursor:${v('default')}}`];
  for (const f of document.styleSheets) if (f.ownerNode !== folha) for (const r of f.cssRules) { const c = r.style?.cursor; if (c && r.selectorText) l.push(`html.com-seta :is(${r.selectorText}){cursor:${v(c)}}`); }
  folha.textContent = `${l.join('\n')}\nhtml.sem-cursor,html.sem-cursor *{cursor:none!important}`;
}
const tipoEm = (el) => el ? (/(pointer|text|grab)$/.exec(getComputedStyle(el).cursor) || [''])[0] : '';

/* ---- Os estados ---- */
function ir(novo) {
  clearTimeout(relogio); if (novo !== 'voltando') cancelAnimationFrame(quadro); if (estado === novo) return; const mao = novo === 'mao'; estado = novo; if (novo !== 'pousada') agiu = novo === 'agindo';
  raiz.classList.toggle('na-mao', mao); escudo.hidden = !['agindo', 'pousada', 'voltando'].includes(novo); sinal.innerHTML = '';
  if (novo === 'fora') raiz.classList.remove('com-seta', 'sem-cursor', 'seta-pensa'); else raiz.classList.add('com-seta');
  /* quem entra aparece antes de quem sai: os dois desenhos são iguais e estão no mesmo ponto, então não pisca */
  if (mao) raiz.classList.remove('sem-cursor'); else if (novo !== 'fora') requestAnimationFrame(() => { if (estado !== 'mao' && estado !== 'fora') raiz.classList.add('sem-cursor'); });
}
const morar = (x, y) => seta.morar({ x: x - PONTA.x, y: y - PONTA.y, t: T }, { saltar: true });
/** Põe a seta, ainda escondida, onde a mão está: o balão que vai aparecer se guia por ela. */
export const trazer = () => { if (estado === 'mao') morar(rato.x, rato.y); };
function parar() {
  if (estado !== 'mao' || !dentro || botao || arrastando) return; const tipo = tipoEm(document.elementFromPoint(rato.x, rato.y)); parou = { ...rato, ref: refEm(rato.x, rato.y) };
  morar(rato.x, rato.y); ir('parada'); if (SINAIS[tipo]) sinal.innerHTML = `<svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><path d="${SINAIS[tipo]}"/><path d="${SINAIS[tipo]}"/></svg>`;
}
const seguir = () => { ir('mao'); clearTimeout(relogio); relogio = setTimeout(parar, PARA); };
/* O cursor de verdade não se move por programa: quem anda até ele é a seta. */
function voltarParaMao() {
  if (estado === 'voltando') return; if (seta.estaFora()) { seta.prender(false); seta.voltar(); } const de = ponto(), t0 = performance.now(), dura = calmo() ? 0 : VOLTA; ir('voltando');
  const passo = () => { const k = dura ? Math.min(1, (performance.now() - t0) / dura) : 1, s = 1 - (1 - k) ** 3; morar(de.x + (rato.x - de.x) * s, de.y + (rato.y - de.y) * s); if (k < 1) quadro = requestAnimationFrame(passo); else seguir(); }; passo();
}
/* Longe da mão, mas sem fazer nada: a mão pode tomá-la. Agindo há tempo demais sem se mexer também conta, para nunca ficar presa. */
const livre = () => estado === 'pousada' || estado === 'agindo' && (!!esperandoSim() || performance.now() - mudou > ESQUECIDA);
/** Traz a seta de volta para a mão, se ela está longe. Devolve se trouxe. */
export function devolver() { if (!dentro || !['agindo', 'pousada'].includes(estado)) return false; voltarParaMao(); return true; }
/* Um quadro que não é dela, ou o painel do modo Desenvolvedor, que só mostra. */
const alheio = (el) => el.tagName === 'IFRAME' || el.id === 'desenvolvedor';
/** A mão saiu da página, ou entrou num quadro que não é dela: a seta fica onde parou por último, e lá fora o cursor é o comum. */
function saiu() { dentro = false; clearTimeout(relogio); if (!['mao', 'parada', 'voltando'].includes(estado) || arrastando) return; const l = parou || rato; morar(l.x, l.y); ir('pousada'); partida = null; }

function mexeu(e) {
  toque = e.pointerType === 'touch'; if (toque) return; const novo = { x: e.clientX, y: e.clientY }, voltou = !dentro; rato = novo; dentro = true; botao = e.buttons > 0; arrastando = false; /* arrastando, o navegador não manda pointermove; e o dragend se perde quando a linha é refeita ao soltar */
  const solta = livre();
  if (['fora', 'voltando'].includes(estado) || estado === 'agindo' && !solta) return; if (alheio(e.target)) return saiu();
  if (solta) { partida ||= novo; if (voltou || Math.hypot(novo.x - partida.x, novo.y - partida.y) > 3) voltarParaMao(); return; }
  if (estado === 'parada' && Math.hypot(novo.x - parou.x, novo.y - parou.y) < 1) return; seguir(); ponta.style.transform = `translate(${novo.x - PONTA.x}px,${novo.y - PONTA.y}px)`; // se ela sair agora, é daqui
}
/* Clique com o cursor escondido longe da seta: não chega a item nenhum, só chama a seta de volta. */
function barrar(e) { if (e.target !== escudo) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.type === 'pointerdown' && livre()) { rato = { x: e.clientX, y: e.clientY }; dentro = true; voltarParaMao(); } }

/* O que seta.js está fazendo, pelas marcas que ela mesma põe. Pensando ou à espera de resposta não é ação: a mão a tira de lá. */
function acompanhar() {
  if (estado === 'fora') return; if (!seta.acordada()) return soltar(); mudou = performance.now(); const e = ponta.classList, pensa = e.contains('pensando'), parada = e.contains('presa') || pensa; raiz.classList.toggle('seta-pensa', pensa);
  if (seta.estaFora() && !parada) return ir('agindo'); if (seta.estaFora() ? estado !== 'pousada' : estado === 'agindo') { partida = { ...rato }; parou = null; ir('pousada'); agiu = true; }
}
/** A pessoa clicou no lugar da seta: o mouse vira a seta. Com toque ou teclado, não. */
export function pegar(e) { if (estado !== 'fora' || !rato || toque || !e.detail || !seta.acordada()) return; vestir(); dentro = true; parou = { ...rato, ref: null }; raiz.classList.toggle('seta-pensa', ponta.classList.contains('pensando')); seguir(); }
/** O ponteiro comum volta, sempre: sessão encerrada, erro ou página fechando. */
export function soltar() { if (estado === 'fora') return; arrastando = false; ir('fora'); }

/** aoCair: deu erro na página com a seta na mão; quem chama tira a seta de baixo do cursor comum. */
export function iniciarPonteiro({ aoCair = () => {} } = {}) {
  const cair = (e) => { if (estado === 'fora' || /ResizeObserver/.test(e.message || '')) return; soltar(); aoCair(); }; // esse aviso do navegador não é defeito
  document.head.append(folha); camada.append(escudo); ponta.append(sinal); const olho = new MutationObserver(acompanhar); olho.observe(ponta, { attributes: true, attributeFilter: ['class', 'style'] });
  nestaVez(() => { olho.disconnect(); soltar(); raiz.classList.remove('na-mao'); folha.remove(); escudo.hidden = true; sinal.innerHTML = ''; });
 
  addEventListener('pointermove', mexeu, { capture: true, passive: true }); for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'contextmenu']) addEventListener(t, barrar, true);
  addEventListener('pointerdown', (e) => { toque = e.pointerType === 'touch'; if (!toque) rato = { x: e.clientX, y: e.clientY }; }, true); addEventListener('pointerup', () => { botao = false; if (estado === 'mao') seguir(); }, true);
  addEventListener('dragstart', () => { arrastando = true; if (['mao', 'parada'].includes(estado)) seguir(); }, true); addEventListener('dragend', () => { arrastando = false; if (estado === 'mao') seguir(); }, true);
  noAlvo(raiz, 'pointerleave', (e) => { if (e.pointerType !== 'touch') saiu(); }); addEventListener('pointerover', (e) => { if (alheio(e.target)) saiu(); }, true);
  addEventListener('error', cair); addEventListener('unhandledrejection', cair); addEventListener('pagehide', soltar);
}

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { estado = 'fora'; rato = null; dentro = false; toque = false; botao = false; arrastando = false; agiu = false; partida = null; parou = null; mudou = 0; relogio = 0; quadro = 0; folhas = 0; });
