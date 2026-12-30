// @ts-nocheck
import { aoSair } from '../ciclo';
/* As lacunas das frases prontas: {etapa}, {responsaveis}, {inicio}, {nome}…
   Cada leitor recebe a fala a partir da palavra p e devolve as leituras certas: [{ p: onde parou, v: { campo: valor }, continua }].
   Nome que não está na tela, dois candidatos, número pela metade: não há leitura, e a fala vai para a IA. */
import { letraDaArea } from './areas.js';
import { simples } from './mapa.js';
import { chave } from './procurar.js';
import { comoDito, distancia, maiuscula, palavrasDe, som } from './frases-texto.js';
import { lerData, lerNumero, lerQuantidade, palavraDeData } from './frases-datas.js';

const LIGA = new Set('a o os as um uma de em com para e'.split(' ')), ARTIGO = new Set('a o os as'.split(' '));
const semArtigo = (T, p) => { while (T[p] && ARTIGO.has(T[p].n)) p++; return p; };

/* ---- Itens que estão na tela ---- */
const guardadas = new Map(), partes = (nome) => { let r = guardadas.get(nome); if (!r) { if (guardadas.size > 2000) guardadas.clear(); r = chave(nome.replace(/[-_.]/g, ' ')).split(' ').filter((w) => !LIGA.has(w) && w !== 'das' && w !== 'dos' && w !== 'da' && w !== 'do'); guardadas.set(nome, r); } return r; };
/** Quanto a palavra dita parece com a do nome: 1 igual, .8 plural ou erro de uma letra. "protocolo" não é "protótipo". */
function parecida(a, b) {
  if (a === b) return 1; const m = Math.min(a.length, b.length); if (m === 4 && (a === `${b}s` || b === `${a}s`)) return .8;
  if (m >= 5) { const d = distancia(a, b); if (d === 1 || (d === 2 && m >= 9)) return .8; } return 0;
}
const nota = (w, nome) => { let r = 0; for (const x of partes(nome)) r = Math.max(r, parecida(w, x)); return r; };
/* Todos os nomes ditos a partir de p, com quem combina com todas as palavras até ali. */
function ditos(ctx, p, itens) {
  const { T } = ctx, r = []; let vivos = itens.map((i) => ({ i, n: 0, forte: false, cabeca: false }));
  for (let q = p, usadas = 0; q < T.length && usadas < 8;) {
    if (T[q].pausa && q > p) break; if (LIGA.has(T[q].n)) { if (!usadas && !ARTIGO.has(T[q].n)) break; q++; continue; }
    const testar = (w) => vivos.map((x) => { const s = nota(w, x.i.nome); return s && { i: x.i, n: x.n + 1, forte: x.forte || s >= .8, fraca: x.fraca || s < .8, cabeca: x.cabeca || parecida(w, partes(x.i.nome)[0]) >= .8 }; }).filter(Boolean);
    let passo = 1, l = testar(chave(T[q].n)); if (T[q + 1] && !T[q + 1].pausa && !l.length) { const w = chave(T[q].n + T[q + 1].n); l = testar(w).filter((x) => partes(x.i.nome).includes(w)); passo = 2; } // "crono grama"
    if (!l.length) break; vivos = l; q += passo; usadas++; r.push({ p: q, l });
  }
  return r;
}
const unico = (l) => { const e = l.filter((x) => x.forte); const cheio = e.filter((x) => x.n === partes(x.i.nome).length && !x.fraca); return cheio.length === 1 ? cheio[0] : l.length === 1 && e.length === 1 ? e[0] : null; };
const ORDEM = { primeira: 1, primeiro: 1, segunda: 2, segundo: 2, terceira: 3, terceiro: 3, quarta: 4, quarto: 4, quinta: 5, quinto: 5, sexta: 6, sexto: 6, setima: 7, setimo: 7, oitava: 8, oitavo: 8, ultima: -1, ultimo: -1, penultima: -2, penultimo: -2 };
const APONTA = new Set('essa esta esse este'.split(' ')), PRONOME = new Set('ela ele'.split(' '));

/** Um item da tela: "a etapa de homologação", "a homologação", "essa etapa", "a última etapa", "a etapa 3". */
export function lerItem(ctx, p0, tipo, herdado = false) {
  const { T, tela, mapa } = ctx, palavraTipo = (q) => ctx.casaPalavra(tipo, q), itens = tela.itens[tipo] || [], r = [], tipoDe = (id) => Object.keys(tela.itens).find((t) => tela.itens[t].some((x) => x.id === id));
  let p = semArtigo(T, p0); if (!T[p]) return r; const apontados = [...new Set(ctx.apontados || [])];
  if (PRONOME.has(T[p].n) || (APONTA.has(T[p].n) && !palavraTipo(p + 1))) { if (apontados.length === 1 && tipoDe(apontados[0]) === tipo) r.push({ p: p + 1, id: apontados[0] }); return r; }
  if (APONTA.has(T[p].n)) { const l = apontados.filter((id) => tipoDe(id) === tipo); return l.length === 1 ? [{ p: palavraTipo(p + 1), id: l[0] }] : r; }
  const n = ORDEM[T[p].n]; if (n && tipo !== 'tarefa' && palavraTipo(p + 1)) { const x = itens[n < 0 ? itens.length + n : n - 1]; if (x) r.push({ p: palavraTipo(p + 1), id: x.id }); return r; }
  const depois = palavraTipo(p), comTipo = !!depois || herdado; if (depois) {
    p = depois; if (tipo === 'etapa') { const k = lerNumero(T, T[p]?.n === 'numero' ? p + 1 : p); if (k) return itens[k.v - 1] ? [{ p: k.p, id: itens[k.v - 1].id }] : r; }
    if (['chamada', 'chamado'].includes(T[p]?.n)) p++; if (T[p]?.n === 'de') p++; p = semArtigo(T, p); if (T[p]?.pausa && T[p - 1]?.n !== 'de') return r;
  }
  if (depois && !herdado && !ctx.emLista && /s$/.test(T[depois - 1].n)) return r; // "as tarefas do protótipo" não é uma tarefa só
  const outros = comTipo ? [] : Object.keys(tela.itens).filter((t) => t !== tipo);
  for (const { p: q, l } of ditos(ctx, p, itens)) {
    const x = unico(l); if (!x || (tipo === 'documento' && !comTipo && x.n < partes(x.i.nome).length / 2) || (!comTipo && !(x.cabeca && (tipo !== 'tarefa' || x.n > 1)) && !(tipo === 'tarefa' && !x.cabeca && x.n === partes(x.i.nome).length - 1 && !x.fraca && !mapa.grupos.has(T[q - 1].n)))) continue; // "o login" é Integrar o login
    /* sem dizer "etapa" ou "tarefa", o nome não pode servir também a um item do outro tipo */
    if (outros.some((t) => ditos(ctx, p, tela.itens[t]).some((o) => o.p === q && o.l.some((y) => y.cabeca || y.n > x.n)))) continue; r.push({ p: q, id: x.i.id });
  }
  return r;
}
/** O nome novo é de algo que já está na tela? */
export const jaExiste = (ctx, tipo, nome) => { const c = { ...ctx, T: palavrasDe(nome) }; return ditos(c, 0, ctx.tela.itens[tipo] || []).some((x) => x.p === c.T.length && unico(x.l)); };
export const comecaComItem = (ctx, tipo, nome) => ditos({ ...ctx, T: palavrasDe(nome) }, 0, ctx.tela.itens[tipo] || []).some((x) => { const u = unico(x.l); return u && (tipo === 'etapa' || u.n > (u.cabeca ? 1 : 0)); });
function lista(ctx, p, ler, comTipo) { // "a homologação, os testes internos e o desenvolvimento"
  const T = ctx.T, k0 = semArtigo(T, p), plural = comTipo && /s$/.test(T[k0 + (T[k0]?.n === 'todas' ? 1 : 0)]?.n || ''); if (plural) ctx = { ...ctx, emLista: true };
  const r = [], seguir = (q, l) => { let h = false; if (l.length) { const k = semArtigo(ctx.T, q); if (ctx.T[k]?.n === 'de' && ler.length > 2) { q = k + 1; h = comTipo; } } for (const x of ler(ctx, q, h)) { if (l.includes(x.id)) continue; const m = [...l, x.id]; r.push({ p: x.p, l: m }); const s = ctx.T[x.p]; if (m.length < 8 && s) { if (s.n === 'e' || s.n === 'mais') seguir(x.p + 1, m); else if (s.pausa) seguir(x.p, m); } } };
  seguir(p, []); return plural ? r.filter((x) => x.l.length > 1) : r;
}

/* ---- Pessoas e áreas ---- */
export function lerPessoa(ctx, p0) {
  const { T, tela } = ctx; let p = semArtigo(T, p0); const equipe = ['equipe', 'time', 'pessoal'].includes(T[p]?.n); if (equipe) { p++; if (T[p]?.n === 'de') p++; p = semArtigo(T, p); } if (!T[p]) return [];
  const letra = (q) => ({ be: 'b', ce: 'c', ah: 'a' }[T[q]?.n] || T[q]?.n), areas = tela.areas || [];
  const direta = areas.find((a) => a.toLowerCase() === T[p].n); if (direta) return [{ p: p + 1, id: direta }];
  if (['area', 'aria', 'areia', 'areas'].includes(T[p].n) && T[p + 1]) { const a = areas.find((x) => letraDaArea(x, areas) === letra(p + 1) || simples(x) === T[p + 1].n); return a ? [{ p: p + 2, id: a }] : []; }
  if (equipe) return []; // a equipe da Ana não é a Ana
  const w = chave(T[p].n), nomes = (tela.pessoas || []).map((n) => ({ n, l: chave(n).split(' ') })), donos = nomes.filter((x) => x.l[0] === w), s = T[p + 1] && !T[p + 1].pausa ? chave(T[p + 1].n) : '';
  if (donos.length) {
    const certo = s && donos.filter((x) => x.l.slice(1).some((y) => y === s || som(y) === som(s) || (y.length >= 4 && s.length >= 4 && distancia(y, s) <= 1 && !palavraDeData.has(T[p + 1].n)))); if (certo?.length === 1) return [{ p: p + 2, id: certo[0].n }, ...(palavraDeData.has(T[p + 1].n) && donos.length === 1 ? [{ p: p + 1, id: donos[0].n }] : [])];
    return donos.length === 1 ? [{ p: p + 1, id: donos[0].n }] : [];
  }
  const sobrenome = nomes.filter((x) => x.l.slice(1).includes(w)); return sobrenome.length === 1 && !palavraDeData.has(T[p].n) ? [{ p: p + 1, id: sobrenome[0].n }] : [];
}

/* ---- Nomes e textos novos ---- */
const PARTIDO = new Set('a o os as um uma de em com para por e ate'.split(' '));
/* "testes com usuários", "validar com a equipe": um grupo faz parte do nome. "com o João", que não está na tela, não. */
function comGrupo(ctx, p) { const { T, mapa } = ctx, plural = ['os', 'as'].includes(T[p]?.n), w = T[semArtigo(T, p)]?.n || ''; return !lerPessoa(ctx, p).length && !mapa.nuncaEmNome.has(w) && !palavraDeData.has(w) && (mapa.grupos.has(w) || (plural && /s$/.test(w)) || (T[p]?.n === w && /(oes|aos|ores|eres|entes|antes|arios|arias|ados|adas|icos)$/.test(w))); }
/** Nome novo: poucas palavras, nenhuma que possa ser outro pedido, uma pessoa, uma data ou um item da tela. */
function lerNome(ctx, p0, { titulo = false } = {}) {
  const { T, texto, mapa } = ctx, r = []; let p = p0; while (T[p] && (ARTIGO.has(T[p].n) || T[p].n === 'um' || T[p].n === 'uma')) p++; if (!T[p] || (T[p].meio && T[p].n !== 'de' && p > p0 && T[p - 1].i === T[p].i) || (!titulo && ehVerbo(T[p].n))) return r;
  for (let q = p, usadas = 0; q < T.length; q++) {
    const w = T[q].n; if (q > p && T[q].pausa) break;
    if (q > p && ehVerbo(w) && T[q - 1].n !== 'de') return []; // "testar login testar busca", sem vírgula na fala, são duas tarefas
    if (!PARTIDO.has(w)) { if ((mapa.nuncaEmNome.has(w) || (q === p && /^nov[ao]s?$/.test(w))) && !(titulo && q === p && mapa.podeAbrirTitulo.has(w))) break; if (palavraDeData.has(w) || mapa.nomesDeGente.has(chave(w)) || /\d/.test(w) || lerPessoa(ctx, q).length || ++usadas > 6) break; }
    else if (['com', 'para', 'por', 'e', 'ate'].includes(w) && !(w === 'com' && q > p && comGrupo(ctx, q + 1))) break;
    else if (w === 'em') break; // "revisar o contrato no desenvolvimento": é o lugar, não o nome
    if (PARTIDO.has(w) || (T[q + 1] && T[q + 1].i === T[q].i)) continue; const v = maiuscula(comoDito(texto, T.slice(p, q + 1))); if (q === p && (mapa.ehValor.has(w) || mapa.nomeCurtoDemais.has(w))) continue; if (/^nov[ao]$/.test(w) && T[q - 1]?.n === 'de') break; r.push({ p: q + 1, v, continua: true });
  }
  return PARTIDO.has(T[p].n) ? [] : r;
}
/* Texto ditado vai até o fim da fala, e nenhum verbo de ação pode estar dentro dele. */
function lerTexto(ctx, p0, estrito) {
  const { T, texto, mapa } = ctx, p = p0; if (!T[p] || PARTIDO.has(T[p].n) && !ARTIGO.has(T[p].n) || ['que', 'dizendo', 'falando', 'assim'].includes(T[p].n) || T.length - p > 40) return []; let q = T.length; while (q > p && mapa.vazias.some((v) => v.length === 1 && v[0] === T[q - 1].n && !PARTIDO.has(v[0]))) q--; if (q <= p || PARTIDO.has(T[q - 1].n)) return [];
  const primeira = T[Math.min(q - 1, ['um', 'uma'].includes(T[p].n) ? p + 1 : semArtigo(T, p))].n;
  if (mapa.textoNaoComeca.has(primeira) || (q - p < 3 && mapa.camposFalados.has(primeira)) || T.slice(p, q).some((w, i, l) => w.n === 'e' && l[i + 1]?.n === 'em') || T.slice(p, q).some((w, i, l) => (w.pausa || w.n === 'e') && l.slice(i + (w.n === 'e' ? 1 : 0), i + 4).some((x) => mapa.camposFalados.has(x.n)))) return []; // "…e a área pra B" é outro pedido
  if (estrito && T.slice(p, q).some((w) => !PARTIDO.has(w.n) && (mapa.nuncaEmNome.has(w.n) || palavraDeData.has(w.n) || lerPessoa(ctx, T.indexOf(w)).length))) return [];
  if (T.slice(p, q).some((w) => mapa.verbosDeAcao.has(w.n) || mapa.nuncaEmTexto.has(w.n))) return []; return [{ p: q, v: maiuscula(comoDito(texto, T.slice(p, q))), continua: true }];
}

/* ---- Endereços e números de processo ---- */
function lerUrl(ctx, p) {
  const { T, texto } = ctx; if (!T[p]) return []; const cru = /^(?:https?:\/\/)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?(?:\/[^\s,;"”]*)?/i.exec(texto.normalize('NFC').slice(T[p].i));
  if (cru) { const v = cru[0].replace(/[.!?]+$/, ''), fim = T[p].i + v.length; let q = p; while (T[q] && T[q].f <= fim) q++; return [{ p: q, v }]; }
  let v = '', q = p, espera = true, pontos = 0; const limpa = (w) => /^[a-z0-9-]+$/i.test(w);
  for (; T[q]; q++) { const w = T[q]; if (T[q - 1] && q > p && T[q - 1].i === w.i) continue; if (espera) { if (!limpa(w.b)) return []; v += w.b.toLowerCase(); espera = false; } else if (w.n === 'ponto') { v += '.'; pontos++; espera = true; } else if (w.n === 'barra') { v += '/'; espera = true; } else if (['traco', 'hifen'].includes(w.n)) { v += '-'; espera = true; } else break; }
  return pontos && !espera && /\.[a-z]{2,}(\/|$)/.test(v) ? [{ p: q, v, continua: true }] : [];
}
const DIGITO = Object.fromEntries('zero um dois tres quatro cinco seis sete oito nove'.split(' ').map((w, i) => [w, i])); DIGITO.meia = 6;
function digitos(T, p, max) { let d = '', q = p; for (; T[q] && d.length < max; q++) { const x = /^\d+$/.test(T[q].n) ? T[q].n : DIGITO[T[q].n]; if (x === undefined) break; d += x; } return { d, p: q }; }
const comoSei = (d) => `SEI-${d.slice(0, 6)}/${d.slice(6, 12)}/${d.slice(12)}`;
function lerNumeroSei(ctx, p) { if (ctx.T[p]?.n === 'sei') p++; const { d, p: q } = digitos(ctx.T, p, 16); return d.length === 16 && /^(19|20)\d\d$/.test(d.slice(12)) ? [{ p: q, id: comoSei(d) }] : []; }
/* Um processo que já está no projeto: o número inteiro, um grupo dele, ou "o primeiro processo". */
function lerSei(ctx, p0) {
  const { T, tela } = ctx, l = tela.sei || []; let p = semArtigo(T, p0); const tipo = (q) => { let k = q; while (['processo', 'sei', 'numero'].includes(T[k]?.n)) k++; return k > q ? k : 0; };
  const n = ORDEM[T[p]?.n]; if (n && tipo(p + 1)) { const x = l[n < 0 ? l.length + n : n - 1]; return x ? [{ p: tipo(p + 1), id: x }] : []; }
  p = tipo(p) || p; const { d, p: q } = digitos(T, p, 16), a = l.filter((x) => x.replace(/\D/g, '').includes(d)); return d.length >= 5 && a.length === 1 ? [{ p: q, id: a[0] }] : [];
}
function lerOpcao(ctx, p, nome) { // valores permitidos, com os jeitos de dizer do mapa
  const r = []; for (const { valor, ditos: l } of ctx.mapa.valores[nome] || []) for (const f of l) if (f.every((w, i) => ctx.T[p + i] && (ctx.T[p + i].n === w || som(ctx.T[p + i].n) === som(w) || (w.length > 7 && distancia(w, ctx.T[p + i].n) === 1)) && (!i || !ctx.T[p + i].pausa))) r.push({ p: p + f.length, v: valor });
  return r;
}

const NAO_VERBO = new Set('lugar celular particular escolar militar regular popular mulher poder familiar hospitalar similar circular auxiliar solar exemplar titular parlamentar complementar preliminar hangar escalar polar'.split(' ')), ehVerbo = (w) => w.length > 3 && /(ar|er|ir)$/.test(w) && !NAO_VERBO.has(w);
const um = (campo, l) => l.map((x) => ({ p: x.p, v: { [campo]: x.id ?? x.v ?? x.l }, continua: x.continua }));
/* tipo da lacuna → leitor. Outra tela que use outro tipo de item só precisa pôr os itens em tela.itens. */
export const LEITORES = {
  item: (ctx, p, l) => um(l.campo, lerItem(ctx, p, l.de)), itens: (ctx, p, l) => l.com_tipo && !ctx.casaPalavra(l.de, semArtigo(ctx.T, p)) ? [] : um(l.campo, lista(ctx, p, (c, q, h) => lerItem(c, q, l.de, h), ctx.casaPalavra(l.de, semArtigo(ctx.T, p)) > 0)),
  pessoa: (ctx, p, l) => um(l.campo, lerPessoa(ctx, p)), pessoas: (ctx, p, l) => lista(ctx, p, lerPessoa).map((x) => ({ p: x.p, v: { [l.campo]: x.l }, continua: true })), area: (ctx, p, l) => um(l.campo, lerPessoa(ctx, p).filter((x) => ctx.tela.areas.includes(x.id))),
  data: (ctx, p, l) => lerData(ctx.T, p, ctx.tela.hoje).map((x) => ({ p: x.p, v: { [l.campo]: x.d }, continua: x.continua })),
  mes: (ctx, p) => lerData(ctx.T, p, ctx.tela.hoje).filter((x) => x.d.mes).map((x) => ({ p: x.p, v: { inicio: x.d, fim: x.d } })), dia: (ctx, p) => lerData(ctx.T, p, ctx.tela.hoje).filter((x) => !x.d.mes && !x.d.nu).map((x) => ({ p: x.p, v: { inicio: x.d, fim: x.d }, continua: x.continua })),
  tempo: (ctx, p, l) => { const q = lerQuantidade(ctx.T, p); return q ? [{ p: q.p, v: { [l.campo]: q.v, unidade: q.unidade } }] : []; },
  nome: (ctx, p, l) => um(l.campo, lerNome(ctx, p)), titulo: (ctx, p, l) => um(l.campo, lerNome(ctx, p, { titulo: true })), titulo1: (ctx, p, l) => (l.com_verbo && !ctx.T[p].pausa && !ehVerbo(ctx.T[p].n) ? [] : lerNome(ctx, p, { titulo: true })).map((x) => ({ p: x.p, v: { [l.campo]: [x.v] }, continua: true })),
  /* Sem verbo e sem vírgula, "relatório ata e lista" não diz onde um nome acaba: só vale nome de uma palavra. */
  titulos: (ctx, p, l) => { const c = (q) => lerNome(ctx, q, { titulo: true }).map((x) => ({ p: x.p, id: x.v })); return lista(ctx, p, (_, q) => c(q)).filter((x) => x.l.length > 1 && [0, x.l.length].includes(x.l.filter((n) => ehVerbo(palavrasDe(n)[0].n)).length) && (ehVerbo(palavrasDe(x.l[0])[0].n) || x.l.every((n) => palavrasDe(n).length === 1))).map((x) => ({ p: x.p, v: { [l.campo]: x.l }, continua: true })); },
  texto: (ctx, p, l) => um(l.campo, lerTexto(ctx, p, l.estrito)), url: (ctx, p, l) => um(l.campo, lerUrl(ctx, p)), opcao: (ctx, p, l) => um(l.campo, lerOpcao(ctx, p, l.de)),
  processo_novo: (ctx, p, l) => lista(ctx, p, (c, q) => lerNumeroSei(c, q)).map((x) => ({ p: x.p, v: { [l.campo]: x.l } })), processo: (ctx, p, l) => um(l.campo, lerSei(ctx, p)).map((x) => ({ ...x, v: { [l.campo]: [x.v[l.campo]] } })),
  numero: (ctx, p, l) => { const n = lerNumero(ctx.T, p); return n && n.v > 0 && n.v <= (l.ate || 99) ? [{ p: n.p, v: { [l.campo]: l.texto ? String(n.v) : n.v } }] : []; },
  ordem: (ctx, p, l) => { const q = semArtigo(ctx.T, p), n = ORDEM[ctx.T[q]?.n]; return n ? [{ p: q + 1, v: { [l.campo]: n } }] : []; }
};

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { guardadas.clear(); });
