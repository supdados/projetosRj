// @ts-nocheck
import { addEventListener, aoSair } from '../ciclo';
/* Um pedido que completa ou corrige o anterior toma o lugar dele. O que o anterior mudou só sai da tela no instante em que
   o novo vai mudar alguma coisa; se o novo parar antes disso, o anterior fica como estava. */
import { calado, espiar, voltar } from './loja.js';
import { Parado } from './cursor.js';
import { repor, tirar } from './conversa.js';

/** O anterior ainda não acabou: sai da fila, ou para onde está. O que ele já mudou fica anotado em item.reg. */
export function recolher(item, { fila, agora }) { const i = fila.indexOf(item); if (i >= 0) fila.splice(i, 1); else if (agora === item) item.freio?.abort(); }
/** O anterior e os que ele mesmo completava sem ter chegado a mudar nada: "cria X" / "de 1 a 12" / "com a Carla". O último da lista é quem mudou a tela. */
export function cadeia(item) { const l = []; for (let a = item; a && !a.trocado; a = a.continua) { l.push(a); if (a.reg?.mudancas.length) break; } return l; }
const dono = (item) => { const a = cadeia(item).at(-1); return a?.reg?.mudancas.length && !a.reg.desfeito ? a : null; };
/** Calcula algo como se o anterior não tivesse mudado nada; a tela não pisca. */
export function semAnterior(item, f) {
  const m = dono(item)?.reg.mudancas; return m ? espiar(() => { voltar(m); return f(); }) : f();
}
/** Antes da primeira ação do novo pedido: tira o que o anterior fez. Um Desfazer depois volta os dois. */
export function trocar(p, pilha) {
  const a = dono(p.continua); for (const x of cadeia(p.continua)) if (x.reg) tirar(x.reg); if (!a) return;
  a.trocado = true; const l = pilha.indexOf(a.reg); if (l >= 0) pilha.splice(l, 1); calado(() => voltar(a.reg.mudancas)); /* sem pintar: some e volta num quadro só, quando o novo mudar */ p.tirou = a;
}
export const avesso = (l) => l.map(({ antes, depois, ...m }) => ({ ...m, antes: depois, depois: antes })).reverse();
/** Acabou. Se nada mudou, o anterior volta para a tela; se mudou, os dois viram um só para o Desfazer. */
export function devolver(p, pilha) {
  const a = p.tirou; if (!a) return; p.tirou = null; if (p.reg.mudancas.length) return; // voltar() do novo já leva ao que havia antes dos dois
  voltar(avesso(a.reg.mudancas)); pilha.push(a.reg); repor(a.reg); a.trocado = false;
}

/* ---- Portão: "para" congela as mudanças na hora, e solta se era só o começo de uma frase ---- */
let fechado = false, esperando = [];
export function segurar() { fechado = true; }
export function soltar() { fechado = false; esperando.splice(0).forEach((f) => f()); }
export function portao(sinal) {
  if (!fechado) return; return new Promise((ok, nao) => { esperando.push(ok); sinal?.addEventListener('abort', () => nao(new Parado()), { once: true }); });
}

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { fechado = false; esperando = []; });
