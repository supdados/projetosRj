// @ts-nocheck
import { aoSair } from '../ciclo';
/* A pergunta que está na tela: quando apareceu, se ainda é dela que se fala, e a leitura da fala como resposta a ela.
   Quem guarda o que falta é pendencias.js; quem mostra e age, maestro.js. */
import { atual, tab } from './loja.js';
import { simples } from './mapa.js';
import { acharEtapa, acharPessoa, acharTarefa, palavrasEmComum } from './procurar.js';
import { falaDeData, ler, temAlgo } from './respostas.js';
import * as falta from './pendencias.js';
import * as conversa from './conversa.js';

/* ---- Quando apareceu ---- */
let em = 0, vista = '';
/** O balão mudou: uma pergunta nova começa a contar agora; a mesma, mostrada de novo, não. */
export function apareceu(texto) { if (texto && texto !== vista) em = performance.now(); vista = texto || ''; }
/** A fala começou antes de a pergunta aparecer? Então não é resposta a ela. inicio falta quando a pessoa digitou. */
export const antesDela = (inicio, balao) => inicio !== undefined && inicio < (balao ? balao.em : em);

/* ---- Ainda é dela que se fala? ---- */
const soMostrou = (h) => !h.mudancas?.length && !/respondeu|perguntou|desfez|refez/.test(h.extra || '');
/** O que falta foi a última coisa perguntada? Andar, abrir e mostrar não tiram a vez dela; mudar outro dado, sim. */
export function viva() { if (!falta.haPendencia()) return false; for (const h of conversa.recentes().filter((x) => x.fim).reverse()) { if (h.abriu) return true; if (!soMostrou(h)) return false; } return false; }
/** A fala diz o nome de um rascunho que está esperando? */
export const citaRascunho = (fala) => nomes().some((n) => palavrasEmComum(fala, n));
const nomes = () => falta.pendentes().map((x) => String(x.args.nome || x.args.titulo || [x.args.titulos].flat()[0] || '')).filter(Boolean);
/** Um rascunho deixado para trás, e a fala é de outra coisa: a IA lê a conversa como se ele não estivesse aberto, com a segunda leitura ligada. Ele continua esperando. */
export const deLado = (fala) => falta.haPendencia() && !viva() && !citaRascunho(fala) && !/\b(?:nov[ao]|rascunho|falt\w+)\b/.test(simples(fala));

/* ---- A fala como resposta ---- */
const VAI = '(?:(?:ja|so|que|vai|vao|deve|devem|pode|tem|precisa) )*', LIGA = '(?: (?:e|eh|sao|vai|vao|ser|sera|fica|ficam|em|n[oa]|dia|de|do|da|a|o|com|para|pra|pro|quando|ate|la))*$';
const FICA = 'completar', SO_O_CAMPO = [
  [['inicio'], new RegExp(`^${VAI}(?:comec(?:a|am|ar|ando)|inici(?:a|am|ar|ando))${LIGA}`)], [['inicio'], new RegExp(`^(?:o )?(?:inicio|comeco)(?: del[ae])?${LIGA}`)],
  [['fim'], new RegExp(`^${VAI}(?:termin(?:a|am|ar|ando)|acab(?:a|am|ar|ando)|ate)${LIGA}`)], [['fim'], new RegExp(`^(?:o )?(?:fim|final|termino|prazo)(?: del[ae])?${LIGA}`)],
  [['inicio', 'fim'], new RegExp(`^(?:as )?datas?(?: del[ae])?${LIGA}`)], [['responsaveis'], new RegExp(`^(?:[oa]s? )?responsave(?:l|is)(?: del[ae]| por el[ae])?${LIGA}`)], [['responsaveis'], /^quem (?:cuida|faz|fica|assume|vai (?:fazer|cuidar|ficar|assumir))(?: del[ae]| com el[ae]| disso)? (?:e|eh|vai ser|sera)(?: [oa])?$/]
];
const SUJEITO = /^(?:(?:e|ai|entao|ah|hum|eh|bom|olha|tipo) )*(?:(?:el[ae]s?|ess[ae]s?|isso|(?:a|essa|esta) (?:etapa nova|nova etapa|nova|etapa)) )?/;
/* "O treinamento começa segunda", com o rascunho Treinamento aberto. Se já existe um item com esse nome, a fala é dele. */
function semNome(s, itens) { for (const n of itens.map((x) => simples(x.args.nome || '')).filter(Boolean)) { const m = new RegExp(`^(?:(?:a|o|as|os|etapa|de|do|da) )*${n} `).exec(s); if (m && !acharEtapa(n).length && !acharTarefa(n).length) return s.slice(m[0].length); } return s; }
/* "O responsável é Júnior", "é com o Júnior": o nome vem inteiro da fala, mesmo que ele não exista; aí a pergunta mostra quem existe. */
const QUEM = /^\s*(?:(?:e|aí|então|ah|bom|olha)[ ,]+)*(?:[ao]s? )?(?:responsáve(?:l|is)(?: d?el[ae])? (?:é|são|vai ser|será|fica)|quem (?:cuida|faz|fica|assume|vai (?:fazer|cuidar|ficar|assumir))(?: d?el[ae])? (?:é|vai ser|será)|(?:é|fica|vai ser) com)\s+(?:[ao]s? )?(\p{L}{3,}(?: \p{L}{3,}){0,2})\s*[.!]*$/iu;
const alvosDaVez = (texto) => (falta.soDoUltimo(null, texto) || falta.pendentes()).filter((x) => falta.falta(x).length);
/** A IA leu a resposta como mudança em outro item ("o responsável é Júnior" virou o responsável da tarefa de que se falava): os mesmos dados, no que está sendo perguntado. Devolve se coube. */
export function comoResposta(args, texto) {
  const { etapa, etapas, tarefa, tarefas, corrige, responsaveis_modo, no_lugar_de, so_inicio, ...dados } = args, quais = alvosDaVez(texto); if (!Object.keys(dados).length || Object.keys(dados).some((k) => !['responsaveis', 'inicio', 'fim', 'duracao', 'unidade'].includes(k)) || !quais.length || quais.some((x) => x.funcao !== 'etapa_criar')) return false;
  const r = falta.limpar(FICA, dados, texto); return Object.keys(r).length > 0 && !falta.naoCabe(r, quais, texto) && falta.aplicar(r, quais);
}
/** A IA criou de novo a etapa que já espera resposta: o que veio de novo entra na que está lá. null: é outra etapa. */
export function repetida(nome, args, texto) {
  if (nome !== 'etapa_criar' || !args.nome || /\b(?:outr[ao]|mais (?:1|uma?)|cri[ae]\w*|adicion\w*)\b/.test(simples(texto))) return null; const quais = falta.pendentes().filter((x) => x.funcao === nome && simples(x.args.nome || '') === simples(args.nome)); if (quais.length !== 1) return null;
  const { nome: _, status, ...dados } = args; return falta.aplicar(falta.limpar(FICA, dados, texto), quais);
}
/** Tenta a fala como resposta, antes de qualquer outra leitura. true: entrou, ou a pergunta agora é só sobre o que ela começou a dizer ("ela começa" → "quando começa?"). false: não é resposta, ou outro a lê melhor. */
export function lerComoResposta(texto) {
  if (texto.includes('?') || !viva()) return false; const quais = alvosDaVez(texto); if (!quais.length || quais.some((x) => x.funcao !== 'etapa_criar')) return false;
  const inteira = simples(texto), s = semNome(inteira, quais).replace(SUJEITO, ''), so = SO_O_CAMPO.find(([, r]) => r.test(s))?.[0], pedido = falta.soCampo(); if (so) { falta.perguntarSo(so); return true; }
  const quem = QUEM.exec(texto)?.[1]; if (quem && !acharPessoa(quem).length && !falaDeData(quem)) return falta.aplicar({ responsaveis: [quem.replace(/(^| )\p{Ll}/gu, (l) => l.toUpperCase())] }, quais);
  if (s === inteira && !pedido && !/\bate (?:o )?(?:fim|final) d/.test(s)) return false; const r = ler(s); /* "até o fim de março" não mexe no início */ if (!temAlgo(r) || r.sobra.length) return false; // o que não tem "ela" nem o nome, as frases prontas já leem
  const outra = pedido?.length === 1 && { inicio: 'fim', fim: 'inicio' }[pedido[0]]; if (outra && r[pedido[0]] && !/\b(?:a|ate|termin\w*|acab\w*)\b/.test(s)) delete r[outra]; // perguntei só quando começa: "em março" não diz quando termina
  return falta.aplicar(r, quais);
}

/* ---- Qual das opções ---- */
const ORDEM = ['primeir', 'segund', 'terceir', 'quart', 'quint', 'sext', 'setim', 'oitav', 'non', 'decim'], NUMERO = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 };
const QUAL = new RegExp(`^(?:(?:e|eh|foi|quero|bota|coloca|escolhe|marca|poe|fica com|pode ser|acho que|e a|e o) )*(?:(?:a|o|as|na|no|essa|esse) )?(?:(?:numero|opcao|item) )?(?:(${ORDEM.join('|')})[ao]|(\\d{1,2})[ao]?|(${Object.keys(NUMERO).join('|')})|(ultim)[ao])(?: (?:opcao|etapa|tarefa|mesmo|mesma|ai|por favor))*$`);
/** qualNumero('a dois', 3) → 1; 'a última' → 2. null quando a fala não é um número da lista; -1 quando passa do fim dela. */
export function qualNumero(s, quantas) { const m = QUAL.exec(s); if (!m) return null; const i = m[4] ? quantas - 1 : m[1] ? ORDEM.indexOf(m[1]) : (m[2] ? +m[2] : NUMERO[m[3]]) - 1; return i >= 0 && i < quantas ? i : -1; }

/* ---- O sim vale para o que está na tela ---- */
export class Mudou extends Error {}
/** Refaz a pergunta enquanto a tela mudar por baixo dela. */
export async function semMudar(f) { for (;;) try { return await f(); } catch (e) { if (!(e instanceof Mudou)) throw e; } }
const idDe = (ref) => String(ref).split('.')[0], linhaDe = (id) => tab.etapas[id] || tab.tarefas[id] || tab.documentos[id];
/** Os dados de que a pergunta trata, para comparar na hora do sim. Nenhum registro muda no lugar, então basta comparar as referências. */
export function foto(refs) { const ids = [...new Set(refs.map(idDe))].filter((id) => /^[etd]\d+$/.test(id)); return ids.length ? { ids, linhas: ids.flatMap((id) => [linhaDe(id), ...(tab.etapas[id]?.tarefas || []).map(linhaDe)]) } : { ids, linhas: [atual()] }; }
export const mesma = (a, b) => a.linhas.length === b.linhas.length && a.linhas.every((x, i) => x === b.linhas[i]);
export const sumiu = (f) => f.ids.some((id) => !linhaDe(id));

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { em = 0; vista = ''; });
