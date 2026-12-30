// @ts-nocheck
/* Frases prontas: do que a pessoa disse ao que fazer, sem IA. As frases estão no mapa (mapa/acoes.json), em `prontas`.
   Função pura: não lê nem muda a tela. Só devolve plano quando a fala inteira foi explicada e há uma leitura só. */
import { MAPA, faltando, simples } from './mapa.js';
import { chave } from './procurar.js';
import { palavrasDe, som } from './frases-texto.js';
import { fecharDatas, lerNumero } from './frases-datas.js';
import { comecaComItem, jaExiste, LEITORES } from './frases-lacunas.js';

const F = MAPA.frases_prontas, LIMITE = 40000, lista = (t = '') => t.split(',').map((x) => x.trim()).filter(Boolean), seq = (t) => palavrasDe(t).map((w) => w.n), conjunto = (t = '') => new Set(simples(t).split(' ').filter(Boolean));
const ARTIGOS = new Set(['a', 'o', 'os', 'as', 'um', 'uma']);
const SINONIMOS = new Map(Object.entries(F.sinonimos).map(([k, v]) => [seq(k)[0], [seq(k), ...lista(v).map(seq)].filter((x) => x.length)]));
const verbos = new Set(lista(F.verbos).flatMap((v) => (SINONIMOS.get(seq(v)[0]) || [seq(v)]).filter((s) => s.length === 1).map((s) => s[0])));
const CONHECIDAS = new Set([...SINONIMOS.values()].flat(2)), comSons = (T) => new Set(T.flatMap((w) => [w.n, som(w.n)]));
const mapa = {
  vazias: lista(F.vazias).map(seq), comecos: lista(F.comecos).map(seq), fechos: lista(F.fechos).map(seq), verbosDeAcao: verbos, podeAbrirTitulo: conjunto(F.podem_abrir_titulo), nuncaEmTexto: conjunto(F.nunca_em_texto), grupos: conjunto(F.grupos), nomeCurtoDemais: conjunto(F.nome_curto_demais), camposFalados: conjunto(F.campos_falados), textoNaoComeca: conjunto(F.texto_nao_comeca), nomesDeGente: new Set(F.nomes_de_gente.split(' ').map(chave)), ehValor: new Set(['prioridade', 'tipo_tarefa', 'status_projeto'].map((k) => F.valores[k]).flatMap((o) => Object.entries(o).flatMap(([v, l]) => [v, ...lista(l)].map(simples)))),
  nuncaEmNome: new Set([...verbos, ...conjunto(F.nunca_em_nome)]), valores: Object.fromEntries(Object.entries(F.valores).map(([k, o]) => [k, Object.entries(o).map(([valor, v]) => ({ valor, ditos: [seq(valor), ...lista(v).map(seq)] }))]))
};

/* ---- Da linha do mapa à frase pronta ---- */
/** '[...]' pode faltar, '(a|b)' escolhe, '{x}' é lacuna; colchetes vizinhos valem em qualquer ordem. */
function montar(linha) {
  const [diz, fixos = ''] = linha.split('=>'), pecas = diz.match(/\{[^}]+\}|[[\]()|]|[:,]|[^\s[\](){}|:,]+/g); let i = 0;
  const ler = (fecha) => {
    const alternativas = [[]]; for (; i < pecas.length && pecas[i] !== fecha;) {
      const p = pecas[i++], l = alternativas.at(-1); if (p === '|') { alternativas.push([]); continue; }
      if (p === '[') { const s = ler(']'); i++; if (l.at(-1)?.soltos) l.at(-1).soltos.push(s); else l.push({ soltos: [s] }); } else if (p === '(') { l.push({ um: ler(')') }); i++; }
      else if (p === ':' || p === ',') l.push({ pausa: p });
      else if (p[0] === '{') { const nome = p.slice(1, -1); l.push(F.trechos[nome] ? { trecho: nome } : { lacuna: nome, ...(F.lacunas[nome] || falhou(`a lacuna {${nome}} não existe`, linha)) }); }
      else for (const w of seq(p)) { if (ARTIGOS.has(w) && !(w === 'a' && l.at(-1)?.lacuna)) continue; const x = w === 'a' ? 'ate' : w; l.push({ palavra: x, vale: SINONIMOS.get(x) || [[x]] }); }
    }
    return alternativas;
  };
  const corpo = ler(), fixo = {}; let raro = false; for (const x of fixos.split(';').map((y) => y.trim()).filter(Boolean)) { if (x === 'raro') { raro = true; continue; } const [k, v] = x.split('=').map((y) => y.trim()); fixo[k] = v === 'vazio' ? '' : v === '[]' ? [] : /^\[.*\]$/.test(v) ? v.slice(1, -1).split(',') : v === 'true' ? true : v === 'false' ? false : /^-?\d+$/.test(v) ? +v : v; }
  return corpo.map((els) => ({ els, fixo, raro, linha, exige: els.map(primeiras).filter(Boolean) }));
}
/* Palavras que têm de aparecer na fala para a frase valer: descarta quase todas antes de tentar casar. */
function primeiras(e) {
  if (e.palavra) return new Set(e.vale.flatMap((s) => [s[0], som(s[0])])); if (!e.um) return null;
  const l = e.um.map((s) => s[0] && primeiras(s[0])); return l.every(Boolean) ? new Set(l.flatMap((x) => [...x])) : null;
}
function falhou(o, linha) { throw new Error(`Frase pronta com erro: ${o} em “${linha}”. Lacunas possíveis: ${Object.keys(F.lacunas).join(', ')}.`); }
/* Linha errada não derruba a página: fica de fora e avisa. `node mapa/gerar.mjs` recusa o mapa antes disso. */
const tentar = (linha) => { try { return montar(linha); } catch (e) { console.error(e.message); return []; } };
const TRECHOS = Object.fromEntries(Object.entries(F.trechos).map(([k, l]) => [k, l.flatMap(tentar)]));
/* `prontas_como`: as mesmas frases de outra ação, com {tarefa} no lugar de {etapa}. */
const linhasDe = (a, campo) => { const outra = a[`${campo}_como`], de = outra && MAPA.acoes.find((x) => x.id === outra); return de ? de[campo].map((l) => l.replaceAll('{etapa}', `{${a.grupo.slice(0, -1)}}`)) : a[campo] || []; };
const dePara = (campo) => MAPA.acoes.flatMap((a) => linhasDe(a, campo).flatMap((l) => tentar(l).map((m) => ({ ...m, acao: a, ditado: m.els.some((e) => e.tipo === 'texto'), comNome: m.els.some((e) => /^(nome|titulo)/.test(e.tipo || '')) }))));
const PRONTAS = dePara('prontas'), RESPOSTAS = dePara('respostas');

/* ---- Casar a fala com uma frase ---- */
const casaPalavra = (T) => (w, p) => { for (const s of SINONIMOS.get(w) || [[w]]) if (s.every((x, i) => igual(T[p + i], x) && (!i || !T[p + i].pausa))) return p + s.length; return 0; };
/* "é" só é hesitação com pausa ("é... adia"). No meio, é afirmação: "a prioridade é alta". */
const afirma = (T, p) => ['é', 'tá', 'ta', 'está'].includes(T[p]?.inteira) && p > 0 && p < T.length - 1 && !T[p + 1].pausa && !T[p].pausa;
/* Som igual vale, menos quando a palavra dita já quer dizer outra coisa no mapa. */
const igual = (t, x) => !!t && (t.n === x || (t.n.length > 3 && som(t.n) === som(x) && !CONHECIDAS.has(t.n)));
const vaziaEm = (T, p) => { let m = 0; if (afirma(T, p)) return 0; if (T[p]?.n === 'tipo' && p === T.length - 1) return 0; for (const v of mapa.vazias) if (v.length > m && v.every((x, i) => T[p + i]?.n === x)) m = v.length; return m; };
function* inicios(ctx, p) { yield p; for (let q = p, n; (n = vaziaEm(ctx.T, q)); ) { q += n; yield q; } }
const juntar = (env, v) => { const r = { ...env }; for (const [k, x] of Object.entries(v)) { if (k in r || (k === 'fim' && 'duracao' in r) || (k === 'duracao' && 'fim' in r)) return null; r[k] = x; } return r; };
function casar(ctx, els, k, p, env, seguir) {
  if (++ctx.passos > LIMITE) return; if (k === els.length) return seguir(p, env); const e = els[k], depois = (q, v) => casar(ctx, els, k + 1, q, v, seguir);
  if (e.soltos) return soltos(ctx, e.soltos, p, env, depois);
  const vistos = new Set(); for (const q of inicios(ctx, p)) {
    if (q >= ctx.T.length) { ctx.faltou ||= els.slice(k).some(temLacuna); return; }
    if (e.trecho || e.um) { for (const s of e.trecho ? TRECHOS[e.trecho] : e.um) casar(ctx, s.els || s, 0, q, env, depois); continue; }
    if (e.pausa) { if (e.pausa === ':' ? ctx.T[q].dois : ctx.T[q].pausa) depois(q, env); continue; }
    if (e.palavra) { for (const s of e.vale) if (s.every((x, i) => igual(ctx.T[q + i], x))) depois(q + s.length, env); continue; }
    if (q > p && ['um', 'uma'].includes(ctx.T[q - 1].n) && ['tempo', 'numero', 'data', 'dia'].includes(e.tipo)) continue; // "uma duas semanas"
    let achou = false; for (const r of LEITORES[e.tipo](ctx, q, e)) { const chaveDe = `${r.p} ${JSON.stringify(r.v)}`; if (vistos.has(chaveDe)) continue; vistos.add(chaveDe); const v = juntar(env, r.v); if (!v) continue; achou = true; if (r.continua && r.p === ctx.T.length) ctx.estica = true; depois(r.p, v); }
    if (achou && e.tipo === 'texto') return; // "a entrega ficou…": o texto começa na primeira palavra
  }
}
/* Colchetes vizinhos: qualquer um, em qualquer ordem, com "e" entre eles se a pessoa disser. */
function soltos(ctx, grupos, p, env, seguir) {
  seguir(p, env); if (p > ctx.T.length) return;
  grupos.forEach((g, i) => { if (acabou(ctx.T, p) && !g.some((s) => aberto(s, env))) return; const resto = grupos.filter((_, j) => j !== i), vai = (q) => { for (const s of g) casar(ctx, s, 0, q, env, (r, v) => { if (r > q) soltos(ctx, resto, r, v, seguir); }); }; vai(p); for (const q of inicios(ctx, p)) if (ctx.T[q]?.n === 'e') vai(q + 1); });
}
/* Ainda cabe algo novo neste colchete? "[de {inicio} a {fim}]" não cabe mais quando as datas já foram ditas. */
const camposDe = (e) => e.tipo === 'mes' || e.tipo === 'dia' ? ['inicio', 'fim'] : e.lacuna ? [e.campo] : [];
function aberto(els, env) { let tem = false; for (const e of els.els || els) { if (e.lacuna) { if (!juntar(env, Object.fromEntries(camposDe(e).map((c) => [c, 1])))) return false; tem = true; } else if (e.trecho || e.um || e.soltos) { const l = e.trecho ? TRECHOS[e.trecho] : e.um || e.soltos.flat(); if (l.some((s) => aberto(s, env))) tem = true; } } return tem; }
const temLacuna = (e) => !!e.lacuna || (e.trecho ? TRECHOS[e.trecho] : e.um || e.soltos?.flat() || []).some((s) => (s.els || s).some(temLacuna));
const acabou = (T, p) => { for (let n; p < T.length && (n = vaziaEm(T, p)); ) p += n; return p >= T.length; };
const sobra = (T, p) => { while (p < T.length) { const n = vaziaEm(T, p); if (n) { p += n; continue; } if (mapa.fechos.some((f) => p + f.length <= T.length && f.every((x, i) => T[p + i].n === x) && fim(T, p + f.length))) return false; return true; } return false; };
function fim(T, p) { return p === T.length || !sobra(T, p); }

/* ---- Do que casou ao pedido que a tela entende ---- */
const ordenado = (o) => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);
function fechar(ctx, m, env, funcao) {
  const { sinal, ...a } = { ...(m.acao.acionar && { botao: m.acao.acionar }), ...m.acao.args, ...m.fixo, ...env }, editando = !['etapa_criar', 'completar'].includes(funcao), { tela } = ctx;
  if (a.inicio || a.fim) { const d = fecharDatas(a, tela.hoje, editando); if (!d) return null; delete a.inicio; delete a.fim; Object.assign(a, d); }
  if (sinal === '-') for (const k of ['quantidade', 'mover']) if (a[k]) a[k] = -a[k];
  if (a._origem) { if (tela.itens.tarefa.find((x) => x.id === [a.tarefa, a.tarefas].flat().find(Boolean))?.de !== a._origem) return null; delete a._origem; }
  /* "coloca a etapa homologação": já existe, então não é criar */
  if ((funcao === 'etapa_criar' && a.nome && jaExiste(ctx, 'etapa', a.nome)) || (funcao === 'tarefa_criar' && a.titulos?.some((t) => jaExiste(ctx, 'tarefa', t)))) return null;
  if (a.duracao && (a.antes_de || a.depois_de)) return null; // "uma semana depois da homologação" não é quanto dura
  if (a.afirma && ctx.T.some((w) => ['hoje', 'amanha'].includes(w.n))) return null; delete a.afirma; // "a homologação termina amanhã" é notícia
  if (a.responsaveis && !a.responsaveis_modo && /_atualizar$/.test(funcao) && ctx.T.some((w) => w.n === 'tambem')) return null;
  if (funcao === 'projeto_atualizar' && ctx.apontados?.length && !ctx.T.some((w) => w.n === 'projeto' || mapa.camposFalados.has(w.n) || ['entrega', 'especial'].includes(w.n))) return null; // "marca como urgente", depois de mexer numa tarefa
  if (a._quantas && a._quantas !== a.titulos?.length) return null; delete a._quantas;
  if (/_atualizar$/.test(funcao) && ((a.nome && jaExiste(ctx, 'etapa', a.nome)) || (a.tarefa && a.titulo && jaExiste(ctx, 'tarefa', a.titulo)))) return null; // já há outro com este nome
  if (/^(etapa|tarefa)_criar$/.test(funcao) && !(a.titulos?.length > 1) && ctx.T.some((w) => ['etapas', 'tarefas', 'fases', 'atividades'].includes(w.n))) return null; // "cria as etapas compra instalação" não é uma só
  if (a.se_novo && comecaComItem(ctx, funcao === 'etapa_criar' ? 'etapa' : 'tarefa', a.nome || a.titulos?.[0] || '')) return null; delete a.se_novo; // "joga a tarefa do roteiro pra dentro…" não é criar
  if (a.no_lugar_de && ![...tela.itens.etapa, ...tela.itens.tarefa].find((x) => x.id === (a.tarefa || a.etapa))?.quem?.includes(a.no_lugar_de)) return null; // quem sai não está lá
  if (a.etapa && [a.antes_de, a.depois_de].includes(a.etapa)) return null; if (a.no_lugar_de && a.responsaveis?.includes(a.no_lugar_de)) return null; if (a.de && a.de === a.para) return null;
  if (/^(etapa|tarefa)_atualizar$/.test(funcao) && Object.keys(a).length < 2) return null; // frase do mapa sem dizer o que muda
  if (tela.finalizado && funcao === 'projeto_atualizar') return null; // "volta o projeto" finalizado é reabrir: a IA decide
  return { acao: m.acao, funcao, args: a };
}
/* Uma parte da fala, um pedido. Devolve as leituras diferentes entre si. */
function ler(ctx, prontas) {
  const { T } = ctx, tem = comSons(T), achados = new Map(), comeca = comecosDe(T);
  for (const m of prontas) { if (!m.exige.every((s) => [...s].some((w) => tem.has(w)))) continue;
    const funcao = ctx.respondendo ? 'completar' : m.acao.funcao || 'tela_acionar'; for (const p of comeca) casar(ctx, m.els, 0, p, {}, (q, env) => { if (sobra(T, q)) return; const x = fechar(ctx, m, env, funcao); if (x) { const k = funcao + ordenado(x.args); if (!achados.has(k)) achados.set(k, { ...x, m }); } }); }
  return [...achados.values()];
}
/* Onde o pedido pode começar: depois de "olha", "eu quero", "por favor". */
function comecosDe(T) { const r = new Set([0]); for (const p of r) { const n = vaziaEm(T, p); if (n) r.add(p + n); for (const c of mapa.comecos) if (c.every((x, i) => T[p + i]?.n === x)) r.add(p + c.length); } return [...r].filter((p) => p < T.length); }

const LIGACAO = new Set(['e', 'depois', 'ai', 'entao']);
const idsDe = (x) => ['etapa', 'tarefa', 'etapas', 'tarefas'].flatMap((k) => x.args[k] || []).filter((v) => v !== 'todas');
/* A fala inteira: um pedido só, ou dois a quatro ligados por "e", vírgula, "depois". */
function planos(base, T, apontados, outra, quantos, verbo) {
  const ctx = { ...base, T, apontados, passos: 0, casaPalavra: casaPalavra(T) }, l = ler(ctx, PRONTAS); base.passos += ctx.passos; if (l.length) return l.map((x) => [{ ...x, T, apontados }]);
  const nav = outra?.(base.texto.slice(T[0].i, T.at(-1).f)); if (nav && !T[0].emprestada) return [[nav]]; const r = [];
  if (quantos < 4) for (let s = 1; s < T.length; s++) {
    if (!T[s].pausa && !['e', 'depois', 'ai'].includes(T[s].n)) continue; if (T[s].meio) continue; let d = s; while (T[d] && LIGACAO.has(T[d].n)) d++; if (d >= T.length) continue;
    const esq = planos(base, T.slice(0, s), apontados, outra, 9); if (esq.length !== 1) { if (esq.length) return []; continue; } const [x] = esq[0], v = verbo || verboDe(T), ids = x.args ? idsDe(x) : [], passa = /_(criar|excluir)$/.test(x.funcao) ? [] : ids.length === 1 ? ids : ids.length ? [] : apontados;
    if (/^projeto_(criar|abrir)$/.test(x.funcao)) return []; // o resto seria no projeto novo
    if (x.m?.ditado || (x.m?.comNome && /r$/.test(T[d].n) && verbos.has(T[d].n))) return []; // o texto novo pode ter engolido o resto
    let dir = planos(base, T.slice(d), passa, outra, quantos + 1); if (!dir.length && v && x.m && !verbos.has(T[d].n)) { const so = T[d].n === 'tambem', l = planos(base, [{ ...v, emprestada: true }, ...T.slice(so ? d + 1 : d)], passa, outra, quantos + 1, v); if (!so || !l.some((y) => y.some((z) => z.args?.responsaveis))) dir = l; }
    for (const y of dir) { if (outroAlvo(x, y[0])) return []; r.push([...esq[0], ...y]); }
  }
  const vistos = new Map(r.map((p) => [ordenado(p.map((x) => [x.funcao, x.args])), p])); return [...vistos.values()];
}
/* "passa a tarefa do login pra Ana e marca como alta": o segundo pedido é da tarefa, não do projeto. */
function outroAlvo(antes, depois) {
  if (depois.funcao !== 'projeto_atualizar' || !depois.T) return false; if (antes.funcao === 'tela_mostrar' && /^[a-z]\d+$/.test(antes.args.alvo || '')) return !depois.T.some((w) => w.n === 'projeto'); if ( !/^(etapa|tarefa)_/.test(antes.funcao)) return false; const disse = (...l) => depois.T.some((w) => l.includes(w.n));
  return !disse('projeto') && (antes.funcao.startsWith('tarefa_') || !disse('prioridade', 'entrega', 'area', 'orgao', 'titulo', 'descricao', 'especial'));
}
const verboDe = (T) => { const p = comecosDe(T).map((i) => T[i]).find((w) => verbos.has(w.n)); return p || null; };
/* "conclui a homologação e reabre ela", "adia uma semana e exclui": um pedido desmancha o outro. */
function seContradiz(p) {
  const feito = new Map(); return p.some((x) => {
    const alvos = idsDe(x), campos = /_atualizar$/.test(x.funcao) ? Object.keys(x.args).filter((k) => !['etapa', 'tarefa', 'tarefas', 'responsaveis_modo'].includes(k)) : [x.funcao];
    return (alvos.length ? alvos : [x.funcao.split('_')[0]]).some((id) => { const antes = feito.get(id) || [], ruim = x.funcao.endsWith('_excluir') ? antes.length > 0 : antes.some((c) => c.endsWith('_excluir')) || (!/_criar$|^tela_|^documento_|_sei$|_links$/.test(x.funcao) && campos.some((c) => antes.includes(c))); if (!/_criar$|^tela_|^tarefas_/.test(x.funcao)) feito.set(id, [...antes, ...campos]); return ruim; });
  });
}
const incompleto = (x) => x.acao.funcao && !/_criar$/.test(x.funcao) && x.funcao !== 'completar' && faltando(x.funcao, x.args).length > 0;

/* "o login, opa, o roteiro" desdiz o que veio antes; "das 10 às 14" é hora, não dia. */
function corrigiu(T) {
  const p = Math.max(...comecosDe(T)); return T.some((w, i) => (i > p && (['opa', 'ops', 'ah'].includes(w.n) || (['bom', 'tipo', 'hum'].includes(w.n) && w.pausa && T[i + 1]?.pausa))) || (['das', 'às'].includes(w.inteira) && !w.meio && lerNumero(T, i + 2)));
}
/** entender('adia a homologação uma semana', tela) → { plano: [{ acao, funcao, args }], completo } ou null.
    completo: false quer dizer que o plano vale, mas a pessoa ainda pode dizer algo que o muda ("bota prioridade alta… na tarefa do login").
    tela: { hoje, itens: { etapa: [{ id, nome }], tarefa, documento }, pessoas, areas, sei, apontados: [ids], finalizado, pendente: { funcao, falta } }.
    outra: leitor extra para uma parte da fala (os comandos de navegação). */
export function entender(texto, tela, outra) {
  if (!texto || texto.length > 400 || texto.includes('?')) return null; texto = texto.normalize('NFC'); const T = palavrasDe(texto); if (!T.length || T.length > 60 || corrigiu(T)) return null;
  const base = { texto, tela, mapa, passos: 0 }, um = (l) => l.length === 1 ? l[0] : null; let p = null, prontas = PRONTAS;
  if (tela.pendente) {
    const { funcao, falta } = tela.pendente, cabe = (env) => Object.keys(env).every((k) => falta.includes(k) || (['duracao', 'unidade'].includes(k) && (falta.includes('fim') || falta.includes('quantidade'))) || k === 'comentario'), ctx = { ...base, T, passos: 0, casaPalavra: casaPalavra(T), respondendo: true };
    prontas = RESPOSTAS.filter((m) => m.acao.funcao === funcao); const l = ler(ctx, prontas).filter((x) => cabe(x.args)); if (l.length > 1) return null; if (l.length) p = [{ ...l[0], args: paraCompletar(funcao, l[0].args) }];
    else if (falta.includes('nome')) return null; else prontas = PRONTAS; // o texto livre que a pergunta espera já foi lido antes (resposta-livre.js); aqui só chega outra ordem
  }
  if (!p) { p = um(planos(base, T, tela.apontados || [], outra, 1)); if (!p || (p.length > 1 && (p.some(incompleto) || seContradiz(p)))) return null; }
  if (base.passos > LIMITE * 3) return null; return { plano: p.map(({ acao, funcao, args, m }) => ({ acao, funcao, args, linha: m?.linha })), completo: !podeContinuar(base, prontas, p.at(-1), T) };
}
/* O que respostas.js e pendencias.js esperam em `completar`. */
function paraCompletar(funcao, { titulos, quantidade, unidade, adicionar, ...a }) {
  if (titulos) return { ...a, outro: { titulos } }; if (adicionar) return { ...a, outro: { adicionar } }; if (quantidade) return { ...a, outro: { quantidade, unidade } }; return { ...a, ...(unidade && { unidade }) };
}
/* Com mais palavras, alguma frase pronta diria outra coisa? Olha só o último pedido da fala. */
function podeContinuar(base, prontas, ultimo, fala) {
  if (!ultimo.m) return false; if (incompleto(ultimo)) return true; const T = ultimo.T || fala, ctx = { ...base, T, apontados: ultimo.apontados || base.tela.apontados || [], passos: 0, casaPalavra: casaPalavra(T) }, tem = comSons(T), comeca = comecosDe(T);
  for (const m of prontas) {
    if (m.raro || (m.exige[0] && ![...m.exige[0]].some((w) => tem.has(w)))) continue; let fechou = false; ctx.faltou = false; ctx.estica = false;
    for (const p of comeca) casar(ctx, m.els, 0, p, {}, (q) => { if (!sobra(T, q)) fechou = true; }); if (ctx.faltou || (fechou && ctx.estica)) return true;
  }
  return false;
}
/** Resposta solta ("qual é a tarefa?") que pode virar nome sem risco: nada de "peraí", "não sei", "reservar a sala e comprar crachás". */
export function serveDeNome(texto) { const T = palavrasDe(texto); return T.length > 0 && !texto.includes('?') && T.every((w, i) => w.n !== 'e' && (!mapa.nuncaEmNome.has(w.n) || (!i && mapa.podeAbrirTitulo.has(w.n)))); }
/** Para os testes e para o mapa: quantas frases há em cada ação. */
export const quantasProntas = () => PRONTAS.length;
