// @ts-nocheck
/* A pergunta que espera um texto ("Nova tarefa: qual é a tarefa?"): a fala seguinte é a resposta, sem ir à IA, a não ser que seja claramente outra coisa.
   Quem guarda o que falta é pendencias.js; se ainda é dela que se fala, pergunta.js. */
import * as falta from './pendencias.js';
import { simples } from './mapa.js';
import { etapasDe } from './loja.js';
import { acharEtapa, cobreTudo, palavrasEmComum, todasTarefas } from './procurar.js';
import { temVerbo } from './frase.js';
import { maiuscula } from './frases-texto.js';
import { ehComandoCurto, ehNao, ehSim } from './hora.js';
import { viva } from './pergunta.js';
import { falaDeData, ler as lerDados } from './respostas.js';

const CAMPO = { etapa_criar: 'nome', tarefa_criar: 'titulos', projeto_criar: 'titulo', observacao_escrever: 'texto' };
/** O item que espera um texto, e qual; null quando a pergunta na tela é outra. */
function esperando() { if (!viva()) return null; const l = falta.pendentes().filter((x) => falta.falta(x).length), x = l.length === 1 && l[0], campo = x && CAMPO[x.funcao]; return campo && falta.falta(x).includes(campo) ? { x, campo } : null; }

/* "A tarefa é…", "o nome é…", "é…": diz que responde, e sai do texto. */
const RODEIO = /^(?:(?:e|então|ah|bom|olha|aí|não)[ ,]+)*(?:(?:o (?:nome|título)|a tarefa|o texto|a observação)(?: d[aeo](?:ssa|la)?(?: nova)?(?: tarefa| projeto| etapa)?)?(?: nova)? (?:é|vai ser|seria|será|fica)|(?:ela |ele )?(?:se )?chama(?:da|do)?|é|vai ser|pode ser|seria|(?:escreve|anota|coloca|põe|bota)(?: aí| assim)?)[ ,:]+(?=\S)/iu;
const DIZ_O_NOME = /^(?:(?:e|então|ah|bom|olha|aí|não)[ ,]+)*(?:o nome|ela (?:se )?chama|(?:se )?chama)(?![\p{L}])/iu, soGente = (t) => { const r = lerDados(t); return !!r.responsaveis?.length; };
const PERGUNTA = /^(?:(?:e|mas|ai) )*(?:qual|quais|quem|quando|quant[oa]s?|onde|cade|por que|o que|como (?:assim|que|e|eu|faz))\b/, PENSA = /^(?:(?:hum|ah|e|ai|ta|bom|entao|olha) )*(?:pera|perai|espera|calma|(?:so )?um (?:momento|minuto|segundo)|deixa eu|deixa ver|nao sei|sei la|vou pensar|como assim|oi|alo|ok|ta|ta bom|certo|beleza|isso|sim|obrigad[ao]|valeu|hum|entao|e o nome da tarefa|esse e o nome)$|^(?:deixa eu|nao sei|pera|perai|espera ai)\b/;
const PAPO = /\b(?:me|te|eu|voce|ontem|disse|falou|ligou|gente)\b/, ACAO = /^\p{L}{2,}[aeio]r(?![\p{L}])/iu, COISA = /\b(?:etapas?|tarefas?|prioridade|status|responsavel|observacao|projeto|documentos?|links?|pagina|tela)\b/;
const EM_ETAPA = /^(.*?)(?:^|\s)(?:em|na|no|nas|nos|pr[ao]|para)\s+(?:a |o )?(?:etapa (?:de |do |da )?)?(\S.*)$/iu;
const etapaDita = (t) => { const l = acharEtapa(t); return l.length === 1 && cobreTudo(simples(t).split(' '), l[0].nome) ? l[0].id : null; };

/** outraOrdem(texto): o maestro reconhece um pedido inteiro ali? Verbo no infinitivo ("adiar a reunião") é nome de tarefa; "adia a homologação" é ordem. */
function ler(texto, outraOrdem) {
  const e = esperando(), s = simples(texto); if (!e || !s || texto.includes('?') || PERGUNTA.test(s) || PENSA.test(s) || ehNao(texto) || ehSim(texto) || ehComandoCurto(texto)) return null;
  const { x, campo } = e, semEtapa = x.funcao === 'tarefa_criar' && falta.falta(x).includes('etapa'), rodeio = RODEIO.test(texto), acao = ACAO.test(texto); let t = texto.replace(RODEIO, '').replace(/[\s.,;!]+$/, '').trim(), etapa; if (!t) return null;
  /* A etapa nova espera nome e datas: só "o nome é…" é o nome, e sem gente nem data junto. O resto, respostas.js ou a IA. */
  if (campo === 'nome' && (!DIZ_O_NOME.test(texto) || s.split(' ').length > 16 || falaDeData(t) || soGente(t))) return null;
  if (!rodeio && !acao && (outraOrdem(texto) || PAPO.test(s) || s.split(' ').length > 14 || temVerbo(t) && (COISA.test(s) || [...etapasDe().map((y) => y.nome), ...todasTarefas().map((y) => y.titulo)].some((n) => palavrasEmComum(t, n))))) return null;
  if (semEtapa) { const m = EM_ETAPA.exec(t), id = m && etapaDita(m[2]); if (id) { etapa = id; t = m[1].trim(); } if (!t) return { x, r: { etapa } }; }
  return { x, r: { ...(etapa && { etapa }), outro: { [campo]: campo === 'titulos' ? [maiuscula(t)] : maiuscula(t) } } };
}
/** Esta fala responde à pergunta de texto que está na tela? Não muda nada. */
export const ehRespostaLivre = (texto, outraOrdem) => !!ler(texto, outraOrdem);
/** Põe a fala no que faltava. Devolve se coube. */
export function responderLivre(texto, outraOrdem) { const l = ler(texto, outraOrdem); return !!l && falta.aplicar(l.r, [l.x]); }
