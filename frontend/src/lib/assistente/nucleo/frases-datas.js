// @ts-nocheck
/* Datas e números dentro de uma fala, lidos a partir de uma palavra. Nunca adivinha: o que ficar vago vai para a IA. */
import { entre, maisDias, valida } from './datas.js';

const MESES = 'janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro'.split(' '), CURTOS = 'jan fev mar abr mai jun jul ago set out nov dez'.split(' ');
const SEMANA = 'domingo segunda terca quarta quinta sexta sabado'.split(' '), dois = (x) => String(x).padStart(2, '0');
const ATE19 = 'zero um dois tres quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove'.split(' '), DEZENAS = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, noventa: 90 };
const UM = { uma: 1, duas: 2, catorze: 14 }, LONGE = 300;

const simplesNum = (n) => /^\d{1,4}$/.test(n) ? +n : ATE19.includes(n) ? ATE19.indexOf(n) : DEZENAS[n] ?? UM[n] ?? null;
/** lerNumero(palavras, 3) → { v: 25, p: 6 }: "25", "vinte e cinco", "duas". */
export function lerNumero(T, p) {
  const v = T[p] ? simplesNum(T[p].n) : null; if (v === null) return null;
  if (DEZENAS[T[p].n] && T[p + 1]?.n === 'e') { const u = simplesNum(T[p + 2]?.n || ''); if (u > 0 && u < 10 && !/\d/.test(T[p + 2].n)) return { v: v + u, p: p + 3 }; }
  return { v, p: p + 1 };
}
export const ultimoDia = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
/* Sem ano é a próxima; se a próxima estiver longe demais, a pessoa pode estar falando da que passou. */
function noAno(d, m, ano, hoje) {
  let a = ano || +hoje.slice(0, 4), t = `${a}-${dois(m)}-${dois(d)}`; if (!ano && t < hoje) t = `${++a}${t.slice(4)}`;
  return valida(t) && (ano || entre(hoje, t) <= LONGE) ? t : null;
}
const mesDe = (n, curto) => { const i = MESES.indexOf(n); return i >= 0 ? i + 1 : curto ? CURTOS.indexOf(n) + 1 : 0; };
function lerAno(T, p) { const q = T[p]?.n === 'de' ? p + 1 : p; if (/^20\d\d$/.test(T[q]?.n || '')) return { v: +T[q].n, p: q + 1 }; const u = T[q]?.n === 'dois' && T[q + 1]?.n === 'mil' && T[q + 2]?.n === 'e' && lerNumero(T, q + 3); return u && u.v > 19 && u.v < 60 ? { v: 2000 + u.v, p: u.p } : null; }

/** Leituras possíveis de uma data em p: { p, d: { iso } | { dia } (falta o mês) | { mes, ano } }. */
export function lerData(T, p, hoje) {
  if (T[p]?.n === 'o') p++; const n = T[p]?.n; if (!n) return [];
  if (n === 'hoje') return [{ p: p + 1, d: { iso: hoje } }]; if (n === 'amanha') return [{ p: p + 1, d: { iso: maisDias(hoje, 1) } }];
  if (n === 'depois' && T[p + 1]?.n === 'de' && T[p + 2]?.n === 'amanha') return [{ p: p + 3, d: { iso: maisDias(hoje, 2) } }];
  const s = SEMANA.indexOf(n === 'proxima' || n === 'proximo' ? T[p + 1]?.n : n);
  if (s >= 0) { // "sexta que vem", dita na terça, pode ser esta ou a outra
    const proxima = n !== SEMANA[s]; let q = p + (proxima ? 2 : 1), vem = proxima; if (T[q]?.n === 'feira') q++; if (T[q]?.n === 'que' && T[q + 1]?.n === 'vem') { vem = true; q += 2; }
    let t = maisDias(hoje, 1); const dia = (x) => new Date(x + 'T00:00:00Z').getUTCDay(); while (dia(t) !== s) t = maisDias(t, 1); const nesta = (s || 7) > (dia(hoje) || 7);
    return vem && nesta ? [] : [{ p: q, d: { iso: t }, continua: !vem }];
  }
  const m0 = mesDe(n); if (m0) { const a = lerAno(T, p + 1), ano = a?.v || (+hoje.slice(0, 4) + (m0 < +hoje.slice(5, 7) ? 1 : 0)); const comeca = entre(hoje, `${ano}-${dois(m0)}-01`); return !a && (comeca > LONGE || comeca < -14) ? [] : [{ p: a?.p || p + 1, d: { mes: m0, ano } }]; }
  const comDia = n === 'dia'; if (comDia) p++; const num = T[p]?.n === 'primeiro' ? { v: 1, p: p + 1 } : lerNumero(T, p); if (!num || num.v < 1 || num.v > 31) return [];
  let q = num.p; const r = [];
  if (T[q]?.junto && /^\d{1,2}$/.test(T[q].n)) { const m = +T[q].n, a = T[q + 1]?.junto && /^\d{2,4}$/.test(T[q + 1].n) ? +T[q + 1].n : 0, iso = m <= 12 && noAno(num.v, m, a && a < 100 ? 2000 + a : a, hoje); return iso ? [{ p: q + (a ? 2 : 1), d: { iso } }] : []; }
  if (T[q]?.n === 'de') q++; if (T[q]?.n === 'o') q++; let m = mesDe(T[q]?.n, true); if (!m && q > num.p && T[q - 1].n === 'o') { const k = lerNumero(T, q); if (k && k.v > 0 && k.v <= 12) { m = k.v; q = k.p - 1; } }
  if (m) { const a = lerAno(T, q + 1), iso = noAno(num.v, m, a?.v, hoje); return iso ? [{ p: a?.p || q + 1, d: { iso } }] : []; }
  if (q === num.p || comDia) r.push({ p: num.p, d: { dia: num.v, nu: !comDia }, continua: true }); return r;
}
/* O próximo dia N a partir de t. */
function proximoDiaN(dia, t) { let a = +t.slice(0, 4), m = +t.slice(5, 7); for (let i = 0; i < 3; i++) { const x = `${a}-${dois(m)}-${dois(dia)}`; if (valida(x) && x >= t) return x; if (++m > 12) { m = 1; a++; } } return null; }
const doMes = (dia, iso) => { const t = `${iso.slice(0, 8)}${dois(dia)}`; return valida(t) ? t : null; };

/** Fecha início e fim juntos: "de 1 a 12 de fevereiro" dá o mês ao dia 1. null quando ficou vago. */
export function fecharDatas({ inicio: a, fim: b }, hoje, editando) {
  if (a?.mes) { if (editando) return null; a = { iso: `${a.ano}-${dois(a.mes)}-01` }; }
  if (b?.mes) { if (editando) return null; b = { iso: `${b.ano}-${dois(b.mes)}-${ultimoDia(b.ano, b.mes)}` }; }
  if (a?.dia) { if (b?.iso) a = { iso: doMes(a.dia, b.iso) }; else if (editando || (a.nu && !b)) return null; else a = { iso: proximoDiaN(a.dia, hoje) }; if (!a.iso) return null; }
  if (b?.dia) { const x = a?.iso && doMes(b.dia, a.iso); if (x && x >= a.iso) b = { iso: x }; else if (editando || (b.nu && !a)) return null; else b = { iso: proximoDiaN(b.dia, a?.iso || hoje) }; if (!b.iso) return null; }
  if (a && b && b.iso < a.iso) return null; return { ...(a && { inicio: a.iso }), ...(b && { fim: b.iso }) };
}
const UNIDADES = { dia: 'dias', dias: 'dias', semana: 'semanas', semanas: 'semanas', mes: 'meses', meses: 'meses' };
/** "duas semanas" → { v: 2, unidade: 'semanas', p } */
export function lerQuantidade(T, p) { const n = lerNumero(T, p), u = n && UNIDADES[T[n.p]?.n]; return u && n.v > 0 && !T[n.p].pausa ? { v: n.v, unidade: u, p: n.p + 1 } : null; }
export const palavraDeData = new Set([...MESES, ...SEMANA, 'hoje', 'amanha', 'ontem', 'dia', 'dias', 'semana', 'semanas', 'mes', 'meses', 'ano', 'anos', 'feira', 'quinzena', 'prazo', 'data', 'datas']);
