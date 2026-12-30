// @ts-nocheck
/* O que se entende e se faz sem ir à IA e sem perguntar, quando a fala é clara mas não tem a forma de uma ordem:
   "a etapa X você pode apagar", "ela já foi iniciada", "a homologação" sozinha, "essa etapa, desculpa", "coloca um link ali".
   Mesma forma de lerVerbo (verbo.js): { acao, funcao, args, completo }, ou { dizer, itens } quando não há o que fazer. */
import { FIXOS } from './dados.js';
import { atual, documentosDe, etapaDaTarefa, etapasDe, tab } from './loja.js';
import { acaoDe, palavras, simples } from './mapa.js';
import { chave, todasTarefas } from './procurar.js';
import { VERBO } from './frase.js';
import { tarefasAbertas } from './tela.js';
import { lugarDecide } from './onde.js';
import { palavrasDitas } from './lugar.js';

const pronto = (id, args, mais = {}) => ({ acao: acaoDe(id), funcao: acaoDe(id).funcao, args, completo: false, ...mais });
const nomeDe = (id) => tab.etapas[id]?.nome || tab.tarefas[id]?.titulo || tab.documentos[id]?.nome || '';
const TIPO = { etapa: 'e', fase: 'e', tarefa: 't', atividade: 't', documento: 'd', arquivo: 'd' }, ELA = new Set('ela ele essa esse esta este isso isto aquela aquele dela dele'.split(' ')), CALCO = new Set('ali la aqui ai em la agora mesmo tambem viu ta chamada do que'.split(' '));

/* ---- De quem se fala ---- */
/** O item que estas palavras dizem: o nome, "essa etapa", "ela", ou nada (vale o assunto). Entre vários, decide a prioridade; empate devolve null. caro: concluir não se decide só por estar à vista.
    doQue('a etapa testes com usuários', { foco }) → 'e5' · doQue('essa etapa', { foco: ['t7'] }) → 'e6' */
export function doQue(texto, { apontado = null, foco = [], caro = false } = {}) {
  const ws = simples(texto).split(' ').filter((w) => w && !palavras.neutras.has(w) && !palavras.hesitacao.has(w) && !CALCO.has(w)), tipo = TIPO[ws.find((w) => TIPO[w])], nome = ws.filter((w) => !TIPO[w] && !ELA.has(w)).join(' ');
  const um = (l) => { l = [...new Set(l)]; if (l.length < 2) return l[0] || null; return lugarDecide(l, { fala: texto, caro }); };
  if (nome) { const l = [...etapasDe(), ...todasTarefas(), ...documentosDe()].map((x) => x.id).filter((id) => (!tipo || id[0] === tipo) && diz(nome, nomeDe(id))), so = l.filter((id) => id[0] === 'e'); return um(!tipo && so.length === 1 ? so : l); }
  const l = apontado ? [apontado] : foco; if (!tipo) return um(l); if (tipo === 'e') return um(l.map((id) => id[0] === 't' ? etapaDaTarefa(id)?.id : id).filter((id) => id?.[0] === 'e'));
  return um(l.flatMap((id) => id[0] === 'e' && tipo === 't' && tab.etapas[id].tarefas.length === 1 ? tab.etapas[id].tarefas : [id]).filter((id) => id[0] === tipo));
}
/* Todas as palavras ditas, inteiras, estão no nome. "Interessante" não é "internos". */
const lisas = (t) => chave(t.replace(/\.\w+$/, '')).split(' ').filter((w) => w.length > 2 && !['com', 'dos', 'das', 'para'].includes(w)).map((w) => w.replace(/s$/, ''));
const diz = (dito, nome) => { const n = new Set(lisas(nome)), d = lisas(dito); return d.length > 0 && d.every((w) => n.has(w)); };

/* ---- A ordem no fim da frase ---- */
/* Sem "você", só verbos que ninguém diz do próprio item: "a homologação pode começar dia 15" não é ordem de começar. */
const LEVA = '(?:apag|exclu|delet|remov|tir|conclu|finaliz|encerr|fech|abr|adi|antecip|empurr|renome|suspend|reabr|recolh|escond|mostr)\\p{L}*', PODE = '(?:pode|podia|poderia|consegue|d[áa] pra|tem como)';
const NO_FIM = [new RegExp(`^(.+?),?\\s+(?:voc[êe]|vc|c[êe])\\s+(?:j[áa] )?${PODE}\\s+(?:ir )?(${VERBO})\\b(.*)$`, 'iu'), new RegExp(`^(.+?),?\\s+(?:j[áa] )?${PODE}\\s+(${LEVA})(?![\\p{L}])(.*)$`, 'iu')], POE = /^(?:bot|coloc|coloq|p[oõ]e|adicion|acrescent|cri|inclu|escrev|anot|comec|inici|termin|vai|volt|desc|sob|rol|busc|procur)/i;
/** 'a etapa testes com usuários você pode apagar' → 'apagar a etapa testes com usuários'. Fala que não é destas volta como veio. */
export function naOrdem(texto) {
  const t = String(texto).trim(); if (t.includes('?')) return texto;
  for (const r of NO_FIM) { const m = r.exec(t); if (!m || POE.test(m[2]) || /\b(?:se|quando|que|nao|acho|disse|falou)\b/.test(simples(m[1])) || m[1].split(/\s+/).length > 10) continue;
    const s = simples(m[1]), pron = s.split(' ').some((w) => ELA.has(w)) && s.split(' ').length <= 4; if (pron || [...etapasDe(), ...todasTarefas(), ...documentosDe()].some((x) => palavrasDitas(m[1], nomeDe(x.id)) && diz(semMiolo(m[1]), nomeDe(x.id)))) return `${m[2]} ${m[1].replace(/^(?:(?:e|ent[ãa]o|ah|a[íi]|olha|bom|agora)[ ,]+)+(?=\S)/iu, '')}${m[3]}`; }
  return texto;
}
const semMiolo = (t) => simples(t).split(' ').filter((w) => !TIPO[w] && !ELA.has(w) && !palavras.neutras.has(w) && !palavras.hesitacao.has(w) && !CALCO.has(w)).join(' ');

/* ---- "Ela já foi iniciada" ---- */
const FEITA = '(?:concluid|finalizad|terminad|encerrad|feit|pront|resolvid|completad)[ao]s?|entregues?', NOTICIA = new RegExp(`^(?:(?:ah|e|ai|entao|olha|ih|mas|ue|nossa|agora|bom) )*(.*?) ?(?:voce pode )?\\b(?:(ja) )?(?:(?:foi|foram|ficou|ficaram|(esta|estao|ta|tao)) (?:(ja) )?(?:(${FEITA})|(iniciad[ao]s?|comecad[ao]s?|em andamento))|(terminou|terminaram|acabou|acabaram)|(comecou|comecaram|iniciou|iniciaram))(?: (?:ja|viu|ai|mesmo|faz tempo|hoje|ontem))*$`);
/** Conta que algo começou ou acabou: é pedido para mudar o status. "Ela tá pronta", "acabou", sem o "já", quem lê é a IA. */
function noticia(texto, ctx) {
  const m = NOTICIA.exec(simples(texto)); if (!m) return null; const [, quem, ja1, esta, ja2, feita, , acabou, comecou] = m, ja = ja1 || ja2; if (!ja && (esta || acabou || comecou) || /\b(?:nao|nem|quem|quando|se)\b/.test(quem) || !quem && (acabou || comecou)) return null;
  const fim = !!(feita || acabou), id = doQue(quem, { ...ctx, caro: fim }); if (!id || id[0] === 'd') return null;
  return id[0] === 'e' ? pronto(fim ? 'etapa.concluir' : 'etapa.status', { etapa: id, status: fim ? 'Concluída' : 'Iniciada' }) : pronto('tarefa.status', { tarefa: id, status: fim ? 'Finalizada' : 'Em andamento' });
}

/* ---- "Apaga ela" ---- */
const APAGA_ELA = /^(?:(?:isso|entao|pode|ok|ta|bom|e|ai|sim) )*(?:apaga|apagar|exclui|excluir|deleta|deletar|remove|remover) (ela|ele|(?:ess[ae]|est[ae]|a|o) (?:etapa|fase|tarefa|documento|arquivo))(?: (?:ai|por favor|pra mim|entao|mesmo))*$/;
function apagaEla(texto, ctx) { const m = APAGA_ELA.exec(simples(texto)), id = m && doQue(m[1], ctx), q = id && { e: ['etapa', 'etapas'], t: ['tarefa', 'tarefas'], d: ['documento', 'documentos'] }[id[0]]; return q ? pronto(`${q[0]}.excluir`, { [q[1]]: [id] }) : null; }

/* ---- "Abre a tarefa dela" ---- */
const TAREFA_DELA = /^(?:(?:e|ai|agora|pode|entao) )*(?:abre|abrir|mostra|mostrar|ve|ver) (a tarefa|as tarefas) (?:d[aeo]s? )?(.+)$/;
/** Uma tarefa só: vai até ela, que passa a ser o assunto. Mais de uma: abre a lista. */
function tarefaDela(texto, ctx) { const m = TAREFA_DELA.exec(simples(texto)), id = m && doQue(m[2].replace(/^(?:dela|dele)\b.*$/, 'essa etapa'), ctx); if (id?.[0] !== 'e' || !tab.etapas[id].tarefas.length) return null; const l = tab.etapas[id].tarefas; return m[1] === 'a tarefa' && l.length === 1 ? pronto('ir.item', { alvo: l[0] }) : pronto('tarefas.mostrar', { etapas: [id], mostrar: true }); }

/* ---- O nome sozinho ---- */
/** "Teste com usuários", "a etapa": leva a seta até lá, e é dele que se passa a falar. */
function soNome(texto, ctx) { const s = simples(texto); if (s.split(' ').length > 7 || /^(?:(?:e|ah|ai) )*(?:n[ao]s?|em|d[aeo]s?|pr[ao]s?|para|com) |\b(?:tambem|outr[ao]s?|idem|mesm[ao]|nao|menos|so|proxim[ao]|anterior|ainda)\b/.test(s)) return null; const resto = semMiolo(texto), tipo = s.split(' ').some((w) => TIPO[w]); if (!resto && !tipo) return null; const id = doQue(texto, ctx); return id ? pronto('ir.item', { alvo: id }, { soNome: true }) : null; }

/* ---- Links ---- */
const POE_LINK = /\b(?:coloc|coloq|bot|poe|ponh|adicion|acrescent|inclu|cri|mud|troc|alter|edit|atualiz|preench)\w*/, TEM_ENDERECO = /https?:|\w\.\w|\bponto\b|\bbarra\b/i;
/** "Ali em produto você coloca um link novo", "muda o link do produto", sem o endereço: só falta ele. ultimoLink: de que link se falava, para "ali". */
function link(texto, { ultimoLink }) {
  const s = simples(texto); if (!/\blinks?\b/.test(s) || !POE_LINK.test(s) || TEM_ENDERECO.test(texto) || /\?|\b(?:nao|chamad[ao]|tir\w+|apag\w+|exclu\w+)\b/.test(s) || s.split(' ').length > 12) return null;
  const nomes = [...Object.values(FIXOS), ...atual().personalizados.map((l) => l.nome)], dito = nomes.find((n) => diz(n, s) || s.replace(/ /g, '').includes(simples(n))) || (/\b(?:ali|la|ai|aqui|nel[ae]|ness[ae]|esse)\b/.test(s) && ultimoLink); return dito ? pronto('link.definir', { nome: dito }) : null;
}

/** As leituras deste arquivo, depois das de verbo.js. livre: nada espera resposta; é quando um nome solto não é a resposta de uma pergunta. */
export function lerDireto(texto, ctx) { if (texto.includes('?')) return null; const l = link(texto, ctx); if (l || !ctx.livre) return l; return noticia(texto, ctx) || apagaEla(texto, ctx) || tarefaDela(texto, ctx) || soNome(texto, ctx); }

/* ---- "Essa etapa, desculpa" ---- */
const ENGANO = /\b(?:desculpa|desculpe|perdao|foi mal|me enganei|errei|(?:quis|quero|queria) dizer|digo|alias)\b/g, IRMA = { etapa_atualizar: 'tarefa_atualizar', etapa_excluir: 'tarefa_excluir', tarefa_atualizar: 'etapa_atualizar', tarefa_excluir: 'etapa_excluir' };
const STATUS = { 'Concluída': 'Finalizada', Iniciada: 'Em andamento', Finalizada: 'Concluída', 'Em andamento': 'Iniciada', 'Não iniciada': 'Não iniciada' }, CAMPO = { nome: 'titulo', titulo: 'nome', responsaveis: 'responsaveis', responsaveis_modo: 'responsaveis_modo' };
/** A pessoa trocou o item da ordem que acabou de dar: a mesma ordem, no item certo. ordem: { nome, args } da anterior.
    correcao('essa etapa, desculpa', { nome: 'tarefa_excluir', args: { tarefas: ['t7'] } }, { foco: ['t7'] }) → { nome: 'etapa_excluir', args: { etapas: ['e6'] } } */
export function correcao(texto, ordem, ctx) {
  const s = simples(texto); if (!ordem || s.split(' ').length > 9 || s.search(ENGANO) < 0) return null; const quem = s.replace(ENGANO, ' ').replace(/\b(?:nao|era|foi|na verdade|opa|ops|ih|ah|e|eh)\b/g, ' ').trim(), id = quem && doQue(quem, ctx); if (!id || id[0] === 'd') return null;
  const { nome, args } = ordem, tipo = id[0] === 'e' ? 'etapa' : 'tarefa', etapa = id[0] === 'e' ? id : etapaDaTarefa(id).id; if (nome === 'tela_fechar' || nome === 'tarefas_mostrar' && String(args.mostrar) === 'false') return tarefasAbertas.has(etapa) ? { nome: 'tarefas_mostrar', args: { etapas: [etapa], mostrar: false } } : jaFechada(id);
  if (nome === 'tarefas_mostrar') return { nome, args: { ...args, etapas: [etapa] } }; if (nome === 'etapa_deslocar_datas' && tipo === 'etapa') return { nome, args: { ...args, etapas: [id], a_partir_de: undefined } }; if (nome === 'etapa_reordenar' && tipo === 'etapa') return { nome, args: { ...args, etapa: id } };
  if (!/^(?:etapa|tarefa)_(?:atualizar|excluir)$/.test(nome)) return { nome: 'tela_mostrar', args: { alvo: id } }; const outra = !nome.startsWith(tipo), novo = outra ? IRMA[nome] : nome; if (/_excluir$/.test(novo)) return { nome: novo, args: { [`${tipo}s`]: [id] } };
  const dados = Object.entries(args).filter(([k, v]) => v !== undefined && !['etapa', 'tarefa', 'tarefas', 'corrige'].includes(k)).map(([k, v]) => outra ? [k === 'status' ? k : CAMPO[k], k === 'status' ? STATUS[v] : v] : [k, v]); return dados.length && dados.every(([k, v]) => k && v !== undefined) ? { nome: novo, args: { [tipo]: id, ...Object.fromEntries(dados) } } : null;
}
/** "Fecha" nunca conclui. Se não há nada aberto ali, a seta vai até o item e a tela diz. */
export function jaFechada(id) { return { dizer: `${id[0] === 'e' ? `“${nomeDe(id)}” já está fechada` : `A tarefa “${nomeDe(id)}” não está aberta`}. Para concluir, diga “conclui”.`, itens: [id] }; }

/* ---- Com "Excluir…?" na tela ---- */
/** A pessoa repetiu a ordem de excluir o mesmo item ('sim'), ou só disse o nome dele de novo ('espera'). null: é outra coisa. */
export function sobreExcluir(texto, pergunta) {
  if (!/^Excluir\b/.test(pergunta || '') || texto.includes('?')) return null; const s = simples(texto); if (/\b(?:nao|cancela\w*|conclu\w*)\b/.test(s)) return null; const manda = /\b(?:apag|exclu|delet|remov)\w*/.test(s);
  const resto = semMiolo(s.replace(/\b(?:(?:apag|exclu|delet|remov)\w*|pode|voce|isso|sim)\b/g, ' ')); return resto && !diz(resto, pergunta) ? null : manda ? 'sim' : resto || s.split(' ').some((w) => TIPO[w]) ? 'espera' : null;
}

/* ---- "Cancela isso", sem nada em andamento ---- */
export const ehCancela = (texto) => /^(?:(?:pode|nao|e|ai|entao|opa) )*cancel(?:a|ar|e)(?: (?:isso|essa|esse|ai|tudo|por favor))*$/.test(simples(texto));

/* ---- Duas leituras, nenhuma certa: a mais provável ---- */
const GRAVE = /^(?:contrario|manter|valor|nome|dado)/;
/** leituras: [{ chamadas, porque: [[razões de cada chamada]] }], a principal primeiro. Fica a que tem menos a estranhar; o que a fala não sustenta sai.
    maisProvavel([a, b]) → as chamadas a fazer, ou [] */
export function maisProvavel(leituras) {
  const l = leituras.map(({ chamadas, porque }) => { const boas = chamadas.filter((_, i) => !porque[i].some((x) => GRAVE.test(x))); return { boas, peso: porque.reduce((n, x) => n + x.length, 0) + (chamadas.length - boas.length) * 3 }; }).filter((x) => x.boas.length); return l.length ? l.reduce((m, x) => x.peso < m.peso ? x : m).boas : [];
}
