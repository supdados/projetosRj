// @ts-nocheck
/* "De novo", "mais uma vez", "mais um pouco": só repetem o que acabou de acontecer. Passado o prazo, ou depois de outra ação, a tela pergunta. */
import { simples } from './mapa.js';

/* Andar: 30 s, o mesmo tempo em que a escuta continua ligada sem ninguém falar (voz.js, SOZINHA): dá para ler a tela e pedir mais.
   Mudar um dado: 20 s, o mesmo "acabaram de conversar" de dirigida() e de turno.js. */
const PRAZO = { andou: 30000, mudou: 20000 };
const SOLTA = /^(?:(?:e|ai|vai|so|agora|entao|quero|faz|faca|isso) )*(?:mais|mais (?:um|uma|1)|mais (?:(?:um|1) )?(?:pouco|pouquinho|tiquinho|bocado|bocadinho)|(?:mais (?:uma|1)|outra) vez|de novo|novamente|continua|continue|repete|repita)(?: (?:isso|ai|de novo|so|por favor))*$/;
/* Criar, excluir, concluir e escrever: refazer custa caro, e nunca é por repetição. */
const cara = (h) => (h.mudancas || []).some((m) => !m.campo || m.campo === 'observacao' || m.campo === 'status' && /^(?:Concluída|Finalizada|Finalizado|Suspenso)$/.test(m.depois || '')) || (h.chamadas || []).some((c) => /_(?:criar|excluir|concluir)$/.test(c.nome));
/** "De novo", "mais uma vez": soma mais uma, não conserta a anterior. */
export const deNovo = (fala) => SOLTA.test(simples(fala)) && /\b(?:vez|novo|novamente|repet[ea]|repita)\b/.test(simples(fala));
/** null: segue o caminho de sempre (repete, ou a IA lê com a conversa). Senão, o que perguntar no lugar de repetir. */
export function repeticao(fala, ultima, agora = performance.now()) {
  const s = simples(fala); if (!SOLTA.test(s) || !ultima || !ultima.fim) return null; const ha = agora - ultima.em;
  if (/^andou/.test(ultima.feito?.[0] || '') && ha < PRAZO.andou) return null;
  if (!ultima.desfeito && cara(ultima)) return { dizer: 'Isso eu não repito. Diga o que fazer e em qual item.', perguntou: true };
  if (!ultima.desfeito && ultima.mudancas?.length && ha < PRAZO.mudou) return null;
  return { dizer: deNovo(fala) ? 'Repetir o quê?' : 'Mais um pouco de quê?', perguntou: true };
}
