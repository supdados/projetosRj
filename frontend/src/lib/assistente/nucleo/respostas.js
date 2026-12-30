// @ts-nocheck
/* Lê, sem ir à IBM, a resposta a "quem é o responsável e quais as datas?":
   "todas com a Ana, começando segunda, duas semanas cada, uma depois da outra".
   Se sobrar qualquer palavra desconhecida, quem chama manda para a IA. */
import { letraDaArea } from './areas.js';
import { AREAS, PESSOAS } from './dados.js';
import { hoje, maisDias, util, valida } from './datas.js';
import { simples } from './mapa.js';
import { chave } from './procurar.js';

const MESES = 'janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro'.split(' '), SEMANA = 'domingo segunda terca quarta quinta sexta sabado'.split(' ');
const NUM = Object.fromEntries('zero um dois tres quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove vinte'.split(' ').map((w, i) => [w, i])); Object.assign(NUM, { uma: 1, duas: 2, catorze: 14, primeiro: 1, trinta: 30 });
const n = (w) => /^\d+$/.test(w) ? +w : NUM[w], dois = (x) => String(x).padStart(2, '0'), N = `(?:\\d{1,3}|vinte e (?:um|dois|tres|quatro|cinco|seis|sete|oito|nove)|trinta e um|${Object.keys(NUM).filter((w) => w !== 'zero').sort((a, b) => b.length - a.length).join('|')})`;
const numero = (t) => { const p = t.split(' e '); return p.length === 2 ? n(p[0]) + n(p[1]) : n(t); };
const ultimoDia = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
/* Data sem ano é a próxima a partir de hoje. */
function comAno(mes, dia, ano) { const h = hoje(); let a = ano || +h.slice(0, 4), t = `${a}-${dois(mes)}-${dois(dia)}`; if (!ano && t < h) { a++; t = `${a}${t.slice(4)}`; } return valida(t) ? t : null; }
export function proximoDia(nome) { const h = hoje(), alvo = SEMANA.indexOf(nome); let t = maisDias(h, 1); while (new Date(t + 'T00:00:00Z').getUTCDay() !== alvo) t = maisDias(t, 1); return t; }

const DATA = new RegExp(`\\b(depois de amanha|amanha|hoje)\\b|\\b(?:proxima )?(${SEMANA.join('|')})(?: feira)?(?: que vem)?\\b|\\b(?:dia )?(${N}) (?:de |do )?(${MESES.join('|')})(?: de (\\d{4}))?\\b|\\b(?:dia )?(\\d{1,2}) (?:do )?(\\d{1,2})(?: (\\d{4}))?\\b(?! (?:de |do )?(?:${MESES.join('|')}))|\\b(${MESES.join('|')})(?: de (\\d{4}))?\\b|\\bdia (${N})\\b|\\b(\\d{1,2})(?= (?:a|ate|e|ao) )`, 'g');
const SOLTAS = new Set('a o as os e com para pra pro por de da do das dos no na em ate eh sera vai ser fica ficam quem responsavel responsaveis tipo ai entao comecando comeca comecam comecar inicio inicia iniciando termina terminando terminam acaba fim dura durando duracao cuida cuidam bota coloca poe pode dia todas todos tudo cada uma um ambas elas eles partir desde que tambem ta ok isso data datas la mesma ao mesmo tempo'.split(' '));

function pessoas(t) {
  const achadas = []; let r = ` ${t} `; const tirar = (re, nome) => { const m = re.exec(r); if (!m) return; achadas.push({ onde: m.index, nome }); r = r.replace(re, ' '.repeat(m[0].length - 1) + ' '); };
  [...AREAS].sort((a, b) => b.length - a.length).forEach((a) => { const l = letraDaArea(a, AREAS); tirar(new RegExp(l ? ` area ?${l}(?= )` : ` (?:area )?${simples(a)}(?= )`), a); });
  const ws = () => [...r.matchAll(/\S+/g)], ditas = new Map();
  for (const w of ws()) { const donos = PESSOAS.filter((p) => chave(p).split(' ').includes(chave(w[0]))); if (donos.length) ditas.set(w.index, { w: w[0], donos }); }
  const pos = [...ditas.keys()].sort((a, b) => a - b);
  for (let i = 0; i < pos.length; i++) { const a = ditas.get(pos[i]), b = ditas.get(pos[i + 1]), juntos = b && pos[i + 1] === pos[i] + a.w.length + 1 && a.donos.some((d) => b.donos.includes(d)); achadas.push({ onde: pos[i], nome: juntos ? `${a.w} ${b.w}` : a.w }); if (juntos) i++; }
  for (const [i, { w }] of ditas) r = r.slice(0, i) + ' '.repeat(w.length) + r.slice(i + w.length);
  return { quem: achadas.sort((a, b) => a.onde - b.onde).map((x) => x.nome), resto: r };
}
/** ler('a Carla, de 1 a 12 de fevereiro') → { responsaveis: ['carla'], inicio, fim, sobra: [] } */
export function ler(texto) {
  const r = {}, { quem, resto } = pessoas(simples(texto).replace(/\b(\d{1,2})[oa]\b/g, '$1')); /* 1o de janeiro */ let t = resto.replace(/\s+/g, ' '); if (quem.length) r.responsaveis = quem;
  t = t.replace(/\b(?:uma|um) (?:atras|depois|apos|seguida) (?:da|do) outr[ao]\b|\bem sequencia\b|\bna sequencia\b|\bem seguida\b|\bseguidas?\b|\bemendad[ao]s?\b/g, () => { r.em_sequencia = true; return ' '; });
  t = t.replace(new RegExp(`\\b(${N}) (dia|semana|mes)(?:e?s)?\\b`, 'g'), (m, q, u) => { r.duracao = numero(q); r.unidade = { dia: 'dias', semana: 'semanas', mes: 'meses' }[u]; return ' '; });
  const achadas = []; let doMes = null;
  t = t.replace(DATA, (m, perto, semana, d1, mes1, ano1, d2, mes2, ano2, mes3, ano3, d3, d4, onde) => {
    const h = hoje(), x = { antes: t.slice(Math.max(0, onde - 22), onde), onde };
    if (perto) x.t = maisDias(h, { hoje: 0, amanha: 1 }[perto] ?? 2); else if (semana) x.t = proximoDia(semana); else if (mes1) { x.t = comAno(MESES.indexOf(mes1) + 1, numero(d1), +ano1 || 0); doMes = x.t; } else if (mes2) { x.t = +mes2 <= 12 && comAno(+mes2, +d2, +ano2 || 0); doMes = x.t; }
    else if (mes3) { const k = MESES.indexOf(mes3) + 1, h2 = +ano3 || (`${h.slice(0, 4)}-${dois(k)}-31` < h ? +h.slice(0, 4) + 1 : +h.slice(0, 4)); x.mes = [`${h2}-${dois(k)}-01`, `${h2}-${dois(k)}-${ultimoDia(h2, k)}`]; } else x.dia = numero(d3 || d4);
    achadas.push(x); return ' ';
  });
  /* "de 1 a 12 de fevereiro": o dia sem mês pega o mês da data ao lado */
  for (const x of achadas) if (x.dia) { const h = hoje(); if (doMes) { x.t = `${doMes.slice(0, 8)}${dois(x.dia)}`; if (!valida(x.t)) x.t = null; } else { x.t = `${h.slice(0, 8)}${dois(x.dia)}`; if (!valida(x.t) || x.t < h) { const m = +h.slice(5, 7) % 12 + 1; x.t = comAno(m, x.dia); } } }
  const fim = (x) => /\b(ate|termina\w*|acaba|fim|vai ate)( (o|em|no|na|dia|fim|final|de))*\s*$/.test(x.antes), ini = (x) => /\b(comeca\w*|inici\w*|a partir|desde)( (de|do|da|em|no|na|dia))*\s*$/.test(x.antes);
  if (achadas.length > 2 || achadas.some((x) => !x.mes && !x.t)) return { ...r, sobra: ['data'] };
  if (achadas.length === 2) { const [a, b] = fim(achadas[0]) || ini(achadas[1]) ? [achadas[1], achadas[0]] : achadas; r.inicio = a.mes ? a.mes[0] : a.t; r.fim = b.mes ? b.mes[1] : b.t; if (r.fim < r.inicio && !b.mes) r.fim = `${+r.fim.slice(0, 4) + 1}${r.fim.slice(4)}`; if (r.fim < r.inicio) return { ...r, sobra: ['data'] }; }
  else if (achadas.length) { const a = achadas[0]; if (a.mes) { if (ini(a)) r.inicio = a.mes[0]; else if (fim(a)) r.fim = a.mes[1]; else [r.inicio, r.fim] = a.mes; } else if (fim(a)) r.fim = a.t; else if (ini(a) || r.duracao) r.inicio = a.t; else if (/\bno( dia)?\s*$/.test(a.antes) || /\bno dia\b/.test(resto)) r.inicio = r.fim = a.t; else r.solta = a.t; }
  r.sobra = t.split(/\s+/).filter((w) => w && !SOLTAS.has(w)); return r;
}
export const temAlgo = (r) => ['responsaveis', 'em_sequencia', 'duracao', 'inicio', 'fim', 'solta'].some((k) => r[k] !== undefined);

/** Fim pela duração, contando o primeiro dia: segunda + 2 semanas → sexta da segunda semana. */
export function fimPela(inicio, duracao, unidade = 'dias') {
  if (unidade === 'dias' && duracao % 7 === 0) { duracao /= 7; unidade = 'semanas'; }
  if (unidade === 'dias') { if (duracao > 5) return maisDias(inicio, duracao - 1); let t = inicio; for (let i = 1; i < duracao;) { t = maisDias(t, 1); if (![0, 6].includes(new Date(t + 'T00:00:00Z').getUTCDay())) i++; } return t; }
  let t = maisDias(inicio, duracao * 7 - 1);
  if (unidade === 'meses') { const m = +inicio.slice(5, 7) - 1 + duracao, a = +inicio.slice(0, 4) + Math.floor(m / 12), k = m % 12 + 1; t = maisDias(`${a}-${dois(k)}-${dois(Math.min(+inicio.slice(8), ultimoDia(a, k)))}`, -1); }
  while ([0, 6].includes(new Date(t + 'T00:00:00Z').getUTCDay()) && t > inicio) t = maisDias(t, -1); return t;
}
export const diaSeguinte = (t) => util(maisDias(t, 1));
/** Há alguma data ou prazo no que a pessoa disse? Protege contra data inventada pela IA. */
export const falaDeData = (t) => new RegExp(`\\d|\\b(${[...MESES, ...SEMANA, 'hoje', 'amanha', 'semana', 'semanas', 'mes', 'meses', 'dia', 'dias', 'ano', 'quinzena', 'comeca', 'termina'].join('|')})\\b`).test(simples(t));
