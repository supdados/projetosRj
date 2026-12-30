// @ts-nocheck
import { addEventListener, aoSair } from '../ciclo';
/* Chamada antecipada: a pessoa parou, a frase ainda pode crescer, e o pedido já vai à IA. A resposta fica guardada.
   Aqui nada muda na tela além do cursor: quem age é o maestro, e só quando a frase fecha. Por isso cancelar nunca deixa resto. */
import { ACOES } from './acoes.js';
import { acharEtapa, acharTarefa, acharDocumento } from './procurar.js';
import { esconder, levar } from './cursor.js';
import { elemento } from './tela.js';
import { canonico, depoisDoNao } from './frase.js';
import { naMao } from './ponteiro.js';
import { contar } from './olheiro.js';

export const conta = { feitas: 0, usadas: 0, canceladas: 0 };
let atual = null;
const semMouse = (tela) => tela.slice(tela.indexOf('\nPROJETO ABERTO ')); // o mouse anda sozinho, e a seta indo esperar no item rola a página; os dados têm de ser iguais
/* Só serve se tudo o que a IA leu continua valendo: mesma frase, mesma tela, mesmo histórico, e o que mais o corpo levar (estados, pergunta aberta). */
const resto = ({ pedido, tela, ...r }) => JSON.stringify(r), igual = (a, b) => canonico(a.pedido) === canonico(b.pedido) && !depoisDoNao(a.pedido) === !depoisDoNao(b.pedido) /* a vírgula do "não" muda o pedido */ && semMouse(a.tela) === semMouse(b.tela) && resto(a) === resto(b);
const ACHAR = [['etapa', acharEtapa], ['etapas', acharEtapa], ['tarefa', acharTarefa], ['tarefas', acharTarefa], ['documento', acharDocumento], ['documentos', acharDocumento]];
let chegada = null; // onde a seta já foi esperar
function ir(ref, sinal) { if (naMao()) return null; /* na mão da pessoa, ela só sai para agir */ chegada = { ref: ref.split('.')[0], em: performance.now() + 130 }; levar(elemento(ref), sinal, 130).catch(() => {}); return ref; }
/** A seta já está esperando neste item? Então a mudança não espera por ela. */
export const jaEsta = (ref) => { const sim = !!ref && chegada?.ref === ref.split('.')[0] && performance.now() >= chegada.em; if (sim) chegada = null; return sim; };
/** O item que a chamada vai mexer, se já dá para saber qual é. */
function alvo(ev) {
  if (ev.t === 'comeca') return ACOES[ev.nome]?.depois ? null : ACOES[ev.nome]?.inicio?.(); for (const [k, achar] of ACHAR) { const v = [ev.args?.[k]].flat()[0]; if (v) { const l = achar(String(v)); return l.length === 1 ? l[0].id : null; } } return null;
}
/** abrir(corpo, sinal, aoFim) devolve os eventos da IA, um a um; aoFim recebe o último, com o nome do modelo. */
export function antecipar(corpo, abrir) {
  if (atual && !atual.plano && igual(atual.corpo, corpo)) return true; esquecerPrevia(); conta.feitas++;
  const freio = new AbortController(), p = atual = { corpo, freio, chegou: [], fim: false, erro: null, acorda: () => {}, foi: null };
  (async () => { for await (const ev of abrir(corpo, freio.signal, (f) => { p.ultimo = f; })) { p.chegou.push(ev); p.acorda(); const ref = !p.usada && !p.foi && alvo(ev), el = ref && elemento(ref); if (el) p.foi = ir(ref, freio.signal); } })().catch((e) => { p.erro = e; }).finally(() => { p.fim = true; p.acorda(); });
  return true;
}
/** O pedido fechou: o que estava só apontado vira a ida de verdade. */
export function fechouPlano() { if (atual?.plano) atual = null; }
export function esquecerPrevia() { const p = atual; atual = null; if (!p) return; if (!p.plano) conta.canceladas++; p.freio.abort(); if (p.foi) { chegada = null; esconder(); } }
/** Frase pronta, com a fala ainda aberta: a seta vai esperar no primeiro item. Nada muda. */
export function apontar(plano) { esquecerPrevia(); const x = plano[0], ref = alvo({ t: 'funcao', args: x.args }) || alvo({ t: 'comeca', nome: x.funcao }); if (!ref || !elemento(ref)) return; const freio = new AbortController(); atual = { plano: true, freio, foi: ir(ref, freio.signal) }; }
/** O maestro começou um pedido: se é este mesmo, com a mesma tela, entrega o que já veio e o que ainda vem. Senão, null. */
export function usarPrevia(corpo, sinal, aoFim) {
  const p = atual; if (!p) return null; if (p.plano || !igual(p.corpo, corpo) || p.chegou[0]?.t === 'erro') { esquecerPrevia(); return null; }
  atual = null; p.usada = true; conta.usadas++; contar('mandou', { corpo: p.corpo, antes: true }); sinal.addEventListener('abort', () => p.freio.abort(), { once: true });
  return (async function* () { for (;;) { while (p.chegou.length) { const ev = p.chegou.shift(); if (ev.t === 'comeca' && p.chegou.length) continue; yield ev; } if (p.fim) { if (p.erro) throw p.erro; if (p.ultimo) aoFim?.(p.ultimo); return; } await new Promise((ok) => { p.acorda = ok; }); } })();
}

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { atual = null; chegada = null; });
