// @ts-nocheck
/* Texto que a pessoa não disse nunca é gravado. A IA pode tirar palavras, consertar a grafia e trocar "vinte e cinco" por 25; não pode pôr assunto novo. */
import { chave } from './procurar.js';
import { canonico, parecenca } from './frase.js';

/* Palavras que ligam a frase e não dizem nada sozinhas. */
const LIGA = new Set('que com sem por para pra pelo pela pelos pelas dos das nos nas aos uma uns umas mais mas como quando onde esta este isto essa esse isso ela ele elas eles seu sua seus suas est estao foi foram ser sera serao sao era fica ficam ficou ficar tem ter vai vao ate entre sobre tambem ja nao deve devem precisa precisam'.split(' ').map(chave));
const MES = 'janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');
const igual = (a, b) => { if (a === b) return true; const menor = Math.min(a.length, b.length); return !/\d/.test(a + b) && (menor >= 4 && (a.startsWith(b.slice(0, -1)) || b.startsWith(a.slice(0, -1))) || menor >= 5 && (a.slice(0, 5) === b.slice(0, 5) || parecenca(a, b) >= .7)); };
/** soODito('Adicionar a tarefa de revisar o cronograma', 'adiciona uma nova tarefa') → false */
export function soODito(texto, fala) {
  const ditas = [...new Set([...chave(fala).split(' '), ...canonico(fala).split(' ')])].filter(Boolean), coladas = ditas.slice(1).map((w, i) => ditas[i] + w), mes = MES.findIndex((m) => ditas.includes(chave(m))) + 1;
  return chave(String(texto).replace(/[@[\]*#]/g, ' ')).split(' ').filter((w) => (w.length > 2 || /\d/.test(w)) && !LIGA.has(w)).every((w) => ditas.some((d) => igual(d, w)) || coladas.some((d) => igual(d, w)) || /^\d+$/.test(w) && (mes > 0 && (+w === mes || w.length === 4) || ditas.includes(String(+w))));
}
