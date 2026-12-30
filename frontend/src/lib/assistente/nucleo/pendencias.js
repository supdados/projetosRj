// @ts-nocheck
import { aoSair } from '../ciclo';
/* O que ainda não dá para fazer porque falta um dado obrigatório. Nada nasce pela metade:
   a chamada espera aqui, a tela pergunta tudo o que falta de uma vez, e a resposta completa os itens. */
import { letraDaArea } from './areas.js';
import { AREAS, FIXOS, PESSOAS } from './dados.js';
import { br, valida } from './datas.js';
import { artigoDe, faltando, perguntaDe, simples, palavras } from './mapa.js';
import { serveDeNome } from './frases.js';
import { chave, acharEtapa, acharPessoa, palavrasEmComum } from './procurar.js';
import { endereco, numeroSei } from './regras.js';
import { canonico } from './frase.js';
import { depende, desdiz, gente } from './conversa.js';
import { nomeDito } from './nome-dito.js';
import { diaSeguinte, falaDeData, fimPela, ler, temAlgo } from './respostas.js';
import { quemExiste } from './quem-existe.js';

let itens = []; // { funcao, args } na ordem falada
export const haPendencia = () => itens.length > 0;
export const pendentes = () => itens;
export function esquecer() { const havia = itens.length > 0; itens = []; so = null; return havia; }
/* "Ela começa", sem a data: a pergunta passa a ser só sobre isso, até a resposta entrar. */
let so = null; export const perguntarSo = (campos) => { so = campos; }, soCampo = () => so;

/* ---- Conferência ---- */
const lista = (v) => (Array.isArray(v) ? v : v ? String(v).split(/\s*(?:,|;| e )\s*/) : []).map(String).filter((x) => x.trim());
const vago = (v) => typeof v === 'string' && /^(vazio|null|none|nenhum|n\/a|\?+|desconhecid[oa]|nao informad[oa]|não informad[oa]|a definir)$/i.test(v.trim());
/* A IA às vezes completa "Marcos" sozinha; havendo dois, volta a ser só "Marcos". */
function comoDito(f, ditas) { const [nome, ...resto] = chave(f).split(' '), xaras = PESSOAS.filter((p) => chave(p).split(' ')[0] === nome); return xaras.length > 1 && ditas.includes(nome) && !resto.some((w) => ditas.includes(w)) ? nome.charAt(0).toUpperCase() + nome.slice(1) : f; }
/* A etapa da tarefa tem de ter sido dita ou apontada; a da tarefa anterior não vale por hábito. */
function falouDaEtapa(e, fala, solta) { const l = acharEtapa(e), nome = l[0]?.nome || e; return palavrasEmComum(fala, nome) || /\b(nel[ae]s?|dela|ness[ae]s?|dess[ae]s?|nest[ae]|ness[ae]|aqui|ali|mesm[ao]|ultim[ao]|primeir[ao]|segund[ao]|terceir[ao]|quart[ao]|quint[ao]|sext[ao]|tambem|outr[ao])\b/.test(solta); }
/* A etapa de que se fala, ou a da tarefa de que se fala. */
const emJogo = (e, foco) => { const l = acharEtapa(e); return l.length === 1 && foco.some((id) => id === l[0].id || l[0].tarefas.includes(id)); };
/* Pessoa que não foi dita agora, mas está na conversa ou no que está em jogo. */
const doPapo = (f) => { const g = gente(), l = acharPessoa(f); return l.length !== 1 || g.de.has(l[0]) || chave(l[0]).split(' ').some((w) => w.length > 2 && ` ${g.texto} `.includes(` ${w} `)); };
const algarismos = (t) => canonico(t).split(' ').filter((w) => /^\d+$/.test(w)).join('');
/** foiDito('SEI-430003/000077/2026', 'quatro três zero zero zero três, zero zero zero zero sete sete, dois mil e vinte e seis') → true */
export const foiDito = (numero, fala) => { const n = String(numero).replace(/\D/g, ''); return n.length > 0 && (algarismos(fala).includes(n) || fala.replace(/\D/g, '').includes(n)); };
const semSinais = (t) => simples(falado(t)).replace(/ /g, '');
/** O endereço inteiro, letra por letra, está no que a pessoa disse ou escreveu? Sem "http" e sem a barra do fim. */
export const enderecoDito = (url, fala) => { const u = semSinais(String(url).replace(/^https?:\/\//i, '')); return u.length > 0 && /[.]|\bponto\b/i.test(fala) && semSinais(fala).includes(u); };
/** Tira o que a IA pôs por conta própria: pessoa ou data que não está na fala. */
export function limpar(funcao, args, fala, { foco = [], continua = false } = {}) {
  const a = Object.fromEntries(Object.entries(args || {}).filter(([, v]) => !vago(v))); if (!fala) return a; const ditas = chave(fala).split(' '), solta = simples(fala);
  if (['etapa_criar', 'completar', 'tarefa_criar'].includes(funcao)) {
    if (a.responsaveis !== undefined) { a.responsaveis = lista(a.responsaveis).filter((f) => !vago(f) && (chave(f).split(' ').some((w) => w.length > 2 && ditas.some((d) => d === w || (d.length > 3 && w.startsWith(d.slice(0, 4))))) || (AREAS.some((x) => chave(x) === chave(f) && letraDaArea(x, AREAS)) && /\barea/.test(solta)) || (/\b(mesm[ao]s?|el[ae]s?|del[ae]s?|dois|duas|amb[ao]s|igual|tambem)\b/.test(solta) && doPapo(f)))); if (!a.responsaveis.length) delete a.responsaveis; else a.responsaveis = a.responsaveis.map((f) => comoDito(f, ditas)); }
    if (!falaDeData(fala)) for (const k of ['inicio', 'fim', 'duracao']) delete a[k];
  }
  /* O nome também: etapa ou tarefa só nasce com o nome que a pessoa disse. O assunto da conversa não vira nome; sem nome, a tela pergunta. */
  if (['etapa_criar', 'completar', 'tarefa_criar'].includes(funcao)) { const dito = (n) => nomeDito(n, fala, { funcao, continua, foco, esperando: itens.map(nomeDoItem) }); if (a.nome && !dito(a.nome)) delete a.nome; if (a.titulos) { a.titulos = lista(a.titulos).filter(dito); if (!a.titulos.length) delete a.titulos; } }
  if (a.em_sequencia && !/\b(depois|sequencia|seguid\w*|apos|encadead\w*|emendad\w*|entao|outr[ao])\b/.test(solta)) delete a.em_sequencia; // cada uma no seu tempo, se ninguém falou em ordem
  /* "em fevereiro" às vezes vem com fim no dia 30: vale o último dia que existe */
  for (const k of ['inicio', 'fim']) if (a[k] !== undefined && !valida(a[k])) { const m = /^(\d{4}-\d{2})-(29|30|31)$/.exec(a[k]), certo = m && [30, 29, 28].map((d) => `${m[1]}-${d}`).find(valida); if (certo) a[k] = certo; else delete a[k]; }
  if (funcao === 'tarefa_criar' && a.etapa && !falouDaEtapa(a.etapa, fala, solta) && !(emJogo(a.etapa, foco) && (/\b(?:ai|la|ali|aqui)\b/.test(solta) || depende(fala) || /^e\b|\bmais\b/.test(solta)))) delete a.etapa; // a etapa da tarefa anterior não vale por hábito
  /* "dia 30 de abril", sem dizer que começa ou termina: é um dia só */
  if (funcao === 'etapa_criar' && !a.inicio !== !a.fim && !a.duracao && /\bdia\b/.test(solta) && !/\b(ate|termin\w*|acab\w*|fim|comec\w*|inici\w*|partir|desde|dur\w*|dias|semanas?|mes|meses)\b/.test(solta)) a.inicio = a.fim = a.inicio || a.fim;
  if (a.responsaveis_modo === 'acrescentar' && !/\b(tambem|junto|juntos|junta|mais|ajud\w*|acrescent\w*|adicion\w*|inclu\w*|soma|alem|dupla|companhia|apoi\w*|entra|divid\w*|dois|duas|amb[ao]s|os dois|refor\w*)\b|\bcom (?:el[ae]s?|quem)\b/.test(solta)) delete a.responsaveis_modo; // sem palavra de somar, é trocar
  /* Processo: só entra o número cujos algarismos a pessoa disse, todos e nessa ordem. O que a IA completou sai, e a tela pergunta. */
  /* E só o que fecha no formato: falando, um zero a menos é comum, e a IA põe as barras num número incompleto. Escrito com barras, vale como foi escrito. */
  if (a.adicionar) { const ditos = lista(a.adicionar).filter((n) => foiDito(n, fala)), fecham = ditos.filter((n) => String(n).replace(/\D/g, '').length === 16 || (String(n).includes('/') && fala.includes(String(n).replace(/^\s*sei\s*[-:]?\s*/i, '')))); if (fecham.length < ditos.length) a.nao_fechou = true; a.adicionar = fecham; if (!fecham.length) delete a.adicionar; } if (a.numero && !foiDito(a.numero, fala)) delete a.numero;
  const ditado = /[\w-]+(?:\s+(?:ponto|barra)\s+[\w-]+)+/i.exec(fala); if (a.url && ditado && /ponto/i.test(ditado[0])) a.url = falado(ditado[0]); // letra por letra, sem a IA corrigir o endereço
  if (a.url && !enderecoDito(a.url, fala)) delete a.url; // endereço que a pessoa não disse
  return a;
}
/* Datas que se deduzem: início + duração, e "uma depois da outra". */
function deduzir(l, anterior = null) {
  for (const { args: a } of l.filter((i) => i.funcao === 'etapa_criar')) {
    if (a.em_sequencia && anterior && !(a.inicio && anterior.fim && a.inicio > anterior.fim)) { if (anterior.fim) a.inicio = diaSeguinte(anterior.fim); else delete a.inicio; if (a.duracao > 0 || (a.fim && a.inicio && a.fim < a.inicio)) delete a.fim; }
    if (a.inicio && !a.fim && a.duracao > 0) a.fim = fimPela(a.inicio, a.duracao, a.unidade); anterior = a;
  }
}
/** Pessoa com xará ou que não existe conta como resposta que falta. */
function pessoasEmDuvida(x) { return x.funcao === 'etapa_criar' ? lista(x.args.responsaveis).map((f) => ({ f, l: acharPessoa(f) })).filter((p) => p.l.length !== 1) : []; }
export function falta(x) { const f = faltando(x.funcao, x.args); if (!f.includes('responsaveis') && pessoasEmDuvida(x).length) f.push('responsaveis'); return f; }
const NAO_FECHOU = 'O número do processo não fechou. Digite ou cole, como 430001/000120/2026.';
/** O dado que se escreve melhor do que se fala: o balão abre o campo, com esta dica. */
export const paraEscrever = () => { const l = itens.filter((x) => falta(x).length); if (l.length === 1 && l[0].funcao === 'projeto_definir_links' && String(falta(l[0])) === 'url') return 'portal.exemplo.com'; return l.length === 1 && l[0].funcao === 'projeto_definir_processos_sei' ? '430001/000120/2026' : ''; };
/** Guarda se faltar algo; devolve true se guardou. `anterior`: última etapa criada neste pedido. */
export function guardarSeFalta(funcao, args, { anterior, junto = false, pergunta, de }) {
  const { nao_fechou, ...resto } = args; if (nao_fechou && !resto.adicionar) { args = resto; pergunta = NAO_FECHOU; }
  const x = { funcao, args, pergunta, de }; deduzir([x], itens.filter((i) => i.funcao === 'etapa_criar').at(-1)?.args || anterior || null);
  const depende = args.etapa && funcao.startsWith('tarefa_') && !acharEtapa(args.etapa).length && itens.some((i) => i.funcao === 'etapa_criar' && i.args.nome && chave(i.args.nome).includes(chave(args.etapa)));
  if (funcao === 'tarefa_criar' && !lista(args.titulos).length) itens = itens.filter((i) => i.funcao !== funcao || lista(i.args.titulos).length); /* pediu de novo a tarefa que ainda não tem nome: é a mesma */
  if (!junto && !depende && !falta(x).length) return false; if (funcao === 'projeto_definir_links') itens = itens.filter((i) => i.funcao !== funcao); /* "coloca um link ali", de novo: é o mesmo, e não outro */ itens.push(x); return true;
}
/** Outro pedido criou o que esta pergunta esperava: ela acaba. Vale para o mesmo nome, ou para a que ainda não tinha nome. */
export function nasceu(funcao, args, de) { const nome = (a) => chave(String(a.nome || a.titulo || lista(a.titulos)[0] || '')); itens = itens.filter((i) => i.funcao !== funcao || i.de === de || !falta(i).length || nome(i.args) && nome(i.args) !== nome(args)); }
/** Espera um dado que disputa a vez com o item de que se fala. A tarefa ainda sem nome só espera um texto (resposta-livre.js), e o link, o endereço. */
export const disputaAVez = () => itens.some((i) => i.funcao !== 'projeto_definir_links' && (i.funcao !== 'tarefa_criar' || lista(i.args.titulos).length));
/** A conversa seguiu para outra mudança: a tarefa que nem nome tinha não fica perguntando. */
export function largarVazias() { itens = itens.filter((i) => i.funcao !== 'tarefa_criar' || lista(i.args.titulos).length); }
/** Tudo o que falta veio de um pedido só? Com dois rascunhos abertos, "com a Carla" não diz de qual. */
export const mesmoPedido = () => new Set(itens.filter((x) => falta(x).length).map((x) => x.de)).size === 1;
/** Vários rascunhos, de pedidos diferentes, e a fala não diz qual nem "todas": a resposta é do que se perguntou por último. */
export function soDoUltimo(quais, fala) { const l = quais || itens.filter((x) => falta(x).length), s = simples(fala); if (l.length < 2 || new Set(l.map((x) => x.de)).size === 1 || /\b(?:tod[ao]s|duas|dois|tres|amb[ao]s|cada|tudo)\b/.test(s)) return quais; const ditos = l.filter((x) => palavrasEmComum(s, nomeDoItem(x))); return ditos.length ? ditos : l.filter((x) => x.de === l.at(-1).de); }
/** O que já está pronto para fazer. Com projeto novo no meio, só quando tudo estiver completo. */
export function prontos() {
  deduzir(itens); const novo = itens.some((x) => x.funcao === 'projeto_criar'), falhos = itens.filter((x) => falta(x).length); if (falhos.length && (novo || falhos.length === itens.length)) return [];
  const presos = new Set(falhos.map((x) => x.args.nome).filter(Boolean)), espera = (x) => falhos.includes(x) || (x.funcao.startsWith('tarefa_') && !acharEtapa(x.args.etapa || '').length && [...presos].some((n) => chave(n).includes(chave(x.args.etapa || '')))), l = itens.filter((x) => !espera(x)); itens = itens.filter(espera); return l;
}

/* ---- A pergunta ---- */
const junta = (l) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`, maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const ORDEM = ['nome', 'titulo', 'titulos', 'responsaveis', 'inicio', 'fim'], nomeDoItem = (x) => maiuscula(String(x.args.nome || x.args.titulo || lista(x.args.titulos).join(', ') || '').trim());
function oQueFalta(x, muitos) {
  const f = (so && x.funcao === 'etapa_criar' ? [...so] : falta(x)).sort((a, b) => ORDEM.indexOf(a) - ORDEM.indexOf(b)), partes = [], xaras = pessoasEmDuvida(x).find((p) => p.l.length > 1);
  for (const k of f) { if (k === 'fim' && f.includes('inicio')) continue; partes.push(k === 'responsaveis' && xaras && !muitos ? `é ${xaras.l.join(' ou ')}` : k === 'inicio' && f.includes('fim') ? perguntaDe(x.funcao, 'datas', muitos) || 'quais as datas' : perguntaDe(x.funcao, k, muitos)); }
  return junta(partes);
}
/* O que já se sabe de um item só: "Treinamento, com Carla Dias". */
function sabido(x) {
  const a = x.args, p = []; if (x.funcao !== 'etapa_criar') return ''; const quem = lista(a.responsaveis).map((f) => acharPessoa(f)).filter((l) => l.length === 1).map((l) => l[0]); if (quem.length) p.push(`com ${junta(quem)}`);
  if (a.inicio && a.fim) p.push(a.inicio === a.fim ? `em ${br(a.inicio)}` : `de ${br(a.inicio)} a ${br(a.fim)}`); else if (a.inicio) p.push(`a partir de ${br(a.inicio)}`); else if (a.fim) p.push(`até ${br(a.fim)}`); else if (a.duracao) p.push(`${a.duracao} ${a.duracao === 1 ? { dias: 'dia', semanas: 'semana', meses: 'mês' }[a.unidade || 'dias'] : a.unidade || 'dias'}`); return p.length ? ', ' + p.join(', ') : '';
}
/** curta: para o balão, quando as linhas de rascunho já mostram o que falta em cada uma. */
export function pergunta({ curta = false } = {}) {
  const falhos = itens.filter((x) => falta(x).length), projeto = itens.find((x) => x.funcao === 'projeto_criar'), grupos = new Map(); falhos.forEach((x) => { const k = x.funcao + falta(x) + pessoasEmDuvida(x).map((p) => p.f); grupos.set(k, [...(grupos.get(k) || []), x]); });
  const estranhas = so && !so.includes('responsaveis') ? [] : [...new Set(falhos.flatMap((x) => pessoasEmDuvida(x).filter((p) => !p.l.length).map((p) => p.f)))], frases = [...grupos.values()].map((l) => {
    if (l.length === 1 && l[0].pergunta) return l[0].pergunta; if (l.length === 1 && l[0].funcao === 'projeto_definir_links' && l[0].args.nome && String(falta(l[0])) === 'url') return `Qual é o endereço do link ${l[0].args.nome}?`; const muitos = l.length > 1, nomes = l.map(nomeDoItem), sujeito = muitos ? nomes.every(Boolean) && l.length <= 4 ? junta(nomes) : `${l.length} ${l[0].funcao === 'etapa_criar' ? 'etapas' : 'itens'}` : (nomes[0] || artigoDe(l[0].funcao)) + sabido(l[0]), q = oQueFalta(l[0], muitos);
    return /[?]$/.test(q) ? q : sujeito ? `${sujeito}: ${q}?` : `${maiuscula(q)}?`;
  });
  if (curta && grupos.size > 1 && falhos.every((x) => x.funcao === 'etapa_criar')) { const nomes = falhos.map(nomeDoItem); frases.splice(0, frases.length, `Faltam dados em ${nomes.every(Boolean) && nomes.length <= 4 ? junta(nomes) : `${nomes.length} etapas`}.`); }
  return [estranhas.length ? `Não encontrei ${estranhas.map((f) => `“${f}”`).join(' nem ')} entre as pessoas e áreas.` : '', projeto && nomeDoItem(projeto) && falhos.length ? `Projeto ${nomeDoItem(projeto)}.` : '', ...frases].filter(Boolean).join(' ');
}
/** O link fixo que espera o endereço, para a seta ir até o campo dele. */
export const linkQueEspera = () => { const x = itens.find((i) => i.funcao === 'projeto_definir_links' && falta(i).length), k = x && Object.keys(FIXOS).find((f) => chave(FIXOS[f]) === chave(x.args.nome || '')); return k ? `link:${k}` : null; };
/** O que aparece como linha de rascunho na tela: cada etapa que espera, com o que já se entendeu. */
export const rascunhos = () => itens.filter((x) => x.funcao === 'etapa_criar').map((x) => {
  const duvidas = pessoasEmDuvida(x), a = x.args; return { item: x, nome: nomeDoItem(x), comentario: a.comentario || '', falta: falta(x), quem: lista(a.responsaveis).map((f) => acharPessoa(f)).filter((l) => l.length === 1).map((l) => l[0]), xara: duvidas.find((p) => p.l.length > 1), inicio: a.inicio || '', fim: a.fim || '' };
});
/** Nome do projeto novo que espera; '' se ainda não tem nome; null se não há. */
export const projetoNovo = () => { const x = itens.find((i) => i.funcao === 'projeto_criar'); return x ? nomeDoItem(x) : null; };
/** O que dá para responder com clique no balão: os xarás, ou a etapa da tarefa. O resto se responde na linha. */
export function clicaveis() {
  const falhos = itens.filter((x) => falta(x).length), f = new Set(falhos.flatMap(falta)), xaras = falhos.flatMap(pessoasEmDuvida).find((p) => p.l.length > 1);
  const estranha = xaras || so && !so.includes('responsaveis') ? null : falhos.map((x) => ({ x, p: pessoasEmDuvida(x).find((p) => !p.l.length) })).find((y) => y.p) || null; // não existe: mostra quem existe, e a escolha entra só no lugar dela
  return { xaras: xaras ? xaras.l : [], etapas: f.has('etapa'), gente: estranha ? quemExiste(estranha.p.f) : [], no_lugar_de: estranha?.p.f, donos: estranha ? falhos.filter((x) => pessoasEmDuvida(x).some((p) => p.f === estranha.p.f)) : [] };
}
/** Texto para a IA, quando a resposta não foi entendida aqui. */
export const paraIA = () => `Você perguntou: ${JSON.stringify(pergunta())}\nEsperando dados: ${itens.map((x) => `${artigoDe(x.funcao) || x.funcao} ${JSON.stringify(nomeDoItem(x))}${sabido(x)}${falta(x).length ? ` (falta ${falta(x).join(', ')})` : ''}`).join('; ')}`;

/* ---- A resposta ---- */
/** Põe a resposta nos itens. Devolve se algo entrou. */
export function aplicar(r, quais) {
  const alvos = (quais || itens.filter((x) => falta(x).length)); let entrou = false; const por = (x, k, v) => { if (v === undefined || v === null || v === '') return; x.args[k] = v; entrou = true; };
  const etapas = alvos.filter((x) => x.funcao === 'etapa_criar'); if (r.em_sequencia) etapas.forEach((x, i) => { if (i) { por(x, 'em_sequencia', true); delete x.args.inicio; delete x.args.fim; } });
  alvos.forEach((x) => {
    if (r.responsaveis?.length) {
      const velhos = pessoasEmDuvida(x), novos = r.responsaveis.map((f) => { const l = acharPessoa(f); return l.length === 1 ? l[0] : f; }), sem = velhos.filter((v) => !v.l.length), troca = r.no_lugar_de ? sem.find((v) => v.f === r.no_lugar_de) : sem.length === 1 && novos.length === 1 && lista(x.args.responsaveis).length > 1 && sem[0], xara = velhos.find((v) => v.l.length > 1 && v.l.some((n) => novos.includes(n)));
      por(x, 'responsaveis', xara ? lista(x.args.responsaveis).map((f) => f === xara.f ? novos.find((n) => xara.l.includes(n)) : f) : troca ? [...new Set(lista(x.args.responsaveis).map((f) => f === troca.f ? novos[0] : f))] : novos); // "a Ana e o Júnior", e depois "o Bruno": a Ana fica
    }
    if (x.funcao === 'etapa_criar') {
      const i = etapas.indexOf(x), f = falta(x); for (const k of ['duracao', 'unidade', 'comentario']) por(x, k, r[k]); if (!(r.em_sequencia && i)) por(x, 'inicio', r.inicio); if (!(r.em_sequencia && etapas.length > 1)) por(x, 'fim', r.fim);
      if (r.solta) por(x, so?.length === 1 && /^(?:inicio|fim)$/.test(so[0]) ? so[0] : f.includes('fim') && !f.includes('inicio') ? 'fim' : 'inicio', r.solta); if (r.duracao && r.inicio && !r.fim) delete x.args.fim;
      if (x.args.inicio && x.args.fim && x.args.fim < x.args.inicio) delete x.args.fim;
    }
    if (alvos.length === 1) { por(x, x.funcao === 'projeto_criar' || x.funcao === 'tarefa_criar' ? x.funcao === 'tarefa_criar' ? 'titulos' : 'titulo' : 'nome', r.nome && (x.funcao === 'tarefa_criar' ? [maiuscula(r.nome)] : maiuscula(r.nome))); if (x.funcao === 'projeto_definir_processos_sei' && r.numero) por(x, 'adicionar', [r.numero]); }
    if (x.funcao === 'projeto_definir_links') por(x, 'url', r.url); if (x.funcao === 'tarefa_criar') por(x, 'etapa', r.etapa); if (r.outro) for (const [k, v] of Object.entries(r.outro)) por(x, k, k === 'quantidade' && x.args.sentido < 0 ? -Math.abs(v) : v); // "antecipa mais um pouco" · "dois dias"
  });
  if (entrou) so = null; deduzir(itens); return entrou;
}
/** Por que esta resposta não é do que está aberto: fala de uma lista, ou de um dado que já foi preenchido. null quando cabe. */
export function naoCabe(r, quais, fala) {
  const s = simples(fala), alvos = quais || itens.filter((x) => falta(x).length), dados = Object.entries(r).filter(([k, v]) => ['nome', 'responsaveis', 'inicio', 'fim', 'duracao', 'comentario', 'etapa'].includes(k) && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)); if (!alvos.length || !dados.length) return 'A fala não traz o que falta ali. É outro pedido: use a função dele, com o item da CONVERSA.';
  const nome = (x) => `“${nomeDoItem(x) || artigoDe(x.funcao)}”`, vazio = (x, k) => { const v = x.args[k]; return v === undefined || v === '' || (Array.isArray(v) && !v.length) || falta(x).includes(k); }, serve = dados.some(([k]) => k !== 'comentario' && alvos.some((x) => vazio(x, k))), cita = alvos.some((x) => palavrasEmComum(s, nomeDoItem(x)));
  return serve || cita || desdiz(fala) ? null : `${nome(alvos[0])} já tem esse dado e continua esperando o resto. A fala é de outro item da CONVERSA: use a função dele.`;
}
/** Itens citados pela IA em `completar`. */
export function citados(nomes) {
  const l = lista(nomes).filter((n) => !/^(tod[ao]s?|tudo|amb[ao]s)$/i.test(n.trim())); if (!l.length) return null;
  const r = itens.filter((x) => l.some((n) => { const a = chave(n), b = chave(nomeDoItem(x)); return b && (b.includes(a) || a.includes(b)); })); return r.length ? r : null;
}
const falado = (t) => t.replace(/\s+ponto\s+/gi, '.').replace(/\s+barra\s+/gi, '/').replace(/\s+(traço|hífen|hifen)\s+/gi, '-').replace(/^\s*(é|eh|o endereço é|o link é)\s+/i, '').trim();
export const RODEIO = /^\s*(é|eh|(?:ele |ela )?(?:se )?chama|o nome (?:é|dele é|dela é)|vai ser|pode ser|a tarefa é|bota|coloca|põe|na|no|em|pra|para)\s+(?:a |o )?(?:etapa (?:de |do |da )?)?/i;
/** Só faltam gente e datas, e a fala é inteira disso? Não muda nada: é para a voz não gastar uma ida à IA enquanto a pessoa termina. */
export function cabeAqui(texto) { const f = itens.flatMap(falta); if (!f.some((k) => ['responsaveis', 'inicio', 'fim'].includes(k)) || f.some((k) => ['nome', 'titulo'].includes(k))) return false; const r = ler(texto); return temAlgo(r) && !r.sobra.length; }
/** Tenta entender a resposta aqui mesmo. Devolve true se entendeu tudo. */
export function responderAqui(texto) {
  const falhos = itens.filter((x) => falta(x).length); if (!falhos.length) return false; const f = [...new Set(falhos.flatMap(falta))], ws = simples(texto).split(' '), ordem = palavras.verbos.has(ws[0]) && !/^(bota|coloca|poe)$/.test(ws[0]);
  if (f.some((k) => ['responsaveis', 'inicio', 'fim'].includes(k)) && !f.some((k) => ['nome', 'titulo'].includes(k))) { const r = ler(texto); if (temAlgo(r) && !r.sobra.length) return aplicar(r, falhos); return false; }
  if (f.length !== 1 || falhos.length !== 1 || ordem) return false; const x = falhos[0], k = f[0], limpo = texto.replace(RODEIO, '').replace(/[.!]+$/, '').trim(); if (!limpo) return false;
  try {
    if (k === 'url') return aplicar({ url: endereco(falado(texto)) }, falhos); if (k === 'adicionar') { const d = algarismos(texto); if (d.length !== 16 && d.length > 3 && !texto.includes('/')) { x.pergunta = NAO_FECHOU; return true; } return aplicar({ outro: { adicionar: [numeroSei(d.length === 16 ? d : texto)] } }, falhos); }
    if (k === 'etapa') { const l = acharEtapa(limpo); return l.length === 1 && aplicar({ etapa: l[0].id }, falhos); }
    if (['titulo', 'titulos'].includes(k) && !serveDeNome(limpo)) return false; if (k === 'titulo') return ws.length <= 10 && aplicar({ outro: { titulo: maiuscula(limpo) } }, falhos); if (k === 'titulos') return ws.length <= 12 && aplicar({ outro: { titulos: [maiuscula(limpo)] } }, falhos);
    if (k === 'texto') return aplicar({ outro: { texto: maiuscula(limpo) } }, falhos);
    if (['etapas', 'tarefas', 'documentos', 'documento', 'tarefa'].includes(k) && ws.length <= 6) return aplicar({ outro: { [k]: /s$/.test(k) ? [limpo] : limpo } }, falhos);
  } catch { /* não era isso: a IA tenta */ }
  return false;
}

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { itens = []; so = null; });
