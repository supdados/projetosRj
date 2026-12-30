// @ts-nocheck
import { aoSair } from '../ciclo';
/* A conversa desta sessão: cada fala, o que se fez com ela (com o valor de antes e o de depois), o que se respondeu e de que itens se falou.
   É a memória inteira: a IA lê daqui (paraIA), a conferência olha a pilha de itens e de valores daqui, e o "desfaz" da IA só alcança o que está aqui.
   Não há regra de entendimento neste arquivo; quem entende é a IA. */
import { atual, espiar, etapaDaTarefa, tab, voltar } from './loja.js';
import { br } from './datas.js';
import { PESSOAS } from './dados.js';
import { chave, palavrasEmComum } from './procurar.js';
import { simples } from './mapa.js';

const VALE = 600000, FALAS = 10, ALCANCE = 6, ESPERA_RESPOSTA = 90000; // dez minutos e dez falas para lembrar; seis falas para a IA poder desfazer
const turnos = []; let k = 0;
/* O que a mão fez e o que está aberto vêm da tela; ligados por fora, para este arquivo também rodar sem navegador. */
let mexeuDesde = () => false, ondeMouse = () => null, ultimoMexido = () => null, docAberto = () => null, tarefasAbertas = new Set(), apontando = () => true, sumiu = () => null, menuAberto = () => null;
export function ligarTela(x) { ({ mexeuDesde, ondeMouse, ultimoMexido, docAberto, tarefasAbertas, apontando = apontando, sumiu = sumiu, campoDoMenu: menuAberto = menuAberto } = x); }
const TIPO = { e: 'etapa', t: 'tarefa', d: 'documento' }, ehItem = (id) => /^[etd]\d+$/.test(id || '');
const existe = (id) => !!(tab.etapas[id] || tab.tarefas[id] || tab.documentos[id]), nomeDe = (id) => tab.etapas[id]?.nome || tab.tarefas[id]?.titulo || tab.documentos[id]?.nome || tab.projetos[id]?.titulo || id;
export const itensDe = (h) => [...new Set([...(h.mudancas || []).filter((m) => ['etapas', 'tarefas'].includes(m.t) && m.campo !== 'tarefas' && m.campo !== 'etapas').map((m) => m.id), ...(h.itens || [])])];

/** Uma fala entrou. O maestro completa o objeto enquanto trabalha: feito, extra, mudancas, itens, entendi. */
export function abrir(h) { const mao = apontado(); Object.assign(h, { mao, k: ++k, em: performance.now(), projeto: atual().id }); turnos.push(h); if (turnos.length > 60) turnos.shift(); return h; }
export const anotar = (pedido, dados = {}) => abrir({ pedido, feito: [], extra: '', mudancas: [], itens: [], fim: true, ...dados });
export function tirar(h) { const i = turnos.indexOf(h); if (i >= 0) turnos.splice(i, 1); return i; }
export const repor = (h) => turnos.splice(-1, 0, h);
export const ultima = (fora = new Set()) => turnos.findLast((h) => !fora.has(h)) || null;
/** A resposta da fala anterior falava disto? */
export const ultimaResposta = (r) => { const l = turnos.filter((h) => h.fim), h = l.at(-1); return !!h && /respondeu/.test(h.extra || '') && r.test(h.extra); };
export const recentes = (fora = new Set()) => turnos.filter((h) => !fora.has(h) && performance.now() - h.em < VALE).slice(-FALAS);
/** Ninguém falou nada há pouco: a frase pronta decide tudo sozinha. */
export const emCurso = () => recentes().length > 0;

/* ---- A mão da pessoa também é conversa ---- */
let campo = null; // { ref: 'e6', campo: 'inicio', em }: abriu o calendário de uma etapa
export const apontouCampo = (ref, qual) => { campo = { ref, campo: qual, em: performance.now() }; };
/** O item debaixo do mouse, se ele andou depois da última fala. Com uma fala em andamento, o que ela encontrou. */
export function apontado() { const h = turnos.at(-1); if (h && !h.fim) return existe(h.mao) ? h.mao : null; const d = docAberto()?.id; if (d && !itensDe(h || {}).includes(d)) return d; const r = mexeuDesde(turnos.at(-1)?.em || 0) || !turnos.length ? ondeMouse()?.split('.')[0] : null; const q = perguntado(); return ehItem(r) && existe(r) && (!q || q === r || apontando()) ? r : null; }
/** O item sobre o qual o assistente acabou de perguntar, sem resposta ainda. A resposta é sobre ele, onde quer que o mouse esteja. */
export function perguntado() { const h = turnos.findLast((x) => x.fim), l = h && /perguntou/.test(h.extra || '') && !/disse não/.test(h.extra) && !h.mudancas?.length && !h.desfeito && performance.now() - h.em < ESPERA_RESPOSTA ? itensDe(h).filter(existe) : []; return l.length === 1 ? l[0] : null; }
function mexidoAMao() { const r = ultimoMexido()?.split('.')[0]; return ehItem(r) && existe(r) && !recentes().some((h) => itensDe(h).includes(r)) ? r : null; }

/* ---- A pilha: os itens de que se falou, do mais novo ao mais antigo ---- */
const COMO = (h, id) => (h.mudancas || []).some((m) => m.id === id) ? h.desfeito ? 'você mudou e depois desfez' : 'você mudou' : /perguntou/.test(h.extra || '') ? 'você perguntou sobre' : /respondeu/.test(h.extra || '') ? 'você citou na resposta' : 'você mostrou';
/** [{ id, k, como }], sem repetir item. */
export function pilha(fora) { const m = new Map(); for (const h of recentes(fora).reverse()) if (h.projeto === atual().id) for (const id of itensDe(h)) if (existe(id) && !m.has(id)) m.set(id, { id, k: h.k, primeira: h.k, como: COMO(h, id) }); else if (m.has(id)) m.get(id).primeira = h.k; return [...m.values()]; }
/** A última fala que tratou de um dado, do projeto ou da observação; andar, agradecer e perguntar do nada não contam. */
const assunto = (fora) => recentes(fora).findLast((x) => x.projeto === atual().id && (itensDe(x).some(existe) || x.mudancas?.length));
/** Os itens em jogo agora: o que a mão apontou ou, sem isso, os da última fala que tratou de algum. Depois de mexer no projeto ou na observação, nenhum. */
export function foco(fora) { const a = apontado(), h = assunto(fora); if (!a && sumiu()) return []; /* o que ela apontava saiu: outro não toma o lugar dele calado */ return (a ? [a] : h ? itensDe(h) : [ultimoMexido()?.split('.')[0]]).filter((id) => ehItem(id) && existe(id)); }
/** Os itens da última fala que tratou de algum, sem olhar o ponteiro. */
export const daConversa = (fora) => { const h = assunto(fora); return h ? itensDe(h).filter((id) => ehItem(id) && existe(id)) : []; };
/** 'observacao', 'projeto' ou null: do que se tratava, quando não era um item. */
export function semItem(fora) { const h = !apontado() && assunto(fora), m = h && !itensDe(h).some(existe) && h.mudancas.find((x) => x.t === 'projetos'); return m ? m.campo === 'observacao' ? 'observacao' : 'projeto' : null; }

/* ---- O que a conversa sustenta: valores que já estiveram na tela ou na boca de alguém ---- */
const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null) || String(a ?? '') === String(b ?? '');
const NOMES = { descricao_curta: 'descricao', tipo_entrega: 'tipo', projeto_especial: 'especial', titulo: 'titulo' };
/** Este valor já foi o deste campo, neste item (ou em qualquer um da conversa, quando `ids` falta)? */
export function valorDeAntes(qual, v, ids) { const c = NOMES[qual] || qual; return recentes().some((h) => (h.mudancas || []).some((m) => m.campo === c && (!ids || ids.includes(m.id) || m.t === 'projetos') && [m.antes, m.depois].some((x) => igual(x, /^Sem /.test(v) ? null : v)))); }
/** Quem foi citado há pouco: na fala, na resposta, ou como responsável do que está na pilha. */
export function gente() { const l = recentes().slice(-4), t = l.map((h) => `${h.pedido} ${h.extra || ''}`).join(' '); return { texto: chave(t), de: new Set([...pilha().slice(0, 6).flatMap(({ id }) => tab.etapas[id]?.responsaveis || tab.tarefas[id]?.responsaveis || []), ...l.flatMap((h) => (h.mudancas || []).filter((m) => m.campo === 'responsaveis').flatMap((m) => [...(m.antes || []), ...(m.depois || [])]))]) }; }
/** Tudo o que se disse e se mostrou, para achar datas e números: '2027-04-09' ou '09/04/2027'. */
export const citou = (iso) => recentes().some((h) => (h.mudancas || []).some((m) => [m.antes, m.depois].some((x) => x === iso || x?.inicio === iso || x?.fim === iso)) || `${h.extra || ''}`.includes(br(iso)) || `${h.extra || ''}`.includes(iso));
/** O valor de antes da fala que está em andamento, para trocar dois de lugar sem perder o primeiro. */
export const antesDesta = (id, qual) => { const h = turnos.at(-1); return h && !h.fim ? h.mudancas.find((m) => m.id === id && m.campo === qual)?.antes : undefined; };
/** O valor que o dado tinha antes da primeira mudança da conversa. undefined: não mudou. */
export const noComeco = (id, qual) => { for (const h of turnos) { const m = h.fim && (h.mudancas || []).find((x) => x.id === id && x.campo === qual); if (m) return m.antes; } };
/** A fala repete o valor que a mudança pôs? "Não, alta tá bom" confirma, não desfaz. */
export const confirmaValor = (u, texto) => !/\b(?:volt\w*|desfa\w*|tir\w*)\b/.test(simples(texto)) && (u.mudancas || []).some((m) => m.campo && typeof m.depois === 'string' && m.depois && palavrasEmComum(texto, m.depois) && !(typeof m.antes === 'string' && m.antes && palavrasEmComum(texto, m.antes)));
/** O último deslocamento de datas, para "faz igual na outra". */
const EM_DIAS = { dias: 1, semanas: 7, meses: 30 }, emDias = (n, u) => Math.abs(n) * (EM_DIAS[u] || 1);
export const deslocou = (n, unidade) => recentes().some((h) => (h.chamadas || []).some((c) => c.nome === 'etapa_deslocar_datas' && emDias(c.args.quantidade, c.args.unidade) === emDias(n, unidade)));
/** "A do roteiro também": o valor que a última mudança pôs neste campo, em qualquer item. */
export const ultimoValor = (qual) => { const c = NOMES[qual] || qual, h = recentes().filter((x) => x.fim && !x.desfeito && x.mudancas?.length).at(-1); return h?.mudancas.filter((m) => m.campo === c).at(-1)?.depois; };
/** Como a última mudança tratou os responsáveis: 'acrescentar', 'tirar' ou trocar. */
export const ultimoModo = () => recentes().filter((x) => x.fim && !x.desfeito).flatMap((h) => h.chamadas || []).filter((c) => c.args.responsaveis !== undefined).at(-1)?.args.responsaveis_modo;

/* ---- Desfazer pela IA: só o que foi feito nas últimas falas ---- */
/** desfazivel(4) → a fala 4; sem número, a última que mudou algo. null se está longe demais, se já voltou ou se não mudou nada. */
/** A IA quer desfazer a fala u. Vale quando é a última coisa feita, ou quando a pessoa aponta para ela. */
export function podeVoltar(u, texto) { const s = simples(texto), l = turnos.filter((h) => h.fim && (h.mudancas?.length || h.itens?.length || /perguntou/.test(h.extra || ''))); if (l.at(-1) === u) return true; return /\b(?:primeir\w*|comeco|antes|tudo|tod[ao]s|desfaz\w*)\b/.test(s) || itensDe(u).some((id) => palavrasEmComum(s, nomeDe(id))) || (u.mudancas || []).some((m) => m.campo && CAMPO[m.campo] && palavrasEmComum(s, CAMPO[m.campo])); }
export function desfazivel(n) { const l = turnos.slice(-ALCANCE - 1).filter((h) => h.mudancas?.length && !h.desfeito); return (n ? l.find((h) => h.k === +n) : l.at(-1)) || null; }

/* ---- Para a IA ---- */
const CAMPO = { inicio: 'início', fim: 'fim', responsaveis: 'responsável', status: 'status', comentario: 'comentário', nome: 'nome', titulo: 'nome', prioridade: 'prioridade', tipo: 'tipo', descricao: 'descrição', especial: 'projeto especial', area: 'área', orgao: 'órgão', sei: 'processos SEI', objetivo: 'objetivo', resultado: 'resultado', indicadores: 'indicadores' };
const curto = (v, n = 90) => { const t = Array.isArray(v) ? v.join(' e ') : String(v ?? ''); return t ? (t.length > n ? `${t.slice(0, n)}…` : t) : 'vazio'; }, q = (t) => JSON.stringify(String(t || '').replace(/\s+/g, ' ').trim());
/** O que mudou, em linhas curtas: 'e6 "Homologação": responsável era AREAB, ficou Diego Martins'. */
export function contar(mudancas = []) {
  const r = [], por = new Map(); for (const m of mudancas) {
    if (m.t === 'geral' || ['etapas', 'tarefas'].includes(m.campo) && m.t !== 'projetos') continue; const nome = tab[m.t]?.[m.id]?.nome || tab[m.t]?.[m.id]?.titulo || m.antes?.nome || m.antes?.titulo || m.depois?.nome || m.depois?.titulo || '';
    if (!m.campo) { if (m.t !== 'documentos' && m.t !== 'projetos') { const x = m.depois || m.antes; r.push(`${m.depois ? 'criou' : 'excluiu'} a ${m.t.slice(0, -1)} ${m.id} ${q(nome)}${x.responsaveis?.length ? `, com ${x.responsaveis.join(' e ')}` : ''}${x.inicio ? `, ${x.inicio} a ${x.fim}` : ''}`); } else r.push(`${m.depois ? 'criou' : 'excluiu'} o ${m.t.slice(0, -1)} ${m.id} ${q(nome)}`); continue; }
    if (m.campo === 'observacao') { r.push('mudou a Observação'); continue; } if (m.t === 'projetos' && m.campo === 'etapas') { if (m.antes?.length === m.depois?.length) r.push(`ordem das etapas era ${m.antes.join(' ')}, ficou ${m.depois.join(' ')}`); continue; } if (m.campo === 'documentos') continue;
    if (['links', 'personalizados'].includes(m.campo)) { r.push('mudou os links'); continue; } const alvo = m.t === 'projetos' ? 'projeto' : `${m.id} ${q(nome)}`; por.set(alvo, [...(por.get(alvo) || []), `${CAMPO[m.campo] || m.campo} era ${curto(m.antes)}, ficou ${curto(m.depois)}`]);
  }
  por.forEach((l, alvo) => r.push(`${alvo}: ${l.join('; ')}`)); return r;
}
/** O mesmo para a pessoa ler: 'o responsável de “Homologação” para AREAB'. Recebe as mudanças já ao contrário. */
export function humano(mudancas) {
  const l = mudancas.filter((m) => m.t !== 'geral' && !(m.campo === 'tarefas' || (m.t === 'projetos' && ['documentos'].includes(m.campo)))).map((m) => { const x = tab[m.t]?.[m.id] || m.antes || m.depois || {}, nome = `“${x.nome || x.titulo || ''}”`, v = Array.isArray(m.depois) ? m.depois.join(' e ') : /^\d{4}-\d\d-\d\d$/.test(m.depois || '') ? br(m.depois) : curto(m.depois, 60);
    if (!m.campo) return `${m.depois ? 'de volta' : 'atrás a criação de'} ${nome}`; if (m.campo === 'etapas') return m.antes.length === m.depois.length ? 'a ordem das etapas' : ''; if (m.campo === 'observacao') return 'o texto da observação'; if (['links', 'personalizados'].includes(m.campo)) return 'os links do projeto'; if (m.campo === 'sei') return 'os processos SEI'; return `${CAMPO[m.campo] || m.campo}${m.t === 'projetos' ? ' do projeto' : ` de ${nome}`} para ${v}`; }).filter(Boolean); return `${l.slice(0, 4).join('; ')}${l.length > 4 ? ` e mais ${l.length - 4}` : ''}`;
}
const limpo = (t) => String(t || '').trim().replace(/\s+/g, ' ').slice(0, 500);
function oQueFez(h) {
  const m = contar(h.mudancas), l = m.length ? [`mudou ${m.slice(0, 8).join('; ')}${m.length > 8 ? ` e mais ${m.length - 8}` : ''}`] : (h.feito || []).length ? [curto(h.feito.join('; '), 200)] : [];
  if (h.mudancas?.some((x) => x.campo === 'observacao') && h.feito?.length) l.push(curto(h.feito.filter((x) => /observa/.test(x)).join('; '), 220)); if (h.extra) l.push(limpo(h.extra)); return `${l.join(' · ') || 'nada'}${h.desfeito ? ' (DESFEITO depois: vale o valor de antes)' : ''}`;
}
/* Cada dado que mudou, do começo até agora: "como era" e "volta ao que estava" se leem aqui. */
function trajetos(fora) {
  const m = new Map(); for (const h of turnos.filter((x) => !fora?.has(x) && x.projeto === atual().id)) for (const x of h.mudancas || []) { if (!x.campo || !['etapas', 'tarefas', 'projetos'].includes(x.t) || ['tarefas', 'documentos', 'observacao', 'links', 'personalizados', 'etapas'].includes(x.campo) || (x.t !== 'projetos' && !existe(x.id))) continue; const c = `${x.id}.${x.campo}`; if (!m.has(c)) m.set(c, { x, passos: [] }); if (!h.desfeito) m.get(c).passos.push([h.k, x.depois]); }
  return [...m.values()].filter((y) => y.passos.length).slice(-10).map(({ x, passos }) => `- ${CAMPO[x.campo] || x.campo} ${x.t === 'projetos' ? 'do projeto' : `de ${x.id} ${q(nomeDe(x.id))}`}: no começo ${curto(x.antes)}${passos.map(([k_, v]) => `; na fala ${k_} ficou ${curto(v)}`).join('')} (agora)`);
}
/* "Ele", "ela": de quem se falou por último. */
function citadas(fora) { const r = []; for (const h of recentes(fora).slice(-6).reverse()) { const t = ` ${chave(`${h.pedido} ${h.extra || ''} ${(h.mudancas || []).filter((m) => m.campo === 'responsaveis').flatMap((m) => m.depois || []).join(' ')}`)} `; for (const p of PESSOAS) { const [n, sobre] = chave(p).split(' '); if (t.includes(` ${n} ${sobre} `) || t.includes(` ${n} `) && PESSOAS.filter((x) => chave(x).split(' ')[0] === n).length < 2) if (!r.includes(p)) r.push(p); } } return r.slice(0, 4); }
/* As listas em que "a primeira", "a outra" e "a última" contam: a que acabou de ser citada, as tarefas abertas e o que nasceu na conversa. */
export function listasDe(l = recentes()) {
  const r = [], vivos = (h) => itensDe(h).filter((id) => ehItem(id) && existe(id)), h = l.slice(-4).findLast((x) => x.fim && vivos(x).length > 1);
  if (h) r.push({ nome: `Lista da fala ${h.k}`, ids: vivos(h).slice(0, 12) }); [...tarefasAbertas].filter((e) => tab.etapas[e]?.tarefas.length).slice(0, 3).forEach((e) => r.push({ nome: `Lista de tarefas aberta, de ${e}`, ids: tab.etapas[e].tarefas.slice(0, 12) }));
  for (const [t, nome] of [['tarefas', 'Tarefas criadas nesta conversa'], ['etapas', 'Etapas criadas nesta conversa']]) { const c = l.flatMap((x) => (x.mudancas || []).filter((m) => m.t === t && !m.campo && m.depois && existe(m.id)).map((m) => m.id)); if (c.length > 1) r.push({ nome, ids: c }); } return r;
}
const listas = (l, um) => listasDe(l).map(({ nome, ids }) => `${nome}: ${ids.map((id, i) => `${i + 1}ª ${um(id)}`).join(', ')}`);
/* "A próxima", "a de cima", "a que vem depois dela". */
function vizinhas(id, um) { const p = atual(), l = id[0] === 'e' ? p.etapas : etapaDaTarefa(id)?.tarefas || [], i = l.indexOf(id); return i < 0 ? '' : `Antes de ${id} vem ${l[i - 1] ? um(l[i - 1]) : 'nada, é a primeira'}; depois vem ${l[i + 1] ? um(l[i + 1]) : 'nada, é a última'}`; }
/* Uma linha com o item e o que a tela mostra dele: 'e2, etapa "Protótipo" (02/11/2026 a 18/12/2026, com Ana Souza, Iniciada)'. */
function ficha(id) {
  const e = tab.etapas[id], t = tab.tarefas[id]; if (e) return `${id}, etapa ${q(e.nome)} (${br(e.inicio) || 'sem início'} a ${br(e.fim) || 'sem fim'}, com ${e.responsaveis.join(' e ') || 'ninguém'}, ${e.status})`;
  return t ? `${id}, tarefa ${q(t.titulo)} (da etapa ${etapaDaTarefa(id)?.id}, com ${t.responsaveis.join(' e ') || 'ninguém'}, ${t.status}, ${t.prioridade ? `prioridade ${t.prioridade}` : 'sem prioridade'})` : `${id}, documento ${q(nomeDe(id))}`;
}
/* Do que se fala agora, numa linha: é o que "ela", "isso" e a fala sem nome querem dizer. */
function assuntoEmLinha(fora) {
  if (campo && campo.ref === 'projeto' && performance.now() - campo.em < 60000 && campo.em > (recentes(fora).at(-1)?.em || 0)) return `o campo ${CAMPO[campo.campo] || campo.campo} do projeto, que ela acabou de tocar com o mouse`;
  const a = apontado(), d = docAberto(), menu = menuAberto(), dono = menu?.dono; if (menu) return `o campo ${CAMPO[menu.campo] || menu.campo} de ${/^[et]\d+$/.test(dono || '') ? ficha(dono) : 'o projeto'}, que está com o menu aberto`.replace('de o projeto', 'do projeto');
  if (a && a !== d?.id) return `${ficha(a)}, que ela acabou de apontar com o mouse`; if (d) return `${ficha(d.id)}, aberto na frente de tudo`; const foi = sumiu(); if (foi) return `“${foi}”, que ela apontava e não está mais no projeto. Não troque por outro item`; const l = foco(fora), s = semItem(fora); if (l.length === 1) return ficha(l[0]);
  if (l.length) return `${l.length} itens, citados juntos na última fala: ${l.slice(0, 8).map((id, i) => `${i + 1}º ${ficha(id)}`).join('; ')}. A CONVERSA diz de qual ela fala`; return s === 'observacao' ? 'o texto da Observação, que você acabou de mudar' : s ? `o projeto (${contar(assunto(fora).mudancas).join('; ')})` : 'nenhum item ainda';
}
/* Quando o projeto acabava antes de tudo o que mudou nesta conversa. */
function fimDeAntes(fora) { const l = turnos.filter((h) => !fora?.has(h) && !h.desfeito && h.projeto === atual().id).flatMap((h) => h.mudancas || []), fim = () => atual().etapas.map((e) => tab.etapas[e]?.fim).filter(Boolean).sort().at(-1); if (!l.some((m) => m.t === 'etapas')) return ''; const agora = fim(), antes = espiar(() => { voltar(l); return fim(); }); return antes && agora && antes !== agora ? `- fim do projeto inteiro: antes desta conversa ${br(antes)}; agora ${br(agora)}` : ''; }
/** O que a IA lê da conversa, do mais velho ao mais novo; a última linha é o ASSUNTO. '' quando é a primeira fala e a mão não apontou nada. */
export function paraIA(fora) {
  const l = recentes(fora), p = pilha(fora), a = apontado(), d = docAberto(), linhas = [], velhas = turnos.filter((h) => !fora?.has(h) && !l.includes(h) && h.mudancas?.length && performance.now() - h.em < VALE * 3).slice(-12); if (!l.length && !velhas.length && !a && !d && !mexidoAMao() && !(campo && performance.now() - campo.em < 60000)) return '';
  for (const h of [...velhas, ...l]) linhas.push(`${h.k}. PESSOA: ${q(h.pedido)}\n   VOCÊ: ${oQueFez(h)}${h.projeto !== atual().id ? ` [no projeto ${h.projeto} ${q(nomeDe(h.projeto))}, que não é o aberto]` : ''}`);
  const um = (id) => `${id} ${TIPO[id[0]]} ${q(nomeDe(id))}${id[0] === 't' && etapaDaTarefa(id) ? ` (da etapa ${etapaDaTarefa(id).id})` : ''}`, r = [], jogo = foco(fora); if (linhas.length) r.push(`CONVERSA\n${linhas.join('\n')}`);
  const dados = [...trajetos(fora), fimDeAntes(fora)].filter(Boolean); if (dados.length) r.push(`DADOS QUE MUDARAM\n${dados.join('\n')}`);
  const quem = citadas(fora), li = [...(jogo.length === 1 && jogo[0][0] !== 'd' ? [vizinhas(jogo[0], um)] : []), ...listas(l, um), p.length > 1 && `Itens citados, na ordem em que apareceram: ${p.slice(0, 10).sort((x, y) => x.primeira - y.primeira).map((x) => `${um(x.id)}, fala ${x.primeira}${x.k === x.primeira ? '' : ` e ${x.k}`}`).join('; ')}`, quem.length && `Pessoas citadas, da mais nova à mais antiga: ${quem.join(', ')}`, tarefasAbertas.size && `Listas de tarefas abertas: ${[...tarefasAbertas].join(', ')}`, !a && mexidoAMao() && `A pessoa mexeu por último em: ${um(mexidoAMao())}`, campo && performance.now() - campo.em < 60000 && ['inicio', 'fim'].includes(campo.campo) && existe(campo.ref) && `Está com o calendário aberto em: ${campo.campo === 'inicio' ? 'início' : 'fim'} de ${um(campo.ref)}`].filter(Boolean);
  const dona = jogo.length === 1 && (tab.etapas[jogo[0]] || etapaDaTarefa(jogo[0])); if (dona?.tarefas?.length) { const ab = dona.tarefas.filter((t) => tab.tarefas[t].status !== 'Finalizada'); li.push(`Só da etapa ${dona.id}: ${dona.tarefas.length} tarefa${dona.tarefas.length > 1 ? 's' : ''}, ${ab.length ? `${ab.length} aberta${ab.length > 1 ? 's' : ''}: ${ab.map((t) => `${t} ${q(nomeDe(t))}`).join(', ')}` : 'nenhuma aberta'}`); }
  if (li.length) r.push(`LISTAS\n${li.join('\n')}`); r.push(`ASSUNTO: ${assuntoEmLinha(fora)}`); return r.join('\n\n');
}
/** Para o registro da sessão: curto e legível. */
export const resumida = () => { const h = ultima(), p = pilha().slice(0, 4).map((x) => `${x.id} ${nomeDe(x.id)}`); return h && { assunto: p.length ? p : 'nenhum item', depois_de: h.pedido, ha_ms: Math.round(performance.now() - h.em) }; };

/** Itens da tela com o nome inteiro escrito num texto, para quando a IA cita e esquece de marcar. */
export function citadosEm(texto) { const t = ` ${chave(texto)} `, p = atual(); return [...p.etapas, ...p.etapas.flatMap((e) => tab.etapas[e].tarefas), ...p.documentos].filter((id) => { const n = chave(nomeDe(id).replace(/\.\w+$/, '')); return n.length > 3 && t.includes(` ${n} `); }); }
/** A IA às vezes cita um item e marca outro. Se nada do que ela marcou está escrito na resposta, e a resposta cita alguém pelo nome, vale o nome. */
export function marcasCertas(marcas, texto) { const l = [marcas || []].flat().map((x) => String(x).trim().toLowerCase()), itens = l.filter((x) => /^[et]\d+$/.test(x)), ditos = itens.length ? citadosEm(texto) : []; return ditos.length && !itens.some((x) => ditos.includes(x)) ? ditos : l.length ? marcas : citadosEm(texto).slice(0, 4); }

/* ---- As duas únicas leituras de fala que ficam aqui ---- */
const DEPENDE = /\b(?:d|n)?(?:el[ae]s?|ess[ae]s?|est[ae]s?|aquel[ae]s?|iss?o|outr[ao]s?|mesm[ao]s?)\b|\b(?:la|tambem|idem|igual|antes|de novo|outra vez|ainda|dois|duas|amb[ao]s|so|junto|contrario|volta\w*)\b/;
/** A fala só faz sentido com o que veio antes? Serve para não deixar a frase pronta adivinhar. */
export const depende = (t) => DEPENDE.test(simples(t));
/** A fala desdiz ou acerta algo que acabou de acontecer? */
export const desdiz = (t) => /^(?:(?:ah|hum|e|mas|ai|putz) )*(?:nao|na verdade|alias|ops|opa|errei|quer dizer|melhor|digo|pensando)\b/.test(simples(t));

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { turnos.length = 0; k = 0; campo = null; });
