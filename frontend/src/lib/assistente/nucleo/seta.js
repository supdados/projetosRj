// @ts-nocheck
import { aoSair, clearTimeout, setTimeout } from '../ciclo';
/* A seta: a mesma peça dorme no campo de busca, sai dele quando ouve, vai até os itens e fica onde terminou (repouso.js diz o lugar exato).
   Uma camada por movimento, cada uma com a sua curva: .ponta anda, .arco faz a barriga do voo, .vida é o ciclo de estar ativa,
   .fala reage à voz e .corpo inclina e muda de tamanho. Só o desenho da seta recebe clique; em volta dela o clique passa. */
import { animar, calmo, POUSO, QUEDA, RECOLHE, VOO } from './movimento.js';
import { ATIVA, PENSANDO } from './vida.js';

const D = 'M3 2.5l19.5 9.2-8.3 2.7-3.9 8.1z', svg = (dentro) => `<svg width="26" height="28" viewBox="0 0 26 28" aria-hidden="true">${dentro}</svg>`;
const ponta = document.createElement('div'); ponta.className = 'ponta';
ponta.innerHTML = `<div class="arco"><div class="vida"><div class="fala"><button type="button" class="corpo" inert aria-label="Escrever para o assistente">${svg(`<path class="pega" d="${D}"/><path d="${D}" fill="#0b6397" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`)}<span class="pensa">${svg(`<path d="${D}" fill="#fff" stroke="#8dc6f4" stroke-width="2.6" stroke-linejoin="round"/>`)}<span class="traco"><i></i></span></span></button></div></div></div><span class="etiqueta"></span>`;
document.querySelector('.assistente').append(ponta);
const [arco, vida, fala, corpo, etiq] = ['.arco', '.vida', '.fala', '.corpo', '.etiqueta'].map((s) => ponta.querySelector(s));
export const botao = corpo;

export const PEQUENA = .74, SOLTA = 1.2, VOLTA = 380;
let onde = { x: 0, y: 0, t: PEQUENA }, casa = { x: 0, y: 0, ninho: true }, humor = '', reagindo, pulso, aoVoltar = () => {}, fora = false, presa = false, voo, gesto, barriga, chegada = 0;
export const estaFora = () => fora, acordada = () => !casa.ninho;
/** Onde ela está agora, ou para onde está indo. */
export const lugar = () => ({ x: onde.x, y: onde.y });
/** O lugar em que ela descansa; null no ninho ou trabalhando. */
export const descansando = () => fora || casa.ninho ? null : { x: casa.x, y: casa.y };
let escolherPouso = (x, y) => ({ x, y }); export const comoPousar = (f) => { escolherPouso = f; };

const por = (x, y) => `translate(${x}px,${y}px)`;
function aoVivo() { const m = new DOMMatrixReadOnly(getComputedStyle(ponta).transform); return [m.m41, m.m42]; }
/* Inclina para o lado em que vai: a ponta aponta para cima e à esquerda, então o giro é o que falta para esse rumo. */
function inclinar(dx, dy) { const d = Math.hypot(dx, dy); return d < 24 ? 0 : Math.sin(Math.atan2(dy, dx) - Math.atan2(-8, -9)) * 20 * Math.min(1, d / 260); }

function voar(x, y, t, { ms, curva = VOO, desce = 0, recuo = 0, espera = 0, vira = 0 }) {
  const [x0, y0] = aoVivo(), t0 = new DOMMatrixReadOnly(getComputedStyle(corpo).transform).a || onde.t, giro = vira || inclinar(x - x0, y - y0);
  [voo, gesto, barriga].forEach((a) => a?.cancel()); voo = gesto = barriga = null; onde = { x, y, t }; const l = Math.min(340, etiq.offsetWidth || 160);
  ponta.classList.toggle('vira', x + 22 + l > innerWidth - 8); ponta.classList.toggle('sobe', y + 58 > innerHeight);
  ponta.style.transform = por(x, y); corpo.style.transform = `scale(${t})`; ponta.classList.toggle('no-ninho', false); clearTimeout(chegada);
  const pousar = () => { if (!fora && casa.ninho) ponta.classList.add('no-ninho'); respirar(); }; respirar(true);
  if (!ms || calmo()) return pousar();
  voo = animar(ponta, [{ transform: por(x0, y0) }, { transform: por(x, y) }], { duration: ms, delay: espera, easing: curva });
  const total = ms + espera, k = espera / total;
  gesto = animar(corpo, [{ transform: `scale(${t0})` }, ...(recuo ? [{ transform: `scale(${t0 * recuo}) rotate(${-giro * .3}deg)`, offset: k }] : []), { transform: `scale(${(t0 + t) / 2 * 1.06}) rotate(${giro}deg)`, offset: k + (1 - k) * .28 }, { transform: `scale(${t}) rotate(${-giro * .16}deg)`, offset: k + (1 - k) * .7 }, { transform: `scale(${t})` }], { duration: total, easing: 'ease-out' });
  if (desce) barriga = animar(arco, [{ transform: 'none', easing: 'ease-out' }, { transform: `translateY(${desce}px)`, offset: .34, easing: 'ease-in-out' }, { transform: 'none' }], { duration: ms, delay: espera });
  chegada = setTimeout(pousar, total);
}

/* ---- Vida ---- */
let querer = ''; // '', 'ouvindo' ou 'pensando'
/* Troca de ciclo sem tranco: sai de onde está agora, assenta e só então começa o outro. Voando ou trabalhando num item, não há ciclo. */
function respirar(voando = false) {
  const novo = calmo() || voando || (casa.ninho && !fora) || (fora && !presa && querer !== 'pensando') ? '' : querer; if (novo === humor) return; humor = novo;
  const era = getComputedStyle(vida).transform; pulso?.cancel(); pulso = null; const m = novo === 'pensando' ? PENSANDO : novo ? ATIVA : null, primeiro = m ? m.ciclo[0].transform : 'none';
  if (era !== 'none') animar(vida, [{ transform: era }, { transform: primeiro }], { duration: 160, easing: 'ease-out' });
  if (m) pulso = animar(vida, m.ciclo, { duration: m.dura, delay: era !== 'none' ? 160 : 0, iterations: Infinity, fill: 'none' });
}
/** humor: '' (parada), 'ouvindo' ou 'pensando'. */
export function sentir(h) { querer = h; ponta.classList.toggle('pensando', h === 'pensando'); respirar(!!voo && voo.playState === 'running'); }
/** Reação a um pedaço de fala. Fala corrida não corta a reação que está no meio. */
export function reagir() { if (humor !== 'ouvindo' || (reagindo && reagindo.playState === 'running' && reagindo.currentTime < ATIVA.fala.dura * .7)) return; reagindo = animar(fala, ATIVA.fala.quadros, { duration: ATIVA.fala.dura, easing: 'ease-in-out' }); }

/** Onde a seta fica quando não está num item. Ela só vai para lá agora se não estiver trabalhando. */
export function morar(lugar, { saltar = false } = {}) {
  const era = casa.ninho; casa = lugar; corpo.inert = !!lugar.ninho; ponta.classList.toggle('em-casa', !fora && !lugar.ninho); if (fora) return;
  if (saltar) return voar(lugar.x, lugar.y, lugar.ninho ? PEQUENA : lugar.t || SOLTA, { ms: 0 });
  if (era && !lugar.ninho) voar(lugar.x, lugar.y, lugar.t || SOLTA, { ms: 560, curva: QUEDA, recuo: .78, espera: 60, vira: 24 }); else ir();
}
function ir() { voar(casa.x, casa.y, casa.ninho ? PEQUENA : casa.t || SOLTA, casa.ninho ? { ms: VOLTA, curva: RECOLHE } : { ms: Math.min(300, 160 + Math.hypot(casa.x - onde.x, casa.y - onde.y)), curva: POUSO }); }
/** O projeto saiu da tela: o desenho volta ao do começo. */
export function guardar() { [voo, gesto, barriga, pulso, reagindo].forEach((a) => a?.cancel()); ponta.className = 'ponta'; ponta.style.transform = corpo.style.transform = ''; corpo.inert = true; etiqueta(''); }
/** Avisa quando a seta larga o item. */
export function quandoVoltar(f) { aoVoltar = f; }
/** Vai até um ponto da tela. A chegada visual passa um pouco de `ms`: quem espera a seta não espera o assentar. */
export function irAte(x, y, ms) {
  fora = true; ponta.classList.add('fora'); ponta.classList.remove('em-casa'); voar(x, y, 1, { ms: ms && ms * 1.6 });
}
/** Acompanha a página sem voar, enquanto a pergunta está presa a um item. */
export function acompanhar(x, y) { if (!fora || (voo && voo.playState === 'running') || (x === onde.x && y === onde.y)) return; onde.x = x; onde.y = y; ponta.style.transform = por(x, y); }
/** Trabalho terminado: fica onde está, a não ser que a sessão tenha acabado (aí volta ao ninho) ou que uma pergunta a segure no item. */
export function voltar() { if (!fora || presa) return; fora = false; if (!casa.ninho) casa = { ...escolherPouso(onde.x, onde.y) }; ponta.classList.remove('fora'); etiqueta(''); ponta.classList.toggle('em-casa', !casa.ninho); ir(); aoVoltar(); }
export function prender(sim) { presa = sim; ponta.classList.toggle('presa', sim); respirar(!!voo && voo.playState === 'running'); }
export function etiqueta(t) { if (t) etiq.textContent = t; ponta.classList.toggle('com-etiqueta', !!t); }

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { onde = { x: 0, y: 0, t: PEQUENA }; casa = { x: 0, y: 0, ninho: true }; humor = ''; reagindo = undefined; pulso = undefined; fora = false; presa = false; voo = undefined; gesto = undefined; barriga = undefined; chegada = 0; querer = ''; });
