// @ts-nocheck
/* Em que itens uma chamada mexe, e quais deles a pessoa indicou (nome, "essas", "todas", "as do Bruno", posição…). Nada aqui pede um sim: o que ela não
   disse sai da chamada (soOsDitos), e o resto acontece na hora. */
import { letraDaArea } from './areas.js';
import { atual, etapaDaTarefa, etapasDe, tab } from './loja.js';
import { AREAS, PESSOAS } from './dados.js';
import { atrasada } from './regras.js';
import { palavras, simples } from './mapa.js';
import * as P from './procurar.js';
import { tarefasAbertas } from './tela.js';
import * as conversa from './conversa.js';
import { AFIRMA, relatou } from './apoio.js';
import { apontaPara } from './aponta.js';

const lista = (v) => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : String(v).split(/\s*(?:,|;| e )\s*/)).map((x) => String(x?.nome ?? x?.titulo ?? x)).filter((x) => x.trim());
const ehTudo = (x) => /^tod[ao]s?\b/i.test(String(x).trim()), so1 = (l) => l.length === 1 ? l[0].id : null, ids = (l) => [...new Set(l.filter(Boolean))];

/* ---- O que a chamada vai mexer ---- */
const etapa = (f) => so1(P.acharEtapa(f)), tarefa = (f) => so1(P.acharTarefa(f)), tarefasDaEtapa = (id) => tab.etapas[id]?.tarefas || [];
const pelaEtapa = (a) => { const e = etapa(a.etapa); return e || !P.acharTarefa(a.etapa || '').length ? [e] : [tarefa(a.etapa)]; };
const ALVOS = {
  etapa_atualizar: pelaEtapa, etapa_reordenar: (a) => [etapa(a.etapa)],
  etapa_deslocar_datas(a) {
    const l = lista(a.etapas), t = atual().etapas, de = a.a_partir_de && etapa(a.a_partir_de);
    return (a.a_partir_de ? de ? t.slice(t.indexOf(de)) : [] : !l.length || l.some(ehTudo) ? t : l.map(etapa)).filter((id) => id && tab.etapas[id].status !== 'Concluída' && (tab.etapas[id].inicio || tab.etapas[id].fim));
  },
  tarefa_atualizar(a) {
    if (ehTudo(a.tarefa || '')) { const e = a.etapa && etapa(a.etapa); return a.etapa ? tarefasDaEtapa(e).length ? tarefasDaEtapa(e) : [e] : P.todasTarefas().map((t) => t.id); }
    return (lista(a.tarefas).length ? lista(a.tarefas) : [a.tarefa].filter(Boolean)).flatMap((f) => { const e = /^e\d+$/i.test(String(f).trim()) && String(f).trim().toLowerCase(); return e ? tarefasDaEtapa(e) : [tarefa(f) || (P.acharTarefa(f).length ? null : etapa(f))]; });
  },
  tarefa_trocar_responsavel(a) { const de = P.acharPessoa(a.de || ''), e = a.etapa && etapa(a.etapa); return de.length === 1 ? (e ? tarefasDaEtapa(e) : P.todasTarefas().map((t) => t.id)).filter((id) => tab.tarefas[id].responsaveis.includes(de[0])) : []; },
  projeto_definir_processos_sei: (a) => lista(a.remover).flatMap((n) => { const d = n.replace(/\D/g, ''), l = d ? atual().sei.filter((x) => x.replace(/\D/g, '').includes(d)) : []; return l.length === 1 ? [`sei:${l[0]}`] : []; }),
  projeto_definir_links: (a) => a.tirar && a.nome ? [`link:${a.nome}`] : [],
  etapa_criar: (a) => a.nome ? [`nova:${a.nome}`] : [], tarefa_criar: (a) => lista(a.titulos).map((t) => `nova:${t}`)
};
export const alvos = (nome, args) => ids(ALVOS[nome]?.(args) || []);

/* ---- A mudança é do tipo que a pessoa falou? "sobe tudo" não fala de data nenhuma. ---- */
const TEMPO = 'dias?|semanas?|mes|meses|quinzenas?|anos?', DATA = `${TEMPO}|datas?|prazos?|cronograma|calendario|hoje|amanha|segunda|terca|quarta|quinta|sexta|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|\\d+`;
const re = (s) => new RegExp(`\\b(${s})\\b`), INDICIO = {
  deslocar: re(`${TEMPO}|adi\\w*|atras\\w*|empurr\\w*|antecip\\w*|pux\\w*|posterg\\w*|prorrog\\w*|frente|tras|prazos?|datas?`),
  mover: re('ordem|orden\\w*|reorden\\w*|invert\\w*|posic\\w*|antes|depois|primeir\\w*|ultim\\w*|segund[ao]|terceir[ao]|final|fim|comeco|topo|lugar|entre|acima|abaixo|cima|baixo'),
  status: re('conclu\\w*|termin\\w*|finaliz\\w*|fech\\w*|acab\\w*|encerr\\w*|pront\\w*|inici\\w*|comec\\w*|reabr\\w*|anda\\w*|valida\\w*|ajustes?|status|feit\\w*|paus\\w*|volt\\w*|retom\\w*|entreg\\w*|resolv\\w*'),
  responsaveis: re('sai|sair|saem|respons\\w*|cuid\\w*|ninguem|tir\\w*|remov\\w*|troc\\w*|pesso\\w*|equipe'), prioridade: re('priorid\\w*|urgen\\w*|altas?|baixas?|medias?|importan\\w*'), tipo: re('tipos?|bugs?|erros?|melhorias?|duvidas?|implementac\\w*|outros'),
  inicio: re(`${DATA}|estic\\w*|prolong\\w*|estend\\w*|along\\w*|prorrog\\w*|encurt\\w*|semaninhas?|diazinhos?|inicio|fim|comec\\w*|inici\\w*|termin\\w*|acab\\w*|ate`), nome: re('nomes?|cham\\w*|renome\\w*|titulos?'), comentario: re('avis\\w*|recad\\w*|notas?|coment\\w*|anot\\w*|observ\\w*|escrev\\w*'), etapa: re('mand\\w*|mov\\w*|jog\\w*|pass\\w*|lev\\w*|coloc\\w*|bot\\w*|poe|muda\\w*|transfer\\w*'), criar: re('cri\\w*|nov[ao]s?|adicion\\w*|acrescent\\w*|bot\\w*|coloc\\w*|poe|ponh\\w*|inclu\\w*|faz\\w*|faca|mont\\w*|precis\\w*|abr\\w*|quero|tambem|mais|cadastr\\w*|divid\\w*|separ\\w*')
};
Object.assign(INDICIO, { fim: INDICIO.inicio, titulo: INDICIO.nome });
const camposMudados = (a) => ['nome', 'titulo', 'comentario', 'responsaveis', 'inicio', 'fim', 'status', 'prioridade', 'tipo'].filter((k) => a[k] !== undefined && a[k] !== null && (a[k] !== '' || k === 'comentario'));
const disse = (fala, v) => lista(v).some((x) => P.palavrasEmComum(fala, x));
/* "nessa também", "põe os dois", "como era": o tipo da mudança é o da conversa. */
const REPETE = /\b(?:tambem|idem|igual|mesm[ao]s?|volt\w*|era|estava|tava|antes|de novo|outr[ao]s?|dois|duas|amb[ao]s|contrario|invert\w*|troc\w*|deix\w*|fic\w*|melhor|so|assim)\b/;
function condiz(nome, a, fala) {
  const s = simples(fala), daConversa = (f) => REPETE.test(s) && conversa.recentes().slice(-5).some((h) => (h.mudancas || []).some((m) => f.includes(m.campo)));
  if (nome === 'etapa_deslocar_datas') return INDICIO.deslocar.test(s) || daConversa(['inicio', 'fim']) || conversa.deslocou(a.quantidade, a.unidade) || /\b(?:um|uma|dois|duas|tres|quatro|cinco|seis)\b/.test(s) && conversa.foco().length > 0;
  if (nome === 'etapa_reordenar') return INDICIO.mover.test(s) || (/\b(sob\w*|desc\w*|mov\w*)\b/.test(s) && /\b(etapas?|posic\w*)\b/.test(s));
  if (nome === 'tarefa_trocar_responsavel') return disse(fala, a.para) || INDICIO.responsaveis.test(s);
  if (/_criar$/.test(nome)) return INDICIO.criar.test(s) || disse(fala, a.nome || a.titulos);
  if (!/^(etapa|tarefa)_atualizar$/.test(nome) || relatou(fala, a)) return true;
  if (nome === 'tarefa_atualizar' && a.etapa && !ehTudo(a.tarefa || '') && !tab.etapas[etapa(a.etapa)]?.tarefas.includes(tarefa(a.tarefa || '')) && !INDICIO.etapa.test(s) && !disse(fala, a.etapa)) return false;
  return camposMudados(a).every((k) => INDICIO[k].test(s) || daConversa([k]) || (['responsaveis', 'nome', 'titulo'].includes(k) && disse(fala, a[k])));
}

/* ---- Os itens que a pessoa indicou ---- */
const CONJUNTO = /\b(tod[ao]s?|tudo|amb[ao]s|cada|geral|demais|resto|restantes?|outr[ao]s|inteir[ao]s?)\b/, ESSAS = /\b(?:n|d|aqu)?(?:ess|est|el)[ae]s\b|\baquel[ae]s\b/, ESSA = /\b(?:n|d)?(?:ess[ae]|est[ae]|el[ae])\b|\b(isso|isto|nisso|disso|aqui|aquel[ae])\b/;
const NUMERO = 'duas|dois|tres|quatro|cinco|seis|sete|oito|nove|dez|\\d+', ALGUNS = re(`(?:as|os|das|dos|nas|nos|pras|pros) (?:${NUMERO})`), SEGUINTES = /\b(em diante|por diante|(daqui|dai|dali) (pra|para) frente|vem depois|depois del[ae]s?|seguintes?|proxim[ao]s|a partir)\b/, MENOS = /\b(?:menos|exceto|fora|tirando|so nao)\b(.*)$/;
const ORDEM = ['primeir', 'segund', 'terceir', 'quart', 'quint', 'sext', 'setim', 'oitav'], numero = (w) => ({ duas: 2, dois: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 }[w] || +w);
const nomeDe = (r) => tab.etapas[r]?.nome || tab.tarefas[r]?.titulo || r.replace(/^(sei|link|nova):/, ''), ehEtapa = (r) => /^e\d+$/.test(r), ehTarefa = (r) => /^t\d+$/.test(r);
const FILTROS = [
  [/\batrasad[ao]s?\b/, (r) => atrasada(tab.etapas[ehEtapa(r) ? r : etapaDaTarefa(r)?.id]), []], [/\b(concluid|finalizad|terminad)[ao]s\b/, (r) => /Concluída|Finalizada/.test((tab.etapas[r] || tab.tarefas[r]).status), ['Concluída', 'Finalizada']],
  [/\b(abert|pendente)[ao]?s\b|\bfalt(a|am|ando)\b/, (r) => !/Concluída|Finalizada/.test((tab.etapas[r] || tab.tarefas[r]).status), []], [/\bnao (iniciad|comecad)[ao]s\b/, (r) => (tab.etapas[r] || tab.tarefas[r]).status === 'Não iniciada', ['Não iniciada']],
  [/\bem andamento\b/, (r) => /Iniciada|Em andamento/.test((tab.etapas[r] || tab.tarefas[r]).status), ['Em andamento', 'Iniciada']], ...['Urgente', 'Alta', 'Média', 'Baixa'].map((v) => [re(simples(v) + 's?'), (r) => !ehTarefa(r) || tab.tarefas[r].prioridade === v, [v]])
];
/* Palavras de comando não contam como nome de item: "muda" não indica uma etapa chamada Mudança. */
const comando = (w) => palavras.verbos.has(w) || palavras.neutras.has(w) || /^(etapas?|tarefas?)$/.test(w), soNomes = (fala) => simples(fala).split(' ').filter((w) => !comando(w)).join(' ');
const iniciais = (r) => P.chave(nomeDe(r)).split(' ')[0];

/* Palavras que apontam para um item sem dizer o nome dele. */
const SELETOR = /\b(?:primeir|segund|terceir|quart|quint|sext|ultim|penultim|outr|aquel|naquel|daquel|cima|baixo|comeco|anterior|antes|proxim|seguinte|volt|tambem|igual|mesm|contrario|invert)\w*\b|\bla\b/;
/** indicador('conclui as do Bruno', …)(ref, args) → a pessoa indicou este item? */
export function indicador(fala, { apontados = [], lembrados = [], continua = false, texto = fala, foco = [], pilha = [] } = {}) {
  const s = simples(fala), nomes = soNomes(fala), menos = MENOS.exec(s)?.[1] || '', dito = menos ? soNomes(s.slice(0, -menos.length)) : nomes, nomeado = (r) => !!dito && P.palavrasEmComum(dito, nomeDe(r));
  const agora = simples(texto), pergunta = palavras.perguntas.has(agora.replace(/^(?:e|mas|entao|ah) /, '').split(' ')[0]) && !AFIRMA.test(agora) || /^(me )?(resum|expli|diz|diga|fala|le|leia|mostr)\w*\b/.test(agora), conjunto = CONJUNTO.test(s), essas = ESSAS.test(s), alguns = ALGUNS.test(s);
  const falaDe = (n) => new RegExp(`\\b${n}s?\\b`).test(s), noPlural = (n) => new RegExp(`\\b${n}s\\b`).test(s), criando = /\b(cri\w*|nov[ao]s)\b/.test(s), donos = [...PESSOAS.filter((p) => P.chave(p).split(' ').some((w) => new RegExp(`\\bd[aeo] ${w}\\b`).test(P.chave(fala)))), ...AREAS.filter((a) => new RegExp(`\\bd[ao] (${simples(a)}${letraDaArea(a, AREAS) && `|area ${letraDaArea(a, AREAS)}`})\\b`).test(s))];
  const deDono = donos.length && /\b(as|os|tudo|o que|tarefas|etapas)\b/.test(s), etapasDitas = etapasDe().map((e) => e.id).filter(nomeado), apontadas = apontados.filter(Boolean).map((x) => x.split('.')[0]);
  const desde = SEGUINTES.test(s) ? atual().etapas.findIndex((id) => etapasDitas.includes(id) || apontadas.includes(id)) : -1, restrito = /\b(etapas|tarefas) d[aeo]s?\b/.test(s);
  const posicoes = (l) => { const r = [], m = re(`(${NUMERO}) (primeir|ultim)[ao]s|(primeir|ultim)[ao]s (${NUMERO})`).exec(s); if (m) { const n = numero(m[2] || m[5]); return (m[3] || m[4]) === 'primeir' ? l.slice(0, n) : l.slice(-n); } ORDEM.forEach((w, i) => { if (new RegExp(`\\b${w}[ao]\\b`).test(s)) r.push(l[i]); }); if (/\bultim[ao]\b/.test(s)) r.push(l.at(-1)); if (/\bpenultim[ao]\b/.test(s)) r.push(l.at(-2)); return r; };
  function filtrado(r, args) {
    const destino = args.etapa && !ehTudo(args.tarefa || '') && etapa(args.etapa), semDestino = destino ? dito.split(' ').filter((w) => !P.palavrasEmComum(w, nomeDe(destino))).join(' ') : dito, origens = etapasDitas.filter((e) => e !== destino && !!semDestino && P.palavrasEmComum(semDestino, nomeDe(e)));
    const novos = [args.status, args.prioridade].filter(Boolean); if (ehEtapa(r) || ehTarefa(r)) { for (const [quando, serve, valores] of FILTROS) if (quando.test(s) && !valores.some((v) => novos.includes(v)) && !serve(r)) return false; if (donos.length && !(tab.etapas[r] || tab.tarefas[r]).responsaveis.some((x) => donos.includes(x)) && !(args.responsaveis_modo === 'tirar')) return false; }
    if (ehTarefa(r) && origens.length) return etapasDitas.includes(etapaDaTarefa(r)?.id) || apontadas.includes(etapaDaTarefa(r)?.id); if (ehEtapa(r) && restrito && noPlural('etapa') && etapasDitas.length) return false; return true;
  }
  /* A conversa inteira autoriza. O que está em jogo agora vale com a fala que não cita outro item; o que ficou para trás precisa de uma palavra que aponte para lá. */
  const alguem = (r) => etapasDitas.some((x) => x !== r) || P.todasTarefas().some((t) => t.id !== r && nomeado(t.id)), dono = (r) => { const q = [...((tab.etapas[r] || tab.tarefas[r])?.responsaveis || []), ...conversa.recentes().flatMap((h) => (h.mudancas || []).filter((m) => m.id === r && m.campo === 'responsaveis').flatMap((m) => [...(m.antes || []), ...(m.depois || [])]))]; return q.some((x) => P.palavrasEmComum(nomes, x)); };
  const daConversa = (r, args) => {
    if (ehEtapa(r) && falaDe('etapa') && !etapasDitas.length && foco.some((t) => etapaDaTarefa(t)?.id === r)) return true; // "a etapa dela", falando de uma tarefa
    if (apontaPara(r, texto, foco)) return true;
    if (!foco.includes(r) && !pilha.includes(r)) return ehTarefa(r) && (tarefasAbertas.has(etapaDaTarefa(r)?.id) || foco.includes(etapaDaTarefa(r)?.id)) && (SELETOR.test(s) || dono(r));
    const irmaos = foco.filter((x) => x[0] === r[0]); if (foco.includes(r)) return !alguem(r) && (irmaos.length === 1 || conjunto || essas || alguns || SELETOR.test(s) || dono(r) || /\bos dois|as duas\b/.test(s)) || ESSA.test(s) || SELETOR.test(s);
    return SELETOR.test(s) || dono(r) || essas || alguns || conjunto && !/\boutr[ao]s\b/.test(s);
  };
  const f = (r, args = {}) => {
    if (/^nova:/.test(r)) return !pergunta; if (nomeado(r)) return true; if (pergunta) return false; if (/^(sei|link):/.test(r)) return conjunto || /\b(processos|links|sei|dois|duas)\b/.test(s) || s.replace(/\D/g, '').length > 2;
    if (daConversa(r, args)) return true; if (ehTarefa(r) && falaDe('tarefa') && etapasDitas.includes(etapaDaTarefa(r)?.id) && etapaDaTarefa(r).tarefas.length === 1) return true; /* "a tarefa da homologação", que só tem uma */ if (continua && lembrados.includes(r)) return true; if (ESSA.test(s) && apontadas.includes(r)) return true; if (/\boutr[ao]\b/.test(s) && lembrados.some((x) => x[0] === r[0] && iniciais(x) === iniciais(r))) return true;
    if (ehEtapa(r) && desde >= 0) return atual().etapas.indexOf(r) >= desde; if (ehEtapa(r) && posicoes(atual().etapas).includes(r)) return true; if (ehEtapa(r) && /\bproxim[ao]\b/.test(s) && r === atual().etapas.find((id) => tab.etapas[id].status === 'Não iniciada')) return true; if (ehTarefa(r) && posicoes(etapaDaTarefa(r)?.tarefas || []).includes(r) && falaDe('tarefa')) return true;
    if (essas && !conjunto && !noPlural('etapa') && !noPlural('tarefa')) return !lembrados.length || lembrados.includes(r) || filtrado(r, args) && deDono; if (criando && !conjunto) return false;
    if (/\boutr[ao]s\b/.test(s) && !/\btod[ao]s?\b/.test(s) && conversa.emCurso() && !pilha.includes(r) && !(lembrados.some((x) => iniciais(x) === iniciais(r)))) return false; // "os outros" são os de que se falava
    const outroTipo = ehEtapa(r) ? falaDe('tarefa') && !falaDe('etapa') : falaDe('etapa') && !falaDe('tarefa') && !etapasDitas.length; if (outroTipo) return false;
    return (conjunto || alguns || !!deDono || noPlural(ehEtapa(r) ? 'etapa' : 'tarefa')) && filtrado(r, args);
  };
  f.excluido = (r) => !!menos && P.palavrasEmComum(soNomes(menos), nomeDe(r)); return f;
}

/** Separa os itens da chamada: `fora` são os que a fala não sustenta; `naoDitos`, os que a pessoa não indicou de jeito nenhum. julgar('etapa_deslocar_datas', {…}, 'sobe tudo', …).fora → ['e2', 'e3', …] */
export function julgar(nome, args, fala, contexto) {
  const l = alvos(nome, args); if (!l.length || !fala) return { todos: l, fora: [], proibidos: [], naoDitos: [], condiz: true };
  /* O nome ou o texto novo não conta como citar outro item: "chama de construção…" não fala da tarefa "Construir…". */
  const novo = P.chave([args.nome, args.titulo, args.comentario, args.status, args.prioridade, args.tipo].filter(Boolean).join(' ')).split(' '), semNovo = (t) => novo[0] && !/_criar$/.test(nome) ? String(t).split(/\s+/).filter((w) => !novo.includes(P.chave(w))).join(' ') || t : t;
  const indicou = indicador(semNovo(fala), { ...contexto, texto: semNovo(contexto.texto ?? fala) }), certo = condiz(nome, args, fala), proibidos = l.filter(indicou.excluido), naoDitos = l.filter((r) => !indicou(r, args)); return { todos: l, fora: l.filter((r) => !certo || naoDitos.includes(r) || proibidos.includes(r)), proibidos, naoDitos, condiz: certo };
}

/* ---- Só o que a fala não deixou de fora ---- */
/** A chamada sem os itens de `fora`. null quando não sobra nenhum. semItens('etapa_deslocar_datas', { etapas: ['todas'], … }, ['e6']) → { etapas: ['e2', 'e3', …], … } */
function semItens(nome, args, fora) {
  const l = alvos(nome, args), fica = l.filter((id) => !fora.includes(id)); if (!fora.length) return args; if (!fica.length) return null;
  if (nome === 'etapa_deslocar_datas') return { ...args, etapas: fica, a_partir_de: undefined }; if (nome === 'tarefa_atualizar') return { ...args, tarefa: undefined, tarefas: fica, ...(ehTudo(args.tarefa || '') && { etapa: undefined }) };
  if (nome === 'projeto_definir_processos_sei') return { ...args, remover: fica.map((r) => r.slice(4)) }; return args;
}
/** Ninguém confirma: faz-se só o que a fala sustenta. "Menos a homologação" tira a homologação; item que a IA juntou sem ninguém dizer sai, se outros foram ditos.
    null, nada se faz: vários itens, e nenhum foi dito; ou uma mudança de um tipo de que ninguém falou ("sobe tudo" virando adiar). */
export function soOsDitos(nome, args, { todos, proibidos, naoDitos, condiz: fala }, { porIA, emConversa }) {
  if (!porIA) return semItens(nome, args, proibidos); const ditos = todos.filter((r) => !naoDitos.includes(r)); if (!emConversa && todos.length && (!fala && (todos.length > 1 || !ditos.length || nome === 'etapa_reordenar') || todos.length > 1 && !ditos.length)) return null; return semItens(nome, args, [...new Set([...proibidos, ...(todos.length > 1 && ditos.length ? naoDitos : [])])]);
}

const CONTINUA = /^(nao|espera|na verdade|quer dizer|errei|opa|ops|alias|digo|ou melhor|e|tambem|era|eram|so)\b/;
/** O que conta como fala: numa correção ou resposta, o pedido anterior ainda vale. "não, duas" depois de "empurra tudo uma semana". */
export function falaInteira(texto, anterior) {
  const continua = !!anterior && (CONTINUA.test(simples(texto)) && !/^\s*é\b/i.test(texto) || /perguntou/.test(anterior.extra || '')); return { fala: continua ? `${anterior.fala || anterior.pedido} . ${texto}` : texto, continua, texto };
}
