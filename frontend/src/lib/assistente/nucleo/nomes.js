// @ts-nocheck
/* Nomes certos: o que o reconhecedor deve esperar ouvir e o que se conserta depois, pela tela. Puro, sem navegador. */
import { parecenca, simples } from './frase.js';

/** Escreve igual o que soa igual: Karla/Carla, Diaz/Dias, Thiago/Tiago. */
export const som = (t) => simples(t).replace(/ph/g, 'f').replace(/k/g, 'c').replace(/y/g, 'i').replace(/w/g, 'v').replace(/z/g, 's').replace(/([^clns])h/g, '$1').replace(/\bh/g, '').replace(/([a-z])\1+/g, '$1');
const ACAO = ['etapa', 'tarefa', 'processo SEI', 'prioridade', 'responsável', 'bota', 'adia', 'adia a', 'cria uma etapa', 'cria', 'exclui', 'inicia', 'conclui', 'renomeia', 'GitHub', 'não'];
/** Palavras esperadas, com o peso de cada grupo. O navegador aceita de 0 a 10; acima de 5 ele começa a ouvir nome onde não há. */
export function esperadas({ gente = [], itens = [] }) { const m = new Map(); /* Cabem 200: os itens do projeto antes das centenas de áreas e pessoas, que já vêm com as do projeto na frente. */ for (const [l, p] of [[ACAO, 3], [itens.slice(0, 120), 3], [gente.slice(0, 200).flatMap((n) => [n.split(' ')[0], n]), 4]]) for (const x of l) if (x && !m.has(x)) m.set(x, p); return [...m].slice(0, 200); }

const PREPARA = new Set('com a o para pra pro pela pelo do da e por responsavel ao'.split(' ')), OUTROS_NOMES = new Set('fernando bruna carlos carol carolina camila mariana maria marta marcelo marcela marcio marcia mateus diogo diana daniel daniela debora ana anna joana juliana julia julio joao jose pedro paulo paula patricia rafael rafaela roberto roberta ricardo renata renato rodrigo sandra sergio silvia sonia tiago teresa vera vitor vitoria lucas luciana luiz luiza leticia larissa gabriel gabriela felipe fabio fabiana eduardo eduarda elaine andre andrea alexandre aline amanda beatriz bianca caio celia claudio claudia cristina'.split(' ').map(som));
/** Troca só nome próprio (com maiúscula, em lugar de pessoa) que soa quase igual a alguém da tela. Palavra comum e outro nome conhecido ficam como estão. */
export function corrigirNomes(texto, { gente = [] }) {
  const nomes = [...new Set(gente.flatMap((n) => n.split(' ')))].filter((n) => n.length > 3), chaves = new Map(nomes.map((n) => [som(n), n])), w = texto.split(' ');
  if (/^(?:coloc|bot|po)/.test(simples(w[0])) && /^(?:n[ao]|el[ae])$/i.test(w[1] || '') && chaves.has(som(w[2] || ''))) w[1] = /a$/i.test(w[1]) ? 'a' : 'o'; // "coloca na/ela Fernanda" é "coloca a Fernanda"
  const curtos = gente.map((n) => n.split(' ')[0]).filter((n) => n.length === 3);
  return w.map((p, i) => {
    const limpo = p.replace(/[^\p{L}]/gu, ''), s = som(limpo); if (i && simples(w[i - 1]) === 'com' && s.length >= 4 && s.length <= 6 && !OUTROS_NOMES.has(s)) { const n = curtos.find((x) => s.endsWith(som(x)) && s.length - x.length <= 2); if (n) return p.replace(limpo, `a ${n}`); } // "com arana" é "com a Ana"
    if (!i || limpo.length < 4 || !/^\p{Lu}\p{Ll}/u.test(limpo)) return p; if (chaves.has(s)) return p.replace(limpo, chaves.get(s));
    if (OUTROS_NOMES.has(s) || !(PREPARA.has(simples(w[i - 1])) || chaves.has(som(w[i - 1])))) return p;
    const l = nomes.map((n) => [parecenca(s, som(n)), n]).sort((a, b) => b[0] - a[0]), [n1, n2] = l; if (!n1 || n1[0] < .75 || (n2 && n1[0] - n2[0] < .1)) return p;
    return som(n1[1]).slice(0, -1) === s.slice(0, -1) ? p : p.replace(limpo, n1[1]); // só a última letra muda: Bruna não vira Bruno
  }).join(' ');
}
/** Entre as transcrições possíveis, a que cita mais coisas da tela; no empate, a primeira. */
export function melhor(alternativas, { gente = [], itens = [] }) {
  const conhecidas = new Set([...gente, ...itens].flatMap((n) => som(n).split(' ')).filter((x) => x.length > 3)), nota = (t) => som(t).split(' ').filter((x) => conhecidas.has(x)).length;
  return alternativas.reduce((m, t) => nota(t) > nota(m) ? t : m, alternativas[0] || '');
}
