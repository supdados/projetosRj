// @ts-nocheck
/* O nome de uma etapa ou tarefa nova foi mesmo dito, ou a IA o tirou do assunto da conversa? Só leitura. */
import { etapasDe } from './loja.js';
import { chave, todasTarefas } from './procurar.js';
import { simples } from './mapa.js';
import { parecenca, VERBO } from './frase.js';
import { recentes } from './conversa.js';

const LIGA = new Set('a o as os um uma de da do das dos e em na no nas nos com para pra pro por que ate'.split(' '));
const COMUNS = new Set('etapa etapas fase fases tarefa tarefas atividade atividades item novo nova novos novas mais outro outra chamado chamada chama nome titulo sem'.split(' ').map(chave)); // dizem o que criar, não como se chama
const palavras = (t) => chave(t).split(' ').filter((w) => w && !LIGA.has(w));
/* "cria uma tarefa…": o verbo de criar não conta como nome; o de dentro do nome, sim ("uma tarefa de criar o manual"). */
const ORDEM = new RegExp(`\\b(?:${VERBO}|faz|faca|monta|cadastra|preciso|precisa|precisamos|quero|falta) (?=(?:\\S+ ){0,3}(?:etapas?|fases?|tarefas?|atividades?|outr[ao]|mais)\\b)`, 'g');
const LUGAR = new Set('na no nas nos em da do das dos etapa'.split(' ')), LUGAR_DA_TAREFA = new Set([...LUGAR, 'para', 'pra', 'pro', 'pras', 'pros']);
/** "igual a essa", "copia a homologação": aí o nome pode ser o de um item que já existe. */
const IGUAL = /\b(?:igual|iguais|identic[ao]|copia|copie|duplica|duplique|repete|repita|clona)\b|\bmesm[ao] (?:etapa|tarefa|nome|coisa)\b/;
/** Aponta para algo que se disse antes: "cria ela", "uma etapa pra isso", "faz de novo". */
const APONTA = /\b(?:(?:d|n)?iss?o|(?:d|n)?ess[ae]|(?:d|n)?el[ae]|tambem|mesm[ao]|de novo|outra vez|entao)\b/, FALA_DE_CRIAR = /\b(?:etapas?|fases?|tarefas?|atividades?|precis\w*|falt\w*|cri\w*|adicion\w*|inclu\w*)\b/;

/** Duas grafias da mesma palavra: plural, derivada (treinar e treinamento) ou um escorregão do reconhecedor. */
function mesma(a, b) {
  if (a === b) return true; const menor = Math.min(a.length, b.length); if (/\d/.test(a + b) || menor < 4) return false;
  return a.startsWith(b.slice(0, -1)) || b.startsWith(a.slice(0, -1)) || (menor >= 5 && (a.slice(0, 5) === b.slice(0, 5) || parecenca(a, b) >= .7));
}
/** As palavras da fala que podem ser nome: sem a ordem de criar e sem o lugar ("na homologação", "depois dos testes internos"). */
function candidatas(fala, funcao) {
  const ws = chave(simples(fala).replace(ORDEM, '')).split(' ').filter(Boolean), lugar = funcao === 'tarefa_criar' ? LUGAR_DA_TAREFA : LUGAR, nomes = etapasDe().map((e) => palavras(e.nome)), r = [];
  for (let i = 0; i < ws.length; i++) {
    if (lugar.has(ws[i])) { let j = i + 1; while (LIGA.has(ws[j]) || ws[j] === 'etapa') j++; const n = nomes.find((l) => l.some((x) => ws[j] && mesma(x, ws[j]))); if (n) { while (ws[j] && (LIGA.has(ws[j]) && n.some((x) => ws[j + 1] && mesma(x, ws[j + 1])) || n.some((x) => mesma(x, ws[j])))) j++; i = j - 1; continue; } }
    if (!LIGA.has(ws[i]) && !COMUNS.has(ws[i])) r.push(ws[i]);
  }
  return r;
}
/* faladas: a fala inteira, com o lugar. "Revisar os textos da tela" vale com uma etapa "Protótipo das telas" no projeto: metade do nome fora do lugar, e o resto dito. */
function cabeEm(nome, ditas, faladas = ditas) {
  const todas = palavras(nome), n = todas.filter((w) => !COMUNS.has(w)); if (!n.length) return false; // "Nova etapa" não é nome
  const ditoEm = (l) => { const juntas = l.slice(1).map((w, i) => l[i] + w); return n.filter((w) => l.some((d) => mesma(d, w)) || juntas.some((d) => d === w || (w.length > 5 && parecenca(d, w) >= .8))).length; }; // "kick off" e "Kickoff"
  return ditoEm(ditas) >= n.length / 2 && ditoEm(faladas) === n.length; // uma palavra que ninguém disse já é invenção
}
/** nomeDito('Treinamento', 'cria uma etapa de trenamento', { funcao: 'etapa_criar' }) → true
    nomeDito('Ajustar o cadastro', 'adiciona uma nova etapa chamada', …) → false, mesmo que se falasse dessa tarefa.
    continua: a fala completa a anterior. esperando: nomes do que já está sendo criado. foco: os itens de que se fala agora. */
export function nomeDito(nome, fala, { funcao, continua = false, esperando = [], foco = [] } = {}) {
  const s = simples(fala.replace(/ \(a pessoa escolheu .*$/, '')); if (cabeEm(nome, candidatas(s, funcao), palavras(s.replace(ORDEM, '')))) return true; const eu = chave(nome); if (esperando.some((x) => x && chave(x) === eu)) return true;
  if (/\b(?:chamad[ao]|nome) /.test(s) && s.endsWith(simples(nome))) return true; // "chamada nova etapa", "chamada homologação": disse com todas as letras
  const jaExistem = [...etapasDe().map((e) => e.nome), ...todasTarefas().map((t) => t.titulo)]; /* "Outra igual a essa": só o nome do que está em jogo, e do mesmo tipo. */
  if (IGUAL.test(s)) { const iguais = funcao === 'tarefa_criar' ? todasTarefas().map((t) => ({ id: t.id, nome: t.titulo })) : etapasDe(); return iguais.some((x) => (!foco.length || foco.includes(x.id)) && cabeEm(nome, palavras(x.nome))); }
  if (!(continua || APONTA.test(s)) || jaExistem.some((x) => chave(x) === eu)) return false;
  return recentes().slice(-4).some((h) => FALA_DE_CRIAR.test(simples(h.pedido || '')) && cabeEm(nome, candidatas(h.pedido, funcao)));
}
