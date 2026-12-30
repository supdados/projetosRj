// @ts-nocheck
import { aoSair } from '../ciclo';
/* Do nome falado para o item da tela. Aceita id, nome e pedaço do nome; nunca inventa. */
import { areasDitas } from './areas.js';
import { atual, documentosDe, etapasDe, tab, tarefasDe } from './loja.js';
import { AREAS, EEGD, PESSOAS } from './dados.js';

/* Som parecido escreve igual: Karla/Carla, Luiz/Luis, Thiago/Tiago. */
const vistas = new Map(); // com centenas de nomes, a mesma conta se repete milhares de vezes por fala
export const chave = (t) => { const s = String(t); let c = vistas.get(s); if (c === undefined) { if (vistas.size > 4000) vistas.clear(); vistas.set(s, c = semSom(s)); } return c; };
const semSom = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ph/g, 'f').replace(/k/g, 'c').replace(/y/g, 'i').replace(/w/g, 'v').replace(/z/g, 's').replace(/([^clns])h/g, '$1').replace(/\bh/g, '').replace(/([a-z])\1+/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();
const MUDAS = new Set('a o as os um uma de da do das dos e em na no nas nos com para pra por que etapa tarefa documento arquivo area projeto processo objetivo resultado indicador'.split(' '));
const palavras = (t) => { const p = chave(t).split(' ').filter(Boolean), f = p.filter((x) => !MUDAS.has(x)); return f.length ? f : p; };
function parecida(a, b) {
  if (a === b) return 1; const menor = Math.min(a.length, b.length);
  if (menor >= 4 && (a.startsWith(b.slice(0, -1)) || b.startsWith(a.slice(0, -1)))) return .8; // teste/testes, homologar/homologa
  if (menor >= 6 && a.slice(0, 5) === b.slice(0, 5)) return .7;
  return 0;
}
/** Alguma palavra do nome foi dita? */
export const palavrasEmComum = (dita, nome) => { const d = palavras(dita); return palavras(nome).some((n) => d.some((w) => parecida(w, n))); };
/** Todas as palavras ditas estão no nome? */
export const cobreTudo = (ditas, nome) => { const n = palavras(nome); return palavras(ditas.join(' ')).every((w) => n.some((x) => parecida(w, x) >= .7)); };
/** Devolve os melhores: [] não achou, 1 achou, mais de um é dúvida. */
function melhores(busca, itens, nomeDe) {
  const c = chave(busca), exatos = itens.filter((i) => chave(nomeDe(i)) === c); if (exatos.length) return exatos.slice(-1);
  const q = palavras(busca); if (!q.length) return [];
  const notas = itens.map((i) => { const n = palavras(nomeDe(i)), s = q.reduce((t, w) => t + Math.max(0, ...n.map((x) => parecida(w, x))), 0); return { i, cobre: s / q.length, nota: s / q.length + .1 * s / n.length }; }).filter((n) => n.cobre >= .6);
  const alto = Math.max(0, ...notas.map((n) => n.cobre)), top = notas.filter((n) => n.cobre >= alto - .05);
  return top.sort((a, b) => b.nota - a.nota).map((n) => n.i);
}
const porId = (t, b) => { const id = String(b).trim().toLowerCase(); return tab[t][id]; };
export const acharEtapa = (b) => { const e = porId('etapas', b); return e && atual().etapas.includes(e.id) ? [e] : melhores(b, etapasDe(), (x) => x.nome); };
export const todasTarefas = () => etapasDe().flatMap(tarefasDe);
export const todosDocumentos = () => documentosDe();
export const acharTarefa = (b) => { const t = porId('tarefas', b); return t && todasTarefas().includes(t) ? [t] : melhores(b, todasTarefas(), (x) => x.titulo); };
export const acharDocumento = (b) => { const d = porId('documentos', b); return d && atual().documentos.includes(d.id) ? [d] : melhores(b, documentosDe(), (x) => x.nome.replace(/[-_.]/g, ' ')); };
export const acharProjeto = (b) => { const p = porId('projetos', b); return p ? [p] : melhores(b, Object.values(tab.projetos), (x) => x.titulo); };
/** Pessoa ou área. Todas as palavras faladas têm de bater: Bruna não vira Bruno. */
export function acharPessoa(b) {
  const area = areasDitas(b, AREAS); if (area.length) return area;
  const q = chave(b).split(' ').filter((x) => x && !['area', 'equipe', 'a', 'o', 'da', 'do'].includes(x)); if (!q.length) return [];
  return PESSOAS.filter((p) => q.every((w) => chave(p).split(' ').includes(w)));
}
export const acharArea = (b) => acharPessoa(b).filter((x) => AREAS.includes(x));
export const acharObjetivo = (b) => { const n = /^\D*(\d+)\D*$/.exec(b); const p = n && EEGD.filter((o) => o.nome.startsWith(n[1] + '-')); return p && p.length ? p : melhores(b, EEGD, (o) => o.nome); };
export const acharNome = (b, lista) => melhores(b, lista, (i) => i.nome || i);

const APONTOU = /\b(ess[ae]s?|est[ae]s?|iss?to|isso|aqui|ali|outr[ao]s?|el[ae]s?|del[ae]s?|nel[ae]s?|ultim[ao]|primeir[ao]|segund[ao]|terceir[ao]|quart[ao]|quint[ao]|sext[ao])\b/;
/** Pelas palavras que a pessoa disse, há outro item tão bom quanto este? "a do cadastro" serve a Ajustar o cadastro e a Construir o cadastro. */
export function empatados(item, itens, nomeDe, pedido) {
  if (!pedido || APONTOU.test(chave(pedido))) return [item];
  const dito = palavras(pedido), citadas = (i) => [...new Set(palavras(nomeDe(i)))].filter((w) => dito.some((d) => parecida(w, d))), minhas = citadas(item); if (!minhas.length) return [item];
  const outros = itens.filter((o) => o !== item && palavras(nomeDe(o)).length && minhas.every((w) => palavras(nomeDe(o)).some((x) => parecida(x, w)))); return outros.length ? itens.filter((i) => i === item || outros.includes(i)) : [item];
}

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { vistas.clear(); });
