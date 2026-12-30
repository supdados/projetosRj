// @ts-nocheck
/* A IA escolheu o item que a palavra aponta? "A próxima" não é a que está em jogo, "a segunda" é a 2ª de alguma lista à vista, "a outra" não é a última.
   Só confere: quando não bate, devolve a frase que volta à IA (e à pessoa, se ela insistir). Quem escolhe continua sendo a IA. */
import { letraDaArea } from './areas.js';
import { atual, etapaDaTarefa, tab } from './loja.js';
import { simples } from './mapa.js';
import { acharPessoa, chave, palavrasEmComum, todasTarefas } from './procurar.js';
import { AREAS, PESSOAS, STATUS_ETAPA, STATUS_TAREFA } from './dados.js';
import { etapasDe } from './loja.js';
import * as conversa from './conversa.js';

const nomeDe = (id) => tab.etapas[id]?.nome || tab.tarefas[id]?.titulo || id, TEMPO = '(?! (?:semanas?|mes|meses|vez|vezes|hora|dias?|feira|quinzena|versao|parte|pessoa|coisa|segunda|terca|quarta|quinta|sexta|sabado|domingo|responsave\\w*|fevereiro))';
const ORDEM = { primeir: 0, segund: 1, terceir: 2, quart: 3, quint: 4, sext: 5, penultim: -2, ultim: -1 };
const POSICAO = new RegExp(`(?:^|\\b(?:e|entao|nao|agora|so|ja|mas|passa|bota|coloca|poe|adia|conclui|abre|fecha|troca|deixa|quero|muda|tira) )(?:d|n)?(?:a|o|essa|aquela) (primeir|segund|terceir|quart|quint|sext|penultim|ultim)[ao]\\b${TEMPO}`);
const vizinha = (id, n) => { const l = id[0] === 'e' ? atual().etapas : etapaDaTarefa(id)?.tarefas || []; return l[l.indexOf(id) + n]; };
/* Os itens de que se falou, um a um, na ordem em que apareceram: "a primeira das duas". */
const citados = (tipo) => { const l = conversa.pilha().filter((x) => x.id[0] === tipo).sort((a, b) => a.primeira - b.primeira).map((x) => x.id); return l.length > 1 ? l : []; };
/** Os ids que a palavra permite, ou null quando ela não aponta ou não dá para saber. */
export function permitidos(s, foco, tipo) {
  const do_ = (l) => [...new Set(l.filter((id) => id && id[0] === tipo))]; let m = POSICAO.exec(s);
  if (m) { const l = [...conversa.listasDe().map((x) => x.ids), citados(tipo), ...(tipo === 'e' ? /\betapa\b/.test(s) || !conversa.pilha().length ? [atual().etapas] : [] : foco.filter((x) => x[0] === 'e').map((e) => tab.etapas[e].tarefas))].filter((x) => x.some((id) => id[0] === tipo)); return { palavra: `a ${m[1]}a`, ids: do_(l.map((x) => x.filter((id) => id[0] === tipo).at(ORDEM[m[1]]))) }; }
  if (/\b(?:d|n)?[ao] do meio\b/.test(s)) { const l = [...conversa.listasDe().map((x) => x.ids), citados(tipo)].map((x) => x.filter((id) => id[0] === tipo)).filter((x) => x.length > 2 && x.length % 2); return l.length ? { palavra: 'a do meio', ids: do_(l.slice(0, 1).map((x) => x[(x.length - 1) / 2])) } : null; }
  const meus = foco.filter((x) => x[0] === tipo); if (new RegExp(`\\bproxim[ao]\\b${TEMPO}`).test(s) && !/\bproxim[ao] del[ae]\b/.test(s)) return { palavra: 'a próxima', ids: do_([...meus.map((x) => vizinha(x, 1)), ...(meus.length ? [] : [atual().etapas.find((id) => tab.etapas[id].status === 'Não iniciada')])]) };
  if (meus.length === 1 && (m = /\b(?:a|o|as|da|na|pra|pro) (?:de )?(cima|baixo|anterior)\b/.exec(s)) && !(m[1] === 'anterior' && /\banterior (?:data|prazo|valor|nome)\b/.test(s))) return { palavra: m[1] === 'anterior' ? 'a anterior' : `a de ${m[1]}`, ids: do_([vizinha(meus[0], m[1] === 'baixo' ? 1 : -1)]) };
  if (meus.length === 1 && new RegExp(`\\boutr[ao]s?\\b${TEMPO}`).test(s)) return { palavra: 'a outra', ids: do_(conversa.pilha().map((x) => x.id).filter((id) => id !== meus[0])) }; return null;
}
/** null quando bate, ou quando não há o que conferir. */
export function trocouDeItem(ids, fala, foco) {
  const s = simples(fala), alvo = ids.filter((id) => /^[et]\d+$/.test(id)); if (alvo.length !== 1 || palavrasEmComum(s, nomeDe(alvo[0]))) return null; const p = permitidos(s, foco, alvo[0][0]); if (!p?.ids.length || p.ids.includes(alvo[0])) return null;
  return `Você escolheu ${alvo[0]} “${nomeDe(alvo[0])}”, mas “${p.palavra}” aqui é ${p.ids.slice(0, 4).map((id) => `${id} “${nomeDe(id)}”`).join(' ou ')}.`;
}
/** A palavra aponta para este item? "Aí a próxima começa dia 15", falando da de antes. */
export function apontaPara(id, fala, foco) { const p = permitidos(simples(fala), foco, id[0]); return !!p && p.ids.length === 1 && p.ids[0] === id; }
/** "Empurra as seguintes", "menos a homologação": a chamada pegou quem devia ficar de fora? Devolve a frase que volta à IA. */
export function pegouDemais(ids, fala, foco, antes) {
  const s = simples(fala), nomes = (l) => l.map((id) => `${id} “${nomeDe(id)}”`).join(', '); if (foco.length === 1 && ids.length > 1 && ids.includes(foco[0]) && /\b(?:seguintes|proximas|que vem depois|depois del[ae]s?)\b/.test(s) && !/\b(?:el[ae] e|em diante|a partir|inclusive|tudo|todas)\b/.test(s)) return `“As seguintes” não inclui ${nomes(foco)}: são ${nomes(ids.filter((x) => x !== foco[0]))}.`;
  const m = /^(?:(?:mas|e|so) )?(?:menos|exceto|tirando|fora) (.+)$/.exec(s), fora = m && antes.filter((id) => palavrasEmComum(m[1], nomeDe(id))); if (fora?.length && fora.length < antes.length && ids.some((id) => !fora.includes(id))) return `A exceção é só ${nomes(fora)}: volte só ${fora.length > 1 ? 'esses' : 'esse'} ao que era antes, sem mexer nos outros.`; return null;
}
const CAMPOS = [[/\bprioridade\b/, 'prioridade'], [/\b(?:titulo|nome)\b/, 'nome titulo'], [/\barea responsavel\b/, 'area responsaveis no_lugar_de'], [/(?<!\barea )\b(?:responsavel|responsaveis)\b/, 'responsaveis no_lugar_de'], [/\b(?:datas?|prazo|inicio|comeco|fim|termino)\b/, 'inicio fim quantidade'], [/\bstatus\b/, 'status'], [/\bcoment\w*\b/, 'comentario'], [/\bdescricao\b/, 'descricao_curta'], [/\btipo\b/, 'tipo tipo_entrega'], [/\border?m\b/, 'antes_de depois_de posicao mover']];
/** "A prioridade volta ao que era", e a IA mexeu nas datas: a fala disse um dado e a chamada muda outro. */
export function outroDado(nome, args, fala, ids) { if (ids.length && ids.every((id) => palavrasEmComum(fala, nomeDe(id)))) return null; if (!/^(?:etapa|tarefa|projeto)_(?:atualizar|deslocar_datas|reordenar)$/.test(nome)) return null; const livre = new Set(simples(`${args.comentario || ''} ${args.nome || ''} ${args.titulo || ''}`).split(' ')), s = simples(fala).split(' ').filter((w) => !livre.has(w)).join(' '), ditos = CAMPOS.filter(([r]) => r.test(s)); if (!ditos.length || ditos.some(([, ks]) => ks.split(' ').some((k) => args[k] !== undefined))) return null; return `A fala é sobre ${ditos.map(([r]) => r.exec(s)[0]).join(' e ')}, e a chamada muda outra coisa.`; }

/* ---- O valor que a IA mandou contra o que a fala diz ---- */
const donoDe = (id) => (tab.etapas[id] || tab.tarefas[id])?.responsaveis || [], junta = (l) => l.join(' e ');
/** Pessoas e áreas ditas na fala. `soltas`: sem as que só dizem de quem o item é ("a do Bruno"). */
function gente(fala, soltas = false) {
  const s = chave(fala); return [...PESSOAS, ...AREAS].filter((p) => { const n = AREAS.includes(p) ? `(?:${chave(p)}${letraDaArea(p, AREAS) && `|area ${letraDaArea(p, AREAS)}`})` : chave(p).split(' ')[0]; if (PESSOAS.filter((x) => chave(x).split(' ')[0] === n).length > 1) return false; return new RegExp(`\\b${n}\\b`).test(s) && !(soltas && new RegExp(`\\bd[aeo] ${n}\\b`).test(s) && !new RegExp(`\\b(?:e|fica|ficou|passa|agora) (?:agora )?d[aeo] ${n}\\b`).test(s)); });
}
/** "Troca, Bruno" e veio a Carla; "a Fernanda, com o Bruno" e o Bruno sairia; "pro outro Marcos" e veio o mesmo. */
export function genteErrada(ids, args, fala) {
  if (args.responsaveis === undefined || !ids.length || !ids.every((id) => /^[et]\d+$/.test(id))) return null; const s = simples(fala), novos = [args.responsaveis].flat().map((f) => acharPessoa(String(f))).filter((l) => l.length === 1).map((l) => l[0]), ditos = gente(fala, true), modo = args.responsaveis_modo;
  const ultimo = conversa.recentes().filter((h) => h.fim).at(-1), x = novos.find((n) => /\b(?:o|pro|pra|para o|com o|ao) outr[oa]\b/.test(s) && (ultimo?.mudancas || []).some((m) => m.campo === 'responsaveis' && (m.depois || []).includes(n)) && PESSOAS.some((p) => p !== n && chave(p).split(' ')[0] === chave(n).split(' ')[0])); if (x) return `“O outro” não é ${x}, que você acabou de pôr: é ${junta(PESSOAS.filter((p) => p !== x && chave(p).split(' ')[0] === chave(x).split(' ')[0]))}.`;
  if (modo === 'tirar' || !ditos.length || /\b(?:tir\w*|sai|saiu|remov\w*|no lugar|em vez|nao)\b/.test(s)) return null; if (novos.length && !novos.some((n) => ditos.includes(n))) return `A fala diz ${junta(ditos)}, e a chamada põe ${junta(novos)}.`;
  if (args.no_lugar_de) return null; for (const id of ids) { const fim = modo === 'acrescentar' ? [...donoDe(id), ...novos] : novos, falta = ditos.filter((d) => !fim.includes(d)); if (falta.length) return donoDe(id).includes(falta[0]) ? `A fala cita ${junta(falta)}, que sairia de “${nomeDe(id)}”: se é para ficar, mande todos.` : `A fala cita ${junta(falta)}, que não está em “${nomeDe(id)}”: ou falta mandar, ou o item é o de quem ${falta.length > 1 ? 'eles cuidam' : `${falta[0]} cuida`} (${[...etapasDe(), ...todasTarefas()].filter((y) => y.responsaveis.includes(falta[0])).slice(0, 3).map((y) => `${y.id} “${y.nome || y.titulo}”`).join(', ') || 'nenhum'}).`; } return null;
}
/** "Precisa de ajuste" e veio Em andamento: a fala diz outra opção com todas as letras. */
export function opcaoErrada(nome, args, fala) {
  const l = { etapa_atualizar: STATUS_ETAPA, tarefa_atualizar: STATUS_TAREFA }[nome]; if (!l || !args.status) return null; const s = simples(fala).replace(/^.*\b(?:quer dizer|alias|melhor)\b/, ''), raiz = { 'Para ajustes': /\bajuste?s?\b/, 'Para validação': /\bvalidacao\b/, 'Não iniciada': /\bnao (?:iniciad|comecou)/, 'Em andamento': /\bandamento\b/, 'Concluída': /\bconcluid/, Finalizada: /\bfinalizad/ }, ditas = l.filter((v) => raiz[v]?.test(s)); return ditas.length === 1 && ditas[0] !== args.status ? { certo: { status: ditas[0] }, texto: `A fala diz ${ditas[0]}, e a chamada põe ${args.status}.` } : null;
}
/** "E o começo mantém": não é mudança. Só passa se for a volta ao valor de antes. */
export function eraParaManter(args, fala, ids) {
  const s = simples(fala); if (!/\b(?:mant\w*|continua|permanece|nao (?:mexe|muda|altera))\b/.test(s) || /\d|\b(?:mas|so que)\b/.test(s) || !(args.inicio || args.fim || args.quantidade)) return null; return ['inicio', 'fim'].every((k) => !args[k] || conversa.valorDeAntes(k, args[k], ids)) && !args.quantidade ? null : 'A fala pede para manter: não é mudança. Se não há mais nada, chame responder.';
}
/** "Inverte os dois", "é o contrário": cada um fica com o que é do outro. */
export function contrario(nome, args, fala, ids) {
  if (!/\b(?:contrario|invert\w*|trocad[ao]s)\b/.test(simples(fala))) return null; const l = []; for (const h of conversa.recentes().slice(-5).reverse()) for (const m of h.desfeito ? [] : h.mudancas || []) if (m.campo && ['etapas', 'tarefas'].includes(m.t) && m.campo !== 'tarefas' && !l.some((x) => x.id === m.id)) l.push(m); const [a, b_] = l; if (!a || !b_ || a.campo !== b_.campo) return null;
  const v = (m) => (tab.etapas[m.id] || tab.tarefas[m.id])?.[m.campo], alvo = ids.length === 1 && [a, b_].find((m) => m.id === ids[0]), outro = alvo === a ? b_ : a; if (alvo && args.corrige === undefined && String([args[a.campo]].flat().map((x) => a.campo === 'responsaveis' ? acharPessoa(String(x))[0] : x)) === String([conversa.antesDesta(outro.id, a.campo) ?? v(outro)].flat())) return null;
  return `“O contrário” é trocar entre si: são duas chamadas, ${b_.id} “${nomeDe(b_.id)}” com ${a.campo} ${junta([v(a)].flat())} e ${a.id} “${nomeDe(a.id)}” com ${a.campo} ${junta([v(b_)].flat())}.`;
}
/** "Homologação pra Carla" é da etapa, não da tarefa que está nela. */
export const eraDaEtapa = (nome, ids, fala, foco, args = {}) => { if (nome !== 'tarefa_atualizar' || args.prioridade || args.tipo || !ids.length || /\btarefas?\b/.test(simples(fala)) || ids.some((id) => palavrasEmComum(fala, nomeDe(id)))) return null; const mae = ids.length === 1 && etapaDaTarefa(ids[0]); if (mae && foco.includes(mae.id) && !permitidos(simples(fala), foco, 't')) return `Falava-se da etapa ${mae.id} “${mae.nome}”, e não de uma tarefa dela.`; const e = etapasDe().find((x) => ids.every((id) => x.tarefas.includes(id)) && palavrasEmComum(fala, x.nome)); return e ? `A fala cita a etapa ${e.id} “${e.nome}”, e não uma tarefa dela.` : null; };
/** "Volta pro original": o valor é o do começo da conversa, e não o do meio do caminho. */
export function naoEOriginal(args, fala, ids) {
  if (!/\b(?:original|do comeco|no comeco|do inicio|de fabrica)\b/.test(simples(fala)) || !/\b(?:volt\w*|deix\w*|bot\w*|poe|coloc\w*)\b/.test(simples(fala))) return null; for (const id of ids) for (const k of ['inicio', 'fim', 'status', 'nome', 'comentario', 'prioridade']) { const v = args[k] !== undefined && conversa.noComeco(id, k); if (v !== undefined && v !== false && String(v ?? '') !== String(args[k])) return { certo: { [k]: v ?? '' }, texto: `No começo, ${k} de ${id} era ${v || 'vazio'}, e a chamada põe ${args[k]}.` }; } return null;
}
/** "E a do roteiro, baixa", depois de falar de prioridade: não é baixar um documento nem concluir a tarefa. */
export function eraPrioridade(nome, args, fala) {
  const s = simples(fala), v = /\b(alta|media|baixa|urgente)$/.exec(s)?.[1]; if (!v || args.prioridade || /^(?:tela_|responder|perguntar)/.test(nome)) return null; const u = conversa.recentes().filter((h) => h.fim && h.mudancas?.length).at(-1); return u?.mudancas.some((m) => m.campo === 'prioridade') ? { texto: `Falava-se de prioridade: “${v}” é a prioridade do item da fala.`, ...(nome === 'tarefa_atualizar' && { certo: { prioridade: { alta: 'Alta', media: 'Média', baixa: 'Baixa', urgente: 'Urgente' }[v], status: undefined } }) } : null;
}
/** "Troca de volta", e a IA pediu a ordem que já está: quem volta é o desfazer. */
export function ordemDeVolta(nome, fala) { const s = simples(fala), u = conversa.recentes().filter((h) => h.fim && h.mudancas?.length && !h.desfeito).at(-1); return nome === 'etapa_reordenar' && /\b(?:de volta|volta|voltar|como (?:era|estava|tava))\b/.test(s) && u?.mudancas.some((m) => m.t === 'projetos' && m.campo === 'etapas') ? { texto: `A ordem de antes volta com desfazer, na fala ${u.k}.`, desfaz: u.k } : null; }
/** "Agora volta só essa última", e veio a conta ao contrário: voltar é pôr o que era, não somar de novo. */
export function voltaComConta(nome, ids, fala, corrige) {
  if (nome !== 'etapa_deslocar_datas' || ids.length !== 1 || !/\b(?:volta|voltar|volte|desfaz|como (?:era|estava|tava))\b/.test(simples(fala)) || /\b(?:\d+|uma?|dois|duas|tres) (?:dias?|semanas?|mes|meses)\b/.test(simples(fala))) return null; const u = corrige ? conversa.desfazivel(corrige) : null, h = u?.mudancas.some((m) => m.id === ids[0]) ? u : conversa.recentes().filter((x) => x.fim && !x.desfeito && (x.mudancas || []).some((m) => m.id === ids[0] && ['inicio', 'fim'].includes(m.campo))).at(-1);
  const certo = Object.fromEntries((h?.mudancas || []).filter((m) => m.id === ids[0] && ['inicio', 'fim'].includes(m.campo)).map((m) => [m.campo, m.antes])); return Object.keys(certo).length ? { texto: 'Voltar é pôr as datas de antes.', certo, troca: 'etapa_atualizar' } : null;
}
/** "Ela já foi concluída", com três etapas em jogo: a IA escolheu uma, mas a fala não diz qual. Devolve as candidatas, ou null. */
export function qualDelas(ids, fala, foco, antes) {
  const [id] = ids, s = simples(fala); if (ids.length !== 1 || !/^[et]\d+$/.test(id) || palavrasEmComum(s, nomeDe(id)) || /\b(?:tod[ao]s|tudo)\b/.test(s)) return null; const l = foco.filter((x) => x[0] === id[0]); if (l.length < 2 || !l.includes(id) || permitidos(s, foco, id[0]) || /\bd[aeo] \w+/.test(s) && donoDe(id).some((q) => palavrasEmComum(s, q))) return null;
  const citadas = l.filter((x) => palavrasEmComum(antes?.pedido || '', nomeDe(x))); return citadas.length === 1 && citadas[0] === id ? null : l.slice(0, 9);
}
