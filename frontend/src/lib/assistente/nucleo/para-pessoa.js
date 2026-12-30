// @ts-nocheck
/* Nome de função ou de campo é da conversa com a IA; o que chega à pessoa passa por aqui. */
import { MAPA } from './mapa.js';

const CAMPOS = { descricao_curta: 'descrição', tipo_entrega: 'tipo de entrega', projeto_especial: 'projeto especial', em_sequencia: 'em sequência', no_lugar_de: 'no lugar de' };
const INTERNOS = new Set([...Object.keys(MAPA.funcoes), ...MAPA.acoes.flatMap((a) => Object.keys(a.campos || {}))].filter((x) => x.includes('_') && !(x in CAMPOS)));
const temInterno = (frase) => (frase.match(/[a-z]+(?:_[a-z]+)+/g) || []).some((w) => INTERNOS.has(w)) || /\ba chamada (?:p[õo]e|traz|diz)\b/.test(frase);
/** semInterno('“tarefa_atualizar” não é uma opção de tipo. Qual é a tarefa?') → 'Qual é a tarefa?'. A frase com código sai inteira. */
export function semInterno(texto) {
  if (!texto || !/_|a chamada/.test(texto)) return texto || ''; const t = Object.entries(CAMPOS).reduce((r, [k, v]) => r.replaceAll(k, v), String(texto)); if (!temInterno(t)) return t;
  return t.split(/(?<=[.!?])\s+(?=[\p{Lu}“])/u).filter((f) => !temInterno(f)).join(' ') || MAPA.avisos.nao_entendi;
}
