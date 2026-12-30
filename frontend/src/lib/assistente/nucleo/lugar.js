// @ts-nocheck
import { aoSair } from '../ciclo';
/* Onde a pessoa está: o único ponto de leitura do ponteiro. Um lugar só: a seta, no item em que ela terminou de agir, ou o mouse, assim que a pessoa o mexe.
   Vale o do começo da fala: "conclui essa" é o item apontado ao dizer, não aquele em que o mouse está quando a frase fecha ou quando a vez dela chega.
   Com a seta na mão (ponteiro.js), a mão conta como mouse; e, enquanto ela está onde agiu, vale ela, mesmo que o mouse escondido tenha se mexido. */
import * as mouse from './mouse.js';
import { alvoAtual } from './cursor.js';
import { atual, tab } from './loja.js';
import { refDe } from './tela.js';
import { chave } from './procurar.js';
import * as conversa from './conversa.js';
import { ondeEsta } from './ponteiro.js';
import { gatilhoDe } from './menu.js';

const CALOU = 2500, EMENDA = 1500; // silêncio que separa duas falas (o mesmo de voz.js); até quando um pedaço que sobrou ainda é da mesma fala
const idDe = (ref) => /^[etd]\d+(?=$|\.)/.exec(ref || '')?.[0] || null;
/** O item está no projeto aberto? */
export const noProjeto = (id) => { const p = atual(); return p.etapas.includes(id) || p.documentos.includes(id) || p.etapas.some((e) => tab.etapas[e]?.tarefas.includes(id)); };
const nomeDe = (id) => tab.etapas[id]?.nome || tab.tarefas[id]?.titulo || tab.documentos[id]?.nome || '';

const MUDAS = new Set('com das dos nas nos para pela pelo por que uma etapa tarefa documento projeto pdf xlsx docx png'.split(' ')), palavrasDe = (t) => new Set(chave(t).split(' ').filter((w) => w.length > 2 && !MUDAS.has(w)).map((w) => w.replace(/s$/, '')));
/** Quantas palavras do nome a fala diz. Só a palavra inteira: "termina" não é "termo de uso". */
export function palavrasDitas(fala, nome) { const d = palavrasDe(fala); return [...palavrasDe(nome)].filter((w) => d.has(w)).length; }

/* "essa", "nisso", "aqui", "ela"; com o acento, para "está" não contar. */
const APONTA = /(?<!\p{L})(?:[dn]?(?:ess[ae]|est[ae]|el[ae]|isso|isto)|aqui)(?!\p{L})/giu;
const quantas = (t) => (String(t || '').match(APONTA) || []).length;
/** A fala aponta para um item sem dizer qual? */
export const aponta = (t) => quantas(t) > 0;

let seta = null; // { ref, em }: onde a seta terminou de agir, e quando começou aquele pedido
/** Uma ação acabou: a seta ficou neste item. em: o começo do pedido; mouse mexido depois disso é a pessoa de novo. */
export function agiu(ref, em) { seta = ref ? { ref, em } : null; }
/** O item em que a seta está, pelo elemento até onde ela foi. */
export function itemDaSeta(el = alvoAtual()) { return el?.isConnected ? refDe(el) : null; }

function ler() {
  const mao = ondeEsta(); if (seta && (mao.agiu || mao.estado === 'fora' && !mouse.mexeuDesde(seta.em))) return { ref: seta.ref, por: 'Seta', mexeu: false };
  const ultima = conversa.ultima(), ref = mao.ref || mouse.ondeMouse(); return { ref, por: 'Mouse', mexeu: !!ref && (!ultima || mouse.mexeuDesde(ultima.em)) };
}
const foto = (dados) => { const l = ler(), id = idDe(l.ref); return { ...l, nome: id && nomeDe(id), inicio: Date.now(), visto: Date.now(), ...dados }; };

/* ---- A fala de agora ---- */
let fala = null, anterior = null, vez = null; // a que está sendo dita, a que acabou de fechar, e a do pedido que está sendo feito
/** Há voz no microfone, ou a pessoa está digitando. Só a primeira vez de cada fala conta. */
export function comecou(voz = true) {
  const agora = Date.now(); if (!fala || fala.voz !== voz || voz && agora - fala.visto > CALOU) { fala = foto({ voz }); return; }
  fala.visto = agora; const p = !fala.ref && mouse.ondeParou(); if (p && p.quando > fala.inicio) Object.assign(fala, { ref: p.r, por: 'Mouse', mexeu: true, nome: nomeDe(idDe(p.r)) }); // começou a falar no caminho: vale o primeiro item em que o mouse parou
}
export const digitou = (texto) => { if (texto.trim()) comecou(false); else fala = null; };
/** O pedido fechou com este texto. continua: o pedido que ele completa; o item continua sendo o de lá, a não ser que a pessoa aponte de novo. */
export function fechou(texto, continua) {
  if (!fala) fala = anterior && Date.now() - anterior.fim < EMENDA ? { ...anterior } : foto({}); const o = continua?.ponto;
  if (o && o !== fala && !(fala.mexeu && quantas(texto) > quantas(continua.texto))) fala = { ...o }; fala.texto = texto; return fala;
}
/** A fala teve destino: a próxima lê o lugar de novo. */
export function acabou() { anterior = fala && { ...fala, fim: Date.now() }; fala = null; }
/** O lugar da fala que fechou, para o pedido levar consigo na fila. */ export const daFala = () => fala;
/** O pedido que vai ser feito agora, que pode ter esperado na fila. null: acabou. */
export const daVez = (p) => { vez = p && (p.ponto || null); };
/** O texto que se vai mandar à IA, ainda com a pessoa falando. */
export const dizendo = (texto) => { if (!vez && fala) fala.texto = texto; };
const valendo = () => vez || fala;

/* ---- O que conversa.js pergunta ---- */
export const ondeMouse = () => { const f = valendo(); return f ? f.por === 'Mouse' ? f.ref : null : mouse.ondeMouse(); };
export const mexeuDesde = (t) => { const f = valendo(); return f ? f.mexeu : mouse.mexeuDesde(t); };
/** Sem fala nenhuma, ou com "essa": o ponteiro vale até contra a pergunta aberta. */
export const apontando = () => { const f = valendo(); return !f?.texto || aponta(f.texto); };
/** O nome do item que a pessoa apontava ao começar a falar, se ele não está mais no projeto. */
export function sumiu() { const f = valendo(), id = f?.mexeu && f.por === 'Mouse' && idDe(f.ref); return id && !noProjeto(id) ? f.nome || 'O item' : null; }
/** "Exclui essa", e "essa" saiu enquanto a fala esperava: o recado, no lugar de agir em outro. */
export function semItem(texto) {
  const nome = aponta(texto) && !conversa.apontado() && sumiu(); if (!nome) return null; const p = atual(), t = String(texto).replace(APONTA, ' ');
  return [...p.etapas, ...p.etapas.flatMap((e) => tab.etapas[e].tarefas), ...p.documentos].some((id) => palavrasDitas(t, nomeDe(id))) ? null : `“${nome}” não está mais no projeto. Não mudei nada.`;
}
/** { ref: 'e3.fim', id: 'e3', por: 'Mouse' | 'Seta' } ou null. Mouse esquecido no lugar desde a fala de antes não aponta nada. */
export function ponteiro() { const f = valendo() || ler(); return f.ref && (f.por === 'Seta' || f.mexeu) ? { ref: f.ref, id: idDe(f.ref), por: f.por } : null; }

/* ---- "Clica aqui" ---- */
const CLICAVEL = 'button, a[href], summary, label, select, input:not([type=file]), [role=button], [role=option], [role=menuitem], [role=tab], .mencao';
/** O que se clica no lugar do ponteiro: o botão em que ele está ou, num campo, o botão que o abre. */
export function clicavel() { const el = mouse.sobMouse(); if (!el?.closest('main, [role=dialog], .janela, .previa, header')) return null; const alvo = el.closest(CLICAVEL), ref = refDe(el); return alvo && !alvo.disabled ? alvo : ref ? gatilhoDe(ref) : null; }
/** A mão mexeu o ponteiro desde a última fala? */
export const mexeuAgora = () => mouse.mexeuDesde(conversa.ultima()?.em ?? 0);

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { seta = null; fala = null; anterior = null; vez = null; });
