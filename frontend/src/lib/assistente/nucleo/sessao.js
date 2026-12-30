// @ts-nocheck
import { addEventListener, aoSair, clearTimeout, setTimeout } from '../ciclo';
import { enviar } from '../rede';
/* O registro da sessão: tudo o que a pessoa disse, como foi ouvido, o que se fez com isso e o que veio depois. Vai em lotes para o servidor
   local, que grava em registro/sessoes/. Nada aqui espera resposta nem segura a ação; desligado (é o padrão), nenhuma função faz nada.
   Liga pela configuração do servidor, que marca <html data-registro="completo" data-audio="1">. */
import { tab } from './loja.js';
import { paraTexto } from './texto.js';
import { contar } from './olheiro.js';

const RAIZ = globalThis.document?.documentElement, LIGADO = RAIZ?.dataset.registro === 'completo';
export const completo = LIGADO, comAudio = LIGADO && RAIZ.dataset.audio === '1';
const dois = (n) => String(n).padStart(2, '0'), agora = new Date(), sorteio = LIGADO ? [...crypto.getRandomValues(new Uint8Array(3))].map((b) => b.toString(16).padStart(2, '0')).join('') : '';
export const id = `${agora.getFullYear()}${dois(agora.getMonth() + 1)}${dois(agora.getDate())}-${dois(agora.getHours())}${dois(agora.getMinutes())}${dois(agora.getSeconds())}-${sorteio}`;
let caixa = [], ordem = 0, lote = 0, relogio = 0, n = 0, usando = 0;
const TETO = 150000;
/** anotar('decidiu', { quem: 'memória' }). Só guarda; o envio é depois. */
export function anotar(q, dados = {}) { contar('nota', { q, ...dados }); if (!LIGADO) return; caixa.push({ i: ++ordem, t: Math.round(performance.now()), q, ...(usando && !('n' in dados) && { n: usando }), ...dados }); if (!relogio) relogio = setTimeout(mandar, 400); }
function pacotes() { const l = []; let p = [], tam = 0; for (const x of caixa.splice(0)) { const s = JSON.stringify(x); if (tam + s.length > TETO && p.length) { l.push(p); p = []; tam = 0; } p.push(s.length > TETO ? JSON.stringify({ i: x.i, t: x.t, q: x.q, n: x.n, grande_demais: s.length }) : s); tam += s.length; } if (p.length) l.push(p); return l.map((q) => `{"sessao":"${id}","lote":${++lote},"teste":${!!navigator.webdriver},"eventos":[${q.join(',')}]}`); }
function mandar() { relogio = 0; for (const corpo of pacotes()) enviar('/api/assistente/sessao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corpo, priority: 'low', keepalive: corpo.length < 60000 }).catch(() => {}); }
/** A página vai fechar: o que falta sai de uma vez, sem depender dela. */
function despedir() { clearTimeout(relogio); relogio = 0; for (const corpo of pacotes()) enviar('/api/assistente/sessao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corpo, keepalive: true }).catch(() => {}); }

/** O projeto saiu da tela: o que falta vai já, porque nenhum relógio daqui continua. */
export function descarregar() { if (!LIGADO) return; fecharFala(); despedir(); }

/* ---- Pedidos ---- */
export const atual = () => usando || undefined, usar = (k, p) => { if (k) usando = k; contar('vez', p); };
let pedidos = new Map(), falaDeAgora = null; const quandoFalou = (f) => { falaDeAgora = f; };
/** Um pedido entrou, falado ou escrito. Devolve o número dele. */
export function pedido({ texto, origem, continua, incerta, assunto }) {
  contar('pedido', { texto, origem, continua, incerta });
  if (!LIGADO) return 0; usando = ++n; pedidos.set(n, { texto, em: performance.now(), tela: tela() }); if (pedidos.size > 60) pedidos.delete(pedidos.keys().next().value);
  anotar('pedido', { texto, origem, ...(origem === 'voz' && falaDeAgora && { fala: falaDeAgora }), ...(continua && { continua }), ...(incerta && { incerta }), ...(assunto && { assunto }) }); return n;
}
const decididos = new Set();
/** Quem decidiu: a frase pronta (e qual linha do mapa), a memória (e por quê) ou o modelo. */
export function decidiu(x) { contar('decidiu', x); if (!LIGADO) return; decididos.add(usando); anotar('decidiu', x); }
/** Terminou: as funções com os argumentos, o que mudou, o que faltou, os tempos. */
export function terminou({ n: k, quem, chamadas = [], feito = [], extra = '', mudancas = [], resultado, primeira, total, idas }) {
  contar('terminou', { quem, chamadas, feito, resultado, primeira, total, idas }); if (!LIGADO) return; k ||= usando; if (quem) anotar('decidiu', { n: k, quem }); for (const c of chamadas) anotar('funcao', { n: k, nome: c.nome, args: c.args, ok: c.ok !== false, ...(c.texto && { texto: c.texto }) });
  if (mudancas.length) anotar('mudou', { n: k, mudancas: legiveis(mudancas) }); anotar('fim', { n: k, resultado, ...(feito.length && { feito }), ...(extra && { extra: extra.trim() }), ...(idas && { idas }), ...(primeira != null && { primeira: Math.round(primeira) }), total: Math.round(total || 0) });
  const p = pedidos.get(k); if (p) setTimeout(() => { const d = tela(), m = Object.keys(d).filter((x) => String(d[x]) !== String(p.tela[x])); if (m.length) anotar('tela', { n: k, antes: Object.fromEntries(m.map((x) => [x, p.tela[x]])), depois: Object.fromEntries(m.map((x) => [x, d[x]])) }); }, 380);
}
/** Pedidos que se resolvem sem passar pela fila (parar, sim, não, escolher): fecha a conta deles. */
export function respondeuNaHora(item) { contar('entrou', item); if (LIGADO && !item && !decididos.has(usando)) anotar('decidiu', { quem: 'controle ou resposta' }); }

/* ---- Leitura ---- */
/* A observação vai como a pessoa lê, linha por linha, e não como o editor guarda. */
const lido = (m, v) => m.campo === 'observacao' ? curto(v ? paraTexto(v) : '') : curto(v);
const nome = (m) => m.t === 'geral' ? 'página' : (tab[m.t]?.[m.id] || m.antes || m.depois || {}).nome || (tab[m.t]?.[m.id] || m.antes || m.depois || {}).titulo || m.id, curto = (v) => v === undefined ? null : typeof v === 'string' ? v.slice(0, 2000) : v && typeof v === 'object' ? JSON.parse(JSON.stringify(v).length > 6000 ? '"(grande)"' : JSON.stringify(v)) : v;
/** O que mudou, com o nome do item e o valor de antes e de depois. */
export const legiveis = (l) => LIGADO ? l.slice(0, 80).map((m) => ({ item: m.id, nome: nome(m), ...(m.campo && { campo: m.campo }), antes: lido(m, m.antes), depois: lido(m, m.depois) })) : [];
const $ = (s) => document.querySelector(s), tela = () => ({ y: Math.round($('main')?.scrollTop || 0), documento: $('.janela.aberta h2')?.title || '', tarefas: $('#stage-quick-add-title')?.dataset.ref || '', observacao: $('.celula.cobrindo') ? 'expandida' : '' });
/** A pessoa mudou algo com o mouse ou o teclado. */
export const aMao = (mudancas) => { if (LIGADO && mudancas.length) anotar('mouse', { n: undefined, mudancas: legiveis(mudancas) }); };

/* ---- O que foi ouvido ---- */
let nf = 0, fala = null, finais = 0, aberto = ''; // finais: trechos que o reconhecedor já fechou nesta escuta; aberto: o que ainda não fechou
/** Começa uma fala (a voz começou, ou chegou texto sem voz) e devolve o número dela. Enquanto não fecha, é a mesma. */
export function abrirFala() { if (!LIGADO) return 0; if (!fala) { fala = { f: ++nf, versoes: [], alternativas: [], de: finais, resto: aberto, em: performance.now() }; } quandoFalou(fala.f); return fala.f; }
/** Cada texto novo do reconhecedor; as versões iguais não se repetem. */
export function ouviu(resultados) {
  contar('ouviu', resultados);
  /* Fechados a menos: é outra escuta. Um trecho aberto que some (era barulho) não é. */
  if (!LIGADO) return; if (resultados.filter((x) => x.isFinal).length < finais) { finais = 0; aberto = ''; if (fala) { fala.de = 0; fala.resto = ''; } } abrirFala(); const r = resultados.at(-1); let t = resultados.slice(fala.de).map((x) => x[0].transcript.trim()).join(' ').trim(); finais = resultados.filter((x) => x.isFinal).length; aberto = r?.isFinal ? '' : r?.[0].transcript.trim() || '';
  if (fala.resto && t.toLowerCase().startsWith(fala.resto.toLowerCase())) t = t.slice(fala.resto.length).trim(); /* o fim da fala de antes, que o reconhecedor só fechou agora (um "sim" leva 3 s), não é desta */ if (!t) return; if (fala.versoes.at(-1)?.[1] !== t) fala.versoes.push([Math.round(performance.now()), t]); if (r?.isFinal) fala.final = t; const a = [...(r || [])].slice(1).map((x) => x.transcript.trim()).filter(Boolean); if (a.length) fala.alternativas = a;
}
/** O que a página fez com o que ouviu: destino 'pedido', 'ignorada', 'parou', 'sobra' ou 'nada'. */
export function destino(como, dados = {}) { contar('destino', { como, ...dados }); if (LIGADO) { abrirFala(); anotar('destino', { n: undefined, fala: fala.f, como, ...dados }); fala.teve = true; if (como === 'pedido' && fala) quandoFalou(fala.f); } }
/** A fala acabou. voz: [começo, fim] em ms da página. */
export function fecharFala({ voz, reouviu = 0, motor } = {}) {
  if (!LIGADO || !fala) return 0; const x = fala; fala = null; if (!x.teve && !x.versoes.length && !(voz && voz[1] - voz[0] > 200)) return x.f; if (!x.teve) anotar('destino', { n: undefined, fala: x.f, como: 'nada', ...(x.versoes.length && { texto: x.versoes.at(-1)[1] }) });
  anotar('ouvido', { n: undefined, fala: x.f, versoes: x.versoes.slice(-60), ...(x.final && { final: x.final }), ...(x.alternativas.length && { alternativas: x.alternativas }), ...(voz && { voz: voz.map(Math.round) }), ...(reouviu && { reouviu }), ...(motor && { motor }) }); return x.f;
}
/** A fala aberta já virou pedido, ou foi ignorada? */
export const resolvida = () => !!fala?.teve;

if (LIGADO) {
  anotar('inicio', { quando: agora.toISOString(), fuso: agora.getTimezoneOffset(), janela: [innerWidth, innerHeight], navegador: navigator.userAgent.replace(/^.*(Chrome\/[\d.]+).*$/, '$1'), audio: comAudio });
  addEventListener('pagehide', () => { fecharFala(); anotar('saiu', { n: undefined }); despedir(); }); addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') despedir(); }); addEventListener('error', (e) => anotar('erro', { texto: String(e.message).slice(0, 300) }));
}

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { usando = 0; pedidos = new Map(); falaDeAgora = null; decididos.clear(); fala = null; finais = 0; aberto = ''; });
