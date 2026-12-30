// @ts-nocheck
import { addEventListener, aoSair, clearTimeout, noAlvo, setTimeout } from '../ciclo';
/* O ninho (o interruptor, dentro da busca) e o balão preso à seta: escrever, resposta e pergunta, cada um só quando existe. Desfazer é dito ou escrito: não há aviso dele.
   Aqui se decide se a sessão está acordada; a seta só obedece. As palavras da pessoa nunca aparecem. */
import { semInterno } from './para-pessoa.js';
import { $, esc, trem, I } from './base.js';
import { elemento } from './tela.js';
import { aCadaQuadro, esperandoSim, pontoDe } from './cursor.js';
import { animar, calmo } from './movimento.js';
import * as seta from './seta.js';
import { conferir, ficarFirme, iniciarRepouso, lugarDoBalao, mudarMargem, tapa } from './repouso.js';
import * as ponteiro from './ponteiro.js';
import { anotar } from './sessao.js';
import { apareceu } from './pergunta.js';
import { conteudo, escDaPagina, janelaAberta } from '../porCima';
import { nestaVez } from '../ciclo';

const raiz = $('.assistente'), mac = /Mac/.test(navigator.platform), tecla = (l) => mac ? `⌘${l}` : `Ctrl+${l}`;
raiz.insertAdjacentHTML('afterbegin', `<button type="button" class="ninho" aria-pressed="false"><svg class="vaga" width="20" height="21" viewBox="0 0 26 28" aria-hidden="true"><path d="M3 2.5l19.5 9.2-8.3 2.7-3.9 8.1z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg><svg class="pare" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect width="12" height="12" rx="2.5" fill="currentColor"/></svg></button>`);
raiz.insertAdjacentHTML('beforeend', `<div class="carta" hidden><div class="painel" hidden><p role="status"></p><div class="opcoes"></div><button type="button" class="ico fecha" aria-label="Fechar" title="Fechar (Esc)">${trem(I.fechar, 13)}</button></div>
<div class="escrita" hidden><textarea rows="1" placeholder="Escreva aqui" aria-label="Pedido ao assistente" autocomplete="off" spellcheck="false" maxlength="4000"></textarea><button type="button" class="ico envia" aria-label="Enviar" title="Enviar">${trem('M12 19V5M6 11l6-6 6 6', 15)}</button></div></div><span class="estado" role="status"></span>`);
const [ninho, carta, escrita, campo, quadroResposta] = ['.ninho', '.carta', '.escrita', '.escrita textarea', '.painel'].map((s) => $(s, raiz));
seta.botao.title = `Escrever (${tecla('K')})`;

let ultimo = {}, ouvindo = false, acordada = false, resposta = null, perto = null, soltarQuadro = null, escrevendo = false, daPergunta = false, teclado = false, desligou = false, acordouEm = 0, clicouEm = -1000, antes = null, rato = [-1, -1];
let relResposta = 0, relSono = 0, aoEscolher = null, aoParar = () => {}, alternarVoz = () => {};

/* ---- Lugares ---- */
let casa;
/* Ao despertar, a seta paira logo abaixo do cabeçalho, na margem à direita do conteúdo. Depois do primeiro pedido, fica onde terminou. */
function medir() {
  const r = $('.app-global-search-form').getBoundingClientRect(), m = conteudo().getBoundingClientRect(), meio = (r.top + r.bottom) / 2, lado = lugarDoNinho(r); ninho.classList.toggle('solto', lado !== r.right - 36); for (const [k, v] of [['--ninho', lado], ['--ninho-topo', r.top], ['--ninho-alto', r.height]]) raiz.style.setProperty(k, `${v}px`);
  const fim = document.documentElement.clientWidth, larga = fim - m.right; casa = { ninho: { x: lado + 8.5, y: meio - 9.5, ninho: true }, solta: larga >= 46 ? { x: Math.round(Math.max(r.right - 26, Math.min(m.right + 14, innerWidth - 44))), y: 60 } : { x: Math.round(Math.max(m.right, fim - 24)), y: 60, t: 1 } }; // margem estreita (1200 de largura): menor e rente à borda, para não pisar no cabeçalho do projeto
}
/* A gaveta e as janelas grandes cobrem a busca: o lugar da seta passa para o vão mais próximo na mesma altura, sem tapar botão nem texto delas. */
function lugarDoNinho(r) {
  const certo = r.right - 36, dona = janelaAberta(), j = dona?.getBoundingClientRect(); if (!j || j.left > certo + 36 || j.right < certo || j.top > r.bottom || j.bottom < r.top) return certo;
  const botoes = [...dona.querySelectorAll('button, a, input')].map((b) => b.getBoundingClientRect()).filter((b) => b.width && b.top < r.bottom && b.bottom > r.top), livre = (x) => !botoes.some((b) => b.left < x + 42 && b.right > x - 6) && !tapa(x + 4, r.top); // o botão desligado não recebe o mouse: conta pela medida
  for (let x = certo; x > 8; x -= 8) if (livre(x)) return x; return certo;
}
function remedir() { const antes_ = casa.solta, l = seta.descansando(), parada = !l || (l.x === antes_.x && l.y === antes_.y); medir(); mudarMargem(casa.solta); if (!acordada) seta.morar(casa.ninho, { saltar: true }); else if (parada) seta.morar(casa.solta, { saltar: true }); else conferir(); if (!carta.hidden) ancorar(); }
let janela = null, confere = 0;
function vigiarJanelas() {
  const olhar = () => { confere = 0; const j = janelaAberta(); if (j === janela) return; janela = j; remedir(); setTimeout(remedir, 320); }; // de novo com ela já parada
  const olho = new MutationObserver(() => { confere ||= setTimeout(olhar, 40); }); olho.observe(document.body, { childList: true, subtree: true }); nestaVez(() => olho.disconnect()); olhar();
}
const itens = () => perto.map((r) => typeof r === 'string' ? elemento(r) : r).filter(Boolean);
let posto = null; const colocar = (x, y) => { posto = [x, y]; carta.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; };
/* Em repouso, o balão fica junto da seta, onde ela estiver. Num item, embaixo dele (ou do último candidato), sem cobrir nenhum enquanto houver lugar. */
function ancorar(novo) {
  const l = perto ? itens() : []; if (perto && !l.length) return irParaCasa(); const h = carta.offsetHeight, w = carta.offsetWidth; if (!l.length) {
    if (ponteiro.naMao()) { if (posto && novo !== true) return colocar(Math.max(12, Math.min(posto[0], innerWidth - w - 12)), Math.max(52, Math.min(posto[1], innerHeight - h - 12))); ponteiro.trazer(); } // aberto, o balão não foge da mão que vai clicar nele
    const s = seta.lugar(); return colocar(...lugarDoBalao(w, h, s.x === casa.solta.x && s.y === casa.solta.y)); }
  const rs = l.map((e) => e.getBoundingClientRect()), topo = Math.min(...rs.map((r) => r.top)), base = Math.max(...rs.map((r) => r.bottom)), { x, y } = pontoDe(l[0]), cabe = base + 10 + h < innerHeight - 12; if (seta.estaFora()) seta.acompanhar(x, y);
  const nova = ($('main [data-ref=nova]') || ninho).getBoundingClientRect(), livre = cabe && base + 10 + h > nova.top && base < nova.bottom && nova.bottom + 8 + h < innerHeight - 12 && !l.some((e) => e.closest('[data-ref=nova]')) ? nova.bottom + 8 : base + 10; // sem tapar “Adicionar nova etapa”
  colocar(Math.max(12, Math.min(x - 4, innerWidth - w - 12)), Math.max(56, Math.min(cabe ? livre : topo - h - 10, innerHeight - h - 12)));
}
const surgir = () => animar(carta, [{ opacity: 0 }, { opacity: 1 }], { duration: 130, easing: 'ease-out' });
function irParaItem(refs) { perto = refs; carta.classList.add('no-item'); seta.prender(true); seta.etiqueta(''); soltarQuadro?.(); soltarQuadro = aCadaQuadro(ancorar); }
function irParaCasa() { if (!perto) return; perto = null; soltarQuadro?.(); soltarQuadro = null; carta.classList.remove('no-item'); seta.prender(false); setTimeout(() => { if (!perto && !ultimo.agindo) seta.voltar(); }, 0); }

/* ---- Acordar e dormir ---- */
let parada = false; // a escuta cansou sozinha: a seta não se mexe, mas não vai embora; só a pessoa a manda de volta
const querFicar = () => ouvindo || parada || ultimo.agindo || ultimo.espera || resposta || escrevendo;
function despertar() { clearTimeout(relSono); if (acordada) return; acordada = true; desligou = false; medir(); acordouEm = performance.now(); mudarMargem(casa.solta); seta.morar(casa.solta); pintar(); }
function dormir() {
  if (!acordada) return; acordada = parada = false; const dentro = raiz.contains(document.activeElement); if (dentro) { if (teclado) { ninho.classList.add('sem-anel'); ninho.focus({ preventScroll: true }); } else document.activeElement.blur(); }
  irParaCasa(); seta.morar(casa.ninho); pintar();
}
/* Acorda na hora; para dormir espera a vez, porque um aviso pode vir logo depois de a voz desligar. */
function acertar() { if (querFicar()) despertar(); else if (acordada) { clearTimeout(relSono); relSono = setTimeout(() => { if (!querFicar()) dormir(); }, 0); } }
/** Põe a seta em repouso no campo de busca. Sessão que acaba sozinha pode chamar só isto. */
export function repousar() { parada = false; if (ouvindo) alternarVoz(); fecharEscrita(false); if (resposta) painel(null); pintar(); acertar(); }

/** A pessoa desliga (Esc ou o lugar da seta), esteja ela onde estiver: o cursor comum volta já, o que ela fazia para e ela vai para o lugar dela.
    O que chegar depois do pedido interrompido não a acorda de novo. */
function desligar() { desligou = !!ultimo.agindo; ponteiro.soltar(); aoParar(); fecharEscrita(); repousar(); dormir(); seta.prender(false); seta.voltar(); }

/** Trinta segundos sem ninguém falar: para de ouvir e fica no último lugar em que trabalhou. */
export function descansar() { parada = true; if (ouvindo) alternarVoz(); pintar(); }

/* Pedido longo cresce para baixo, para a pessoa ler tudo o que escreveu. */
function crescer() { campo.style.height = 'auto'; campo.style.height = `${Math.min(campo.scrollHeight, 142)}px`; if (!carta.hidden) ancorar(); }

/* ---- Escrever: só quando a pessoa pede ---- */
function abrirEscrita() {
  if (!escrevendo) { posto = null; const a = document.activeElement; antes = a && a !== document.body && !raiz.contains(a) ? a : null; } escrevendo = true; despertar(); pintar(); campo.focus({ preventScroll: true }); campo.select();
}
/* devolver: 'antes', o foco volta para onde a pessoa estava; 'seta', depois de enviar, senão a página acharia que ela ainda escreve ali e não andaria. */
function fecharEscrita(devolver = 'antes') { if (!escrevendo) return; escrevendo = daPergunta = false; campo.placeholder = 'Escreva aqui'; const tinha = escrita.contains(document.activeElement); campo.value = ''; pintar(); if (tinha && devolver) { if (antes?.isConnected && (devolver === 'antes' || !antes.closest('main input, main .ProseMirror'))) antes.focus({ preventScroll: true }); else { seta.botao.classList.add('sem-anel'); seta.botao.focus({ preventScroll: true }); } } acertar(); }

/** O projeto saiu da tela: a carta e a seta voltam ao desenho do começo. */
export function guardar() { campo.value = ''; carta.classList.remove('no-item'); carta.hidden = quadroResposta.hidden = escrita.hidden = true; seta.guardar(); }

/* ---- O que aparece ---- */
function pintar() {
  const { agindo, rotulo = '', espera } = ultimo, espero = agindo && (!!esperandoSim() || /^Aguardando/.test(rotulo)), pensa = !!agindo && rotulo === 'Pensando', mais = espera ? ` · mais ${espera}` : '';
  $('.estado', raiz).textContent = (agindo ? rotulo : ouvindo ? 'Ouvindo' : '') + mais;
  /* o ninho é o interruptor: chama, chama de volta ou para */
  const papel = agindo ? 'parar' : acordada && !(parada && !ouvindo) ? 'volta' : 'chama', [nome, dica] = { parar: ['Parar e desligar o assistente', 'Parar e desligar (Esc)'], volta: ['Desligar o assistente', `Desligar (${tecla('J')}). Para escrever, ${tecla('K')}`], chama: ['Chamar o assistente', `Assistente (${tecla('J')})`] }[papel];
  ninho.dataset.papel = papel; ninho.setAttribute('aria-label', nome); ninho.title = dica; ninho.setAttribute('aria-pressed', ouvindo);
  seta.sentir(pensa ? 'pensando' : (!agindo || espero) && ouvindo && !escrevendo ? 'ouvindo' : '');
  const nada = !resposta && !escrevendo, novo = carta.hidden && !nada;
  if (agindo && !pensa) seta.etiqueta(espero ? '' : rotulo + mais); else if (calmo() && acordada) seta.etiqueta(pensa ? 'Pensando' : ouvindo && nada ? 'Ouvindo' : ''); else if (pensa || perto || !seta.estaFora()) seta.etiqueta('');
  quadroResposta.hidden = !resposta; escrita.hidden = !escrevendo; carta.hidden = nada; if (!nada) { ancorar(novo); if (novo) surgir(); }
}
/** Há voz no microfone: a seta se mexe com o som. As palavras nunca aparecem. */
export const mostrarSom = () => seta.reagir();

seta.quandoVoltar(pintar);
/** estado({ agindo, rotulo, espera }) */
export function estado(e = ultimo) {
  if (desligou) { if (e.agindo) e = { ...e, agindo: false, rotulo: '', espera: 0 }; else desligou = false; } // o resto do pedido que o Esc interrompeu
  ultimo = e; pintar(); acertar();
}
export function mostrarOuvindo(sim) { ouvindo = sim; if (sim) { parada = false; despertar(); } pintar(); acertar(); }

/* ---- Resposta ou pergunta ---- */
/** painel({ texto, opcoes, escolher, perto, pergunta, some, sim }) ou painel(null).
    sim: 'Adiar' troca as opções por dois botões, Cancelar e esse; escolher(0) é o sim.
    perto: 'e7' ou ['e4', 'e5'], para ficar junto do item. pergunta: espera resposta, mesmo sem opções.
    escrever: a pergunta já abre o campo de escrever, com esta dica dentro; ele sai com ela, se nada foi escrito.
    some: a resposta sai sozinha depois de lida; sem dizer, vale para o que não tem `opcoes` nem `perto`. */
export function painel(p) {
  if (p && desligou) return; clearTimeout(relResposta); resposta = p || null; apareceu(p && (p.opcoes || p.pergunta || p.sim) ? p.texto : '');
  if (p) {
    posto = null; $('p', quadroResposta).textContent = semInterno(p.texto); if (p.detalhe) $('p', quadroResposta).insertAdjacentHTML('beforeend', ` <span class="detalhe">${esc(p.detalhe)}</span>`); aoEscolher = p.escolher; $('.opcoes', quadroResposta).innerHTML = p.sim ? `<button type="button" class="bt" data-i="1">Cancelar</button><button type="button" class="bt ${p.risco ? 'perigo' : 'azul'}" data-i="0">${esc(p.sim)}</button>` : (p.opcoes || []).map((o, i) => `<button type="button" data-i="${i}"><b>${i + 1}</b><span>${esc(o)}</span></button>`).join('');
    quadroResposta.classList.toggle('pergunta', !!(p.opcoes || p.pergunta || p.sim)); quadroResposta.classList.toggle('pede-sim', !!p.sim);
    anotar('disse', { texto: p.texto, ...((p.opcoes || p.sim) && { opcoes: p.opcoes || ['Cancelar', p.sim] }), ...((p.opcoes || p.pergunta || p.sim) && { pergunta: true }) });
    if (p.some ?? (!p.opcoes && !p.perto && !p.pergunta)) relResposta = setTimeout(cansarResposta, Math.max(9000, p.texto.length * 90));
  }
  const refs = p?.perto && [p.perto].flat(); if (refs?.some((r) => typeof r !== 'string' || elemento(r))) { despertar(); irParaItem(refs); } else irParaCasa();
  if (!p?.escrever && daPergunta && !campo.value) fecharEscrita(false); pintar(); if (p) surgir(); acertar(); if (p?.escrever && !escrevendo) { abrirEscrita(); daPergunta = true; campo.placeholder = p.escrever; }
}
function cansarResposta() { const r = carta.getBoundingClientRect(), [x, y] = rato; if (x > r.left && x < r.right && y > r.top && y < r.bottom) relResposta = setTimeout(cansarResposta, 1500); else if (ultimo.agindo) painel(null); else aoParar(); }
export const temPainel = () => !!resposta;

/* ---- Teclado e mouse ---- */
export function iniciarBarra({ pedir, parar, acordar, voz }) {
  aoParar = parar; alternarVoz = voz; medir(); iniciarRepouso({ margem: casa.solta, andou: () => { if (!carta.hidden) ancorar(); } }); ponteiro.iniciarPonteiro({ aoCair: () => { if (acordada) seta.morar(casa.solta); pintar(); } }); ficarFirme(ponteiro.naMao); seta.morar(casa.ninho, { saltar: true }); mostrarOuvindo(false);
  addEventListener('resize', remedir); vigiarJanelas();
  addEventListener('pointermove', (e) => { rato = [e.clientX, e.clientY]; }, { passive: true });
  noAlvo(ninho, 'pointerenter', acordar);
  /* liga e desliga no mesmo lugar; o segundo clique de um clique duplo não conta */
  noAlvo(ninho, 'click', (e) => { const t = performance.now(); if (t - clicouEm < 450) return; clicouEm = t; if (ultimo.agindo || acordada && !(parada && !ouvindo)) return desligar(); acordar(); voz(); ponteiro.pegar(e); pintar(); });
  const enviar = () => { const t = campo.value; campo.value = ''; crescer(); fecharEscrita('seta'); if (t.trim()) pedir(t); };
  noAlvo(seta.botao, 'click', () => { if (performance.now() - acordouEm < 450) return; if (escrevendo) fecharEscrita(); else { acordar(); abrirEscrita(); } });
  noAlvo(campo, 'input', crescer);
  noAlvo(campo, 'keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); enviar(); } }); noAlvo($('.envia', raiz), 'click', enviar);
  noAlvo(escrita, 'focusout', () => setTimeout(() => { if (escrevendo && document.hasFocus() && !escrita.contains(document.activeElement) && document.activeElement !== seta.botao && !campo.value) fecharEscrita(false); }, 0));
  noAlvo($('.fecha', raiz), 'click', () => { if (!parar()) painel(null); });
  noAlvo($('.opcoes', raiz), 'click', (e) => { const b = e.target.closest('[data-i]'); if (b) aoEscolher?.(+b.dataset.i); });
  const comAnel = () => { ninho.classList.remove('sem-anel'); seta.botao.classList.remove('sem-anel'); }; addEventListener('pointerdown', () => { teclado = false; }, true);
  addEventListener('keydown', (e) => {
    teclado = true; if (e.key === 'Tab') comAnel(); const k = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && ['k', 'j'].includes(k)) { e.preventDefault(); if (k === 'j') return voz(); acordar(); return abrirEscrita(); }
    if (e.key !== 'Escape') return; const sim = !!esperandoSim();
    if (!sim && escDaPagina()) { if (ultimo.agindo) { parar(); ponteiro.devolver(); } return; } // a página fecha a camada; o que a seta fazia não continua sozinho
    if (sim) { parar(); ponteiro.devolver(); } else if (acordada) desligar(); else if (!parar()) return; e.preventDefault(); e.stopPropagation();
  }, true);
}

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { ultimo = {}; ouvindo = false; acordada = false; resposta = null; perto = null; soltarQuadro = null; escrevendo = false; daPergunta = false; teclado = false; desligou = false; acordouEm = 0; clicouEm = -1000; antes = null; rato = [-1, -1]; relResposta = 0; relSono = 0; aoEscolher = null; casa = undefined; janela = null; confere = 0; posto = null; parada = false; });
