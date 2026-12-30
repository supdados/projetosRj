// @ts-nocheck
import { addEventListener, aoSair, cancelAnimationFrame, clearTimeout, noAlvo, requestAnimationFrame, setTimeout } from '../../ciclo';
/* O painel do modo Desenvolvedor: por cima da página de verdade, o que o assistente pode fazer em cada item, com que prioridade e por quê,
   e o que ele fez com cada fala. Só lê: a prioridade é a de onde.js e prioridade.js, o ponteiro é o de lugar.js, o assunto e a pergunta são
   os da conversa, e a história de cada fala vem de olheiro.js. Nada daqui volta para o assistente. */
import { MAPA } from '../mapa.js';
import { FAIXAS, priorizar } from '../prioridade.js';
import { estadoDaTela } from '../onde.js';
import * as lugar from '../lugar.js';
import * as conversa from '../conversa.js';
import * as seta from '../seta.js';
import { ondeEsta } from '../ponteiro.js';
import { nomeDe } from '../resumo.js';
import { esperandoSim } from '../cursor.js';
import { ocupado, temPergunta } from '../maestro.js';
import { CARAS, CURTO, PALAVRAS, sentidoDe } from './sentido.js';
import { ler, seletoresDe } from './leitor.js';
import { GERAIS } from './ligacoes.js';
import { acompanhar, candidatos, falas, parar as pararDeAcompanhar, perguntaNaTela, recebeu, vivo } from './falas.js';
import { daPagina, DO_PAINEL, FAIXA, LARGA, PAINEL, SEM_ZOOM, VAO } from './estilo.js';
import { soMostra } from './modo.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ACOES = MAPA.acoes, NUMERO = new Map(ACOES.map((a, i) => [a.id, i + 1])), acaoDe = new Map(ACOES.map((a) => [a.id, a])), pede = (id) => CARAS.has(id);
let raiz = null, folha, marcas, linhas, lista, elEstado, elFalas, elPalavras, freio, vigias = [], opcoesDeModo;
let leitura, itens, notas, sobre, sujo, marcado, depois_, abertos, fechados, olhando, naPagina, grupos, sentidos, vendo, custo;
const zerar = () => { leitura = null; itens = new Map(); notas = new Map(); sobre = null; sujo = true; marcado = 0; depois_ = []; abertos = new Set(); fechados = new Set(); olhando = null; naPagina = true; grupos = []; sentidos = []; vendo = -1; custo = 0; };

/* ---- A página ao lado do painel. innerWidth e innerHeight passam a dizer o que sobra para ela: assim a seta, o balão, os menus e as
   perguntas se encaixam sozinhos no pedaço livre, sem que nenhum deles saiba do painel. ---- */
const html = document.documentElement, MEDIDAS = [[window, 'innerWidth', PAINEL + VAO], [window, 'innerHeight', FAIXA], [html, 'clientWidth', PAINEL + VAO], [html, 'scrollHeight', FAIXA], [html, 'clientHeight', FAIXA]], deVerdade = (alvo, k) => { for (let o = alvo; o; o = Object.getPrototypeOf(o)) { const d = Object.getOwnPropertyDescriptor(o, k); if (d) return [o === alvo, d]; } };
let guardadas = [];
function encolher() { guardadas = MEDIDAS.map(([alvo, k, menos]) => { const [proprio, d] = deVerdade(alvo, k); Object.defineProperty(alvo, k, { configurable: true, enumerable: d.enumerable, get: () => d.get.call(alvo) - menos }); return () => { delete alvo[k]; if (proprio) Object.defineProperty(alvo, k, d); }; }); }
function zoomMede() { const d = document.createElement('div'); d.style.cssText = 'position:absolute;width:100px;height:1px;zoom:.5'; document.body.append(d); const sim = Math.abs(d.getBoundingClientRect().width - 50) < 1; d.remove(); return sim; }
let mede = true; const ajustar = () => { folha.textContent = daPagina(mede ? Math.max(.7, Math.min(1, innerWidth / LARGA)).toFixed(4) : 1) + (mede ? '' : SEM_ZOOM); };
/* O que estava no meio da janela continua onde estava. Quem rola é o <main>. */
function semPular(f) {
  const rolo = document.querySelector('main'), el = rolo && document.elementsFromPoint(innerWidth / 2, innerHeight * .4).find((e) => rolo.contains(e) && e !== rolo), antes = el?.getBoundingClientRect().top; f();
  if (el?.isConnected && rolo.scrollTop > 0) rolo.scrollTop += el.getBoundingClientRect().top - antes; dispatchEvent(new Event('resize'));
}

/* ---- Ler e calcular ---- */
/* Um erro daqui fica aqui: solto na página, ele faria a seta largar a mão. */
const seguro = () => { try { tudo(); } catch (e) { console.error(e); } };
function pedir(reler) { if (reler) sujo = true; if (marcado || !raiz) return; marcado = setTimeout(() => { marcado = requestAnimationFrame(() => { marcado = 0; if (raiz) seguro(); }); }, custo * 2); } // o painel nunca toma mais que um terço do tempo da página
const depois = () => { depois_.forEach(clearTimeout); depois_ = [90, 260, 520].map((ms) => setTimeout(() => pedir(true), ms)); };
function tudo() {
  const t0 = performance.now(); if (sujo) { sujo = false; leitura = ler(window, ACOES); itens = new Map(leitura.itens.map((i) => [i.id, i])); }
  const p = lugar.ponteiro(), antes = sobre; sobre = itemDoPonteiro(p); calcular(p); if (antes !== sobre) depois(); // o que só aparece com o mouse em cima
  const ordem = [...new Set(leitura.itens.map((i) => notas.get(i.id).nota))].sort((a, b) => b - a); for (const i of leitura.itens) { const n = notas.get(i.id); notas.set(i.id, { ...n, lugar: ordem.indexOf(n.nota) + 1 }); }
  pintarMarcas(p); pintarEstado(p); pintarPalavras(); pintarFalas(); pintarLista(); pintarLinhas(); custo = performance.now() - t0;
}
/** O campo exato em que o ponteiro está; sem campo, a linha. */
function itemDoPonteiro(p) { if (!p) return null; const [id, campo] = p.id ? p.ref.split('.') : [null, p.ref], l = leitura.itens.filter((i) => p.id ? i.linha === id : !i.linha); return (campo && l.find((i) => i.campo === campo) || p.id && (l.find((i) => i.ehLinha) || l[0]))?.id || null; }
/* As etapas, tarefas e documentos têm a nota que o assistente dá: os campos seguem a da linha. O resto da página, a que ele não dá nota,
   passa pela mesma regra, com o mesmo estado, só para aparecer junto. */
function calcular(p) {
  const s = estadoDaTela(), dele = priorizar(s), atras = (i) => !i.solto && i.janela < leitura.janelas, resto = leitura.itens.filter((i) => !dele.has(i.linha) || atras(i)) /* a linha atrás da gaveta não tem a nota da que está nela */, mesma = priorizar({ ...s, ponteiro: p && !p.id && sobre ? { item: sobre, nome: p.por } : s.ponteiro, itens: [...s.itens, ...resto] });
  notas = new Map(leitura.itens.map((i) => [i.id, !atras(i) && dele.get(i.linha) || mesma.get(i.id)]));
}
const trocar = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; return true; } return false; };
const nota = (id) => notas.get(id), numeros = (i) => i.acoes.map((a) => NUMERO.get(a)).join(' ');
const daEtapa = (i) => /^[et]/.test(i.linha || ''), ehDoc = (i) => /^d\d+$/.test(i.linha || ''), nomeCheio = (i) => daEtapa(i) ? `${i.nome}, ${i.titulo}` : ehDoc(i) ? nomeDe(i.linha) : i.nome;

/* ---- Marcas por cima da página ---- */
function pintarMarcas(p) {
  const assunto = estadoDaTela().assunto, pergunta = conversa.perguntado(), S = html.clientWidth;
  const bandeira = (i) => { const l = [], id = i.linha || i.id; if (sobre === i.id && (p.por === 'Seta' || !naPagina)) l.push(p.por); if (i.ehLinha || !daEtapa(i)) { if (assunto === id) l.push('Assunto'); if (pergunta === id) l.push('Pergunta'); } return l.join(' · '); };
  const visiveis = leitura.itens.filter((i) => i.caixa && i.grupo !== 'balao'), uma = (i) => { // o balão do assistente fica limpo, para se ler
    const c = i.caixa, l = Math.max(1, c.l), t = Math.max(1, c.t), b = bandeira(i), junto = visiveis.some((x) => x !== i && x.caixa.w > c.w && x.caixa.l <= c.l && x.caixa.t <= c.t && c.l - x.caixa.l < 32 && c.t - x.caixa.t < 12 && !x.ehLinha);
    return `<div class="m ${nota(i.id).faixa.id}${i.ehLinha ? ' linha' : ''}${junto ? ' junto' : ''}${t < 12 || (i.naPagina && c.t < 56) ? ' dentro' : ''}${olhando && (olhando === i.id || olhando === 'g:' + i.grupo) ? ' olhado' : ''}" style="left:${l.toFixed(1)}px;top:${t.toFixed(1)}px;width:${c.w.toFixed(1)}px;height:${c.h.toFixed(1)}px"><b>${numeros(i) || '—'}</b>${b ? `<u>${b}</u>` : ''}</div>`;
  };
  /* o que está por baixo de uma janela, lista ou balão não desenha por cima dela */
  const furar = (h, l) => l.reduce((dentro, r) => { const [x, y, d, b] = [r.left, r.top, r.right, r.bottom].map((n) => n.toFixed(0)); return `<div style="clip-path:path(evenodd,'M0 0H${S}V${innerHeight}H0ZM${x} ${y}V${b}H${d}V${y}Z')">${dentro}</div>`; }, h), balao = document.querySelector('.carta:not([hidden])')?.getBoundingClientRect();
  trocar(marcas, `<div>${furar(visiveis.filter((i) => !i.emCima).map(uma).join(''), leitura.tampas.map((r) => ({ left: r.l, top: r.t, right: r.l + r.w, bottom: r.t + r.h })))}</div><div>${furar(visiveis.filter((i) => i.emCima).map(uma).join(''), balao ? [balao] : [])}</div>`);
}

/* ---- Estado ---- */
const NA_MAO = { mao: 'Na mão', parada: 'Na mão, parada', voltando: 'Voltando para a mão' };
function ondeSeta() {
  const mao = NA_MAO[ondeEsta().estado]; if (mao) return mao;
  if (!seta.acordada() && !seta.estaFora()) return 'No campo de busca'; const r = lugar.itemDaSeta(), em = r && ` em ${nomeDe(r.split('.')[0])}`; if (esperandoSim() || temPergunta()) return `Esperando resposta${em || ''}`; return ocupado() ? seta.estaFora() ? `Agindo${em || ''}` : 'Pensando' : `Parada${em || ''}`;
}
function perguntaAgora() { const id = conversa.perguntado(); if (id) return `Sobre ${nomeDe(id)}`; return temPergunta() ? perguntaNaTela()?.texto || 'Aberta' : 'Nenhuma'; }
function pintarEstado(p) {
  const i = p && itens.get(sobre), a = estadoDaTela().assunto, varios = conversa.daConversa(), linha = (n, v) => `<div><dt>${n}</dt><dd title="${esc(v)}">${esc(v)}</dd></div>`;
  trocar(elEstado, linha('Ponteiro', !p ? 'Fora dos itens' : i ? nomeCheio(i) : nomeDe(p.id || p.ref)) + linha('Seta', ondeSeta()) + linha('Janela', leitura.titulos.at(-1) || 'Nenhuma') + linha('Assunto', a ? nomeDe(a) : varios.length > 1 ? varios.map(nomeDe).join(', ') : 'Nenhum') + linha('Pergunta', perguntaAgora()));
}

/* ---- Palavras ---- */
function pintarPalavras() {
  const alvo = (i) => ehDoc(i) ? nomeDe(i.linha) : daEtapa(i) || i.grupo === 'documento' ? i.titulo : i.nome; sentidos = PALAVRAS.map((p) => sentidoDe(p, leitura.itens, notas, { sobre, acaoDaChamada }));
  trocar(elPalavras, sentidos.map((s, k) => {
    const caixa = (dica, a, b) => `<div data-palavra="${k}" title="${esc(dica)}"><p><strong class="p">“${s.palavra}”</strong>${a}</p><p>${b}</p></div>`; if (['nada', 'diz'].includes(s.como)) return caixa(s.texto, s.como === 'diz' ? '<strong>Não faz, e diz</strong>' : '', `<span>${esc(s.texto)}</span>`);
    if (s.como === 'ia' && !s.acao && !s.empate) return caixa('', '<strong>A IA decide</strong>', `<span>${esc(s.texto || '')}</span>`);
    if (s.empate) { const n = [...new Set(s.empate.map((x) => alvo(x.item)))]; return caixa(n.join(', '), `<strong>${s.como === 'ia' ? 'A IA decide' : 'Pergunta qual'}</strong>`, `<span>${esc(n[0])}</span>${n.length > 1 ? `<i>e mais ${n.length - 1}</i>` : ''}`); }
    const nome = s.nome || acaoDe.get(s.acao).nome, em = s.item ? alvo(s.item) : ''; return caixa([nome, em].filter(Boolean).join(': '), `<b>${NUMERO.get(s.acao)}</b><strong>${esc(s.nome || CURTO[s.acao] || nome)}</strong>`, `<span>${esc(em)}</span>${s.motivo ? `<i>· ${esc(s.motivo)}</i>` : ''}${s.como === 'confirma' ? '<em>Pede confirmação</em>' : s.como === 'ia' ? '<em class="ia">A IA decide</em>' : ''}`);
  }).join(''));
}

/* ---- Falas ---- */
const CAMINHO = { ia: 'IA', 'frase pronta': 'Frase pronta', 'resposta pronta': 'Resposta pronta', 'conta da tela': 'Conta da tela', 'resposta à pergunta': 'Resposta à pergunta', 'dito antes da pergunta': 'Dito antes da pergunta', comando: 'Comando', 'de novo': 'De novo', 'frase incompleta': 'Frase incompleta', ignorada: 'Ignorada: não era com o assistente', sobra: 'Sobra da fala anterior' };
const FIM = { feito: 'Feito', nao_entendi: 'Não entendeu', nao_sei: 'Não sabe fazer', recusado: 'Recusado', perguntou: 'Perguntou', parado: 'Parado', cancelado: 'Cancelado', desfez: 'Desfeito', refez: 'Refeito' };
const VALE = { iguais: 'as duas leituras iguais', segunda: 'valeu a segunda', resposta: 'valeu a resposta', provavel: 'valeu a mais provável', nada: 'nenhuma serviu' };
const tempo = (ms) => ms < 1000 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
/** A ação do mapa que melhor descreve a chamada: a que tem mais campos em comum com ela. */
function acaoDaChamada({ nome, args = {} }) {
  if (acaoDe.has(nome)) return acaoDe.get(nome); const l = ACOES.filter((a) => a.funcao === nome), ks = Object.keys(args).filter((k) => args[k] !== undefined && k !== nome.split('_')[0]), id = { etapa_atualizar: { 'Concluída': 'etapa.concluir' }[args.status], observacao_escrever: { apagar: 'observacao.apagar' }[args.modo], projeto_definir_metas_eegd: args.apagar && 'eegd.apagar', projeto_definir_links: args.tirar && 'link.tirar', tarefas_mostrar: { false: 'tarefas.esconder' }[String(args.mostrar)] }[nome]; if (id) return acaoDe.get(id);
  if (l.length === 1) return l[0]; return l.map((a) => [ks.filter((k) => a.campos && k in a.campos).length, a]).reduce((m, x) => x[0] > m[0] ? x : m, [0, null])[1];
}
const valores = (args = {}) => Object.entries(args).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${k}: ${[v].flat().map((x) => typeof x === 'object' ? JSON.stringify(x) : /^[etd]\d+$/.test(x) ? nomeDe(x) : x).join(', ')}`).join(' · ').slice(0, 260);
function historia(f) {
  const r = [], por = (n, h) => { if (h) r.push(`<div><dt>${n}</dt><dd>${h}</dd></div>`); }, sub = (t) => t ? `<small>${esc(t)}</small>` : '', ia = recebeu(f), { l, motivo } = candidatos(f);
  por(f.origem === 'voz' ? 'Ouvido' : 'Escrito', `<strong>“${esc(f.texto)}”</strong>${sub(f.cru && `Do microfone: ${f.cru}`)}${sub(f.alternativas?.length && `Também podia ser: ${f.alternativas.join('; ')}`)}${sub(f.completa && `Completa: ${f.completa}`)}${sub(f.emenda && `Juntou com a anterior: ${f.emenda}`)}${sub(f.incerta && 'Pode ser só comentário')}`);
  por('Caminho', f.caminho && `<strong>${esc(CAMINHO[f.caminho] || f.caminho)}</strong>${sub([f.modelo, f.idas > 1 && `${f.idas} idas`, f.antes && 'pedida antes de a fala acabar'].filter(Boolean).join(' · '))}${sub(f.porque)}${sub(f.caminho === 'resposta à pergunta' && f.aberta && `Pergunta: ${f.aberta}`)}${sub(f.frases?.map((x) => acaoDe.has(x) ? `${NUMERO.get(x)} ${acaoDe.get(x).nome}` : x).join('; '))}`);
  por('IA recebeu', ia && `<small class="linhas-ia">${esc(ia.bloco.map((x) => x.replace(/^- /, '')).join('\n'))}</small>${sub(ia.assunto && `Assunto: ${ia.assunto.slice(0, 150)}${ia.assunto.length > 150 ? '…' : ''}`)}`);
  por('Candidatos', l.length && `<ul>${l.map((x) => `<li class="c${x.ganhou ? ' ganhou' : ''}"><i class="amostra ${x.faixa}"></i><span>${esc(x.nome)}</span>${x.ganhou ? '<em>Ganhou</em>' : ''}${sub(x.motivos.join(' · '))}</li>`).join('')}</ul>`); por('Motivo', motivo && esc(motivo));
  if (f.segunda) por('Releitura', `${esc(f.segunda.porque)}${sub(VALE[f.segunda.vale] || f.segunda.vale)}`); por('Acertou', f.acertos.filter(Boolean).map(esc).join('<br>')); por('Não mudou nada', f.segurou && esc(f.segurou));
  por('Ação', f.chamadas.map((c) => { const a = acaoDaChamada(c); return `<div>${a ? `<b>${NUMERO.get(a.id)}</b> ` : ''}<strong>${esc(a?.nome || c.nome)}</strong>${c.ok === false ? ' <em>Não fez</em>' : ''}${sub(valores(c.args))}${sub(c.ok === false && c.texto)}</div>`; }).join(''));
  for (const c of f.confirma) por('Confirmação', `<strong>${esc(c.texto)}</strong>${sub(c.motivo)}`); for (const d of f.disse) if (!f.confirma.some((c) => c.texto === d.texto)) por(d.pergunta ? 'Pergunta' : 'Resposta', `<strong>${esc(d.texto)}</strong>${sub(d.pergunta && d.opcoes?.join('; '))}`);
  por('Escolha', f.escolheu && esc(f.escolheu)); por('Resultado', f.resultado && `<strong>${f.resultado !== 'feito' && f.disse.some((d) => /já está assim/i.test(d.texto)) ? 'Já estava assim' : FIM[f.resultado] || esc(f.resultado)}</strong>${sub(f.feito?.slice(0, 6).join('; '))}`);
  por('Tempo', f.total != null && `${tempo(f.primeira ?? f.total)} até reagir · ${tempo(f.total)} no total`); return r.join('');
}
function pintarFalas() {
  const n = falas.length, k = vendo < 0 || vendo >= n ? n - 1 : vendo, f = falas[k]; elFalas.hidden = !n && !vivo.ouvindo; if (elFalas.hidden) return;
  const titulo = vivo.ouvindo ? `Ouvindo: ${vivo.ouvindo}` : f && !f.fim && f.caminho === 'ia' ? 'Fala, com a IA' : 'Fala', y = elFalas.scrollTop, era = elFalas._f;
  if (trocar(elFalas, `<header><h2 title="${esc(titulo)}">${esc(titulo)}</h2><button type="button" data-ir="-1" aria-label="Fala anterior" title="Fala anterior"${k > 0 ? '' : ' disabled'}>‹</button><span>${k + 1} de ${n}</span><button type="button" data-ir="1" aria-label="Próxima fala" title="Próxima fala"${k < n - 1 ? '' : ' disabled'}>›</button></header>${f ? `<dl>${historia(f)}</dl>` : ''}`)) elFalas.scrollTop = era === f ? y : 0; elFalas._f = f;
}

/* ---- Lista ---- */
const linhaDeAcao = (id, onde) => `<li><b>${NUMERO.get(id)}</b><span>${esc(acaoDe.get(id).nome)}${onde ? `<i>${esc(onde)}</i>` : ''}</span>${pede(id) ? '<em>Pede confirmação</em>' : ''}</li>`;
const porQue = (id, onde) => nota(id).motivos.join(' · ').replace('Fora da tela', onde ? `Fora da tela, ${onde.toLowerCase()}` : 'Fora da tela');
function pintarLista() {
  const m = new Map(); leitura.itens.forEach((i, k) => { if (!m.has(i.grupo)) m.set(i.grupo, { id: i.grupo, titulo: i.titulo, itens: [], ordem: k }); m.get(i.grupo).itens.push(i); });
  grupos = [...m.values()].map((g) => { const l = [...g.itens].sort((a, b) => (b.id === sobre) - (a.id === sobre) || nota(b.id).nota - nota(a.id).nota); return { ...g, itens: l, melhor: nota(l.reduce((x, y) => nota(y.id).nota > nota(x.id).nota ? y : x).id) }; }).sort((a, b) => b.melhor.nota - a.melhor.nota || a.ordem - b.ordem);
  const abre = grupos[0]?.melhor.faixa.id === 'maxima' ? grupos[0].id : null, estaAberto = (id) => abertos.has(id) || (id === abre && !fechados.has(id));
  const cabeca = (id, faixa, titulo, motivo, n) => `<button type="button" class="g" data-g="${esc(id)}" aria-expanded="${estaAberto(id)}"><i class="amostra ${faixa}"></i><strong title="${esc(titulo)}">${esc(titulo)}</strong><small title="${esc(motivo)}">${esc(motivo)}</small><span>${n}</span></button>`;
  /* Os campos de uma linha têm a nota dela: o motivo já está no alto do grupo. */
  const bloco = (g) => cabeca(g.id, g.melhor.faixa.id, (/^t\d/.test(g.id) ? 'Tarefa: ' : '') + g.titulo, porQue(g.itens[0].id, g.itens[0].onde), `${g.melhor.lugar}º`)
    + (estaAberto(g.id) ? g.itens.map((i) => { const n = nota(i.id); return `<div class="i" data-i="${esc(i.id)}"><p><i class="amostra ${n.faixa.id}"></i><strong>${esc(i.nome)}</strong><span>${i.id === sobre ? 'Ponteiro' : ''}</span></p><ul>${i.acoes.map((a) => linhaDeAcao(a)).join('') || '<li>Sem ação no mapa</li>'}</ul></div>`; }).join('') : '');
  const sem = ACOES.filter((a) => !leitura.ligadas.has(a.id)), geral = (a) => GERAIS.has(a.id) || !seletoresDe(a).length, agora = sem.filter((a) => !geral(a)), nunca = sem.filter(geral);
  const soltas = (id, titulo, l) => cabeca(id, 'baixa', titulo, '', `${l.length} ações`) + (estaAberto(id) ? `<ul class="soltas">${l.map((a) => linhaDeAcao(a.id, a.onde)).join('')}</ul>` : '');
  let h = ''; for (const f of FAIXAS) { const l = grupos.filter((g) => g.melhor.faixa === f), baixa = f.id === 'baixa' && agora.length; if (l.length || baixa) h += `<h2>${f.nome}</h2>${l.map(bloco).join('')}${baixa ? soltas('*agora', 'Itens que não estão abertos', agora) : ''}`; }
  h += `<h2>Sem lugar na tela</h2>${soltas('*nunca', 'Valem em qualquer lugar', nunca)}`; if (trocar(lista, h) && !lista.matches(':hover')) lista.scrollTop = 0;
}

/* ---- Linhas: do item até a linha dele na lista ---- */
function pintarLinhas() {
  const topo = lista.getBoundingClientRect(), W = innerWidth, X = topo.left - 2, H = innerHeight, vis = (r) => r.top + 11 > topo.top && r.top + 11 < topo.bottom, d = [];
  const foco = olhando?.startsWith('g:') ? olhando.slice(2) : olhando ? itens.get(olhando)?.grupo : grupos[0]?.melhor.faixa.id === 'maxima' ? grupos[0].id : null;
  for (const el of lista.querySelectorAll('[data-g]')) {
    const g = grupos.find((x) => x.id === el.dataset.g), r = el.getBoundingClientRect(); if (!g || g.id === 'balao' || !vis(r) || (leitura.janelas && !g.itens.some((i) => i.emCima))) continue; const cs = g.itens.filter((i) => i.caixa).map((i) => i.caixa); if (!cs.length || (g.id === foco && el.getAttribute('aria-expanded') === 'true')) continue;
    const dir = Math.max(...cs.map((c) => c.l + c.w)), y0 = Math.max(6, Math.min(...cs.map((c) => c.t))), y = Math.min(H - 4, dir > W - 60 ? y0 + 9 + (grupos.indexOf(g) % 4) * 3 : y0 - 2); d.push(`<path class="${g.melhor.faixa.id}" d="M${dir.toFixed(1)} ${y.toFixed(1)}H${W + 4}L${X} ${(r.top + 11).toFixed(1)}"/>`);
  }
  const g = grupos.find((x) => x.id === foco && x.id !== 'balao'), alvos = g ? g.itens.filter((i) => i.caixa).map((i) => [i, lista.querySelector(`[data-i="${CSS.escape(i.id)}"]`)]).filter(([, el]) => el && vis(el.getBoundingClientRect())) : [];
  /* como numa planta: as linhas descem dos itens para um trilho só, embaixo deles, e se abrem no vão até a lista. A do ponteiro é a grossa. */
  const base = (x) => x.caixa.t + x.caixa.h, piso = (i) => { if (i.lista) return Math.max(...alvos.map(([x]) => base(x))) + 5; const b = base(i); return daEtapa(i) ? Math.max(...alvos.filter(([x]) => x.linha === i.linha && Math.abs(base(x) - b) < 34).map(([x]) => base(x))) + 1.5 : Math.ceil((b + 5) / 10) * 10; };
  const forte = ([i]) => olhando ? olhando === i.id : i.id === sobre; alvos.sort((a, b) => forte(a) - forte(b)).forEach((par) => {
    const [i, el] = par, x = (i.caixa.l + i.caixa.w / 2).toFixed(1), b = base(i), y = Math.min(H - 3, Math.max(b, piso(i))), n = nota(i.id).faixa.id;
    d.push(`<path class="${n}${forte(par) ? ' forte' : ''}" d="M${x} ${b.toFixed(1)}V${y.toFixed(1)}H${W + 4}L${X} ${(el.getBoundingClientRect().top + 11).toFixed(1)}"/><circle class="${n}" cx="${x}" cy="${b.toFixed(1)}" r="2"/>`);
  });
  trocar(linhas, d.join(''));
}

/* ---- Mexer no painel ---- */
function olhar(id) { if (olhando !== id) { olhando = id; pedir(); } }
function clicou(ev, mudarModo) {
  const q = (s) => ev.target.closest(s); let b; if ((b = q('[data-modo]'))) return mudarModo(b.dataset.modo);
  if ((b = q('[data-ir]'))) { const n = falas.length, k = (vendo < 0 ? n - 1 : vendo) + +b.dataset.ir; vendo = k >= n - 1 ? -1 : Math.max(0, k); return pedir(); }
  if ((b = q('[data-g]'))) { const id = b.dataset.g, aberto = b.getAttribute('aria-expanded') === 'true'; abertos[aberto ? 'delete' : 'add'](id); fechados[aberto ? 'add' : 'delete'](id); pedir(); }
}

export function abrirPainel({ opcoes, mudarModo }) {
  if (raiz) return; zerar(); opcoesDeModo = opcoes; raiz = Object.assign(document.createElement('div'), { id: 'desenvolvedor' }); const s = raiz.attachShadow({ mode: 'open' });
  s.innerHTML = `<style>${DO_PAINEL}</style><div class="camada"></div><section class="palavras" aria-label="Palavras"></section><aside aria-label="Modo Desenvolvedor"><div class="caixa"><div class="modos" role="group" aria-label="Modo do assistente">${opcoesDeModo()}</div><dl class="estado"></dl><section class="falas" aria-label="Falas" hidden></section><div class="legenda">${FAIXAS.map((f) => `<span><i class="amostra ${f.id}"></i>${f.nome}</span>`).join('')}</div><div class="lista"></div></div></aside><svg class="linhas" aria-hidden="true"></svg>`;
  [marcas, elPalavras, elEstado, elFalas, lista, linhas] = ['.camada', '.palavras', '.estado', '.falas', '.lista', '.linhas'].map((x) => s.querySelector(x)); const aside = s.querySelector('aside'); for (const el of [aside, elPalavras]) { soMostra(el); noAlvo(el, 'pointerleave', () => olhar(null)); }
  noAlvo(aside, 'click', (e) => clicou(e, mudarModo)); noAlvo(lista, 'scroll', () => pintarLinhas(), { passive: true });
  noAlvo(lista, 'pointerover', (e) => { const i = e.target.closest('[data-i]'), g = e.target.closest('[data-g]'); olhar(i ? i.dataset.i : g && !g.dataset.g.startsWith('*') ? 'g:' + g.dataset.g : null); }); noAlvo(elPalavras, 'pointerover', (e) => olhar(sentidos[e.target.closest('[data-palavra]')?.dataset.palavra]?.item?.id || null));
  mede = zoomMede(); folha = document.createElement('style'); semPular(() => { encolher(); ajustar(); document.head.append(folha); document.querySelector('.assistente').append(raiz); });
  freio = new AbortController(); const { signal } = freio, nosso = (n) => { const x = n.nodeType === 1 ? n : n.parentElement; return !x || x === html || !!x.closest('#desenvolvedor, .ponta, .escudo, .marcas, head') || x.matches('.carta') && x.style.transform === ondeCarta; };
  let ondeCarta = '';
  addEventListener('resize', () => { ajustar(); pedir(true); depois(); }, { capture: true, signal }); addEventListener('scroll', () => { pedir(true); depois(); }, { capture: true, passive: true, signal });
  addEventListener('pointermove', (e) => { const dentro = e.target !== raiz; if (dentro !== naPagina) { naPagina = dentro; pedir(); } if (dentro) { const id = leitura?.de(e.target); if (id !== olhado_) { olhado_ = id; pedir(true); } } }, { capture: true, passive: true, signal });
  const vigia = new MutationObserver((l) => { if (l.some((m) => !nosso(m.target))) { ondeCarta = document.querySelector('.carta').style.transform; pedir(true); depois(); } else if (l.some((m) => m.target.closest?.('.ponta'))) pedir(); }); vigia.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }); vigias = [vigia];
  acompanhar((q) => { if (q === 'pedido') vendo = -1; pedir(); }); pedir(true); depois();
}
let olhado_ = null;
export function fecharPainel() {
  if (!raiz) return; pararDeAcompanhar(); freio.abort(); vigias.forEach((v) => v.disconnect()); depois_.forEach(clearTimeout); clearTimeout(marcado); cancelAnimationFrame(marcado);
  semPular(() => { guardadas.forEach((f) => f()); guardadas = []; folha.remove(); raiz.remove(); raiz = null; }); zerar(); depois_ = [];
}
/** Para os testes: o que o painel está mostrando. */
export const lido = () => raiz && { sobre, notas: Object.fromEntries([...notas].map(([id, n]) => [id, { nota: n.nota, faixa: n.faixa.id, motivos: n.motivos }])), sentidos: sentidos.map((s) => ({ palavra: s.palavra, como: s.como, acao: s.acao, item: s.item?.id, motivo: s.motivo })), custo };

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { raiz = null; folha = undefined; marcas = undefined; linhas = undefined; lista = undefined; elEstado = undefined; elFalas = undefined; elPalavras = undefined; freio = undefined; vigias = []; opcoesDeModo = undefined; leitura = undefined; itens = undefined; notas = undefined; sobre = undefined; sujo = undefined; marcado = undefined; depois_ = undefined; abertos = undefined; fechados = undefined; olhando = undefined; naPagina = undefined; grupos = undefined; sentidos = undefined; vendo = undefined; custo = undefined; guardadas = []; mede = true; olhado_ = null; });
