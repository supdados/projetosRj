// @ts-nocheck
import { aoSair, noAlvo } from '../ciclo';
/* As etapas que ainda esperam um dado, desenhadas como linhas de rascunho: o que já se entendeu fica preenchido,
   e o que falta é um campo tracejado que abre a lista ou o calendário. É só desenho: não entra nos dados, na contagem
   nem no Desfazer. Ficam num <tbody> só delas, no fim da tabela: o que o Svelte desenha não é tocado. */
import '../portas/rascunho.css';
import { $, $$, esc } from './base.js';
import { AREAS } from './dados.js';
import { br } from './datas.js';
import { atual } from './loja.js';
import { abrirMenu, editar } from './menu.js';
import { areaDe, exato, rolarAte } from './tela.js';

let linhas = [], projeto = null, adiado = false, responder = () => {};
const NOME = { nome: 'Nome', responsaveis: 'Responsável', inicio: 'Início', fim: 'Fim' };
function lugar() {
  const tabela = $('.etapa-table'); if (!tabela) return null; let el = $('.rascunho', tabela);
  if (!el) { el = document.createElement('tbody'); el.className = 'rascunho'; noAlvo(el, 'click', clicou); noAlvo(el, 'keydown', teclou); tabela.append(el); } return el;
}
const vaga = (campo, texto = NOME[campo]) => `<div role="button" tabindex="0" class="vaga-falta" data-falta="${campo}" aria-label="${NOME[campo]}: falta preencher"><span>${esc(texto)}</span></div>`;
const cel = (html, cls = '') => `<td class="${cls}">${html}</td>`;
function linha(x, i) {
  const f = (c) => x.falta.includes(c), n = `${atual().numero}.${atual().etapas.length + i + 1}`;
  return `<tr data-rascunho="${i}">${cel('')}${cel(n, 'num')}${cel((x.nome ? esc(x.nome) : vaga('nome')) + (x.comentario ? `<div class="coment">${esc(x.comentario)}</div>` : ''), 'd')}`
    + cel(f('responsaveis') ? vaga('responsaveis', x.xara ? `${x.xara.f}?` : undefined) : (x.quem.length ? x.quem : [atual().area]).map((q) => `<span class="quem">${esc(q)}</span>`).join(''))
    + ['inicio', 'fim'].map((c) => cel(x[c] ? br(x[c]) : vaga(c))).join('') + cel('') + cel('') + cel('') + '</tr>';
}
function pintar() {
  const el = linhas.length ? lugar() : $('.rascunho'); if (!el) return; const html = linhas.map(linha).join(''); if (linhas.length && $('.escrevendo', el)) { adiado = true; return; } // espera a pessoa sair do campo
  if (el._h !== html) { el.innerHTML = html; el._h = html; } el.hidden = !linhas.length;
}
const REF = (i) => `css:[data-rascunho="${i}"]`;
/** mostrar(falta.rascunhos()) → referências das linhas, com a primeira incompleta na frente. */
export function mostrar(l, titulo = null) {
  linhas = l; projeto = titulo; pintar(); const r = l.map((x, i) => [REF(i), x.falta.length]); return [...r.filter((x) => x[1]), ...r.filter((x) => !x[1])].map((x) => x[0]);
}
export const limpar = () => { if (tarefa) { tarefa = null; pintarTarefa(); } if (linhas.length) mostrar([]); };
/* A tarefa que ainda não tem nome aparece no fim da lista, na gaveta da etapa dela. */
let tarefa = null;
function pintarTarefa() {
  const lugar = tarefa && exato(`${tarefa.etapa}.nova-tarefa`)?.parentElement, velha = $('.tarefa-rascunho'); if (velha && velha.parentElement !== lugar) velha.remove(); if (!lugar || $('.tarefa-rascunho')) return; const a = tarefa.item.args;
  const ditos = [a.prioridade, a.tipo, a.status, [a.responsaveis].flat().filter(Boolean).join(', ')].filter(Boolean).map((v) => `<span>${esc(String(v))}</span>`).join('');
  lugar.insertAdjacentHTML('beforeend', `<div class="tarefa-rascunho"><div role="button" tabindex="0" class="vaga-falta" data-falta="titulos" aria-label="Nome da tarefa: falta preencher"><span>Nome da tarefa</span></div>${ditos}</div>`);
  const campo = $('.tarefa-rascunho [data-falta]'); noAlvo(campo, 'keydown', teclou);
  noAlvo(campo, 'click', (e) => { e.stopPropagation(); const el = e.currentTarget, x = tarefa?.item; if (x) editar(el, '', (v) => { if (v) responder({ outro: { titulos: [v] } }, x, v); }, { rotulo: 'Nome da tarefa' }); });
}
export function mostrarTarefa(item, etapa) { tarefa = { item, etapa }; pintarTarefa(); return 'css:.tarefa-rascunho'; }
const deArgs = (args) => args ? linhas.findIndex((x) => x.item.args === args) : -1;
/** Deixa a lista de etapas à vista, se não estiver, para a pessoa clicar numa delas. */
export function trazerEtapas() {
  const el = $('.etapa-table'), area = el && areaDe(el); if (!area || document.activeElement?.closest?.('main input, main textarea, main .ProseMirror')) return;
  const { rolo, topo, topoDepois, fim } = area, r = el.getBoundingClientRect(); if (r.top > topo && r.top < topo + (fim - topo) * .6) return;
  rolarAte(rolo, rolo.scrollTop + r.top - topoDepois - 16);
}
/** Linha de rascunho destes argumentos, se houver. */
export const refDe = (args) => { const i = deArgs(args); return i < 0 ? null : REF(i); };
/** A etapa nasceu: o rascunho dela dá lugar à linha de verdade, no mesmo quadro. */
export function tirar(args) { const i = deArgs(args); if (i >= 0) mostrar(linhas.filter((_, j) => j !== i), projeto); }

function teclou(e) { if (e.target.matches('[data-falta]') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.click(); } }
function clicou(e) {
  const el = e.target.closest('[data-falta]'); if (!el || el.classList.contains('escrevendo')) return; const x = linhas[el.closest('[data-rascunho]').dataset.rascunho], campo = el.dataset.falta; if (!x) return;
  if (campo === 'responsaveis') { const nomes = x.xara ? x.xara.l : AREAS; return abrirMenu(el, nomes.map((v) => ({ valor: v, nome: v })), null, (v) => responder({ responsaveis: [v] }, x.item, v)); } // etapa só tem área como responsável
  editar(el, '', (v) => { if (v) responder({ [campo]: v }, x.item, campo === 'nome' ? v : br(v)); if (adiado) { adiado = false; pintar(); } }, { tipo: campo === 'nome' ? 'text' : 'date', rotulo: campo === 'nome' ? 'Nome da etapa' : `${NOME[campo]} da etapa` });
}
/** aoResponder({ inicio: '2027-02-01' }, item, texto) a cada campo preenchido com clique. */
export function iniciarRascunho(aoResponder) {
  responder = aoResponder; noAlvo(document, 'pintou', () => { if (linhas.length) pintar(); if (tarefa) pintarTarefa(); });
}

/* Ao sair do projeto, volta ao começo. */
aoSair(() => { $$('.rascunho, .tarefa-rascunho').forEach((el) => el.remove()); linhas = []; projeto = null; adiado = false; tarefa = null; });

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { linhas = []; projeto = null; adiado = false; tarefa = null; });
