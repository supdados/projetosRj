// @ts-nocheck
/* Datas em AAAA-MM-DD, sem fuso. */
const D = 86400000, num = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)), iso = (n) => new Date(n).toISOString().slice(0, 10);
export const valida = (t) => /^\d{4}-\d{2}-\d{2}$/.test(t || '') && iso(num(t)) === t;
export const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const br = (t) => t ? t.split('-').reverse().join('/') : '';
export const entre = (a, b) => Math.round((num(b) - num(a)) / D);
export const maisDias = (t, n) => iso(num(t) + n * D);
const semana = (t) => new Date(num(t)).getUTCDay();
/** Fim de semana vira a segunda seguinte, como no sistema. */
export const util = (t) => { const s = semana(t); return s === 6 ? maisDias(t, 2) : s === 0 ? maisDias(t, 1) : t; };
export function maisUteis(t, n) { let r = util(t); for (let i = Math.abs(n); i > 0;) { r = maisDias(r, Math.sign(n)); if (![0, 6].includes(semana(r))) i--; } return r; }
function maisMeses(t, n) { const d = new Date(num(t)), dia = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); const fim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(dia, fim)); return iso(+d); }
/** deslocar('2027-01-04', 1, 'semanas') → '2027-01-11'. Até 5 dias são úteis, como no sistema; "30 dias" é tempo corrido. */
export function deslocar(t, n, unidade) {
  if (unidade === 'meses') return util(maisMeses(t, n));
  if (unidade === 'semanas' || Math.abs(n) > 5) return util(maisDias(t, unidade === 'semanas' ? n * 7 : n));
  return maisUteis(t, n);
}
export const segundaDesta = () => { const h = hoje(); return maisDias(h, -((semana(h) + 6) % 7)); };
