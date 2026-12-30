// @ts-nocheck
/* O que a chamada da IA quer dizer, antes de fazer: as contas que a tela faz por ela, o que é certo de consertar, e as razões para desconfiar.
   Desconfiar não recusa nem pergunta: no meio da conversa, manda outro modelo ler a mesma fala (maestro.js, segundaLeitura). */
import { pelaMudanca } from './pelo-assunto.js';
import { contar } from './olheiro.js';
import { atual, espiar, etapaDaTarefa, etapasDe, tab, voltar } from './loja.js';
import { br, deslocar, entre, hoje, maisDias, valida } from './datas.js';
import { datasNovas } from './regras.js';
import { simples } from './mapa.js';
import * as P from './procurar.js';
import { alvos, julgar } from './lote.js';
import { diaSeguinte, fimPela } from './respostas.js';
import { ajustar, normal } from './prazo.js';
import { comApoio, relatou } from './apoio.js';
import * as A from './aponta.js';
import * as conversa from './conversa.js';
import { PRIORIDADES } from './dados.js';

const MES = 'janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro', um = (achar, f) => { const l = achar(String(f ?? '-')); return l.length === 1 ? l[0] : null; };

/* ---- Contas da tela ---- */
const SEMANA = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'], semanaDe = (iso) => new Date(iso + 'T00:00:00Z').getUTCDay();
/** "Na segunda seguinte", e a IA mandou um sábado: vale o dia da semana que foi dito, o mais perto. */
function diaDaSemana(iso, fala) { const s = simples(fala), l = SEMANA.map((n, i) => new RegExp(`\\b(?:n[ao]|pr[ao]|outra|proxima|ate|ate a|d[ao]|a) ${n}\\b(?! (?:etapa|tarefa|parte|fase|vez|semana))`).test(s) ? i : -1).filter((i) => i >= 0); if (l.length !== 1 || !valida(iso) || semanaDe(iso) === l[0] || /\bdia \d|\d de |\d\//.test(s)) return iso; const n = (l[0] - semanaDe(iso) + 7) % 7; return maisDias(iso, n <= 3 ? n : n - 7); }
/** "Dia 12" sem mês é o do mês em que o item está; "5 de dezembro" sem ano é o mais perto da data do item. A IA às vezes manda o do mês ou do ano de hoje. */
export function dataPerto(iso, fala, base) {
  if (!base || !valida(iso) || Math.abs(entre(base, iso)) <= 31) return iso; const s = normal(fala), d = +iso.slice(8), dois = (n) => String(n).padStart(2, '0'); if (/\b20\d\d\b|\d\/\d+\/\d/.test(s)) return iso;
  const comMes = new RegExp(`\\b(?:${MES})\\b`).test(s) || /\d\s*\/\s*\d/.test(fala), dita = new RegExp(`\\b${d}\\b`).test(s) || (d === 1 && /\b(?:primeiro|1o)\b/.test(s)); if (!dita) return iso;
  const a = +base.slice(0, 4), m = +base.slice(5, 7), l = (comMes ? [-1, 0, 1].map((n) => `${a + n}-${iso.slice(5)}`) : [-1, 0, 1].map((n) => { const k = m - 1 + n; return `${a + Math.floor(k / 12)}-${dois((k + 12) % 12 + 1)}-${dois(d)}`; })).filter(valida);
  return l.sort((x, y) => Math.abs(entre(base, x)) - Math.abs(entre(base, y)))[0] || iso;
}
/** "Antecipa uma semana" anda para trás e "adia" para a frente, qualquer que seja o sinal que a IA mandou. Com os dois verbos na fala, ou com "não", fica como veio. */
export function sentidoDito(a, fala) {
  /* "O que vem depois do desenvolvimento" não inclui o desenvolvimento; "o desenvolvimento e o que vem depois", sim. */
  const de = a.a_partir_de && /\b(?:que|etapas) (?:vem|vao|estao|ficam) depois d[aeo]s? /.test(simples(fala)) && um(P.acharEtapa, a.a_partir_de), l = atual().etapas; if (de && P.palavrasEmComum(fala, de.nome) && l.at(-1) !== de.id) a = { ...a, a_partir_de: undefined, etapas: l.slice(l.indexOf(de.id) + 1) };
  /* "Uma semana", e a IA mandou 7 com a unidade em semanas. */
  const sete = a.unidade === 'semanas' && a.quantidade % 7 === 0 && Math.abs(a.quantidade / 7); if (sete && new RegExp(`\\b(?:${{ 1: 'uma|1', 2: 'duas|2', 3: 'tres|3', 4: 'quatro|4' }[sete] || '-'}) semanas?\\b`).test(simples(fala))) a = { ...a, quantidade: a.quantidade / 7 };
  const s = simples(fala), n = Number(a.quantidade), tras = /\b(?:antecip\w*|adiant(?:a|ar|ei|ou|ada))\b/.test(s), frente = /\b(?:adi[ae]r?|adiei|posterg\w*|prorrog\w*|atras(?:a|ar|e|ei|ou)|empurr\w*)\b/.test(s); // "mais adiante" e "uma semana atrás" não são os verbos
  if (!n || tras === frente || /\b(?:nao|menos|volt\w*|tras)\b/.test(s)) return a; return { ...a, quantidade: tras ? -Math.abs(n) : Math.abs(n) };
}
const PARA_ETAPA = { Finalizada: 'Concluída', 'Em andamento': 'Iniciada', 'Não iniciada': 'Não iniciada' };
/** A chamada com as contas feitas e o dado no lugar certo: duração vira fim, data de tarefa vai para a etapa dela, prioridade de etapa vai para quem tem prioridade. Devolve uma ou mais chamadas.
    foco: os itens do assunto; mudou: valor de antes, quando a chamada conserta outra fala. */
export function contas(nome, bruto, fala, foco, ultima = null) {
  let a = nome === 'etapa_deslocar_datas' ? sentidoDito(bruto, fala) : { ...bruto }; const datas = ['inicio', 'fim', 'prazo', 'duracao', 'comeca_depois_de'];
  if (nome === 'tarefa_atualizar' && datas.some((k) => a[k])) { // tarefa não tem data
    const t = um(P.acharTarefa, a.tarefa), e = t ? etapaDaTarefa(t.id) : um(P.acharEtapa, a.tarefa ?? a.etapa), resto = Object.fromEntries(Object.entries(a).filter(([k]) => ![...datas, 'unidade', 'etapa'].includes(k))), da = { etapa: e?.id, inicio: a.inicio, fim: a.fim || a.prazo, duracao: a.duracao, unidade: a.unidade, corrige: a.corrige }; if (!e) return [[nome, a]];
    return [...contas('etapa_atualizar', Object.fromEntries(Object.entries(da).filter(([, v]) => v !== undefined)), fala, foco), ...(Object.keys(resto).some((k) => !['tarefa', 'tarefas', 'corrige', 'responsaveis_modo'].includes(k)) ? [[nome, resto]] : [])];
  }
  /* "Passa esse pro Bruno", falando da etapa, e a IA quis passar as tarefas de alguém que não tem nenhuma nela. */
  if (nome === 'tarefa_trocar_responsavel' && a.etapa) { const e = um(P.acharEtapa, a.etapa), de = gente(a.de)[0]; if (e && !e.tarefas.some((x) => tab.tarefas[x].responsaveis.includes(de)) && e.responsaveis.includes(de)) return [['etapa_atualizar', { etapa: e.id, responsaveis: [a.para], no_lugar_de: de }]]; }
  /* "Até 11 de janeiro", e a IA mandou uma quantidade de dias: a data foi dita, vale ela. */
  if (nome === 'etapa_deslocar_datas') { const l = datasDitas(fala), e = lista(a.etapas).length === 1 && um(P.acharEtapa, lista(a.etapas)[0]); if (e && l.length === 1 && !/\b(?:semanas?|dias|mes|meses)\b/.test(simples(fala))) { const campo = a.parte === 'so_inicio' || a.parte !== 'so_fim' && !/\b(?:ate|termin\w*|acab\w*|fim|prazo)\b/.test(simples(fala)) ? 'inicio' : 'fim'; return [['etapa_atualizar', { etapa: e.id, [campo]: dataPerto(l[0], fala, e[campo] || e.inicio), corrige: a.corrige }]]; } }
  if (nome === 'etapa_atualizar' && (a.prioridade || a.tipo) && !Object.keys(a).some((k) => !['etapa', 'prioridade', 'tipo', 'corrige'].includes(k))) { const t = foco.length === 1 && foco[0][0] === 't' ? foco[0] : null; if (t) return [['tarefa_atualizar', { tarefa: t, prioridade: a.prioridade, tipo: a.tipo, corrige: a.corrige }]]; if (a.prioridade && /\b(?:prioridade|projeto)\b/.test(simples(fala)) && !/\b(?:d|n)?(?:el|ess|aquel)[ae]\b/.test(simples(fala)) && !P.palavrasEmComum(fala, um(P.acharEtapa, a.etapa)?.nome || '-')) return [['projeto_atualizar', { prioridade: a.prioridade, corrige: a.corrige }]]; }
  /* "Ela já foi concluída", falando da etapa, e a IA escolheu uma tarefa dela. */
  const mae = foco.filter((x) => x[0] === 'e'); if (nome === 'tarefa_atualizar' && mae.length === 1 && !jaNaEtapa(a, mae[0], alvos(nome, a)) && A.eraDaEtapa(nome, alvos(nome, a), fala, foco, a) && !a.titulo) return [['etapa_atualizar', { etapa: mae[0], ...(a.status && { status: PARA_ETAPA[a.status] || 'Iniciada' }), ...Object.fromEntries(['responsaveis', 'responsaveis_modo', 'no_lugar_de', 'corrige'].filter((k) => a[k] !== undefined).map((k) => [k, a[k]])) }]];
  if (a.prioridade && /\bmais alta\b|\bmaxim[ao]\b|\baltissima\b/.test(simples(fala))) a.prioridade = 'Urgente'; else if (a.prioridade && /\bmais baixa\b|\bminim[ao]\b/.test(simples(fala))) a.prioridade = 'Baixa';
  /* "Na homologação... não, nos testes internos": vale o que vem depois do "não". */
  const emenda = /(?:\.\.\.|…|,)\s*n[ãa]o,\s*(.+)$/iu.exec(fala)?.[1], certa = emenda && (a.etapa || a.etapas) && !a.tarefa && etapasDe().filter((e) => simples(emenda).includes(simples(e.nome))); if (certa?.length === 1) { if (a.etapas) a.etapas = [certa[0].id]; else a.etapa = certa[0].id; }
  if (nome === 'etapa_atualizar') {
    const e = um(P.acharEtapa, a.etapa), sabe = e && pelaMudanca(a, fala, e, ultima); if (sabe) { contar('nota', { q: 'acertou', texto: 'O valor vem da última mudança' }); return [[nome, sabe]]; } if (a.comeca_depois_de) { const x = um(P.acharEtapa, a.comeca_depois_de); if (x?.fim && x.id !== e?.id) a.inicio = diaSeguinte(x.fim); } if (e) for (const k of ['inicio', 'fim']) if (a[k]) a[k] = diaDaSemana(dataPerto(a[k], fala, e[k] || e.inicio || e.fim), fala);
    
    /* "Joga pra 1º de março", falando de quando começa: é o início, e a etapa anda inteira. */
    if (a.fim && !a.inicio && !a.duracao && datasDitas(fala).length === 1 && /\b(?:jog|pass|empurr|lev|pux|mud|bot|deix)\w*\b.*\b(?:pra|para|pro|em|dia)\b/.test(simples(fala)) && !/\b(?:fim|final|ate|termin\w*|acab\w*|prazo)\b/.test(simples(fala)) && /\b(?:comec\w*|inici\w*)\b/.test(simples(ultima?.pedido || '')) && !/\b(?:termin|acab|fim)\w*/.test(simples(ultima?.pedido || ''))) { a.inicio = a.fim; delete a.fim; }
    if (+a.duracao > 0 && (a.inicio || e?.inicio)) a.fim = fimPela(a.inicio || e.inicio, +a.duracao, a.unidade || 'dias'); a.contas = ['comeca_depois_de', 'duracao'].filter((k) => a[k] !== undefined).map((k) => k === 'duracao' ? 'fim' : 'inicio'); delete a.duracao; delete a.unidade; delete a.comeca_depois_de; if (!a.contas.length) delete a.contas;
  }
  return [[nome, a]];
}

/** As datas inteiras que a pessoa disse: 'até 11 de janeiro' → ['2027-01-11'] */
function datasDitas(fala) { const s = normal(fala), h = hoje(), dois = (n) => String(n).padStart(2, '0'); return [...s.matchAll(new RegExp(`\\b(\\d{1,2}) (?:de |do )?(${MES})\\b`, 'g'))].map((x) => { const m = MES.split('|').indexOf(x[2]) + 1; return `${+h.slice(0, 4) + (m < +h.slice(5, 7) ? 1 : 0)}-${dois(m)}-${dois(+x[1])}`; }).filter(valida); }
/** Um assunto só, a data inteira e o campo ditos: "muda para o fim de março", "termina dia 9 de abril". Se nenhum modelo soube, a tela sabe. Devolve a chamada, ou null. */
export function dataDoAssunto(fala, foco) {
  const s = simples(fala), e = foco.length === 1 && tab.etapas[foco[0]]; if (!e || /\?|\be se\b|\bnao\b/.test(fala.toLowerCase())) return null;
  const mes = new RegExp(`\\b(?:para|pra|pro|ate) (?:o )?(?:fim|final) de (?:${MES})\\b`).test(s), l = datasDitas(fala), campo = /\b(?:comec\w*|inici\w*)\b/.test(s) ? 'inicio' : /\b(?:fim|final|termin\w*|acab\w*|prazo|ate)\b/.test(s) ? 'fim' : null;
  if (mes) return ajustar('etapa_atualizar', { etapa: e.id, fim: e.fim || hoje() }, fala)[0]; return l.length === 1 && campo ? { nome: 'etapa_atualizar', args: { etapa: e.id, [campo]: dataPerto(l[0], fala, e[campo]) } } : null;
}
const NUMERO = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 };
/** A fala é só um número, logo depois de mexer em datas: "duas", "uma só", "não, três dias", "31". Refaz a mesma conta a partir de como era, sem ir à IA. Devolve as chamadas prontas, ou null. */
export function contaSolta(fala, ultima) {
  if (!ultima?.mudancas?.length || ultima.desfeito) return null; const p = ultima.mudancas.length === 1 && ultima.mudancas[0].campo === 'prioridade' && ultima.mudancas[0]; if (p) { // "uma abaixo", "sobe mais uma"
    const s = simples(fala).replace(/^(?:(?:nao|exagero|exagerei|opa|e|ah|hum|melhor|poe|bota|deixa|so) )+/, ''), d = /^(?:um|uma)? ?(?:nivel |ponto )?(?:abaixo|a menos|pra baixo)$|^(?:desce|abaixa|diminui)(?: (?:um|uma|um nivel|mais um|mais uma|um pouco))?$/.test(s) ? -1 : /^(?:um|uma)? ?(?:nivel |ponto )?(?:acima|a mais|pra cima)$|^(?:sobe|aumenta)(?: (?:um|uma|um nivel|mais um|mais uma|um pouco))?$/.test(s) ? 1 : 0, v = d && PRIORIDADES[PRIORIDADES.indexOf(p.depois) + d]; if (d) return v && p.depois ? [p.t === 'projetos' ? { nome: 'projeto_atualizar', args: { prioridade: v } } : { nome: 'tarefa_atualizar', args: { tarefa: p.id, prioridade: v } }] : null; } const m = /^(?:(?:nao|ops|opa|alias|e|melhor|digo|quer dizer|so|dia|entao|ah|hum|acho que|pensando bem) )*(um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|\d{1,2})(?: (dias?|semanas?|mes|meses))?(?: (?:so|basta|chega|ja basta|e melhor|ta bom|e o bastante|mesmo))*$/.exec(simples(canonicoDoNumero(fala))); if (!m) return null;
  const n = NUMERO[m[1]] || +m[1], pedida = (ultima.chamadas || []).filter((x) => x.nome === 'etapa_deslocar_datas').at(-1)?.args, datas = ultima.mudancas.filter((x) => x.t === 'etapas' && ['inicio', 'fim'].includes(x.campo) && x.antes && x.depois), ids = [...new Set(datas.map((x) => x.id))]; if (!ids.length || !n) return null;
  const dito = simples(ultima.pedido || ''), un = /\b(dia|semana|mes)/.exec(dito)?.[1], q = datas.length && entre(datas[0].antes, datas[0].depois), conta = pedida || (un && !datasDitas(ultima.pedido).length && !/\bdia \d/.test(normal(ultima.pedido)) ? { quantidade: Math.sign(q), unidade: { dia: 'dias', semana: 'semanas', mes: 'meses' }[un] } : null);
  if (conta) { const u = m[2] ? { d: 'dias', s: 'semanas', m: 'meses' }[m[2][0]] : conta.unidade === 'dias' && conta.quantidade % 7 === 0 && Math.abs(n) < 7 ? 'semanas' : conta.unidade; return ids.map((id) => ({ nome: 'etapa_atualizar', args: { etapa: id, ...Object.fromEntries(datas.filter((x) => x.id === id).map((x) => [x.campo, deslocar(x.antes, Math.sign(conta.quantidade) * n, u)])) } })); }
  if (m[2] || ids.length > 1 || !/\d/.test(m[1])) return null; const x = datas.filter((d) => new Set(datas.map((y) => y.campo)).size === 1 || d.campo === 'inicio').at(-1), iso = `${x.depois.slice(0, 8)}${String(n).padStart(2, '0')}`; return valida(iso) ? [{ nome: 'etapa_atualizar', args: { etapa: x.id, [x.campo]: iso } }] : null; // "31", depois de "até 30 de março"
}
const canonicoDoNumero = (t) => normal(t);

/* ---- O que a chamada muda, sem mudar ---- */
const lista = (v) => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v]).map(String), gente = (l) => lista(l).map((f) => { const q = P.acharPessoa(f); return q.length === 1 ? q[0] : f; });
function responsaveis(a, tem) { const g = gente(a.responsaveis); return a.responsaveis_modo === 'tirar' ? tem.filter((x) => !(g.length ? g : gente(a.no_lugar_de)).includes(x)) : a.no_lugar_de && tem.includes(gente(a.no_lugar_de)[0]) ? [...new Set(tem.flatMap((x) => x === gente(a.no_lugar_de)[0] ? g : [x]))] : a.responsaveis_modo === 'acrescentar' ? [...new Set([...tem, ...g])] : g; }
/* "Põe em andamento", com a etapa e uma tarefa dela na conversa: se a etapa já está e a tarefa não, é a tarefa. */
function jaNaEtapa(a, mae, ids) { const sim = !!a.status && tab.etapas[mae]?.status === (PARA_ETAPA[a.status] || 'Iniciada') && ids.length > 0 && ids.every((id) => tab.tarefas[id] && tab.tarefas[id].status !== a.status); if (sim) contar('nota', { q: 'acertou', texto: 'A etapa já está assim: é a tarefa' }); return sim; }
/** [{ t, id, campo, antes, depois }] ou null. velho: o que sai antes, quando é conserto. */
export function prever(nome, args, fala = '', velho = null) {
  if (velho?.length) return espiar(() => { const antes = Object.fromEntries(velho.map((m) => [`${m.id}.${m.campo}`, m.depois])); voltar(velho); return prever(nome, args, fala)?.map((m) => ({ ...m, antes: antes[`${m.id}.${m.campo}`] ?? m.antes })); });
  const r = []; for (const { nome: n, args: a } of ajustar(nome, args, fala)) for (const id of alvos(n, a)) {
    const e = tab.etapas[id], x = e || tab.tarefas[id], t = e ? 'etapas' : 'tarefas'; if (!x) continue; const poe = (campo, depois) => { if (depois !== undefined && String(x[campo] ?? '') !== String(depois ?? '')) r.push({ t, id, campo, antes: x[campo], depois }); };
    if (n === 'etapa_deslocar_datas') { const q = Number(a.quantidade); if (q) ['inicio', 'fim'].forEach((k) => x[k] && poe(k, deslocar(x[k], q, a.unidade))); continue; }
    if (e && (a.inicio || a.fim)) try { const d = datasNovas(e, { inicio: a.inicio || undefined, fim: a.fim || undefined, so_inicio: a.so_inicio }); poe('inicio', d.inicio); poe('fim', d.fim); } catch { poe('inicio', a.inicio || undefined); poe('fim', a.fim || undefined); }
    for (const k of ['nome', 'titulo', 'comentario', 'status', 'prioridade', 'tipo']) if (k in x && a[k] !== undefined && a[k] !== null) poe(k, /^Sem /.test(a[k]) ? null : a[k]); if (a.responsaveis !== undefined) poe('responsaveis', responsaveis(a, x.responsaveis));
  } return r.length ? r : null;
}
/** Duas leituras dão no mesmo? Uma linha por mudança, sem ligar para como a IA a escreveu. */
export function efeito(chamadas, fala) {
  return chamadas.flatMap(({ nome, args }) => { const m = prever(nome, args, fala); if (m) return m.map((x) => `${x.id}.${x.campo}=${P.chave([x.depois].flat().join('+'))}`); if (/^(?:responder|perguntar|indisponivel|tela_|tarefas_mostrar)/.test(nome)) return []; if (/_excluir$/.test(nome)) return [`${nome}:${alvos(nome.replace('_excluir', '_atualizar'), { [nome.split('_')[0]]: lista(args.etapas || args.tarefas)[0] })}`]; const { corrige, contas: _, ...r } = args; return [`${nome}:${Object.entries(r).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${k === 'etapa' ? um(P.acharEtapa, v)?.id || v : P.chave(lista(v).join('+'))}`).sort().join()}`]; }).sort().join(';');
}

/* ---- Razões para desconfiar ---- */
/** Cada razão diz o que não bate entre a fala e a chamada. [] quando nada incomoda. */
export function suspeitas(nome, args, { fala, texto, jeito, foco, antes, onde, corrige }) {
  const ids = alvos(nome, args), r = [], cria = /_criar$/.test(nome), poe = (q, x) => { if (x) r.push(typeof x === 'string' ? `${q}: ${x}` : x.texto ? `${q}: ${x.texto}` : q); };
  if (jeito !== 'ordem') r.push(jeito); if (relatou(texto, args)) r.push('relato');
  if (['inicio', 'fim'].some((k) => args[k] && !(args.contas || []).includes(k)) && !/\d|\b(?:um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|quinze|vinte|trinta|primeiro|volt\w*|era|estava|tava|mesm[ao]|igual|tambem|junto|acompanh\w*|antes|depois|logo|segunda|terca|quarta|quinta|sexta|amanha|hoje|mais|menos|meio|fim de|comeco de|estic\w*|encurt\w*)\b/.test(normal(texto)) && !new RegExp(`\\b(?:${MES})\\b`).test(normal(texto))) r.push('valor: a fala não diz data');
  if (args.no_lugar_de && ids.length === 1 && !(tab.etapas[ids[0]] || tab.tarefas[ids[0]])?.responsaveis.some((x) => gente(args.no_lugar_de).includes(x))) r.push('pessoa: quem sairia não está nesse item');
  if (foco.length > 1 && ids.length === 1 && !foco.includes(ids[0]) && /\b(?:tudo|tod[ao]s|(?:os|as) (?:dois|duas|tres)|amb[ao]s|el[ae]s|ess[ae]s)\b/.test(simples(texto)) && !P.palavrasEmComum(texto, tab.etapas[ids[0]]?.nome || tab.tarefas[ids[0]]?.titulo || '-')) r.push('demais: não estava entre os citados');
  if (foco.length > 1 && ids.some((x) => foco.includes(x)) && ids.some((x) => !foco.includes(x)) && !ids.some((x) => !foco.includes(x) && P.palavrasEmComum(texto, tab.etapas[x]?.nome || tab.tarefas[x]?.titulo || '-'))) r.push('demais: pegou item de que não se falava');
  if ((args.nome || args.titulo) && !cria && !/\b(?:nomes?|cham\w*|renome\w*|titulos?|intitul\w*)\b/.test(simples(texto)) && !conversa.recentes().slice(-3).some((h) => (h.mudancas || []).some((m) => ['nome', 'titulo'].includes(m.campo) || !m.campo))) r.push('nome: ninguém falou em mudar o nome');
  const estranhos = lista(args.responsaveis).filter((f) => !P.acharPessoa(f).length && !/^\p{Lu}/u.test(f)); if (estranhos.length) r.push(`pessoa: “${estranhos.join(', ')}” não é gente`);
  if (!cria) { poe('item', A.trocouDeItem(ids, texto, foco)); poe('demais', A.pegouDemais(ids, texto, foco, antes?.mudancas?.length ? [...new Set(antes.mudancas.map((m) => m.id))] : [])); poe('dado', A.outroDado(nome, args, texto, ids)); poe('contrario', A.contrario(nome, args, texto, ids)); poe('pessoa', A.genteErrada(ids, args, texto)); poe('manter', A.eraParaManter(args, texto, ids)); }
  const { contas: feitas = [], ...a } = args, x = comApoio(nome, a, fala, texto, corrige, feitas); if (!x.args || x.avisos.length) poe('valor', x.conserto || x.avisos.join(' ') || 'não foi dito'); const j = julgar(nome, a, fala, onde); if (!cria && j.fora.length && !(ids.length === 1 && foco.length === 1 && foco[0] === ids[0] && j.naoDitos.length)) poe('indicado', j.fora.join()); return r;
}
/** "Boa", "fechou", "era só isso": concorda ou encerra, e não pede nada. */
export const encerra = (fala) => /^(?:(?:ah|hum|e|ta|tah|entao|agora|opa|isso|ok|certo|beleza|bom) )*(?:boa|bom|otimo|beleza|blz|fechou|fechado|fecha por aqui|certo|certinho|combinado|melhorou|(?:ficou|ta|esta|assim ta|assim esta|agora ta|agora ficou) (?:bom|boa|otimo|melhor|certo|perfeito)(?: assim)?|agora (?:foi|sim)|perfeito|show|maravilha|joia|ok|e?ra? (?:so )?isso(?: mesmo| ai)?|isso(?: ai| mesmo)?|e so isso(?: mesmo)?|e so|por enquanto (?:e |fica )?(?:so|assim|so isso)|pode deixar(?: assim)?|deixa assim|melhor assim|(?:bem |muito )?melhor|assim ta bom|legal|entendi|ah ta)$/.test(simples(fala));
