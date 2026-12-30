// @ts-nocheck
import { aoSair } from '../ciclo';
/* O que cada função da IA faz na tela. Tudo na hora; só excluir espera um sim. Mesmos nomes de servidor/funcoes.py.
   Para entrar no ProjetosRJ, a troca é dentro de regras.js: memória → API. */
import { atual, etapaDaTarefa, etapasDe, tab, tarefasDe } from './loja.js';
import { AREAS, ESPECIAIS, EEGD, FIXOS, PESSOAS } from './dados.js';
import { br, valida } from './datas.js';
import * as R from './regras.js';
import * as P from './procurar.js';
import { abrirTarefas, elemento, marcarMexido, motivoParaNaoAbrir, refDe, tarefasAbertas } from './tela.js';
import { clicavel } from './lugar.js';
import { acender, dormir, levar, marcar, revelar } from './cursor.js';
import { acrescentar, irAoFim, lerDaTela, mudarTabela, reescrever, trocarTrecho } from './observacao.js';
import { paraBlocos } from './texto.js';
import { excluirDoc, fecharDoc, ver } from './documentos.js';
import { nomeDe } from './resumo.js';
import { comMencoes } from './apoio.js';
import { $, $$ } from './base.js';
import { MAPA, acaoDe, botao, campoComOpcoes } from './mapa.js';
import { fecharTudo, irPara, rolar, voltarLugar } from './andar.js';
import { baixar, botaoDeBaixar, docAberto } from './documentos.js';
import { fecharLista, gatilhoDe } from './menu.js';
import { formatar } from './observacao.js';
import { desempatar } from './onde.js';
import { quemExiste } from './quem-existe.js';

/** Dois candidatos: a pessoa escolhe e `seguir(valor)` diz qual chamada fazer. */
export class Duvida extends Error { constructor(texto, opcoes, seguir) { super(texto); this.opcoes = opcoes; this.seguir = seguir; } }
const plural = (n, um, muitos) => n === 1 ? um : `${n} ${muitos}`;
const lista = (v) => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : String(v).split(/\s*(?:,|;| e )\s*/)).map((x) => typeof x === 'object' && x ? x.nome || x.titulo || '' : String(x)).filter((x) => x.trim());
const dito = (v) => typeof v === 'string' ? v.trim() : v;

/** A mesma pergunta para a voz e para a lixeira. */
export function textoDeExcluir(tipo, l) {
  if (tipo === 'd') return l.length === 1 ? `Excluir “${l[0].nome}”?` : `Excluir ${l.length} documentos?`; if (tipo === 't') return l.length === 1 ? `Excluir a tarefa “${l[0].titulo}”?` : `Excluir ${l.length} tarefas?`;
  const n = l.reduce((s, e) => s + e.tarefas.length, 0), dela = l.length === 1 ? 'dela' : 'delas', com = n ? n === 1 ? ` A tarefa ${dela} fica sem etapa.` : ` As ${n} tarefas ${dela} ficam sem etapa.` : ''; return l.length === 1 ? `Excluir a etapa “${l[0].nome}”?${com}` : `Excluir ${l.length} etapas?${com}`; // como no app: as tarefas não são excluídas
}
/* ---- Achar o item falado ---- */
const TIPO = { etapa: [P.acharEtapa, 'a etapa', 'etapa'], tarefa: [P.acharTarefa, 'a tarefa', 'tarefa'], documento: [P.acharDocumento, 'o documento', 'documento'], projeto: [P.acharProjeto, 'o projeto', 'projeto'] };
let pedido = ''; // o que a pessoa disse, palavra por palavra
/** titulosDitos('faz uma tabela com as colunas item e prazo') → ['Item', 'Prazo']; contagem ("três colunas e quatro linhas") não é título. A IA costuma criar a tabela sem eles. */
function titulosDitos(fala) { const l = (/\bcolunas? (?:chamadas? |de |com )?(?!e )(.+)$/i.exec(fala)?.[1] || '').replace(/ (?:n[ao]|d[ao]) (?:observaç|texto).*$/i, '').split(/\s*,\s*|\s+e\s+/).map((x) => x.trim()).filter(Boolean); return l.length > 1 && l.length < 8 && l.every((x) => x.split(' ').length <= 3 && !/\b(?:linhas?|colunas?|\d+)\b/i.test(x)) ? l.map((x) => x[0].toUpperCase() + x.slice(1)) : []; }
let apontados = [], pilha = [], listas = new Set(); // o que estava em jogo na conversa, e o que já esteve
export const ouvir = (t, foco, citados = []) => { pedido = t; apontados = foco; pilha = citados; listas = new Set(tarefasAbertas); };
/* "a do login": entre dois com a mesma palavra, o que está em jogo ou à mostra ganha. */
const perto = (l) => { for (const vale of [(x) => apontados.includes(x.id), (x) => listas.has(etapaDaTarefa(x.id)?.id) || apontados.includes(etapaDaTarefa(x.id)?.id), (x) => pilha.includes(x.id)]) { const r = l.filter(vale); if (r.length === 1) return r; } return l; };
/** Os itens que o nome falado pode ser: um, quando o nome ou o lugar decide; vários, quando a pergunta é da pessoa. */
export function candidatos(tipo, falado) {
  const [achar] = TIPO[tipo]; let l = achar(falado);
  if (!l.length && /^(a |o )?(ess[ae]|est[ae]|isso|isto|el[ae]|aquel[ae])\b/i.test(String(falado).trim())) { const r = apontados.map((x) => x && x.split('.')[0]).find((x) => x && x[0] === tipo[0] && achar(x).length); if (r) return achar(r).slice(0, 1); }
  if (l.length === 1 && tipo === 'etapa') l = P.empatados(l[0], etapasDe(), (x) => x.nome, pedido); if (l.length === 1 && tipo === 'tarefa') l = P.empatados(l[0], P.todasTarefas(), (x) => x.titulo, pedido);
  if (l.length > 1) l = tipo === 'projeto' ? perto(l) : desempatar(l, pedido, perto); return l;
}
/** Na ordem da tela: a primeira da pergunta é a que está mais acima. */
export const naOrdemDaTela = (tipo, l) => { const ordem = { etapa: etapasDe, tarefa: P.todasTarefas, documento: P.todosDocumentos }[tipo]?.() || l; return [...l].sort((x, y) => ordem.indexOf(x) - ordem.indexOf(y)); };
function um(tipo, falado, seguir) {
  const [, artigo, nome] = TIPO[tipo], l = candidatos(tipo, falado); if (l.length === 1) return l[0];
  if (!l.length) throw new R.Corrigivel(`Não encontrei ${artigo} “${falado}”.`);
  throw new Duvida(`Qual ${nome}?`, naOrdemDaTela(tipo, l.slice(0, 9)).map((x) => ({ ref: x.id, nome: nomeDe(x.id) })), seguir);
}
const varios = (tipo, falados, nome, args, campo) => falados.map((f, i) => um(tipo, f, (v) => ({ nome, args: { ...args, [campo]: falados.map((x, j) => j === i ? v : x) } })));
/** A IA às vezes completa "Marcos" por conta própria. Se a pessoa disse só o primeiro nome e há dois, volta a ser dúvida. */
function pessoa(f) {
  const l = P.acharPessoa(f); if (l.length !== 1 || !PESSOAS.includes(l[0])) return l;
  const [nome, ...resto] = P.chave(l[0]).split(' '), dito = P.chave(pedido).split(' '), xaras = PESSOAS.filter((p) => P.chave(p).split(' ')[0] === nome);
  return xaras.length > 1 && dito.includes(nome) && !resto.some((r) => dito.includes(r)) ? xaras : l;
}
/** Separa quem existe, quem não existe e quem tem mais de um com o mesmo nome. */
function gente(falados) {
  const r = { ok: [], faltam: [], duvidas: [] };
  lista(falados).forEach((f) => { const l = pessoa(f); if (l.length === 1) r.ok.includes(l[0]) || r.ok.push(l[0]); else if (l.length) r.duvidas.push({ f, l }); else r.faltam.push(f); });
  return r;
}
function depoisDaGente(c, g, seguir) {
  if (g.faltam.length) { const texto = `Não encontrei ${g.faltam.map((f) => `“${f}”`).join(' nem ')} entre as pessoas e áreas.`, quem = quemExiste(g.faltam[0]).filter((n) => !g.ok.includes(n)); if (quem.length) throw new Duvida(texto, quem.map((n) => ({ nome: n, valor: n })), (v) => seguir([...g.ok, v, ...g.faltam.slice(1), ...g.duvidas.map((x) => x.f)])); c.nota(texto); }
  if (g.duvidas.length) { const d = g.duvidas[0]; throw new Duvida(`Qual ${d.f}?`, d.l.map((n) => ({ nome: n, valor: n })), (v) => seguir([...g.ok, v, ...g.duvidas.slice(1).map((x) => x.f)])); }
}
/** Lista final de responsáveis: trocar, acrescentar, tirar, ou trocar uma pessoa por outra sem mexer nas demais. */
function responsaveisFinais(a, atuais) {
  if (a.responsaveis === undefined) return { mudou: false, g: gente([]) };
  const achar = (f) => atuais.find((n) => P.acharPessoa(f).includes(n));
  /* Em "tira a Ana" a IA às vezes manda a lista vazia: quem sai é quem foi dito; sem nome dito, saem todos. */
  if (a.responsaveis_modo === 'tirar') { const ditas = P.chave(pedido).split(' '), citados = atuais.filter((n) => P.chave(n).split(' ').some((w) => ditas.includes(w))), ausentes = lista(a.responsaveis).length || citados.length ? [] : [...PESSOAS, ...AREAS].filter((n) => P.acharPessoa(n).length && P.chave(n).split(' ').some((w) => w.length > 2 && ditas.includes(w)) || AREAS.includes(n) && P.chave(pedido).includes(P.chave('area ' + n.slice(-1)))), saem = lista(a.responsaveis).length ? lista(a.responsaveis) : dito(a.no_lugar_de) ? [a.no_lugar_de] : citados.length ? citados : atuais, fora = [...ausentes, ...saem.filter((f) => !achar(f))]; if (fora.length) throw new R.Recusa(`${[...new Set(fora)].map((f) => `“${f}”`).join(' e ')} não está entre os responsáveis.`); return { mudou: true, final: atuais.filter((n) => !saem.some((f) => achar(f) === n)), g: gente([]) }; }
  /* "tira o Bruno" às vezes vem sem o modo */
  if (a.responsaveis_modo !== 'acrescentar' && /\b(tir[ae]|tirar|retir\w*|remov\w*)\b/i.test(pedido) && lista(a.responsaveis).length && lista(a.responsaveis).every(achar) && !/\b(bot[ae]|coloc\w*|p[oõ]e|deix[ae]|troc\w*)\b/i.test(pedido)) return { mudou: true, final: atuais.filter((n) => !lista(a.responsaveis).some((f) => achar(f) === n)), g: gente([]) };
  const g = gente(a.responsaveis), vale = g.ok.length || (!g.faltam.length && !g.duvidas.length), sai = dito(a.no_lugar_de) && achar(a.no_lugar_de);
  if (sai && g.ok.length) return { mudou: true, final: [...new Set(atuais.flatMap((n) => n === sai ? g.ok : [n]))], g };
  return { mudou: vale, final: a.responsaveis_modo === 'acrescentar' ? [...new Set([...atuais, ...g.ok])] : g.ok, g };
}
function data(v, qual) { if (v === undefined || v === null || v === '') return undefined; if (!valida(v)) throw new R.Corrigivel(`Não entendi a data de ${qual}.`); return v; }
const intervalo = (e) => e.inicio && e.fim ? `${br(e.inicio)} a ${br(e.fim)}` : br(e.inicio || e.fim) || 'sem datas';

/* ---- Projeto ---- */
const CAMPOS = { titulo: ['titulo', 'título'], descricao_curta: ['descricao', 'descrição'], status: ['status', 'status'], prioridade: ['prioridade', 'prioridade'], tipo_entrega: ['tipo', 'tipo de entrega'], projeto_especial: ['especial', 'projeto especial'], area: ['area', 'Área Responsável'], orgao: ['orgao', 'órgão'] };
async function camposDoProjeto(a, c) {
  let semArea = '';
  for (const [k, [campo, nome]] of Object.entries(CAMPOS)) {
    let v = dito(a[k]); if (v === undefined || v === null || (v === '' && !['descricao_curta', 'orgao'].includes(k))) continue;
    if (k === 'area') { const l = P.acharArea(v); if (l.length !== 1) { semArea = v; continue; } v = l[0]; }
    if (/^Sem /.test(v)) v = null; if (k === 'projeto_especial' && v && !ESPECIAIS.includes(v)) throw new R.Recusa(`“${v}” não está entre as opções de projeto especial deste projeto.`); if (atual()[campo] === v) continue;
    await c.passo(campo, `Mudando ${nome}`, () => { R.mudarProjeto({ [campo]: v }); c.feito(`${nome}: ${v || 'vazio'}`); });
    if (['titulo', 'descricao'].includes(campo)) revelar(elemento(campo));
  }
  if (semArea) throw new Duvida(`Não encontrei a área “${semArea}”.`, quemExiste(semArea, AREAS).map((n) => ({ nome: n, valor: n })), (area) => ({ nome: 'projeto_atualizar', args: { area } })); // no fim: os outros campos já entraram
}

/* "Coloca a Fernanda nos testes com usuários": a IA pode chamar a função da tarefa com o nome de uma etapa, e o contrário. O nome decide. */
const maiuscula = (t) => t && t.charAt(0).toUpperCase() + t.slice(1);
const semNada = (v) => !v || /^Sem /.test(v) ? null : v;
const soDoOutro = (falado, neste, noOutro) => typeof falado === 'string' && !!falado.trim() && !neste(falado).length && noOutro(falado).length > 0;

/* Aperta um botão descrito no mapa. Uma entrada nova com `acionar` e `clique` já funciona, sem código. */
async function acionar(nome, c) {
  const a = botao(nome); if (!a) throw new R.Recusa('Não encontrei esse botão.'); if (a.proibida?.includes('finalizado')) R.exigirAberto();
  if (a.se_ja && $(a.se_ja)) return c.nota('Já está assim.'); if (a.antes) { const b = acaoDe(a.antes); if (!$(b.se_ja)) { await acionar(b.acionar, c); await dormir(260, c.sinal); } }
  const visivel = (s) => $$(s).find((e) => (e.offsetParent || e.type === 'file') && !e.closest('[hidden]') && !e.disabled && e.getAttribute('aria-disabled') !== 'true'), el = (!a.precisa || $(a.precisa)) && visivel(a.clique); if (!el) { if (a.antes) fecharLista(); throw new R.Recusa(a.sem || 'Este botão não está disponível agora.'); } // o menu aberto só para achar o botão não fica à mostra
  c.rotulo(a.nome); await levar(el.type === 'file' ? visivel(a.marca) : el, c.sinal, 130);
  if (a.gesto && !navigator.userActivation?.isActive) { marcar([`css:${a.marca || a.clique}`]); return c.nota(a.gesto); }
  c.agora(); el.click(); c.feito(a.nome.toLowerCase());
}
/* O que o clique da pessoa faria ali. Excluir passa pela ação dele, que pede o sim. */
async function clicarAqui(c) {
  const el = clicavel(); if (!el) throw new R.Recusa('Não sei em que clicar. Ponha a seta em cima e diga “clica aqui”, ou diga o nome.'); const ref = refDe(el) || '', [id, campo] = ref.split('.'), tipo = /^[etd]\d/.test(id) && id[0], mencao = el.closest('.mencao');
  const nome = (el.getAttribute('aria-label') || el.title || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (tipo && campo === 'lixeira') { const [f, k] = { e: ['etapa_excluir', 'etapas'], t: ['tarefa_excluir', 'tarefas'], d: ['documento_excluir', 'documentos'] }[tipo]; return ACOES[f].fazer({ [k]: [id] }, c); }
  if (/\b(?:exclu|remov|apag|delet)/i.test(nome)) throw new R.Recusa('Para excluir, diga o que é, como “exclui essa etapa”.');
  if (tipo === 'd' && (mencao || el.closest('.abre'))) return ACOES.documento_abrir.fazer({ documento: id }, c); if (mencao && ref) { c.agora(); irPara(ref); return c.feito(`mostrou ${nomeDe(id)}`); }
  c.rotulo('Clicando'); await levar(el, c.sinal, 100); c.agora(); el.click(); c.feito(`clicou em “${nome || 'botão'}”`);
}
const abertoOu = (tipo, falado, seguir) => { const v = docAberto(); if (v && (!dito(falado) || /^(ess[ae]|est[ae]|isso)\b/i.test(falado))) return v; if (/^(o )?(pr[oó]xim[oa]|seguinte|anterior)$/i.test(dito(falado) || '')) { const l = atual().documentos, i = v ? l.indexOf(v.id) : -1, k = /anterior/i.test(falado) ? i - 1 : i + 1; if (!l[k]) throw new R.Recusa('Não há outro documento nessa direção.'); return tab.documentos[l[k]]; } return um(tipo, falado, seguir); };

export const ACOES = {
  completar: {}, // quem faz é pendencias.js, chamado pelo maestro
  tela_rolar: { fazer(a) { rolar(a); } }, tela_fechar: { fazer() { fecharTudo(); } }, tela_voltar: { fazer() { voltarLugar(); } },
  tela_mostrar: { fazer(a, c) {
    const t = dito(a.alvo) || ''; if (MAPA.partes[P.chave(t)] || MAPA.partes[t]) return irPara(MAPA.partes[t] ? t : P.chave(t)); const parte = Object.entries(MAPA.partes).find(([, p]) => p.nome.toLowerCase() === t.toLowerCase()); if (parte) return irPara(parte[0]);
    for (const tipo of ['etapa', 'tarefa', 'documento']) if (TIPO[tipo][0](t).length) return chegar(um(tipo, t, (v) => ({ nome: 'tela_mostrar', args: { alvo: v } })).id, c); throw new R.Corrigivel(`Não encontrei “${t}” nesta tela.`);
  } },
  tela_acionar: { async fazer(a, c) { if (a.botao === 'clicar_aqui') await clicarAqui(c); else await acionar(a.botao, c); } },
  indisponivel: { async fazer(a, c) { if (!atual().documentos.length && /\b(?:documento|arquivo|anexo)s?\b/i.test(`${a.o_que} ${pedido}`) && /\b(?:abr|v[eê]r?\b|mostr|baix)/i.test(`${a.o_que} ${pedido}`)) return void c.nota('Este projeto ainda não tem documentos.'); const f = a.assunto && MAPA.acoes.find((x) => x.id === `fora.${a.assunto}` || (x.fora && x.id.endsWith(`.${a.assunto}`))), o = String(dito(a.o_que) || '').replace(/[.“”"]/g, '').trim(); const falta = !f && atual().documentos.length && /^abrir (?:o |a )?(.+)$/i.exec(o)?.[1]; if (falta) return void c.nota(`Não encontrei “${falta}” nesta tela.`); c.nota(f?.fora || (o ? `Ainda não sei ${/^\p{L}+(ar|er|ir|or)\b/iu.test(o) ? '' : 'fazer isto: '}${o.charAt(0).toLowerCase()}${o.slice(1)} por aqui.` : 'Ainda não sei fazer isso por aqui.')); } },
  opcoes_abrir: { async fazer(a, c) {
    const l = campoComOpcoes(a.campo); if (!l.length) throw new R.Recusa('De qual campo?'); R.exigirAberto(); const falado = dito(a.item), nomeado = a.campo.charAt(0).toUpperCase() + a.campo.slice(1); let ref = '';
    if (falado) { const t = !P.acharTarefa(falado).length || P.acharEtapa(falado).length ? 'etapa' : 'tarefa'; ref = um(t, falado, (v) => ({ nome: 'opcoes_abrir', args: { ...a, item: v } })).id; } else if (l[0].grupo === 'etapas') { ref = apontados.find((x) => x && x[0] === 'e')?.split('.')[0]; if (!ref) throw new R.Recusa(`${nomeado} de qual etapa?`); }
    if ((a.campo === 'resultado' && !atual().objetivo) || (a.campo === 'indicadores' && !atual().resultado)) throw new R.Recusa(`Defina o ${a.campo === 'resultado' ? 'objetivo antes do resultado' : 'resultado antes dos indicadores'}.`);
    /* O campo sai do seletor do mapa: [data-ref="projeto.status"] ou [data-ref$=".inicio"]. */
    const campo = { prioridade: 'prioridade', status: 'status', 'tipo de entrega': 'tipo', nome: ref[0] === 't' ? 'titulo' : 'nome' }[a.campo] || /\.(\w+)"/.exec(l[0].elementos[0])[1], alvo = ref ? `${ref}.${campo}` : campo;
    if (ref[0] === 'e') R.exigirEditavel(tab.etapas[ref]); if (ref[0] === 'e' && campo === 'status') throw new R.Recusa('O status da etapa muda a cada clique. Diga “inicia”, “conclui” ou “reabre”.'); if (ref[0] === 't') await abrirTarefas(ref);
    await levar(elemento(alvo), c.sinal, 130); await dormir(60, c.sinal); if (campo === 'indicadores') return c.nota('Os indicadores já estão à mostra. Diga qual marcar.'); const el = gatilhoDe(alvo); if (!el) throw new R.Recusa('Este campo não abre agora.'); c.agora(); el.click(); c.feito(`abriu as opções de ${a.campo}`);
  } },
  link_abrir: { async fazer(a, c) {
    const nome = dito(a.nome) || '', k = Object.keys(FIXOS).find((x) => P.chave(FIXOS[x]) === P.chave(nome) || P.chave(nome).includes(x.slice(0, 6))), i = atual().personalizados.findIndex((l) => P.chave(l.nome) === P.chave(nome)), ref = k ? `link:${k}` : i >= 0 ? `link:+${i}` : null, el = ref && elemento(ref) && $('.cell-link-open', elemento(ref));
    if (!el) throw new R.Recusa(ref ? `O link ${k ? FIXOS[k] : nome} ainda não tem endereço.` : `Não encontrei o link “${nome}”.`); await levar(el, c.sinal, 130); if (!navigator.userActivation?.isActive) { marcar([ref]); return c.nota('O navegador só abre o link com um clique seu.'); } c.agora(); el.click(); c.feito(`abriu o link ${nome}`);
  } },
  observacao_formatar: { inicio: () => 'observacao', async fazer(a, c) { R.exigirAberto(); lerDaTela(); let nao = null; await c.passo('observacao', 'Formatando a observação', () => { nao = formatar(a.formato, dito(a.trecho)); if (!nao) c.feito(`${a.formato} em ${JSON.stringify(a.trecho || 'seleção')} na observação`); }); if (nao) throw new R.Corrigivel(nao === 'trecho' ? 'Em qual trecho da observação?' : `Não encontrei “${nao}” na observação.`); } },
  documento_baixar: { async fazer(a, c) { const d = abertoOu('documento', a.documento, (v) => ({ nome: 'documento_baixar', args: { documento: v } })); await levar(docAberto()?.id === d.id ? botaoDeBaixar() : elemento(d.id), c.sinal, 130); c.agora(); baixar(d); c.feito(`baixou ${d.nome}`); } },
  tarefas_mostrar: { async fazer(a, c) {
    /* A gaveta mostra uma etapa por vez. Sem dizer qual: a que está em jogo ou a única com tarefas; senão, a pessoa escolhe. */
    const sim = a.mostrar !== false && a.mostrar !== 'false', falados = lista(a.etapas).filter((x) => !/^tod[ao]s?\b/i.test(x)); if (!sim) { if (!tarefasAbertas.size) throw new R.Recusa('Nenhuma lista de tarefas aberta.'); const id = [...tarefasAbertas][0]; tarefasAbertas.clear(); marcarMexido(id); return c.feito(`escondeu as tarefas de ${id}`); }
    const emJogo = apontados.map((x) => x && (x[0] === 't' ? etapaDaTarefa(x.split('.')[0])?.id : x.split('.')[0])).find((x) => tab.etapas[x]), com = etapasDe().filter((e) => e.tarefas.length), es = falados.length ? varios('etapa', falados, 'tarefas_mostrar', { ...a, etapas: falados }, 'etapas') : emJogo ? [tab.etapas[emJogo]] : com;
    if (!es.length) throw new R.Recusa('Nenhuma etapa tem tarefas.'); if (es.length > 1 && !falados.length) throw new Duvida('As tarefas de qual etapa?', es.slice(0, 9).map((e) => ({ ref: e.id, nome: e.nome })), (v) => ({ nome: 'tarefas_mostrar', args: { etapas: [v] } }));
    const e = es[0], nao = motivoParaNaoAbrir(e.id); if (nao) throw new R.Recusa(nao); await levar(elemento(`${e.id}.tarefas`), c.sinal, 130); c.agora(); await abrirTarefas(e.id); marcarMexido(e.id); c.feito(`mostrou as tarefas de ${e.id}`); if (es.length > 1) c.nota('A tela mostra as tarefas de uma etapa por vez.');
  } },
  projeto_atualizar: { inicio: () => 'projeto', async fazer(a, c) { await camposDoProjeto(a, c); } },
  projeto_criar: { async fazer(a, c) { c.nota(acaoDe('fora.criar_projeto').fora); } }, projeto_abrir: { async fazer(a, c) { c.nota(acaoDe('fora.abrir_projeto').fora); } },
  projeto_concluir: { depois: true, inicio: () => 'concluir', async fazer(a, c) {
    R.exigirAberto(); const faltam = atual().etapas.filter((id) => tab.etapas[id].status !== 'Concluída' && !tab.etapas[id].reuniao);
    if (!atual().etapas.length) throw new R.Recusa('O projeto precisa de ao menos uma etapa concluída.');
    if (faltam.length) { marcar(faltam); return c.nota(`Falta concluir ${plural(faltam.length, 'uma etapa', 'etapas')} antes de concluir o projeto.`, faltam); }
    await c.passo('concluir', 'Concluindo o projeto', () => { R.mudarProjeto({ status: 'Finalizado' }); c.feito('concluiu o projeto'); });
  } },
  projeto_reabrir: { inicio: () => 'concluir', async fazer(a, c) { if (!R.finalizado()) return c.nota('O projeto já está aberto.'); await c.passo('concluir', 'Reabrindo o projeto', () => { R.reabrir(); c.feito('reabriu o projeto'); }); } },
  projeto_definir_metas_eegd: { inicio: () => 'objetivo', async fazer(a, c) {
    if (a.apagar && !dito(a[a.apagar])) { if (!atual()[a.apagar]?.length) return c.nota(`O campo ${a.apagar} já está sem definição.`); await c.passo(a.apagar, `Tirando ${a.apagar}`, () => { R.mudarProjeto({ objetivo: { objetivo: null, resultado: null, indicadores: [] }, resultado: { resultado: null, indicadores: [] }, indicadores: { indicadores: [] } }[a.apagar]); c.feito(`tirou ${a.apagar}`); }); if (!dito(a.objetivo) && !dito(a.resultado)) return; }
    const escolher = (falado, itens, oque, campo) => { const l = campo === 'objetivo' ? P.acharObjetivo(falado) : P.acharNome(falado, itens); if (!l.length) throw new R.Recusa(`Não encontrei o ${oque} “${falado}” na EEGD.`); if (l.length > 1) throw new Duvida(`Qual ${oque}?`, l.slice(0, 4).map((x) => ({ nome: x.nome || x, valor: x.nome || x })), (v) => ({ nome: 'projeto_definir_metas_eegd', args: { ...a, [campo]: campo === 'indicadores' ? [v] : v } })); return l[0]; };
    if (dito(a.objetivo)) { const o = escolher(a.objetivo, EEGD, 'objetivo', 'objetivo'); if (o.nome !== atual().objetivo) await c.passo('objetivo', 'Definindo o objetivo', () => { R.mudarProjeto({ objetivo: o.nome, resultado: null, indicadores: [] }); c.feito(`objetivo: ${o.nome}`); }); }
    let o = EEGD.find((x) => x.nome === atual().objetivo);
    if (dito(a.resultado)) {
      if (!o || (!dito(a.objetivo) && !P.acharNome(a.resultado, o.resultados).length)) o = EEGD.find((x) => P.acharNome(a.resultado, x.resultados).length) || o; if (!o) throw new R.Recusa('Defina o objetivo antes do resultado.');
      const r = escolher(a.resultado, o.resultados, 'resultado', 'resultado'); await c.passo('resultado', 'Definindo o resultado', () => { R.mudarProjeto({ objetivo: o.nome, resultado: r.nome, indicadores: [] }); c.feito(`resultado: ${r.nome}`); });
    }
    const inds = lista(Array.isArray(a.indicadores) ? a.indicadores : a.indicadores ? [a.indicadores] : []); if (!inds.length) return;
    const r = o?.resultados.find((x) => x.nome === atual().resultado); if (!r) throw new R.Recusa('Defina o resultado antes dos indicadores.');
    const achados = [...new Set(inds.map((i) => escolher(i, r.indicadores, 'indicador', 'indicadores')))].slice(0, 4); await c.passo('indicadores', 'Definindo os indicadores', () => { R.mudarProjeto({ indicadores: achados }); c.feito(`indicadores: ${achados.join('; ')}`); });
  } },
  projeto_definir_processos_sei: { inicio: () => 'sei', async fazer(a, c) {
    if (a.nao_fechou) c.nota('Um dos números não fechou: são 16 algarismos, como 430001/000120/2026.');
    for (const n of lista(a.adicionar)) { const v = R.numeroSei(n); if (atual().sei.includes(v)) { c.nota(`${v} já está no projeto.`); continue; } if (atual().sei.length >= 20) throw new R.Recusa('O projeto já tem 20 processos.'); await c.passo('sei', 'Adicionando o processo', () => { R.mudarProjeto({ sei: [...atual().sei, v] }); c.feito(`adicionou ${v}`); }); }
    for (const n of lista(a.remover)) { const d = String(n).replace(/\D/g, ''), l = atual().sei.filter((x) => x.replace(/\D/g, '').includes(d)); if (!d || !l.length) throw new R.Recusa(`Não encontrei o processo “${n}”.`); if (l.length > 1) throw new Duvida('Qual processo?', l.map((x) => ({ nome: x, valor: x })), (v) => ({ nome: 'projeto_definir_processos_sei', args: { remover: [v] } })); await c.passo('sei', 'Tirando o processo', () => { R.mudarProjeto({ sei: atual().sei.filter((x) => x !== l[0]) }); c.feito(`tirou ${l[0]}`); }); }
  } },
  projeto_definir_links: { inicio: () => 'link:github', async fazer(a, c) {
    const nome = dito(a.nome) || '', fixo = Object.keys(FIXOS).find((k) => P.chave(FIXOS[k]) === P.chave(nome)), i = atual().personalizados.findIndex((l) => P.chave(l.nome) === P.chave(nome)), url = dito(a.url) && a.tirar !== true ? R.endereco(a.url) : '';
    if (!url && !(fixo ? atual().links[fixo] : i >= 0)) throw new R.Recusa(`Não encontrei o link “${nome}”.`);
    if (!fixo && i < 0 && atual().personalizados.length >= 3) throw new R.Recusa('O projeto já tem 3 links personalizados.');
    if (!url && !await c.confirmar({ ref: fixo ? `link:${fixo}` : `link:+${i}`, texto: `Excluir o link “${fixo ? FIXOS[fixo] : atual().personalizados[i].nome}”?`, sim: 'Excluir' })) return;
    await c.passo(fixo ? `link:${fixo}` : i >= 0 ? `link:+${i}` : 'link:produto', url ? 'Colocando o link' : 'Tirando o link', () => {
      if (fixo) { const { [fixo]: _, ...l } = atual().links; R.mudarProjeto({ links: url ? { ...l, [fixo]: url } : l }); } else { const l = [...atual().personalizados]; if (!url) l.splice(i, 1); else if (i >= 0) l[i] = { ...l[i], url }; else l.push({ nome, url }); R.mudarProjeto({ personalizados: l }); }
      c.feito(url ? `link ${nome}: ${url}` : `tirou o link ${nome}`); return url ? fixo ? `link:${fixo}` : `link:+${i >= 0 ? i : atual().personalizados.length - 1}` : null;
    });
  } },
  observacao_escrever: { inicio: () => 'observacao', async fazer(a, c) {
    R.exigirAberto(); lerDaTela(); const t = a.modo === 'apagar' ? '' : dito(a.texto) || '', aspas = (x, n) => JSON.stringify(String(x).slice(0, n));
    if (a.modo === 'trocar') return void await c.passo('observacao', 'Escrevendo na observação', () => {
      if (!trocarTrecho(a.trecho || '', paraBlocos(t), a.ultimo)) { const e = etapasDe().find((x) => x.comentario && P.chave(x.comentario).includes(P.chave(a.trecho || '-'))); throw new R.Corrigivel(e ? `“${a.trecho}” não está na observação: é o comentário de ${e.id} “${e.nome}”.` : `Não encontrei “${a.trecho}” na observação.`); }
      c.feito(`trocou na observação ${aspas(a.trecho, 120)} por ${aspas(t, 160)}`);
    });
    const tudo = a.modo === 'reescrever' || a.modo === 'apagar', brancas = !tudo && a.linhas && atual().observacao ? Array.from({ length: a.linhas }, () => ({ type: 'paragraph' })) : [];
    if (a.linhas && !t && !brancas.length) throw new R.Recusa('A observação ainda está vazia: diga o que escrever.');
    await c.passo('observacao', tudo ? 'Reescrevendo a observação' : 'Escrevendo na observação', () => {
      if (tudo) reescrever(paraBlocos(t && comMencoes(t))); else acrescentar([...brancas, ...(t || !brancas.length ? paraBlocos(a.linhas === undefined ? a.texto || '' : t, { vazias: true }) : [])], { naVazia: a.na_vazia });
      c.feito(tudo ? t ? 'reescreveu a observação' : 'apagou a observação' : t ? `acrescentou na observação: ${aspas(t, 200)}` : 'pulou uma linha na observação');
    }); if (!tudo) irAoFim();
  } },
  observacao_tabela: { inicio: () => 'observacao', async fazer(a, c) {
    R.exigirAberto(); lerDaTela(); let nova = a.acao === 'criar'; const n = (v) => Number.isInteger(+v) && +v > 0 ? +v : undefined, t = dito(a.texto), titulos = nova ? titulosDitos(pedido) : [];
    if (titulos.length) { await c.passo('observacao', 'Criando a tabela', () => { mudarTabela({ acao: 'criar', linhas: n(a.linhas) || 2, colunas: titulos.length }); titulos.forEach((x, i) => mudarTabela({ acao: 'escrever', linha: '1', coluna: String(i + 1), conteudo: paraBlocos(x)[0].content })); c.feito(`criou na observação a tabela ${titulos.join(', ')}`); }); return irAoFim(); }
    if (nova && t && (a.linha || a.coluna) && JSON.stringify(atual().observacao || '').includes('"table"')) a = { ...a, acao: 'escrever' }, nova = false; // "na tabela, na segunda linha, escreve ata", e a IA mandou criar outra
    if (nova && t && (a.linha || a.coluna)) throw new R.Corrigivel('Não há tabela na observação: crie primeiro, com os títulos das colunas.');
    await c.passo('observacao', nova ? 'Criando a tabela' : 'Mudando a tabela', () => { mudarTabela({ acao: a.acao, linhas: n(a.linhas), colunas: n(a.colunas), linha: dito(a.linha), coluna: dito(a.coluna), tabela: n(a.tabela), conteudo: t ? paraBlocos(t.replace(/\s*\n\s*/g, ' '))[0].content : [] }); c.feito(`tabela da observação: ${[a.acao, dito(a.linha) && `linha ${a.linha}`, dito(a.coluna) && `coluna ${a.coluna}`, t && JSON.stringify(t)].filter(Boolean).join(', ')}`); }); if (nova) irAoFim();
  } },

  /* ---- Documentos ---- */
  documento_abrir: { async fazer(a, c) { if (a.entre?.length > 1) throw new Duvida('Qual documento?', a.entre.map((id) => ({ ref: id, nome: nomeDe(id) })), (v) => ({ nome: 'documento_abrir', args: { documento: v } })); const d = abertoOu('documento', a.documento, (v) => ({ nome: 'documento_abrir', args: { documento: v } })); c.rotulo(`Abrindo ${d.nome}`); await levar(elemento(d.id), c.sinal, 130); await ver(d); c.agora(); c.feito(`abriu o documento ${d.id} "${d.nome}"`); } },
  documento_excluir: { depois: true, async fazer(a, c) {
    R.exigirAberto(); const aberto = docAberto(), ds = aberto && !lista(a.documentos).length ? [aberto] : varios('documento', lista(a.documentos), 'documento_excluir', a, 'documentos'); if (!ds.length) throw new R.Recusa('Qual documento?'); fecharDoc(); const refs = ds.map((d) => d.id); await levar(elemento(refs[0]), c.sinal, 130);
    if (!await c.confirmar({ ref: refs[0], refs, texto: textoDeExcluir('d', ds), sim: 'Excluir' })) return;
    await c.passo(null, 'Excluindo', () => { ds.forEach((d) => excluirDoc(d.id)); c.feito(`excluiu ${ds.map((d) => d.nome).join(', ')}`); });
  } },

  /* ---- Etapas ---- */
  etapa_criar: { inicio: () => 'nova', async fazer(a, c) {
    const nome = maiuscula(dito(a.nome)); if (!nome) throw new R.Recusa('Qual é o nome da etapa?'); R.exigirAberto(); const g = gente(a.responsaveis), antes = vizinha(a, c);
    const campos = { nome, inicio: data(a.inicio, 'início') || null, fim: data(a.fim, 'fim') || null, responsaveis: g.ok, comentario: dito(a.comentario) || '' };
    const id = await c.passo(antes ? antes.id : 'nova', `Criando ${nome}`, () => { const n = R.novaEtapa(campos, antes?.id); if (a.status === 'Iniciada') R.statusEtapa(n, 'Iniciada'); c.feito(`criou a etapa ${n} "${nome}" (${intervalo(campos)}${g.ok.length ? ', ' + g.ok.join(', ') : ''})`); return n; });
    await dormir(140, c.sinal); if (a.status === 'Concluída') await ACOES.etapa_atualizar.fazer({ etapa: id, status: a.status }, c);
    depoisDaGente(c, g, (r) => ({ nome: 'etapa_atualizar', args: { etapa: id, responsaveis: r } }));
  } },
  etapa_atualizar: { async fazer(a, c) {
    if (soDoOutro(a.etapa, P.acharEtapa, P.acharTarefa)) return ACOES.tarefa_atualizar.fazer({ tarefa: a.etapa, titulo: a.nome, responsaveis: a.responsaveis, responsaveis_modo: a.responsaveis_modo, no_lugar_de: a.no_lugar_de, status: { 'Concluída': 'Finalizada', Iniciada: 'Em andamento', 'Não iniciada': 'Não iniciada' }[a.status] }, c);
    const e = um('etapa', a.etapa, (v) => ({ nome: 'etapa_atualizar', args: { ...a, etapa: v } })), id = e.id, n = dito(a.nome), quem = responsaveisFinais(a, e.responsaveis), g = quem.g, inicio = data(a.inicio, 'início'), fim = data(a.fim, 'fim'), muda = [];
    if (a.status && a.status !== 'Concluída' && e.status === 'Concluída') await mudarStatusEtapa(id, a.status, c);
    if (n && n !== e.nome) muda.push(['nome', 'o nome', { nome: n }]);
    if (inicio || fim) { if (a.so_inicio && inicio && e.fim && inicio > e.fim) a = { ...a, so_inicio: false }; // o início passaria do fim: a etapa anda inteira
      const d = R.datasNovas(e, { inicio, fim, so_inicio: a.so_inicio }); for (const k of ['inicio', 'fim']) if (d[k] !== e[k]) muda.push([k, k === 'inicio' ? 'o início' : 'o fim', { [k]: d[k] }]); }
    if (quem.mudou && String(quem.final) !== String(e.responsaveis)) muda.push(['responsaveis', 'o responsável', { responsaveis: quem.final }]);
    if (a.comentario !== undefined && dito(a.comentario) !== e.comentario) muda.push(['comentario', 'o comentário', { comentario: dito(a.comentario) || '' }]);
    if (['inicio', 'fim'].includes(a.sem_data) && e[a.sem_data]) muda.push([a.sem_data, a.sem_data === 'inicio' ? 'o início' : 'o fim', { [a.sem_data]: null }]);
    /* As duas datas entram juntas: uma de cada vez poderia passar por um intervalo ao contrário. */
    const datas = muda.filter(([k]) => k === 'inicio' || k === 'fim');
    for (const [k, nome, campos] of muda) { if (k === 'fim' && datas.length === 2) continue; const tudo = k === 'inicio' && datas.length === 2 ? { ...datas[0][2], ...datas[1][2] } : campos; await c.passo(`${id}.${k}`, `Mudando ${nome} de ${tab.etapas[id].nome}`, () => { R.mudarEtapa(id, tudo); c.feito(`${id} "${tab.etapas[id].nome}": ${Object.entries(tudo).map(([x, v]) => `${x} ${Array.isArray(v) ? v.join(', ') || 'vazio' : v || 'vazio'}`).join(', ')}`); }); if (k === 'inicio' && datas.length === 2) acender(elemento(`${id}.fim`)); }
    if (a.status && a.status !== tab.etapas[id].status) await mudarStatusEtapa(id, a.status, c);
    depoisDaGente(c, g, (r) => ({ nome: 'etapa_atualizar', args: { etapa: id, responsaveis: r, responsaveis_modo: a.responsaveis_modo } }));
  } },
  etapa_deslocar_datas: { async fazer(a, c) {
    R.exigirAberto(); const n = Number(a.quantidade); if (!Number.isInteger(n) || !n || Math.abs(n) > 730) throw new R.Corrigivel('Quantos dias?'); let falados = lista(a.etapas); const todas = !falados.length || falados.some((x) => /^tod[ao]s?\b/i.test(x)); let es;
    if (dito(a.a_partir_de)) { const e = um('etapa', a.a_partir_de, (v) => ({ nome: 'etapa_deslocar_datas', args: { ...a, a_partir_de: v } })); es = atual().etapas.slice(atual().etapas.indexOf(e.id)); } else es = todas ? atual().etapas : varios('etapa', falados, 'etapa_deslocar_datas', { ...a, etapas: falados }, 'etapas').map((e) => e.id);
    const vale = es.filter((id) => tab.etapas[id].status !== 'Concluída' && !tab.etapas[id].reuniao && (tab.etapas[id].inicio || tab.etapas[id].fim)); if (!vale.length) throw new R.Recusa(es.length === 1 ? `“${tab.etapas[es[0]].nome}” ${tab.etapas[es[0]].status === 'Concluída' ? 'está concluída. Reabra a etapa para mudar.' : 'não tem datas.'}` : 'Nenhuma etapa aberta com datas.');
    const verbo = n > 0 ? 'Adiando' : 'Antecipando';
    for (const id of vale) { await c.passo(`${id}.inicio`, `${verbo} ${tab.etapas[id].nome}`, () => { const d = R.deslocada(tab.etapas[id], n, a.unidade); R.mudarEtapa(id, d); c.feito(`${id} "${tab.etapas[id].nome}": ${intervalo(d)}`); }, vale.length > 2 ? 110 : 200); acender(elemento(`${id}.fim`)); }
  } },
  etapa_reordenar: { async fazer(a, c) {
    const refazer = (k) => (v) => ({ nome: 'etapa_reordenar', args: { ...a, [k]: v } }), e = um('etapa', a.etapa, refazer('etapa')), l = atual().etapas.filter((x) => x !== e.id); let i;
    if (Number.isInteger(a.mover) && a.mover && !dito(a.antes_de) && !dito(a.depois_de)) i = Math.min(l.length, Math.max(0, atual().etapas.indexOf(e.id) + a.mover)); else if (dito(a.antes_de)) i = l.indexOf(um('etapa', a.antes_de, refazer('antes_de')).id); else if (dito(a.depois_de)) i = l.indexOf(um('etapa', a.depois_de, refazer('depois_de')).id) + 1; else if (Number.isInteger(a.posicao) && a.posicao) i = a.posicao < 0 ? l.length + 1 + a.posicao : Math.min(a.posicao - 1, l.length); else throw new R.Corrigivel(`Para onde vai “${e.nome}”?`);
    await c.passo(e.id, `Movendo ${e.nome}`, () => { R.moverEtapa(e.id, Math.max(0, i)); c.feito(`moveu ${e.id} "${e.nome}" para a posição ${atual().etapas.indexOf(e.id) + 1}`); return e.id; });
  } },
  etapa_excluir: { depois: true, async fazer(a, c) {
    R.exigirAberto(); const es = [...new Set(varios('etapa', lista(a.etapas), 'etapa_excluir', a, 'etapas'))]; if (!es.length) throw new R.Recusa('Qual etapa?'); const refs = es.map((e) => e.id); await levar(elemento(refs[0]), c.sinal, 130);
    if (!await c.confirmar({ ref: refs[0], refs, texto: textoDeExcluir('e', es), sim: 'Excluir' })) return;
    await c.passo(null, 'Excluindo', () => { refs.forEach(R.excluirEtapa); c.feito(`excluiu ${es.map((e) => `${e.id} "${e.nome}"`).join(', ')}`); });
  } },

  /* ---- Tarefas ---- */
  tarefa_criar: { async fazer(a, c) {
    const e = um('etapa', a.etapa, (v) => ({ nome: 'tarefa_criar', args: { ...a, etapa: v } })), titulos = Array.isArray(a.titulos) ? lista(a.titulos) : [a.titulos].filter(Boolean), g = gente(a.responsaveis), ids = []; if (!titulos.length) throw new R.Recusa('Qual é a tarefa?');
    c.rotulo(`Criando ${plural(titulos.length, 'a tarefa', 'tarefas')}`); await levar(elemento(`${e.id}.tarefas`), c.sinal, 130); await abrirTarefas(e.id);
    for (const [i, titulo] of titulos.entries()) { await c.passo(null, null, () => { const id = R.novaTarefa(e.id, { titulo: maiuscula(titulo.trim()), responsaveis: g.ok, prioridade: semNada(a.prioridade), tipo: semNada(a.tipo), status: a.status || 'Não iniciada' }); ids.push(id); c.feito(`criou a tarefa ${id} "${titulo.trim()}" em ${e.id}`); return id; }); await levar(elemento(ids[i]), c.sinal, 90); }
    if (dito(a.prazo)) c.nota('Tarefa não tem prazo no ProjetosRJ; criei sem.'); depoisDaGente(c, g, (r) => ({ nome: 'tarefa_atualizar', args: { tarefas: ids, responsaveis: r } }));
  } },
  tarefa_atualizar: { async fazer(a, c) {
    /* A IA pôs a etapa no lugar da tarefa, e ninguém falou em tarefa: é da etapa em jogo. */
    const e_ = /^e\d+$/i.exec(String(a.tarefa || (!a.tarefas?.length && a.etapa) || '').trim())?.[0].toLowerCase(); if (e_ && !/\btarefas?\b/i.test(pedido) && pedido && [...apontados, ...pilha].includes(e_) && !a.prioridade && !a.tipo) return ACOES.etapa_atualizar.fazer({ etapa: e_, nome: a.titulo, responsaveis: a.responsaveis, responsaveis_modo: a.responsaveis_modo, no_lugar_de: a.no_lugar_de, status: { Finalizada: 'Concluída', 'Em andamento': 'Iniciada', 'Não iniciada': 'Não iniciada' }[a.status] }, c);
    if (/^tod[ao]s?\b/i.test(a.tarefa || '')) { // "todas" com etapa são as tarefas dela; numa etapa sem tarefas, a pessoa falava da etapa
      const e = dito(a.etapa) && um('etapa', a.etapa, (v) => ({ nome: 'tarefa_atualizar', args: { ...a, etapa: v } })); a = { ...a, tarefa: undefined, etapa: undefined, tarefas: e ? e.tarefas : P.todasTarefas().map((t) => t.id) }; if (e && !e.tarefas.length) a.tarefa = e.nome;
    }
    if (soDoOutro(a.tarefa, P.acharTarefa, P.acharEtapa) && !/^e\d+$/i.test(a.tarefa)) return ACOES.etapa_atualizar.fazer({ etapa: a.tarefa, nome: a.titulo, responsaveis: a.responsaveis, responsaveis_modo: a.responsaveis_modo, no_lugar_de: a.no_lugar_de, status: { Finalizada: 'Concluída', 'Em andamento': 'Iniciada', 'Não iniciada': 'Não iniciada' }[a.status] }, c);
    const falados = Array.isArray(a.tarefas) && a.tarefas.length ? lista(a.tarefas) : [a.tarefa].filter(Boolean).map(String), ts = [...new Set(falados.flatMap((f, i) => /^e\d+$/i.test(f.trim()) && tab.etapas[f.trim().toLowerCase()] ? tarefasDe(tab.etapas[f.trim().toLowerCase()]) : um('tarefa', f, (v) => ({ nome: 'tarefa_atualizar', args: { ...a, tarefa: undefined, tarefas: falados.map((x, j) => j === i ? v : x) } }))))]; if (!ts.length) throw new (falados.length ? R.Recusa : R.Corrigivel)(falados.length ? 'Esta etapa não tem tarefas.' : 'Qual tarefa?');
    const destino = dito(a.etapa) && um('etapa', a.etapa, (v) => ({ nome: 'tarefa_atualizar', args: { ...a, etapa: v } })); const campos = {};
    if (dito(a.titulo) && ts.length === 1) campos.titulo = dito(a.titulo); for (const k of ['status', 'prioridade', 'tipo']) if (dito(a[k])) campos[k] = semNada(a[k]); const g = responsaveisFinais(a.responsaveis_modo === 'tirar' ? { ...a, responsaveis: [] , responsaveis_modo: 'trocar' } : a, []).g, temGente = a.responsaveis !== undefined;
    for (const t of ts) {
      const quem = responsaveisFinais(a, t.responsaveis); if (temGente && quem.mudou) campos.responsaveis = quem.final; const novos = Object.fromEntries(Object.entries(campos).filter(([k, v]) => String(t[k] ?? '') !== String(v ?? ''))) /* o que já está assim não é mudança: contar como feito calava a resposta */, primeiro = Object.keys(novos)[0]; if (t === ts[0]) await abrirTarefas(t.id); if (primeiro) await c.passo(`${t.id}.${primeiro}`, `Mudando ${t.titulo}`, () => { R.mudarTarefa(t.id, novos); c.feito(`${t.id} "${tab.tarefas[t.id].titulo}": ${Object.entries(novos).map(([k, v]) => `${k} ${v}`).join(', ')}`); }, ts.length > 2 ? 100 : 180);
      const de = etapaDaTarefa(t.id); if (destino && destino.id !== de.id) { await c.passo(t.id, `Movendo ${t.titulo}`, () => { R.moverTarefa(t.id, de.id, destino.id); c.feito(`moveu ${t.id} "${t.titulo}" para ${destino.id}`); }); acender(elemento(t.id)); }
    }
    depoisDaGente(c, g, (r) => ({ nome: 'tarefa_atualizar', args: { tarefas: ts.map((t) => t.id), responsaveis: r, responsaveis_modo: a.responsaveis_modo } }));
  } },
  tarefa_trocar_responsavel: { async fazer(a, c) {
    const quem = (f, k) => { const l = pessoa(f); if (l.length === 1) return l[0]; const nomes = l.length ? l : quemExiste(f); if (!nomes.length) throw new R.Recusa(`Não encontrei “${f}” entre as pessoas e áreas.`); throw new Duvida(l.length ? `Qual ${f}?` : `Não encontrei “${f}” entre as pessoas e áreas.`, nomes.map((n) => ({ nome: n, valor: n })), (v) => ({ nome: 'tarefa_trocar_responsavel', args: { ...a, [k]: v } })); };
    const de = quem(a.de, 'de'), para = quem(a.para, 'para'), so = dito(a.etapa) && um('etapa', a.etapa, (v) => ({ nome: 'tarefa_trocar_responsavel', args: { ...a, etapa: v } })), ts = (so ? tarefasDe(so) : P.todasTarefas()).filter((t) => t.responsaveis.includes(de)); if (!ts.length) throw new R.Recusa(`${de} não tem tarefas ${so ? 'nesta etapa' : 'neste projeto'}.`);
    await abrirTarefas(ts[0].id); for (const t of ts) { await c.passo(`${t.id}.responsaveis`, `Passando tarefas para ${para}`, () => { R.mudarTarefa(t.id, { responsaveis: [...new Set(t.responsaveis.map((r) => r === de ? para : r))] }); c.feito(`${t.id} "${t.titulo}": de ${de} para ${para}`); }, ts.length > 2 ? 130 : 200); }
  } },
  tarefa_conversa: { async fazer(a, c) {
    const t = um('tarefa', a.tarefa, (v) => ({ nome: 'tarefa_conversa', args: { tarefa: v } })), nao = motivoParaNaoAbrir(etapaDaTarefa(t.id).id); if (nao) throw new R.Recusa(nao); await abrirTarefas(t.id); const el = elemento(`${t.id}.comentarios`); await levar(el, c.sinal, 130); if (!el?.matches('button')) throw new R.Recusa('A tarefa ainda não apareceu na tela. Tente de novo.');
    c.agora(); if (el.getAttribute('aria-expanded') !== 'true') el.click(); c.feito(`abriu os comentários de ${t.id}`);
  } },
  tarefa_excluir: { depois: true, async fazer(a, c) {
    R.exigirAberto(); const ts = [...new Set(varios('tarefa', lista(a.tarefas), 'tarefa_excluir', a, 'tarefas'))]; if (!ts.length) throw new R.Recusa('Qual tarefa?'); const refs = ts.map((t) => t.id); await abrirTarefas(refs[0]); await levar(elemento(refs[0]), c.sinal, 130);
    if (!await c.confirmar({ ref: refs[0], refs, texto: textoDeExcluir('t', ts), sim: 'Excluir' })) return;
    await c.passo(null, 'Excluindo', () => { refs.forEach(R.excluirTarefa); c.feito(`excluiu ${ts.map((t) => `${t.id} "${t.titulo}"`).join(', ')}`); });
  } }
};

/** Ir a um item sempre mostra que chegou: a seta vai até ele e ele se destaca, mesmo que já estivesse à vista. Sem c, quem leva a seta é o maestro. */
function chegar(id, c) { if (!c || docAberto()) return irPara(id); return (id[0] === 't' ? abrirTarefas(id) : Promise.resolve()).then(() => levar(elemento(id), c.sinal, 200)).then(() => irPara(id)); }

/* Lugar da etapa nova. A IA às vezes manda antes_de sem ninguém pedir, até com etapa que ainda vai criar:
   só vale se a pessoa falou de lugar, e etapa não encontrada nunca impede a criação. */
function vizinha(a, c) {
  if (pedido && !/\b(antes|depois|entre|logo|apos|comeco|inicio|primeir\w*|cima|baixo)\b/.test(pedido.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase())) return null;
  const k = dito(a.antes_de) ? 'antes_de' : dito(a.depois_de) ? 'depois_de' : null; if (!k) return null;
  if (!P.acharEtapa(a[k]).length) { c.nota(`Não encontrei a etapa “${a[k]}”; a nova ficou no fim.`); return null; }
  const e = um('etapa', a[k], (v) => ({ nome: 'etapa_criar', args: { ...a, [k]: v } })); return k === 'antes_de' ? e : tab.etapas[atual().etapas[atual().etapas.indexOf(e.id) + 1]] || null;
}
async function mudarStatusEtapa(id, status, c) {
  const e = tab.etapas[id], n = R.abertas(e).length;
  if (status === 'Concluída' && n && e.inicio && e.fim && e.responsaveis.length) {
    await c.passo(`${id}.status`, `Concluindo ${e.nome}`, () => { R.abertas(e).forEach((t) => R.mudarTarefa(t.id, { status: 'Finalizada' })); R.statusEtapa(id, status); c.feito(`concluiu ${id} "${e.nome}" e suas ${n} tarefas abertas`); }); return;
  }
  await c.passo(`${id}.status`, status === 'Concluída' ? `Concluindo ${e.nome}` : `Mudando o status de ${e.nome}`, () => { R.statusEtapa(id, status); c.feito(`${id} "${e.nome}": ${status}`); });
}

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { pedido = ''; apontados = []; pilha = []; listas = new Set(); });
