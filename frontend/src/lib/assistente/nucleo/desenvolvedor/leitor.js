// @ts-nocheck
/* Lê a página e devolve os itens dela: o que se pode clicar ou editar agora, com as ações ligadas e onde está. Os nomes vêm de data-ref e o que está
   aberto, de portas/camadas.ts: são os mesmos que o assistente usa para agir. */
import { CAMPOS, GRUPOS, LUGARES, SOLTOS, VALE } from './ligacoes.js';
import { camadas, NOMES_DAS_CAMADAS } from '../../portas/camadas';
import { tarefasAbertas } from '../tela.js';
import { nomeDe } from '../resumo.js';

const CLICAVEL = 'button,a[href],input,select,textarea,summary,video,audio,iframe,[role=button],[role=option],[contenteditable=true],[draggable=true],[data-ref]', CAMADA = '.ponta, .marcas, .escudo, #desenvolvedor', LINHA = /^[etd]\d+$/;
const existe = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && !e.closest('[inert], [aria-hidden=true], .com-seta .corpo, .assistente-modos') && e.checkVisibility({ visibilityProperty: true }); };
const deFora = (l) => l.filter((e) => !l.some((x) => x !== e && x.contains(e)));
const limpo = (t, n = 60) => { const s = (t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
export const seletoresDe = (a) => [...new Set([...(a.elementos || []), ...(LUGARES[a.id] || [])])];

/** 'e12.fim' → { linha: 'e12', campo: 'fim' }; 'projeto.titulo' → { linha: null, campo: 'titulo' }. */
function donoDe(e) {
  const ref = e.closest('[data-ref]')?.dataset.ref; if (!ref) return { linha: null, campo: null }; const [id, ...resto] = ref.split('.');
  return LINHA.test(id) ? { linha: id, campo: resto.join('.') || null } : { linha: null, campo: ref.replace(/^projeto\./, '') };
}
const ehLinha = (e) => LINHA.test(e.dataset.ref || '') && e.dataset.ref[0] !== 'd';
function nomeDoItem(e, campo) {
  if (ehLinha(e)) return e.dataset.ref[0] === 'e' ? 'Linha da etapa' : 'Linha da tarefa'; if (e.matches('[role=listbox], [role=menu], .date-context-menu')) return 'A lista toda'; if (e.matches('.mencao')) return `Menção a ${limpo(e.textContent, 30)}`;
  if (/^e\d+\.datas$/.test(e.dataset.ref)) return 'Datas da etapa'; if (e.dataset.ref && campo) return CAMPOS[campo] || limpo(e.closest('.ficha-campo, div')?.querySelector('.ficha-rotulo')?.textContent, 30) || campo;
  return limpo((e.getAttribute('aria-label') || e.textContent || e.title || e.placeholder || '').replace(/^\+\s*/, ''), 44) || CAMPOS[campo] || e.tagName.toLowerCase();
}
function grupoDe(e, linha, abertas) {
  const c = abertas.findLast((x) => x.el.contains(e)); if (c && c.nome !== 'observacao' && !(c.nome === 'tarefas' && linha)) return [c.nome, c.nome === 'documento' && linha ? limpo(nomeDe(linha), 40) : NOMES_DAS_CAMADAS[c.nome]];
  for (const [s, id, nome] of GRUPOS) if (e.closest(s)) return [id, nome]; if (linha) return [linha, limpo(nomeDe(linha))];
  for (let x = e; x; x = x.parentElement) { const h = /^H[23]$/.test(x.tagName) ? x : [...x.children].map((k) => /^H[23]$/.test(k.tagName) ? k : k.matches('.section-divider') ? k.querySelector('h2') : null).find((k) => k && existe(k)); if (h) { const t = limpo(h.textContent, 48); return ['sec:' + t, t]; } }
  return ['resto', 'Outros'];
}
const chave = (e, dono) => `${dono.linha || ''}|${dono.campo || ''}|${e.dataset.ref ? '' : e.id || e.getAttribute('aria-label') || e.tagName}`;

/* O pedaço do item que aparece: dentro da janela, embaixo da faixa do alto e dentro das caixas que rolam. O que é fixo não é cortado pelas de fora. */
function pedaco(e, win, naPagina) {
  const r = e.getBoundingClientRect(); let l = Math.max(0, r.left), t = Math.max(naPagina ? 48 : 0, r.top), d = Math.min(win.innerWidth, r.right), b = Math.min(win.innerHeight, r.bottom);
  for (let x = e; x && x !== win.document.body; x = x.parentElement) { const s = win.getComputedStyle(x); if (x !== e && !(s.overflowX === 'visible' && s.overflowY === 'visible')) { const c = x.getBoundingClientRect(); l = Math.max(l, c.left); t = Math.max(t, c.top); d = Math.min(d, c.right); b = Math.min(b, c.bottom); } if (s.position === 'fixed') break; }
  return { l, t, w: Math.max(0, d - l), h: Math.max(0, b - t), inteiro: r };
}
/* Alguma parte dele está por cima de tudo? A camada do assistente não conta como tampa. */
const descoberto = (e, p, doc) => [[.5, .5], [.1, .5], [.9, .5], [.5, .1], [.5, .9]].some(([x, y]) => { const q = doc.elementsFromPoint(p.l + p.w * x, p.t + p.h * y).find((k) => !k.closest(CAMADA)); return q && (e.contains(q) || q.contains(e)); });
const caixaDe = (x) => { const r = x.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; };

/** ler(janela da página, ações do mapa) → { itens, janelas, titulos, ligadas, el(id), de(elemento), em(x, y) } */
export function ler(win, acoes) {
  const doc = win.document, porEl = new Map(), confirma = [...doc.querySelectorAll('.confirma')].map((el) => ({ nome: 'confirmacao', el, janela: true })), abertas = [...camadas(), ...confirma], janelas = abertas.filter((c) => c.janela);
  for (const a of acoes) {
    const s = seletoresDe(a); if (!s.length) continue; const els = [...doc.querySelectorAll(s.join())].filter((e) => existe(e) && (!VALE[a.id] || VALE[a.id](e)));
    for (const e of deFora(els)) { if (!porEl.has(e)) porEl.set(e, []); porEl.get(e).push(a.id); }
  }
  /* O que a página tem de clicável e nenhuma ação alcança: também aparece, sem número. */
  const comAcao = new Set(porEl.keys()), emVolta = new Set(); for (const e of comAcao) for (let x = e.parentElement; x && !emVolta.has(x); x = x.parentElement) emVolta.add(x);
  for (const e of doc.querySelectorAll(CLICAVEL)) if (!emVolta.has(e) && !e.closest('svg') && existe(e)) { let x = e; while (x && !porEl.has(x)) x = x.parentElement; if (!x) porEl.set(e, []); }
  const vezes = new Map(), itens = [], els = new Map(), ids = new Map();
  for (const [e, l] of [...porEl].sort(([a], [b]) => a.compareDocumentPosition(b) & 4 ? -1 : 1)) {
    const dono = donoDe(e), { linha, campo } = dono, k = chave(e, dono), n = (vezes.get(k) || 0) + 1; vezes.set(k, n); const id = n > 1 ? `${k}#${n}` : k, fundo = janelas.findLastIndex((c) => c.el.contains(e)) + 1, camada = abertas.findLast((c) => c.el.contains(e)), flutua = camada?.nome === 'menu' || camada?.nome === 'sei', naPagina = !!e.closest('main') && !fundo;
    const p = pedaco(e, win, naPagina), r = p.inteiro, [grupo, titulo] = grupoDe(e, linha, abertas), aVista = p.w * p.h >= r.width * r.height * .5 || p.w * p.h > 9000, tarefa = linha?.[0] === 't';
    itens.push({ id, linha, campo: linha ? campo : campo || null, pai: tarefa ? [...tarefasAbertas][0] || null : null, grupo, titulo, nome: nomeDoItem(e, campo), texto: limpo(e.textContent, 40), acoes: l, aVista, onde: aVista ? '' : r.bottom <= 60 ? 'Acima' : r.top >= win.innerHeight - 10 ? 'Abaixo' : 'Cortado',
      tarefaAberta: camada?.nome === 'tarefas', janela: flutua ? janelas.length : fundo, naPagina, secaoAberta: camada?.nome === 'observacao', solto: !!e.closest(SOLTOS), emCima: flutua || !!e.closest('.carta') || (fundo > 0 && fundo === janelas.length), lista: flutua || e.matches('main input:not([type=checkbox]):focus, main textarea:focus'), ehLinha: ehLinha(e),
      pronta: /^(?:Concluíd[ao]|Finalizada)$/.test((linha ? doc.querySelector(`[data-ref="${linha}.status"]`) || e : e).textContent.trim()),
      caixa: p.w > 3 && p.h > 3 && e.checkVisibility({ opacityProperty: true }) && descoberto(e, p, doc) ? { l: p.l, t: p.t, w: p.w, h: p.h } : null });
    els.set(id, e); ids.set(e, id);
  }
  const de = (e) => { while (e && !ids.has(e)) e = e.parentElement; return e ? ids.get(e) : null; }, tampas = [...janelas.slice(-1), ...abertas.filter((c) => c.nome === 'menu' || c.nome === 'sei')].map((c) => caixaDe(c.el));
  return { itens, tampas, janelas: janelas.length, titulos: janelas.map((c) => NOMES_DAS_CAMADAS[c.nome]), ligadas: new Set([...porEl.values()].flat()), el: (id) => els.get(id), de, em: (x, y) => de(doc.elementsFromPoint(x, y).find((k) => !k.closest(CAMADA))) };
}
