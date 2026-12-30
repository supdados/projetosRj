// @ts-nocheck
/* O que o reconhecedor costuma trocar, consertado só onde o contexto não deixa dúvida: a fala inteira é um comando da tela, a observação está aberta,
   ou a palavra vem depois de "o tipo é". Palavra comum no meio de um texto ditado fica como está. Puro: o contexto vem de fora. */
import { parecenca, simples } from './frase.js';

const COMECO = '((?:(?:e|é|aí|ai|então|tá|ta|tá bom|pode|agora|vai)[ ,]+)*)', POUCO = '((?: (?:mais|só|um|pouco|pouquinho|tiquinho|bocado|bocadinho|mais um pouco|aí|ai|a tela|a página))*)';
const ROLA = [[new RegExp(`^${COMECO}(?:dasce|dasse|dassi|deste|desse|dece|disse|desci)${POUCO}[ .,!]*$`, 'iu'), 'desce'], [new RegExp(`^${COMECO}(?:sob|sobi|sobre)${POUCO}[ .,!]*$`, 'iu'), 'sobe']];
/* "Pode deixar um pouco" não quer dizer nada para a tela; "pode deixar" sozinho é conversa. */
const DEIXAR = /^((?:(?:e|é|aí|ai|então|agora)[ ,]+)*pode )deixar((?: mais)? um (?:pouco|pouquinho|tiquinho|bocadinho))[ .!]*$/iu;
/* "Vai lá pra cima" chega como "vai lá fazendo cima", "vai lá francina", "muito lá Francês". Só numa fala que é de andar: começa por sobe, vai, volta, muito, não. */
const LA_CIMA = /^((?:(?:não|nao|é|e|aí|ai|só|a|sobe|sobre|suba|vai|volta|muito|mais|tudo|bem|agora|então)[ ,.]+)+)l[áa][ ,]+(?:(?:fazendo|fazer|fazem|faz|para|pra|prá|pro|em|de)[ ]+(?:a[ ]+)?cima|fra[nc]\p{L}*|fazendo|fazer)[ .,!]*$/iu;
const LINHA = /\b(pul[ae]r? (?:mais )?uma) (?:l[íi]ngua|linda|lima|ilha|lenha|rinha|minha|vinha)\b/iu, INTEIRA = 'pulaumalinha';
/* Agendar uma "união" é agendar uma reunião; "a união das áreas" fica. */
const REUNIAO = /\b((?:re|des)?(?:agend|marc|convoc)\p{L}*(?: (?:a|uma|essa|outra|nova))?) união\b/giu;
const TIPO = /\b(tipo(?: del[ae]| da tarefa)? (?:é|e|como|para|pra)?\s*)(bugle|bugue|bugui|bugs|buga|bugre|bag|bugou|bug[a-z]{1,2})\b/iu, TIVE = /\b(?:e )?(?:eu tive|ou tiver|o tive|eu tinha|utiliza|o time)(?: é| e| a| o| um)? (bug|melhoria|dúvida|implementação)(?=[ .!]*$)/iu;

/** Só o som, tudo junto: "o Lomalinha" e "pula uma linha" ficam parecidos. */
const pareceLinha = (t) => { const s = simples(t); return /l(?:in(?:h|gu)a|inha)$/.test(s) && s.split(' ').length <= 4 && parecenca(s.replace(/ /g, ''), INTEIRA) >= .66; };
/** ctx: { observacao: a observação está aberta, tarefa: fala-se de uma tarefa, pergunta: há pergunta na tela }.
    ouviCerto('dasce mais um pouco') → 'desce mais um pouco' · ouviCerto('o Lomalinha', { observacao: true }) → 'pula uma linha' */
export function ouviCerto(texto, { observacao = false, tarefa = false } = {}) {
  let t = String(texto); for (const [r, certo] of ROLA) t = t.replace(r, (_, a, b) => `${a}${certo}${b}`); t = t.replace(LA_CIMA, '$1lá pra cima').replace(DEIXAR, '$1descer$2').replace(REUNIAO, '$1 reunião');
  if (observacao) { t = t.replace(LINHA, '$1 linha'); if (pareceLinha(t) && !/\bpul[ae]/i.test(t)) t = 'pula uma linha'; }
  if (tarefa) t = t.replace(TIPO, '$1bug').replace(TIVE, 'e o tipo é $1'); return t;
}
