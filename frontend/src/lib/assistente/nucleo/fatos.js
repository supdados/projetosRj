// @ts-nocheck
/* As contas do projeto, prontas para a IA escolher e escrever. Pergunta se responde com isto, nunca com palpite. */
import { atual, etapasDe, tarefasDe } from './loja.js';
import { AREAS, PESSOAS } from './dados.js';
import { br, entre, hoje } from './datas.js';
import { abertas, atrasada, periodo } from './regras.js';

export const dias = (n) => n === 1 ? '1 dia' : `${n} dias`;
/** Dias corridos, contando o primeiro e o último. */
export const duracao = (e) => e.inicio && e.fim ? entre(e.inicio, e.fim) + 1 : null;
const semana = (n) => { const s = Math.round(n / 7 * 2) / 2; return s >= 1 ? `, umas ${String(s).replace('.', ',')} semanas` : ''; };
const cita = (l, nome = (x) => x.nome || x.titulo) => l.length ? `são ${l.length}: ${l.map((x) => `${x.id} ${nome(x)}`).join('; ')}` : 'NENHUMA';
/** 'começa em 40 dias', 'terminou há 12 dias' */
export function quandoE(e) { const h = hoje(); if (!e.inicio && !e.fim) return 'sem datas'; if (e.inicio > h) return `começa em ${dias(entre(h, e.inicio))}`; if (e.fim && e.fim < h) return e.status === 'Concluída' ? `terminou há ${dias(entre(e.fim, h))}` : `devia ter terminado há ${dias(entre(e.fim, h))}`; return e.fim ? `termina em ${dias(entre(h, e.fim))}` : 'já começou'; }
/** Bloco FATOS: cada linha é uma resposta pronta. */
export function fatos() {
  const es = etapasDe(), ts = es.flatMap(tarefasDe), p = atual(), d = periodo(), faltam = es.filter((e) => e.status !== 'Concluída'), h = hoje(), l = [];
  const futuras = faltam.filter((e) => e.inicio > h).sort((a, b) => a.inicio < b.inicio ? -1 : 1), com = es.filter(duracao).sort((a, b) => duracao(b) - duracao(a)), ultima = es.filter((e) => e.fim).sort((a, b) => a.fim < b.fim ? 1 : -1)[0];
  l.push(`Projeto inteiro: ${d.inicio ? `${br(d.inicio)} a ${br(d.fim)}, ${dias(entre(d.inicio, d.fim) + 1)}; acaba quando termina ${ultima?.id} ${ultima?.nome}, daqui a ${dias(Math.max(0, entre(h, d.fim)))}` : 'sem datas'}`);
  l.push(`Total de etapas: ${es.length}`, `Etapas concluídas: ${cita(es.filter((e) => e.status === 'Concluída'))}`, `Etapas que faltam concluir: ${cita(faltam)}`, `Etapas em andamento: ${cita(faltam.filter((e) => e.status === 'Iniciada'))}`, `Etapas atrasadas: ${cita(faltam.filter(atrasada), (e) => `${e.nome} há ${dias(entre(e.fim, h))}`)}`, `Etapas que ainda não começaram: ${cita(faltam.filter((e) => e.status === 'Não iniciada'))}`, `Próximas etapas a começar: ${futuras.map((e) => `${e.id} ${e.nome} em ${br(e.inicio)}`).join('; ') || 'nenhuma'}`);
  if (com.length) l.push(`Etapa mais longa: ${com[0].nome}, ${dias(duracao(com[0]))}; mais curta: ${com.filter((e) => duracao(e) === duracao(com.at(-1))).map((e) => e.nome).join(' e ')}, ${dias(duracao(com.at(-1)))}`);
  const fila = es.filter((e) => e.inicio && e.fim), folga = (n) => n > 0 ? `${dias(n)} de folga` : n === 0 ? 'uma acaba e a outra começa no dia seguinte, sem folga' : `se encavalam por ${dias(-n)}`; if (fila.length > 1) l.push(`Entre uma etapa e a seguinte: ${fila.slice(1).map((e, i) => `de ${fila[i].id} para ${e.id}, ${folga(entre(fila[i].fim, e.inicio) - 1)}`).join('; ')}`);
  l.push(`Etapas sem responsável: ${cita(es.filter((e) => !e.responsaveis.length))}`, `Etapas sem data: ${cita(es.filter((e) => !e.inicio || !e.fim))}`);
  l.push(`Total de tarefas: ${ts.length}`, `Tarefas finalizadas: ${cita(ts.filter((t) => t.status === 'Finalizada'))}`, `Tarefas abertas, ainda não feitas: ${cita(ts.filter((t) => t.status !== 'Finalizada'))}`, `Tarefas sem responsável: ${cita(ts.filter((t) => !t.responsaveis.length))}`, `Tarefas sem prioridade: ${cita(ts.filter((t) => !t.prioridade))}`, `Tarefas sem tipo: ${cita(ts.filter((t) => !t.tipo))}`);
  l.push('Tarefa não tem prazo: quem atrasa é a etapa');
  for (const q of [...PESSOAS, ...AREAS]) { const e = es.filter((x) => x.responsaveis.includes(q)), t = ts.filter((x) => x.responsaveis.includes(q)); if (e.length || t.length) l.push(`${q}: ${[e.length && `${e.length} etapa${e.length > 1 ? 's' : ''} (${e.map((x) => `${x.nome}, ${x.status}`).join('; ')})`, ...[['aberta', t.filter((x) => x.status !== 'Finalizada')], ['finalizada', t.filter((x) => x.status === 'Finalizada')]].map(([n, y]) => y.length && `${y.length} tarefa${y.length > 1 ? 's' : ''} ${n}${y.length > 1 ? 's' : ''} (${y.map((x) => x.titulo).join('; ')})`)].filter(Boolean).join(' e ')}`); }
  const cargas = PESSOAS.map((q) => ({ q, e: es.filter((x) => x.status !== 'Concluída' && x.responsaveis.includes(q)).length, t: ts.filter((x) => x.status !== 'Finalizada' && x.responsaveis.includes(q)).length })).sort((a, b) => b.e + b.t - a.e - a.t); if (cargas.length && cargas[0].e + cargas[0].t) l.push(`Quem tem mais coisa por fazer: ${cargas.filter((x) => x.e + x.t).slice(0, 3).map((x) => `${x.q}, ${x.e} etapa${x.e === 1 ? '' : 's'} e ${x.t} tarefa${x.t === 1 ? '' : 's'}`).join('; ')}`);
  const livres = PESSOAS.filter((q) => !es.some((x) => x.responsaveis.includes(q)) && !ts.some((x) => x.responsaveis.includes(q))); l.push(`Gente livre, sem nada neste projeto: ${livres.length > 12 ? `${livres.slice(0, 12).join(', ')} e mais ${livres.length - 12}` : livres.join(', ') || 'ninguém'}`, `Documentos: ${p.documentos.length}`); return l.map((x) => `- ${x}`).join('\n');
}
/** Conta por etapa, para a linha dela na tela da IA. */
export const contaDaEtapa = (e) => `${duracao(e) ? `dura ${dias(duracao(e))}${semana(duracao(e))}, ` : ''}${quandoE(e)}${e.tarefas.length ? ` · ${e.tarefas.length === 1 ? '1 tarefa' : `${e.tarefas.length} tarefas`}, ${abertas(e).length} aberta${abertas(e).length === 1 ? '' : 's'}` : ' · sem tarefas'}`;
/** Os números e as datas da resposta estão nos fatos, na tela ou na conversa? Devolve os que não estão. */
export function semBase(texto, base) {
  const EXT = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 }, liso = (t) => String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), tem = new Set([...liso(base).matchAll(/\d+/g)].map((m) => +m[0]));
  return [...new Set([...liso(texto).matchAll(/\d+/g)].map((m) => +m[0]).concat([...liso(texto).matchAll(/\b(tres|quatro|cinco|seis|sete|oito|nove|dez) (?:etapas|tarefas|dias|semanas|documentos|pessoas)/g)].map((m) => EXT[m[1]])))].filter((n) => !tem.has(n));
}

/* ---- "Quantas etapas ainda não começaram?": lista e conta são do código, e não da IA, que erra a soma ---- */
const FILTRO = { etapas: [[/\b(?:nao (?:foram )?(?:comecaram|comecadas|iniciadas|iniciaram)|(?:a|por|pra|para) comecar)\b/, 'que ainda não começ|ou|aram', (e) => e.status === 'Não iniciada'], [/\b(?:em andamento|comecaram|iniciadas|andando|rolando)\b/, 'em andamento', (e) => e.status === 'Iniciada'], [/\b(?:concluidas|prontas|feitas|finalizadas|terminadas|terminaram|acabaram)\b/, 'concluída|s', (e) => e.status === 'Concluída'], [/\b(?:faltam?|abertas|pendentes)(?: (?:concluir|terminar|fazer|acabar))?\b/, 'por concluir', (e) => e.status !== 'Concluída'], [/\bsem responsavel\b/, 'sem responsável', (e) => !e.responsaveis.length], [/\bsem datas?\b/, 'sem data', (e) => !e.inicio || !e.fim]],
  tarefas: [[/\b(?:nao (?:foram )?(?:comecaram|comecadas|iniciadas|iniciaram)|(?:a|por|pra|para) comecar)\b/, 'que ainda não começ|ou|aram', (t) => t.status === 'Não iniciada'], [/\bem andamento\b/, 'em andamento', (t) => t.status === 'Em andamento'], [/\b(?:nao (?:foram )?(?:feitas|finalizadas|concluidas|terminadas)|abertas|em aberto|pendentes|faltam?(?: (?:fazer|terminar|concluir|acabar))?)\b/, 'aberta|s', (t) => t.status !== 'Finalizada'], [/\b(?:finalizadas|concluidas|prontas|feitas|terminadas)\b/, 'finalizada|s', (t) => t.status === 'Finalizada'], [/\bsem responsavel\b/, 'sem responsável', (t) => !t.responsaveis.length], [/\bsem prioridade\b/, 'sem prioridade', (t) => !t.prioridade]] };
const MUDO = /^(?:a|o|as|os|que|ainda|ja|do|da|de|tem|tao|ta|estao|esta|sao|foram|ha|existem|projeto|neste|nesse|no|na|com|hoje|agora|e|entao|mesmo|aqui)$/;
/** responderConta('quantas tarefas abertas o Bruno tem?') → { texto, itens }; null se sobrar uma palavra que ele não conhece. */
export function responderConta(fala) {
  const s = fala.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(), m = /^(?:(?:e|entao|agora|me diz|me fala) )*(quantas|quais)(?: sao)?(?: as)? (etapas|tarefas)\b(.*)$/.exec(s); if (!m) return null;
  let resto = ` ${m[3]} `, f = null; for (const x of FILTRO[m[2]]) if (x[0].test(resto)) { f = x; resto = resto.replace(x[0], ' '); break; }
  const quem = PESSOAS.filter((p) => { const [n, sn] = p.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(' '), xara = PESSOAS.filter((y) => y.split(' ')[0] === p.split(' ')[0]).length > 1; const r = new RegExp(`\\b${n}(?: ${sn})?\\b`); if (!r.test(resto) || xara && !new RegExp(`\\b${sn}\\b`).test(resto)) return false; resto = resto.replace(r, ' '); return true; });
  if (quem.length > 1 || !f && !quem.length || resto.split(' ').some((w) => w && !MUDO.test(w))) return null;
  const l = (m[2] === 'etapas' ? etapasDe() : etapasDe().flatMap(tarefasDe)).filter((x) => (!f || f[2](x)) && (!quem.length || x.responsaveis.includes(quem[0]))), n = l.length, [base, um, muitos] = f ? f[1].split('|') : [''], qual = f ? ` ${base}${muitos ? n === 1 ? um : muitos : n === 1 ? '' : um || ''}` : '', nome = n === 1 ? m[2].slice(0, -1) : m[2], nomes = l.map((x) => x.nome || x.titulo), junta = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0];
  return { texto: quem.length ? n ? `${quem[0]} tem ${n} ${nome}${qual}: ${junta}.` : `${quem[0]} não tem nenhuma ${m[2].slice(0, -1)}${f ? ` ${f[1].split('|')[0]}${muitos ? um : ''}` : ''}.` : n ? `${n === 1 ? 'É' : 'São'} ${n} ${nome}${qual}: ${junta}.` : `Nenhuma ${m[2].slice(0, -1)}${f ? ` ${f[1].split('|')[0]}${muitos ? um : ''}` : ''}.`, itens: l.map((x) => x.id) };
}
