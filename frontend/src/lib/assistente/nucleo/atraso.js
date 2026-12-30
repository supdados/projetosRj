// @ts-nocheck
/* Atraso é conta, não opinião da IA: só etapa tem prazo, e só está atrasada a que devia ter terminado e não terminou. */
import { etapasDe } from './loja.js';
import { br, entre, hoje } from './datas.js';
import { atrasada } from './regras.js';
import { palavras, simples } from './mapa.js';
import { temVerbo } from './frase.js';
import { palavrasEmComum } from './procurar.js';

const FALA = /\batrasad[ao]s?\b|\batrasos?\b|\batrasando\b|\bfora do prazo\b|\b(?:em dia|no prazo)\b/, dias = (n) => n === 1 ? '1 dia' : `${n} dias`;
/** 'tem alguma coisa atrasada?' sim; 'conclui as atrasadas' e 'manda um e-mail avisando do atraso' não. */
export function perguntaDeAtraso(texto) {
  const s = simples(texto); if (!FALA.test(s) || /\b(e ?mail|avis\w*|anot\w*|escrev\w*|coment\w*|observ\w*|conclu\w*|adi\w*|empurr\w*|exclu\w*|apag\w*|bot\w*|coloc\w*|mud\w*|pass\w*|cri\w*|marc\w*|finaliz\w*)\b/.test(s)) return false;
  const p = s.replace(/^(?:(?:e|eh|ah|ai|entao|olha|bom|me|ve|mostra|lista|diz|fala|quero saber|queria saber|deixa eu ver) )+/, ''); return /\?/.test(texto) || palavras.perguntas.has(p.split(' ')[0]) || /^(?:tem|ha|existe|esta|ta|estao|tao|algo|alguma|o que|cade|as? |os? )/.test(p) && !temVerbo(p) || p !== s;
}
/** respostaDeAtraso('a homologação está atrasada?') → { texto, itens } */
export function respostaDeAtraso(texto = '') {
  const s = simples(texto), es = etapasDe(), l = es.filter(atrasada), citadas = es.filter((e) => palavrasEmComum(s.replace(/\b(atrasad\w*|prazo|dia|etapas?|tarefas?|projeto|cronograma)\b/g, ' ') || '-', e.nome)), tarefa = /\btarefas?\b/.test(s) ? 'Tarefa não tem prazo; quem atrasa é a etapa. ' : '';
  const uma = (e) => `“${e.nome}” está atrasada há ${dias(entre(e.fim, hoje()))}${e.responsaveis.length ? `, com ${e.responsaveis.join(' e ')}` : ''}`, emDia = (e) => `“${e.nome}” não está atrasada: ${e.status === 'Concluída' ? 'já foi concluída' : e.fim ? `termina em ${br(e.fim)}` : 'não tem data de fim'}`;
  if (citadas.length && !tarefa) return { texto: `${citadas.map((e) => atrasada(e) ? uma(e) : emDia(e)).join('. ')}.`, itens: citadas.map((e) => e.id) };
  return { texto: tarefa + (l.length ? `${l.map(uma).join('; ')}.${es.some((e) => !l.includes(e) && e.status !== 'Concluída') ? ' O resto está em dia.' : ''}` : 'Nenhuma etapa está atrasada.'), itens: l.map((e) => e.id) };
}
