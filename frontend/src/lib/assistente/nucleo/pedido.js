// @ts-nocheck
/* É pedido ou é conversa? Só pelas palavras. Como nada mais espera um sim, é aqui que a conversa deixa de virar mudança.
   Funções puras, menos os nomes das pessoas. Quem usa é o maestro, antes de fazer o que a IA ou a frase pronta entendeu. */
import { PESSOAS } from './dados.js';
import { simples } from './mapa.js';
import { chave } from './procurar.js';
import { corrigeAlgo, ehDitado, emenda, temVerbo, VERBO } from './frase.js';

/* Só vale se outra coisa acontecer: "conclui se a Carla aprovar". "Se der", "se possível" é só educação. "Que se chama" não é condição. */
const EDUCADO = '(?:(?:for |fosse )?possivel|der\\b|puder|quiser|nao for|voce puder|chama)', CONDICAO = new RegExp(`\\ba nao ser que\\b|\\bcaso (?!d[aeo]\\b)|\\bs[oó] se\\b|^s[oó] .*\\b(?:depois|quando)\\b|^(?:(?:e|ai|mas) )*(?:assim que|na hora que|no dia que|tendo)\\b|\\S \\bse (?!${EDUCADO})`);
/* "Não é pra tirar", "nada de mover", "adiar? nem pensar", "adia… só que não". */
const NEGACAO = /\bnem pensar\b|\bnada de \w+r\b|\bsem essa de\b|\bem hipotese alguma\b|\bde jeito nenhum\b|\bso que nao\b|\bnao (?:e|era) (?:pra|para) \w+r\b|\bninguem (?:pediu|mandou|falou)\b|\b(?:conclui|exclui|apaga|tira|muda|adia) nao\b/;
/* Mandou e desistiu na mesma fala. "Brincadeira, volta" é outra coisa: manda voltar. */
const DESISTIU = /^(.+?) (?:brincadeira|mentira|esquece|falei sem querer|(?:hum |mas )?nao gostei|deixa (?:quieto|pra la|pra depois|eu ver|como (?:ta|esta|estava|tava))|(?:ah |ai )deixa|opa nao era ess[ae]|(?:digo )?pra nao pra ninguem|nao ess[ae] ta errado|conclui nao)\b.{0,22}$/, VOLTA = /\b(?:volta|desfaz)\b/;
/* Conta o que houve, lê ou repete o que outro disse. */
const RELATO = /\b(?:reuniao passada|mais cedo|no outro (?:projeto|setor)|consta|esta escrito|ta escrito|(?:me|te) (?:escreveu|mandou|disse)|a mensagem d[aeo]|mandei (?:el[ae]|voce)|(?:tinha|tinham) \w+do|(?:ia|iam|vou) (?:conclu|exclu|apag|termin|mud|adi)\w+r|eu (?:ate )?(?:pensei|movi|conclui|mudei|adiei)|ja (?:mudei|movi|adiei)|me (?:lembra|avisa|pergunta|tira)|e que manda)\b/;
/* Pensa alto: "vamos supor", "a gente poderia", "como ficaria", "devo passar ou deixo?". */
const HIPOTESE = /\b(?:vamos supor|digamos|suponh\w+|imagina|a gente (?:podia|poderia)|como (?:ficaria|seria|e que (?:faz|fica))|o que acontece|devo \w+r|ou deixo|ou melhor deixa|quererem|abrir mao|qualquer (?:dia|hora)|nao e que)\b|\bdaqui a \w+ anos\b/;
const nomes = () => [...new Set(PESSOAS.map((p) => chave(p).split(' ')[0]))].join('|'); // na hora: as pessoas são as do projeto aberto
/* "Bruno, abre a janela", "Ana, depois cê passa…", "o Diego pode excluir se quiser": fala com outra pessoa, ou dá licença a ela. "O Bruno assume os testes" é pedido. */
const outro = () => new RegExp(`^(?:(?:o|a|oi|ei|ou|ah) )*(?:${nomes()}) (?:(?:depois|ai|entao|por favor) )*(?:voce|vc|ce|(?:pode|podia|consegue) ${VERBO}|(?:abre|fecha|conclui|cria|exclui|apaga|adia))\\b|^(?:pede|fala|avisa|diz|pergunta|libera) (?:pr[ao]s?|para|com|a|o) `);
/** 'conclui a homologação se a Carla aprovar' → 'Só vale se outra coisa acontecer'. '' quando nada impede de ser pedido. O que se dita para escrever não conta. */
export function porQueNaoEPedido(texto) {
  if (ehDitado(texto)) return ''; const s = simples(texto); if (outro().test(s)) return 'Fala com outra pessoa'; if (NEGACAO.test(s)) return 'A fala nega'; const antes = DESISTIU.exec(s)?.[1]; if (antes && temVerbo(antes) && !VOLTA.test(s)) return 'Desistiu na mesma fala'; if (HIPOTESE.test(s)) return 'Hipótese'; if (RELATO.test(s)) return 'Conta o que houve'; if (CONDICAO.test(s)) return 'Só vale se outra coisa acontecer'; return '';
}
/** Ninguém tem certeza de que era com ele. A fala tem ao menos a cara de pedido: um verbo, um conserto, ou uma continuação da anterior? */
export const temCaraDePedido = (texto) => temVerbo(texto) || corrigeAlgo(texto) || emenda(texto);
