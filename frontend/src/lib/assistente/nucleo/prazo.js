// @ts-nocheck
/* Datas de etapa: a IA diz qual conta fazer, mas o que muda é o que a pessoa falou. "Estica" mexe só no fim, "só o início" só no
   início, "joga para abril" começa em abril. */
import { tab } from './loja.js';
import { deslocar, entre, hoje, maisDias, util } from './datas.js';
import { canonico } from './frase.js';
import { alvos } from './lote.js';

const MESES = 'janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro'.split(' '), M = MESES.join('|'), dois = (n) => String(n).padStart(2, '0');
export const normal = (t) => canonico(t).replace(/\bsemaninhas?\b/g, 'semana').replace(/\bdiazinhos?\b/g, 'dias').replace(/\bmesinho\b/g, 'mes');
const ESTICA = /\b(?:estic|prolong|estend|along|alarg|prorrog)\w*|\bmais (?:\w+ ){1,3}(?:de |no |pro )?prazo\b|\bprazo (?:de )?(?:mais|maior)\b|\bd(?:a|ar|e) (?:mais )?(?:1|\d+) (?:dias?|semanas?|mes|meses) (?:a |de )?mais\b/, ENCURTA = /\b(?:encurt|reduz|diminu)\w*/;
const SO_FIM = /\b(?:fim|final|termino|prazo|data de fim|entrega) d[aeo]s?\b/, SO_INICIO = /\b(?:so|somente|apenas) (?:[ao] )?(?:data (?:de |do )?)?(?:inicio|comeco)\b|\b(?:inicio|comeco)\b.{0,40}\b(?:so ele|sem mexer no fim|mantem o fim|deixa o fim)\b|\bresto (?:fica|continua|permanece)\b/;
const MOVE = /\b(?:jog|pass|mud|empurr|mov|adi|lev|coloc|bot|poe|transf|antecip|pux|mand)\w*/, FALA_INICIO = /\b(?:comec|inici)\w*/, FALA_FIM = /\b(?:termin|acab|encerr)\w*|\bfim\b|\bfinal\b|\bate\b|\bprazo\b/, FAIXA = /\b(?:de|entre) (?:o |dia |\d+ de \w+ )?\d+.{0,20}?\b(?:a|e|ate)\b (?:o |dia )?\d+|\d+ a \d+/;

/** 'joga a homologação pra abril' → '2027-04-01'; null quando há dia, "até", "termina"… */
function mesDeComeco(s) {
  const t = s.replace(new RegExp(`\\b(?:comeco|inicio) de (?=${M})`, 'g'), ''), l = [...t.matchAll(new RegExp(`(\\d+ de )?\\b(${M})\\b`, 'g'))]; if (l.length !== 1 || l[0][1] || !MOVE.test(t) || FALA_FIM.test(t) || FALA_INICIO.test(t)) return null;
  const m = MESES.indexOf(l[0][2]) + 1, h = hoje(), a = +h.slice(0, 4) + (m < +h.slice(5, 7) ? 1 : 0); return util(`${a}-${dois(m)}-01`);
}
/** ajustar('etapa_deslocar_datas', { etapas: ['homologação'], quantidade: 1, unidade: 'semanas' }, 'estica a homologação uma semana') → [{ nome: 'etapa_atualizar', args: { etapa: 'e6', fim } }] */
export function ajustar(nome, args, fala) {
  const igual = [{ nome, args }]; if (!fala || !['etapa_deslocar_datas', 'etapa_atualizar'].includes(nome)) return igual; const s = normal(fala), ids = alvos(nome, args).filter((id) => tab.etapas[id]); if (!ids.length) return igual;
  const mes = mesDeComeco(s), temData = args.inicio || args.fim || nome === 'etapa_deslocar_datas';
  if (mes && temData) { const { inicio: _, fim: __, etapas, quantidade, unidade, a_partir_de, ...resto } = args; const inteiro = (e) => e.inicio?.endsWith('-01') && e.fim?.slice(0, 7) === e.inicio.slice(0, 7) && +e.fim.slice(8) === new Date(Date.UTC(+e.fim.slice(0, 4), +e.fim.slice(5, 7), 0)).getUTCDate(); /* ocupava um mês inteiro: ocupa o outro */ return ids.map((id) => { const e = tab.etapas[id], n = e.inicio ? entre(e.inicio, mes) : 0; if (inteiro(e)) { const a = +mes.slice(0, 4), m = +mes.slice(5, 7); return { nome: 'etapa_atualizar', args: { ...(nome === 'etapa_atualizar' ? resto : {}), etapa: id, inicio: `${mes.slice(0, 8)}01`, fim: `${mes.slice(0, 8)}${dois(new Date(Date.UTC(a, m, 0)).getUTCDate())}` } }; } return { nome: 'etapa_atualizar', args: { ...(nome === 'etapa_atualizar' ? resto : {}), etapa: id, inicio: mes, ...(e.fim && { fim: util(maisDias(e.fim, n)) }) } }; }); }
  const fimDoMes = new RegExp(`\\b(?:fim|final) de (${M})\\b`).exec(s); if (fimDoMes && temData && !FALA_INICIO.test(s) && !FAIXA.test(s)) { const m = MESES.indexOf(fimDoMes[1]) + 1, h = hoje(), a = +h.slice(0, 4) + (m < +h.slice(5, 7) ? 1 : 0), { inicio, etapas, quantidade, unidade, a_partir_de, ...resto } = args; return ids.map((id) => ({ nome: 'etapa_atualizar', args: { ...(nome === 'etapa_atualizar' ? resto : {}), etapa: id, fim: `${a}-${dois(m)}-${dois(new Date(Date.UTC(a, m, 0)).getUTCDate())}` } })); }
  const estica = ESTICA.test(s), encurta = ENCURTA.test(s);
  if (nome === 'etapa_deslocar_datas') {
    const soInicio = SO_INICIO.test(s) || args.parte === 'so_inicio', soFim = args.parte === 'so_fim', n = Number(args.quantidade); if (!n || !(estica || encurta || soInicio || soFim || (SO_FIM.test(s) && !FALA_INICIO.test(s) && !/\binicio\b/.test(s)))) return igual;
    const q = encurta ? -Math.abs(n) : estica ? Math.abs(n) : n, campo = soInicio ? 'inicio' : 'fim'; return ids.map((id) => ({ nome: 'etapa_atualizar', args: { etapa: id, [campo]: tab.etapas[id][campo] && deslocar(tab.etapas[id][campo], q, args.unidade), ...(soInicio && { so_inicio: true }) } })).filter((x) => x.args[campo]);
  }
  const a = { ...args }; if (a.inicio && SO_INICIO.test(s)) { delete a.fim; a.so_inicio = true; } else if (!FAIXA.test(s) && a.inicio && a.fim) { if ((FALA_FIM.test(s) || estica || encurta) && !FALA_INICIO.test(s)) delete a.inicio; else if (FALA_INICIO.test(s) && !FALA_FIM.test(s) && !estica) delete a.fim; } else if (a.inicio && !a.fim && (estica || encurta) && !FALA_INICIO.test(s)) { a.fim = a.inicio; delete a.inicio; }
  return [{ nome, args: a }];
}
/** Data dita que não existe: 'joga pra 31 de fevereiro' → '31 de fevereiro não existe: fevereiro de 2027 tem 28 dias.' */
export function dataImpossivel(fala) {
  const s = canonico(fala), h = hoje(), NOME = { marco: 'março' }, l = [...s.matchAll(new RegExp(`\\b(\\d{1,2}) (?:de |do )?(${M})(?: de (20\\d\\d))?`, 'g'))].map((m) => [+m[1], MESES.indexOf(m[2]) + 1, m[3]]);
  for (const m of fala.matchAll(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?![\d/])/g)) l.push([+m[1], +m[2], m[3]]);
  for (const [d, m, ano] of l) { if (m < 1 || m > 12) return `${d}/${m} não existe: não há mês ${m}.`; const a = +ano || +h.slice(0, 4) + (m < +h.slice(5, 7) ? 1 : 0), ult = new Date(Date.UTC(a, m, 0)).getUTCDate(), nome = NOME[MESES[m - 1]] || MESES[m - 1]; if (d < 1 || d > ult) return `${d} de ${nome} não existe: ${nome}${m === 2 ? ` de ${a}` : ''} tem ${ult} dias.`; } return null;
}
