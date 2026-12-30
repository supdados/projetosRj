// @ts-nocheck
/* A mudança em uma linha, com o antes e o depois: é como as opções de "Qual delas?" dizem o que cada uma faria. E o que uma fala sem verbo traz. */
import { atual, etapaDaTarefa, tab } from './loja.js';
import { AREAS } from './dados.js';
import { simples } from './mapa.js';
import { acharPessoa, chave, palavrasEmComum } from './procurar.js';
import { permitidos } from './aponta.js';
import { alvos } from './lote.js';
import { paraTexto } from './texto.js';
import * as conversa from './conversa.js';

const reg = (id) => tab.etapas[id] || tab.tarefas[id] || tab.projetos[id] || {}, nomeDe = (id) => reg(id).nome || reg(id).titulo || id, curto = (t, n = 46) => { const s = String(t).replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s; };

/* ---- A linha: "Homologação: fim 26/03 → 02/04" ---- */
const ROTULO = { inicio: 'início', fim: 'fim', responsaveis: 'responsável', status: 'status', comentario: 'comentário', nome: 'nome', titulo: 'nome', prioridade: 'prioridade', tipo: 'tipo', descricao: 'descrição', especial: 'projeto especial', area: 'área', orgao: 'órgão', objetivo: 'objetivo', resultado: 'resultado', etapa: 'etapa' };
const valor = (v, ano) => Array.isArray(v) ? v.join(' e ') || 'ninguém' : /^\d{4}-\d\d-\d\d$/.test(v || '') ? `${v.slice(8)}/${v.slice(5, 7)}${ano ? `/${v.slice(0, 4)}` : ''}` : v ? curto(v) : 'vazio';
/** As mudanças de um pedido, só a diferença entre o começo e o fim dele. */
function liquidas(l) { const m = new Map(); for (const x of l) { const k = `${x.t}.${x.id}.${x.campo || ''}`; m.has(k) ? m.get(k).depois = x.depois : m.set(k, { ...x }); } return [...m.values()].filter((x) => JSON.stringify(x.antes ?? null) !== JSON.stringify(x.depois ?? null)); }
const naObservacao = (m) => { const [a, d] = [m.antes, m.depois].map((x) => (x ? paraTexto(x) : '').split('\n').map((y) => y.replace(/^(?:- |#+ )|\*\*/g, '').replace(/@\[([^\]]+)\]/g, '$1').trim()).filter(Boolean)), sai = a.find((x) => !d.includes(x)), entra = d.find((x) => !a.includes(x)); return sai && entra ? `“${curto(sai, 36)}” → “${curto(entra, 36)}”` : entra ? `entrou “${curto(entra, 60)}”` : sai ? `saiu “${curto(sai, 60)}”` : 'mudou a aparência do texto'; };
/** '' quando não há o que dizer. Uma linha só: até dois itens; o resto vira conta. */
export function linha(mudancas) {
  const l = liquidas(mudancas), novas = l.filter((m) => !m.campo && m.depois && ['etapas', 'tarefas'].includes(m.t)), idas = l.filter((m) => !m.campo && m.antes && ['etapas', 'tarefas'].includes(m.t)), por = new Map(), ditos = [];
  if (novas.length) ditos.push(novas.length > 2 ? `${novas.length} ${novas[0].t} novas` : novas.map((m) => `Nova ${m.t.slice(0, -1)}: ${curto(nomeDe(m.id))}${m.t === 'tarefas' && etapaDaTarefa(m.id) ? `, em ${curto(etapaDaTarefa(m.id).nome)}` : ''}`).join('; '));
  if (idas.length) ditos.push(`Saiu ${idas.map((m) => curto(m.antes.nome || m.antes.titulo)).join(', ')}`); const nasceu = new Set(novas.map((m) => m.id));
  for (const m of l) { if (!m.campo || nasceu.has(m.id) || m.t === 'geral' || m.campo === 'documentos') continue;
    if (m.campo === 'tarefas') { const veio = m.depois.filter((t) => !m.antes.includes(t)); veio.filter((t) => !nasceu.has(t) && tab.tarefas[t]).forEach((t) => { const de = l.find((x) => x.campo === 'tarefas' && x.antes.includes(t) && !x.depois.includes(t)); por.set(t, [...(por.get(t) || []), `etapa ${curto(nomeDe(de?.id))} → ${curto(nomeDe(m.id))}`]); }); continue; }
    if (m.t === 'projetos' && m.campo === 'etapas') { if (m.antes.length !== m.depois.length) continue; const id = m.depois.filter((x, i) => m.antes[i] !== x).sort((a, b) => Math.abs(m.depois.indexOf(b) - m.antes.indexOf(b)) - Math.abs(m.depois.indexOf(a) - m.antes.indexOf(a)))[0]; por.set(id, [`${m.antes.indexOf(id) + 1}ª → ${m.depois.indexOf(id) + 1}ª`]); continue; }
    const k = m.campo === 'observacao' ? 'observacao' : m.t === 'projetos' ? 'projeto' : m.id, ano = [m.antes, m.depois].every((v) => /^\d{4}-/.test(v || '')) && m.antes.slice(0, 4) !== m.depois.slice(0, 4), v = m.campo === 'observacao' ? naObservacao(m) : ROTULO[m.campo] ? `${ROTULO[m.campo]} ${valor(m.antes, ano)} → ${valor(m.depois, ano)}` : `${{ sei: 'processos SEI', links: 'links', personalizados: 'links', indicadores: 'indicadores' }[m.campo] || m.campo} mudou`; por.set(k, [...(por.get(k) || []), v]); }
  const itens = [...por].map(([k, v]) => `${k === 'observacao' ? 'Observação' : k === 'projeto' ? 'Projeto' : curto(nomeDe(k), 34)}: ${v.join(', ')}`); if (itens.length > 2) { const nomes = [...por.keys()].filter((k) => /^[et]\d+$/.test(k)).map((k) => curto(nomeDe(k), 24)); ditos.push(`${itens.length} itens mudaram${nomes.length ? `: ${nomes.slice(0, 3).join(', ')}${nomes.length > 3 ? ` e mais ${nomes.length - 3}` : ''}` : ''}`); } else ditos.push(...itens); return ditos.join('; ');
}

/** 'Hoje: responsável AREAB.' — o que a pergunta mostra ao lado do que propõe. */
export function hojeE(nome, args, ids) {
  if (ids.length !== 1 || !/^[et]\d+$/.test(ids[0])) return ''; const x = reg(ids[0]), ks = nome === 'etapa_deslocar_datas' ? args.parte === 'so_fim' ? ['fim'] : args.parte === 'so_inicio' ? ['inicio'] : ['inicio', 'fim'] : Object.keys(args).filter((k) => k in ROTULO && k in x && k !== 'nome' && k !== 'titulo'); return ks.length ? `Hoje: ${ks.map((k) => `${ROTULO[k]} ${valor(x[k], true)}`).join(', ')}.` : '';
}

/* ---- Não deu: o que faltou entender, com os prováveis para clicar ---- */
const ALVO = { etapa_atualizar: 'etapa', tarefa_atualizar: 'tarefa', etapa_deslocar_datas: 'etapas', etapa_reordenar: 'etapa' };
/** As mudanças que a fala mais provavelmente pede, a partir das chamadas que a conferência recusou: [{ nome, chamada }]. simular(nome, args) → mudanças, sem mexer na tela. */
export function provaveis(recusadas, fala, foco, simular) {
  const r = [], por = (nome, args) => { const m = simular(nome, args), t = m && linha(m); if (t && !r.some((x) => x.nome === t)) r.push({ nome: t, chamada: { nome, args } }); };
  for (const { nome, args, certo } of recusadas) { const k = ALVO[nome]; if (!k) continue; if (certo) { por(nome, { ...args, ...certo }); continue; } const tipo = k === 'tarefa' ? 't' : 'e', p = permitidos(simples(fala), foco, tipo); if (p?.ids.length) for (const id of p.ids.slice(0, 3)) por(nome, { ...args, [k]: k === 'etapas' ? [id] : id }); }
  return r.slice(0, 3);
}
/** Entre quais itens a pessoa pode estar falando, quando nada mais se sabe. */
export function provaveisItens(fala, foco) { const nomeados = [...atual().etapas, ...atual().etapas.flatMap((e) => tab.etapas[e].tarefas)].filter((id) => palavrasEmComum(simples(fala).split(' ').filter((w) => w.length > 3).join(' ') || '-', nomeDe(id))); return nomeados.length ? { ids: nomeados.slice(0, 4), dito: true } : { ids: [...new Set([...foco, ...conversa.pilha().map((x) => x.id)])].filter((id) => /^[et]/.test(id)).slice(0, 4), dito: false }; }
const PERGUNTA = /\?|\b(?:qual|quais|quem|quando|quant[ao]s?|onde|como|por que|cade)\b/, CONCORDA = /\b(?:bom|boa|otim[ao]|deixa|certo|certinho|ok|obrigad[ao]|valeu|beleza|perfeito|assim mesmo)\b/;
/** "Quer saber, dia 2": traz um valor e não é pergunta. Se a IA só respondeu, ela leu errado. */
export const ehPergunta = (fala) => fala.includes('?') || /^(?:(?:e|mas|entao|ah|ai) )*(?:qual|quais|quem|quando|quant[ao]s?|onde|como|por que|cade|o que)\b/.test(simples(fala));
export function pareceMudanca(fala) { const s = simples(fala); return !PERGUNTA.test(fala.includes('?') ? '?' : s) && !CONCORDA.test(s) && (/^(?:(?:ah|ih|e|mas|entao|opa) )*(?:el[ae]s? |ess[ae] (?:ai )?|o \w+ |a \w+ )?ja \w{3,}(?:ou|eu|iu|aram|eram|iram)\b/.test(s) || /\bdia \d|\b\d+\/\d+|\b\d+ de \w+|\b(?:alta|media|baixa|urgente|concluid[ao]|iniciad[ao]|finalizad[ao]|andamento|validacao|ajustes?|feit[ao]|existe|cancelad[ao]|terminou|terminaram|comecou|comecaram|acabou|pront[ao]|bug|melhoria)\b/.test(s) || AREAS.some((a) => chave(fala).includes(chave(a))) || /\b(?:com|pr[ao]|para|e|eh|entra|sai) (?:a |o )?(\w{3,})\b/.test(s) && s.split(' ').length <= 8 && s.split(' ').some((w) => w.length > 2 && acharPessoa(w).length > 0)); }
