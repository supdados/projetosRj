// @ts-nocheck
import { aoSair } from '../ciclo';
/* Andar pela página sem ida à IBM: rolar, ir a uma parte ou item, voltar, fechar. */
import { $, $$, aparece } from './base.js';
import { MAPA } from './mapa.js';
import { Recusa } from './regras.js';
import { abrirSeis, abrirTarefas, areaDe, elemento, exato, pagina, rolarAte, seisAbertos } from './tela.js';
import { fecharLista, listaAberta } from './menu.js';
import { abrirPrevia, docAberto, fecharDoc } from './documentos.js';
import { encolher, estaExpandida } from './observacao.js';
import { destacar } from './itens.js';
import { camadaDeCima, camadas, fecharCamada } from '../portas/camadas';

/* Dentro do que está aberto, rola a maior área que rola. */
const tamanho = (e) => e.clientWidth * e.clientHeight;
const rolaDentro = (raiz) => [raiz, ...$$('*', raiz)].filter((e) => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY) && aparece(e)).sort((a, b) => tamanho(b) - tamanho(a))[0];
/* O que rola agora: o que está aberto por cima de tudo (menu, janela, gaveta, observação expandida) ou a página. */
function rolavel() {
  const cima = camadaDeCima(), dentro = cima && rolaDentro(cima.el); if (dentro) return dentro;
  if (cima?.janela) throw new Recusa(`${docAberto() ? 'Este documento' : 'O que está aberto'} cabe inteiro na tela. Diga “fecha” para voltar à página.`); return pagina();
}
const passos = []; let ultimo = 'baixo'; export const ultimaDirecao = () => ultimo;
/** Guarda o lugar de agora, para "volta". */
export function lembrarLugar() { const y = pagina().scrollTop; if (passos.at(-1) !== y) passos.push(y); if (passos.length > 30) passos.shift(); }
/* O último movimento, para "um pouco" ou "muito" que chega depois dele, e para dois seguidos somarem mesmo com a página ainda andando. */
let rolagem = null; const PASSO = { pouco: .35, muito: 2.5 }, ANDANDO = 400;
function mover(el, de, direcao, quanto) {
  const passo = el.clientHeight * (PASSO[quanto] || .75), fim = el.scrollHeight - el.clientHeight, para = Math.max(0, Math.min(fim, { baixo: de + passo, cima: de - passo, topo: 0, fim }[direcao]));
  rolagem = { el, de, para, direcao, em: performance.now() }; return rolarAte(el, para);
}
/** "Desce" já andou, e o fim da frase chegou: 'pouco', 'muito' ou 'tudo' valem no lugar do passo que foi dado. Devolve se havia o que acertar. */
export function acertarRolagem(quanto) {
  const r = rolagem; if (!r?.el.isConnected || !['baixo', 'cima'].includes(r.direcao) || performance.now() - r.em > 5000) return false;
  mover(r.el, r.de, quanto === 'tudo' ? r.direcao === 'cima' ? 'topo' : 'fim' : r.direcao, quanto); return true;
}
export function rolar({ direcao, quanto = 'normal' }) {
  if (direcao === 'repete') direcao = ultimo; else ultimo = direcao;
  const el = rolavel(), de = rolagem?.el === el && performance.now() - rolagem.em < ANDANDO ? rolagem.para : el.scrollTop; if (el === pagina()) lembrarLugar();
  const foi = mover(el, de, direcao, quanto); if (!foi) throw new Recusa(['baixo', 'fim'].includes(direcao) ? 'Já está no fim.' : 'Já está no começo.');
}
/* Leva a página até o elemento, se ele não estiver inteiro à vista, sem o deixar embaixo do resumo do projeto. */
function trazer(el, parte) {
  const area = areaDe(el); if (!area) return; const { rolo, topo, topoDepois, fim } = area, r = el.getBoundingClientRect(), alto = parte ? topoDepois + 56 /* cabe o título da parte, em cima dela */ : Math.max(topoDepois + 16, topoDepois + (fim - topoDepois - r.height) * .4);
  if (parte || r.top < topo + 8 || r.bottom > fim - 24) rolarAte(rolo, rolo.scrollTop + r.top - alto);
}
/* A janela que tapa a página sai da frente; a que já mostra o item fica. */
function limparFrente(alvo) {
  const el = exato(alvo);
  for (const c of camadas().reverse()) if (c.nome !== 'observacao' && !(el && c.el.contains(el))) fecharCamada(c);
}
/** alvo: 'documentos' (parte) ou 'e6', 't4', 'd2' (item). */
export function irPara(alvo) {
  const parte = MAPA.partes[alvo]; limparFrente(alvo); if (alvo !== 'observacao') encolher(); lembrarLugar();
  const el = parte ? $(parte.seletor) : elemento(alvo); if (!el) throw new Recusa('Não encontrei isso na tela.');
  if (alvo === 'cabecalho') return void rolarAte(pagina(), 0);
  if (alvo[0] === 't' && !parte) return void abrirTarefas(alvo).then(() => { const linha = elemento(alvo); if (linha) { trazer(linha); destacar([linha]); } });
  trazer(el, parte); destacar([el]); if (alvo === 'documentos') abrirPrevia(); // os documentos moram atrás do botão
}
export function voltarLugar() {
  if (fecharDoc()) return; const agora = pagina().scrollTop; while (passos.length && Math.abs(passos.at(-1) - agora) < 2) passos.pop();
  if (!passos.length) throw new Recusa('Não há lugar anterior. Para voltar uma mudança, diga “desfaz”.'); rolarAte(pagina(), passos.pop());
}
/** Há algo por cima da página? */
export const porCima = () => listaAberta() || seisAbertos() || estaExpandida() || camadas().some((c) => c.nome !== 'tarefas');
/** Há o que fechar? O mesmo que fecharTudo procura, na mesma ordem. */
export const temAberto = () => camadas().length > 0;
/** Fecha só a camada de cima, pelo mesmo botão que a pessoa usaria. */
export function fecharTudo() {
  if (fecharLista()) return; if (seisAbertos()) return abrirSeis(false);
  const cima = camadaDeCima(); if (!cima) throw new Recusa('Nada aberto para fechar.'); fecharCamada(cima);
}

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { passos.length = 0; ultimo = 'baixo'; rolagem = null; });
