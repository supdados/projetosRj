// @ts-nocheck
/* Observação ↔ texto simples que a IA lê e escreve: "# " título, "- " lista, "1. " numerada, "[ ] " caixinha, "**negrito**", "@[nome]" menção, "| a | b |" linha de tabela, a primeira com os títulos. */
import { acharMencao } from './itens.js';

const marca = (t, marks = []) => marks.some((m) => m.type === 'bold') && t.trim() ? `**${t}**` : t;
const linha = (n) => (n.content || []).map((c) => c.type === 'text' ? marca(c.text, c.marks) : c.type === 'mencao' ? `@[${c.attrs.nome}]` : c.type === 'hardBreak' ? ' ' : '').join('');
export function paraTexto(doc) {
  const r = [], blocos = (lista, pre = () => '') => (lista || []).forEach((n, i) => {
    if (n.type === 'paragraph') r.push(pre(i) + linha(n)); else if (n.type === 'heading') r.push('# ' + linha(n));
    else if (n.type === 'colunas' || n.type === 'coluna') blocos(n.content);
    else if (n.type === 'table') n.content.forEach((l) => r.push(`| ${l.content.map((c) => linha(c.content?.[0] || {})).join(' | ')} |`));
    else if (/List$/.test(n.type)) n.content.forEach((li, k) => { const p = n.type === 'orderedList' ? `${k + 1}. ` : n.type === 'taskList' ? (li.attrs?.checked ? '[x] ' : '[ ] ') : '- '; r.push(p + linha(li.content[0])); blocos(li.content.slice(1), () => '  '); });
  });
  blocos(doc?.content); return r.join('\n').trim();
}
function trechos(t) {
  return t.split(/(\*\*[^*]+\*\*|@\[[^\]]+\])/).filter(Boolean).map((p) => {
    if (p.startsWith('**') && p.length > 4) return { type: 'text', text: p.slice(2, -2), marks: [{ type: 'bold' }] };
    if (p.startsWith('@[')) { const nome = p.slice(2, -1), i = acharMencao(nome); return i ? { type: 'mencao', attrs: { tipo: i.tipo, id: i.id, nome: i.nome } } : { type: 'text', text: nome }; }
    return { type: 'text', text: p };
  });
}
const par = (t) => ({ type: 'paragraph', ...(t && { content: trechos(t) }) });
const CELULAS = /^\|(.+)\|$/, REGUA = /^\|[\s|:-]+\|$/, emTabela = (l, titulo) => ({ type: 'tableRow', content: l.map((t) => ({ type: titulo ? 'tableHeader' : 'tableCell', content: [par(t.trim())] })) });
/** vazias: a linha em branco no começo ou no meio vira parágrafo em branco, para "pula uma linha" e para não juntar o que a pessoa separou. */
export function paraBlocos(texto, { vazias = false } = {}) {
  const blocos = [], item = (tipo, li) => { const u = blocos.at(-1); if (u?.type === tipo) u.content.push(li); else blocos.push({ type: tipo, content: [li] }); };
  for (const bruta of String(texto).replace(/\\n/g, '\n').split('\n')) {
    const l = bruta.trim(); let m;
    if (REGUA.test(l)) continue; if ((m = CELULAS.exec(l))) { const t = m[1].split('|'), u = blocos.at(-1); if (u?.type === 'table') u.content.push(emTabela(u.content[0].content.map((_, i) => t[i] || ''))); else blocos.push({ type: 'table', content: [emTabela(t, true)] }); }
    else if ((m = /^#+\s+(.+)/.exec(l))) blocos.push({ type: 'heading', attrs: { level: 4 }, content: trechos(m[1].replace(/\*\*/g, '')) });
    else if ((m = /^(?:[-*]\s+)?\[( |x|X)\]\s*(.+)/.exec(l))) item('taskList', { type: 'taskItem', attrs: { checked: m[1] !== ' ' }, content: [par(m[2])] });
    else if ((m = /^[-*•]\s+(.+)/.exec(l))) item('bulletList', { type: 'listItem', content: [par(m[1])] });
    else if ((m = /^\d+[.)]\s+(.+)/.exec(l))) item('orderedList', { type: 'listItem', content: [par(m[1])] });
    else if (l) blocos.push(par(l)); else if (vazias && (!blocos.length || blocos.at(-1).content)) blocos.push(par(''));
  }
  return blocos.length ? blocos : [par('')];
}
