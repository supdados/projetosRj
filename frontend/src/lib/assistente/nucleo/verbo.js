// @ts-nocheck
/* O sentido do verbo conforme a tela. "Fecha" é fechar ou recolher o que está aberto, e nunca concluir.
   Duas entradas: lerVerbo, antes da IA, quando a fala inteira é clara; e acertarVerbo, depois dela, para o que ela leu ao contrário.
   As funções do mapa (mapa/acoes.json) dizem à IA o mesmo que está aqui. */
import { FIXOS } from './dados.js';
import { atual, etapaDaTarefa, etapasDe, tab } from './loja.js';
import { acaoDe, palavras, simples } from './mapa.js';
import { chave, cobreTudo, palavrasEmComum } from './procurar.js';
import { tarefasAbertas } from './tela.js';
import { docAberto } from './documentos.js';
import { porCima, temAberto } from './andar.js';
import { candidatos, naOrdemDaTela } from './acoes.js';
import { alvos } from './lote.js';
import { ordenar } from './onde.js';
import * as lugar from './lugar.js';
import { jaFechada } from './direto.js';

const conjunto = (s) => new Set(s.split(' '));
const VERBOS = { fecha: conjunto('fecha fechar feche'), sai: conjunto('sai sair saia'), esconde: conjunto('esconde esconder esconda recolhe recolher recolha'), abre: conjunto('abre abrir abra'), baixa: conjunto('baixa baixar baixe'),
  apaga: conjunto('apaga apagar apague limpa limpar limpe tira tirar tire remove remover remova deleta deletar delete exclui excluir exclua'), conclui: conjunto('conclui concluir conclua finaliza finalizar finalize encerra encerrar encerre termina terminar termine') };
const COISAS = conjunto('documento arquivo janela janelinha lista listinha menu observacao processos tudo pdf imagem aba abas painel etapa fase tarefa tarefas ela ele'), MAIS = { abre: conjunto('novo novamente outra vez'), apaga: conjunto('campo celula texto conteudo valor daqui dali'), conclui: conjunto('tarefa item') };
const nomeDe = (id) => tab.etapas[id]?.nome || tab.tarefas[id]?.titulo || '';
const pronto = (id, args = {}, completo = false) => ({ acao: acaoDe(id), funcao: acaoDe(id).funcao, args, completo });

/** A fala inteira em peças: que verbo é, e o que sobrou de nome. null quando não é um destes verbos, há dois, ou há pergunta ou "não". */
function pecas(texto) {
  const ws = simples(texto).split(' ').filter(Boolean); if (!ws.length || ws.length > 14 || texto.includes('?') || ws.includes('nao') || palavras.perguntas.has(ws[0])) return null;
  const achados = ws.flatMap((w) => Object.keys(VERBOS).filter((k) => VERBOS[k].has(w))); if (achados.length !== 1) return null; const verbo = achados[0];
  return { verbo, ws, sobra: ws.filter((w) => !VERBOS[verbo].has(w) && !palavras.neutras.has(w) && !palavras.hesitacao.has(w) && !COISAS.has(w) && !MAIS[verbo]?.has(w)) };
}
const etapasDitas = (sobra) => sobra.length ? etapasDe().filter((e) => cobreTudo(sobra, e.nome)) : [];
/** Antes da IA: a ação da fala clara, ou null. apontado: o item debaixo do mouse. livre: nada foi perguntado e ninguém espera resposta. emCurso: já há conversa.
    lerVerbo('fecha o protótipo das telas') → { acao: tarefas.esconder, funcao: 'tarefas_mostrar', args: { etapas: ['e2'], mostrar: false } } */
export function lerVerbo(texto, { apontado = null, livre = true, emCurso = false, foco = [] } = {}) {
  const x = pecas(texto); if (!x) return null; const { verbo, ws, sobra } = x; if (verbo === 'apaga') return livre ? apagar(ws, sobra) : null; if (verbo === 'conclui') return livre && !sobra.length ? concluir(ws, foco) : null; const d = docAberto(), ditas = etapasDitas(sobra), tem = (...l) => l.some((w) => ws.includes(w));
  if (verbo === 'baixa') return d && !sobra.length && !tem('mais', 'pouco', 'pagina', 'tela', 'ate', 'tudo', 'pra', 'para') ? pronto('documento.baixar', { documento: d.id }) : null; // com ele na frente, "baixa" é o botão Baixar
  if (verbo === 'abre') return !d && ditas.length === 1 && !tem('uma', 'um', 'tarefas', 'ela', 'ele', 'lista') && !(tem('novo', 'novamente', 'vez') && ditas[0].status === 'Concluída') ? pronto('tarefas.mostrar', { etapas: [ditas[0].id], mostrar: true }) : null;
  const abertas = ditas.filter((e) => tarefasAbertas.has(e.id)), recolher = (id) => pronto('tarefas.esconder', { etapas: [id], mostrar: false });
  if (d) return !sobra.length || ditas.length || cobreTudo(sobra, d.nome.replace(/[-_.]/g, ' ')) ? pronto('tela.fechar', {}, !sobra.length) : null; // a janela ganha do que está atrás
  if (abertas.length === 1) return recolher(abertas[0].id); if (sobra.length && !ditas.length) return null;
  if (porCima()) return verbo === 'esconde' ? null : pronto('tela.fechar', {}, !sobra.length);
  if (!sobra.length && tarefasAbertas.size) { const x = apontado || foco.length === 1 && foco[0], e = x && !tem('tudo') && ws.length > 1 && (tab.etapas[x] || etapaDaTarefa(x)); return e && tarefasAbertas.size > 1 && tarefasAbertas.has(e.id) ? recolher(e.id) : pronto('tela.fechar', {}, true); }
  if (verbo === 'esconde' || tem('tarefas') || !livre) return null;
  if (!sobra.length) { const x = apontado || foco.length === 1 && foco[0]; return x && x[0] !== 'd' && tem('ela', 'ele', 'essa', 'esta', 'etapa', 'fase', 'tarefa') ? jaFechada(x) : pronto('tela.fechar', {}, true); }
  if (verbo === 'sai') return emCurso ? null : pronto('tela.fechar'); // "sai da homologação" não diz quem sai
  return ditas.length === 1 ? jaFechada(ditas[0].id) : pronto('tela.fechar'); // nada aberto: a tela diz
}

/* ---- "Apaga", com o ponteiro num campo: só o campo ---- */
const DITO = [[/^(?:responsavel|responsaveis)$/, 'responsaveis'], [/^(?:inicio|comeco)$/, 'inicio'], [/^(?:fim|final|prazo|termino)$/, 'fim'], [/^comentario$/, 'comentario'], [/^prioridade$/, 'prioridade'], [/^tipo$/, 'tipo']];
const PROJETO = { descricao: { descricao_curta: '' }, orgao: { orgao: '' }, prioridade: { prioridade: 'Sem prioridade' }, tipo: { tipo_entrega: 'Sem tipo' }, especial: { projeto_especial: 'Sem categoria' } }, FIXO = { titulo: 'O título', nome: 'O nome', status: 'O status', area: 'A Área Responsável', datas: 'O período' };
const PALAVRA = { data: /^(?:inicio|fim)$/, observacao: /^(?:comentario|observacao)$/, nota: /^comentario$/, nome: /^(?:nome|titulo)$/, titulo: /^titulo$/, descricao: /^(?:descricao|nome)$/, status: /^status$/, orgao: /^orgao$/, objetivo: /^objetivo$/, resultado: /^resultado$/, indicadores: /^indicadores$/, link: /^link:/ };
/** O pedido que esvazia o campo ('e3.fim', 'descricao'), ou o que dizer quando ele não pode ficar vazio. */
function esvaziar(ref) {
  const [id, campo] = /^[et]\d/.test(ref) ? ref.split('.') : [null, ref], tipo = id && (id[0] === 'e' ? 'etapa' : 'tarefa'), nao = (t) => ({ dizer: t, itens: id ? [id] : [] }); if (tipo && !campo) return nao(`Apagar o quê? Para excluir a ${tipo}, diga “exclui essa ${tipo}”.`);
  if (FIXO[campo]) return nao(`${FIXO[campo]} não pode ficar vazi${campo === 'area' ? 'a' : 'o'}.${tipo ? ` Para excluir a ${tipo}, diga “exclui essa ${tipo}”.` : ''}`);
  if (tipo && !acaoDe(`${tipo}.${campo}`)) return nao('Aqui não há campo para apagar.'); // na tela real o ponteiro também para em botões: “Adicionar nova tarefa”, comentários, arquivar
  if (tipo === 'etapa') return pronto(`etapa.${campo}`, { etapa: id, ...(campo === 'responsaveis' ? { responsaveis: [] } : campo === 'comentario' ? { comentario: '' } : { sem_data: campo }) });
  if (tipo) return pronto(`tarefa.${campo}`, { tarefa: id, ...(campo === 'responsaveis' ? { responsaveis: [] } : { [campo]: `Sem ${campo}` }) });
  if (PROJETO[campo]) return pronto('projeto.titulo', PROJETO[campo]); if (['objetivo', 'resultado', 'indicadores'].includes(campo)) return { ...pronto('projeto.titulo', { apagar: campo }), funcao: 'projeto_definir_metas_eegd' };
  if (campo === 'observacao') return { ...pronto('projeto.titulo', { modo: 'apagar' }), funcao: 'observacao_escrever' };
  if (campo?.startsWith('link:')) { const k = campo.slice(5), l = k[0] === '+' ? atual().personalizados[+k.slice(1)] : atual().links[k] && { nome: FIXOS[k] }; return l ? { ...pronto('projeto.titulo', { nome: l.nome, tirar: true }), funcao: 'projeto_definir_links' } : nao('Este link já está vazio.'); } return null;
}
function apagar(ws, sobra) {
  const p = lugar.ponteiro(); if (!p || ws.some((w) => ['etapa', 'fase', 'tarefa', 'tarefas', 'tudo', 'tela', 'pagina', 'parte', 'secao', 'documento', 'arquivo', 'mais', 'uma', 'um'].includes(w)) || p.id?.[0] === 'd' || docAberto()) return null; const [id, campo] = p.id ? p.ref.split('.') : [null, p.ref];
  if (p.por === 'Seta' && ws.some((w) => /^tir/.test(w))) return null; // "tira isso", logo depois de uma mudança, pode ser voltar atrás
  const fala = sobra.length ? sobra : ws.filter((w) => w === 'observacao'); if (fala.length > 1) return null; if (!fala.length) return id && (!campo || campo === 'lixeira') ? pronto(id[0] === 'e' ? 'etapa.excluir' : 'tarefa.excluir', { [id[0] === 'e' ? 'etapas' : 'tarefas']: [id] }) : esvaziar(p.ref);
  if (campo && PALAVRA[fala[0]]?.test(campo)) return esvaziar(p.ref); const dito = DITO.find(([r]) => r.test(fala[0]))?.[1]; if (!dito || dito !== campo && !id) return null; // sem linha, só o campo em que está
  return id && !({ e: ['responsaveis', 'inicio', 'fim', 'comentario'], t: ['responsaveis', 'prioridade', 'tipo'] }[id[0]].includes(dito)) ? null : esvaziar(id ? `${id}.${dito}` : dito);
}
/* ---- "Conclui", sem dizer o quê ---- */
const ELA = ['ela', 'ele', 'isso', 'isto', 'esse', 'essa', 'este', 'esta'], fim = (id) => id[0] === 'e' ? ['etapa_atualizar', { etapa: id, status: 'Concluída' }] : ['tarefa_atualizar', { tarefa: id, status: 'Finalizada' }];
const pronta = (id) => { const [funcao, args] = fim(id); return { ...pronto('etapa.concluir', args), funcao }; };
function concluir(ws, foco) {
  const tem = (...l) => l.some((w) => ws.includes(w)); if (tem('tudo', 'mais', 'tarefas', 'documento', 'arquivo', 'observacao', 'lista', 'menu', 'uma', 'um') || docAberto()) return null;
  const p = lugar.ponteiro()?.id, id = p && tem('etapa', 'fase') ? etapaDaTarefa(p)?.id || p : p; if (id && id[0] !== 'd' && !(tem('tarefa') && id[0] === 'e')) return pronta(id);
  const l = foco.filter((x) => tab.etapas[x] || tab.tarefas[x]); if (tem(...ELA) && l.length !== 1) return null; return l.length === 1 && !(tem('tarefa') && l[0][0] === 'e') && !(tem('etapa', 'fase') && l[0][0] === 't') ? pronta(l[0]) : pronto('etapa.concluir', { status: 'Concluída' });
}
const falado = (nome, args) => { const k = nome === 'tarefa_atualizar' ? 'tarefa' : 'etapa'; return /^(?:etapa|tarefa)_atualizar$/.test(nome) && concluida(args) && typeof args[k] === 'string' && args[k] ? { k, l: candidatos(k, args[k]) } : null; };
/** O nome que serve para dois itens vira um id quando o lugar ou a conversa dizem qual. */
export function comItem(nome, args) { const f = falado(nome, args); return f?.l.length === 1 ? { ...args, [f.k]: f.l[0].id } : args; }
/** Concluir sem dizer qual, ou com um nome que serve para dois: os que ainda dá para concluir, na ordem da tela. null quando a chamada já diz. { faz }: o ponteiro, a janela, a lista aberta ou o assunto já dizem qual, e não há o que perguntar. */
export function qualConcluir(nome, args, fala = '') {
  const f = falado(nome, args), monta = (texto, ids, seguir) => ids.length ? { texto, opcoes: ids.map((id) => ({ ref: id, nome: nomeDe(id) })), seguir } : null;
  if (f) return f.l.length < 2 ? null : monta(`Qual ${f.k}?`, naOrdemDaTela(f.k, f.l.slice(0, 9)).map((x) => x.id), (v) => ({ nome, args: { ...args, [f.k]: v } }));
  if (nome !== 'etapa_atualizar' || !concluida(args) || args.etapa || Object.keys(args).some((k) => !['status', 'corrige', 'etapa'].includes(k) && args[k] !== undefined)) return null;
  const l = etapasDe().flatMap((e) => [...(e.status !== 'Concluída' ? [e.id] : []), ...(tarefasAbertas.has(e.id) ? e.tarefas.filter((t) => tab.tarefas[t].status !== 'Finalizada') : [])]), r = ordenar(l), fortes = new Set(r.ordem.slice(0, 9)); if (r.folga && !['tarefas', 'vista'].includes(r.por)) return { faz: fim(r.primeiro) };
  return monta('Concluir o quê?', l.filter((id) => fortes.has(id)), (v) => { const [n, a] = fim(v); return { nome: n, args: a }; });
}

/* ---- Depois da IA ---- */
const CLARO = /\b(?:conclu|finaliz|encerr|termin|acab|pront|feit|entreg|complet|resolv)\w*/, FECHA = /\bfech(?:a|ar|e)\b/, concluida = (a) => ['Concluída', 'Finalizada'].includes(a?.status);
/** O pedaço da fala que trata do item, sem o nome dele: em "fecha o protótipo e conclui a homologação", cada um tem o seu verbo. */
function trecho(fala, id) {
  const nome = nomeDe(id), l = String(fala).split(/[,.;]+|\s(?:e|depois|aí)\s/iu).map(simples), meu = nome && l.find((p) => palavrasEmComum(p, nome)), n = new Set(chave(nome).split(' ').filter((w) => w.length > 2)); return (meu || l.join(' ')).split(' ').filter((w) => !n.has(chave(w))).join(' ');
}
const soFecha = (fala, id = '') => { const s = trecho(fala, id); return /\bfech/.test(s) && !CLARO.test(s); };
/** A IA quis concluir ou fechar por causa de "fecha": troca pela ação que cabe no que está aberto. Devolve [nome, args]. */
export function acertarVerbo(nome, args, fala) {
  const s = simples(fala || ''); if (nome === 'projeto_concluir' && s && !soFecha(fala) && !/\b(?:projeto|tudo|todo|inteiro)\b/.test(s) && !palavrasEmComum(s, atual().titulo)) return ['etapa_atualizar', { status: 'Concluída' }];
  if (/^(?:etapa|tarefa)_excluir$/.test(nome) && s.split(' ').some((w) => VERBOS.apaga.has(w)) && !/\b(?:etapas?|fases?|tarefas?)\b/.test(s)) { // sem dizer a etapa nem o nome, com o ponteiro num campo: só o campo
    const p = lugar.ponteiro(), l = [args.etapas ?? args.tarefas].flat().filter(Boolean).map(String); if (p && /\./.test(p.id ? p.ref : '.') && !/\.lixeira$/.test(p.ref) && p.id?.[0] !== 'd' && !l.some((x) => palavrasEmComum(s, nomeDe(x) || x))) { const r = esvaziar(p.ref); if (r) return r.dizer ? ['dizer', r] : [r.funcao, r.args]; }
  }
  if (nome === 'documento_baixar' && !docAberto() && !/\b(?:documentos?|arquivos?|anexos?|pdf|planilha|imagem|foto|apresentacao|ata|termo|cronograma)\b/.test(s) && !palavrasEmComum(s, String(args.documento || ''))) { // "essa aqui baixa", com o ponteiro numa tarefa, é a prioridade; nada de baixar arquivo que ninguém pediu
    const id = lugar.ponteiro()?.id; if (id?.[0] === 't') return ['tarefa_atualizar', { tarefa: id, prioridade: 'Baixa' }];
  }
  if (!FECHA.test(simples(fala || ''))) return [nome, args];
  if (nome === 'projeto_concluir') return soFecha(fala) ? temAberto() ? ['tela_fechar', {}] : ['dizer', { dizer: 'Nada aberto para fechar. Para concluir o projeto, diga “conclui o projeto”.' }] : [nome, args];
  if (nome === 'tarefas_mostrar' && String(args.mostrar) === 'false') { const l = [args.etapas].flat(), id = l.length === 1 && alvos('etapa_atualizar', { etapa: String(l[0] ?? '') })[0]; return !tab.etapas[id] || tarefasAbertas.has(id) ? [nome, args] : temAberto() && !palavrasEmComum(fala, nomeDe(id)) ? ['tela_fechar', {}] : ['dizer', jaFechada(id)]; }
  if (!/^(?:etapa|tarefa)_atualizar$/.test(nome) || !concluida(args)) return [nome, args]; const ids = alvos(nome, args), [id] = ids; if (!id) return soFecha(fala) ? ['tela_fechar', {}] : [nome, args]; if (!FECHA.test(trecho(fala, id)) || !soFecha(fala, id)) return [nome, args];
  if (docAberto()) return ['tela_fechar', {}]; const abertas = [...new Set(ids.map((x) => tab.etapas[x] ? x : etapaDaTarefa(x)?.id))].filter((x) => tarefasAbertas.has(x)); if (abertas.length) return ['tarefas_mostrar', { etapas: abertas, mostrar: false }];
  return !palavrasEmComum(fala, nomeDe(id)) && temAberto() ? ['tela_fechar', {}] : ['dizer', jaFechada(id)];
}
/** "Conclui", com a tela perguntando se exclui, não é sim; nem "apaga", quando ela pergunta se conclui. */
export const outroVerbo = (texto, pergunta = '') => { const s = simples(texto), q = simples(pergunta); return /\bconclu/.test(s) && /\b(?:exclui|apaga|tira)r\b/.test(q) || /\b(?:exclui|apaga)/.test(s) && /\bconcluir\b/.test(q); };
