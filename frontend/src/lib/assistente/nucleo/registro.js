// @ts-nocheck
import { aoSair } from '../ciclo';
import { enviar } from '../rede';
/* Conta ao servidor o que não funcionou: não entendeu, não sabe fazer, foi desfeito logo ou foi pedido de outro jeito.
   Aqui vai a frase como foi dita, com a lista do que esconder; quem troca por marcadores, antes de gravar, é servidor/registro.py. */
import { tab } from './loja.js';
import { AREAS, PESSOAS } from './dados.js';
import { completo } from './sessao.js';

const LOGO = 30000, OUTRO_JEITO = 45000; let anterior = null;
const DITADOS = ['nome', 'titulo', 'titulos', 'texto', 'comentario', 'descricao_curta', 'orgao', 'url', 'trecho', 'responsaveis', 'no_lugar_de', 'de', 'para', 'adicionar', 'remover', 'numero', 'o_que', 'projeto'];
const textos = (v) => (Array.isArray(v) ? v : [v]).filter((x) => typeof x === 'string' && x.trim());
function conhecidos() {
  const v = (t, k) => Object.values(tab[t]).map((x) => x[k]), ps = Object.values(tab.projetos), l = { PESSOA: PESSOAS, AREA: AREAS, ETAPA: v('etapas', 'nome'), TAREFA: v('tarefas', 'titulo'), DOCUMENTO: v('documentos', 'nome'), PROJETO: v('projetos', 'titulo'), TEXTO: [...ps.flatMap((p) => [p.descricao, p.orgao]), ...v('etapas', 'comentario')], LINK: ps.flatMap((p) => p.personalizados.map((x) => x.nome)) };
  return Object.fromEntries(Object.entries(l).map(([k, x]) => [k, textos(x)]));
}
const deFora = (o) => ({ pedido: o.pedido, ditados: o.ditados, quem: o.quem, acoes: o.acoes, primeira: Math.round(o.primeira || 0), total: Math.round(o.total || 0), idas: o.idas || 0 });
function mandar(tipo, o, depois) { if (completo) return; /* o registro completo da sessão já tem tudo */ enviar('/api/assistente/registro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo, conhecidos: conhecidos(), ...deFora(o), ...(depois ? { depois: deFora(depois) } : {}) }) }).catch(() => {}); }
/** Um pedido terminou. chamadas: [{ nome, args }]; resultado: 'feito' | 'nao_entendi' | 'nao_sei' | 'recusado' | 'perguntou' | 'parado' */
export function observar({ pedido, quem, chamadas = [], resultado, primeira, total, idas }) {
  const o = { pedido, quem, resultado, primeira, total, idas, acoes: chamadas.map((c) => ({ nome: c.nome, campos: Object.keys(c.args || {}).filter((k) => c.args[k] !== undefined) })), ditados: chamadas.flatMap((c) => DITADOS.flatMap((k) => textos(c.args?.[k]))), fim: Date.now() };
  if (!pedido || resultado === 'parado') return o; if (resultado === 'nao_entendi' || resultado === 'nao_sei') mandar(resultado, o);
  const a = anterior; if (resultado === 'feito' && a && a.pedido !== pedido && (a.desfeito || ['nao_entendi', 'nao_sei', 'recusado'].includes(a.resultado)) && o.fim - (total || 0) - a.fim < OUTRO_JEITO) mandar('repetiu', a, o); anterior = o; return o;
}
/** A pessoa desfez um pedido. */
export function desfeito(o) { if (!o || o.desfeito) return; o.desfeito = true; if (Date.now() - o.fim < LOGO) mandar('desfez', o); o.fim = Date.now(); anterior = o; }

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { anterior = null; });
