// @ts-nocheck
/* O que se diz do item de que se fala, sem dizer o nome dele: "a prioridade é alta e o tipo é bug", "abre o responsável ali", "a tarefa é falar com a área".
   E "adiciona uma nova tarefa", sem mais nada: a tela pergunta o que falta. Mesma forma de lerVerbo (verbo.js). */
import { MAPA, acaoDe, simples } from './mapa.js';
import { etapaDaTarefa, etapasDe, tab } from './loja.js';
import { AREAS } from './dados.js';
import { tarefasAbertas } from './tela.js';
import { acharPessoa, chave, cobreTudo, palavrasEmComum } from './procurar.js';
import { maiuscula } from './frases-texto.js';
import { recentes } from './conversa.js';

const pronto = (id, args, mais = {}) => ({ acao: acaoDe(id), funcao: acaoDe(id).funcao, args, completo: false, ...mais }), LOGO = 60000;
const FILLER = '(?:(?:perfeito|otimo|legal|isso|ok|ta|ta bom|bom|beleza|certo|entao|e|ai|agora|ah|olha|pronto) )*';
const valores = (tipo) => MAPA.tipos[tipo].enum.filter((v) => !/^Sem /.test(v)), um = (l) => l.length === 1 ? l[0] : null;
const alvo = ({ apontado, foco = [] }) => apontado || um(foco);
const opcoes = (tipo) => valores(tipo).map(simples).join('|');

/* ---- "A prioridade é alta e o tipo é bug", "o status não iniciado, o responsável é Júnior" ---- */
const VEM = '(?: del[ae]| da (?:tarefa|etapa))?(?: (?:e|eh|fica|vai ser|agora e|esta|continua))?', LIGA = /^(?:(?:e|ai|agora|tambem|na verdade|alias|nao) )+/;
const STATUS = { t: [[/^(?:nao (?:foi )?iniciad[ao]|nao comecad[ao])/, 'Não iniciada'], [/^em andamento/, 'Em andamento'], [/^(?:para|pra|em) validacao/, 'Para validação'], [/^(?:para|pra|em) ajustes?/, 'Para ajustes'], [/^(?:finalizad|concluid)[ao]/, 'Finalizada']], e: [[/^(?:nao (?:foi )?iniciad[ao]|nao comecad[ao])/, 'Não iniciada'], [/^iniciad[ao]/, 'Iniciada'], [/^concluid[ao]/, 'Concluída']] };
const CAMPO_E = Object.fromEntries(['prioridade', 'tipo', 'status', 'responsave(?:l|is)'].map((k) => [k, new RegExp(`^(?:[oa]s? )?${k}${VEM} `)]));
/** Tira do começo o primeiro "campo é valor": { campo, valor, resto }, ou null. Lista fechada: o que ela não tem não é dado. */
function umDado(s, id) {
  for (const [k, r] of Object.entries(CAMPO_E)) {
    const m = r.exec(s); if (!m) continue; const v = s.slice(m[0].length);
    if (k === 'status') { const x = STATUS[id[0]].map(([re, valor]) => [re.exec(`${v} `), valor]).find(([y]) => y); return x ? { campo: k, valor: x[1], resto: v.slice(x[0][0].length).trim() } : null; }
    if (k === 'prioridade' || k === 'tipo') { if (id[0] !== 't') return null; const certo = valores(k === 'tipo' ? 'tipo_tarefa' : k).find((x) => v === simples(x) || v.startsWith(`${simples(x)} `)); return certo ? { campo: k, valor: certo, resto: v.slice(simples(certo).length).trim() } : null; }
    const ws = v.replace(/^(?:[oa] |com (?:[oa] )?)/, '').split(' '); for (const n of [3, 2, 1]) { const dito = ws.slice(0, n).join(' '), l = ws.length >= n ? acharPessoa(dito).filter((q) => AREAS.includes(q) === (id[0] === 'e')) : []; if (l.length === 1) return { campo: 'responsaveis', valor: [l[0]], resto: ws.slice(n).join(' ') }; } return null; // homônimo ou desconhecido: a IA e a pergunta
  }
  return null;
}
function dados(s, ctx) {
  const id = alvo(ctx); if (!/^[et]/.test(id || '')) return null; let r = s.replace(new RegExp(`^${FILLER}`), '').replace(LIGA, ''); const args = {};
  while (r) { const x = umDado(r, id); if (!x || x.campo in args) return null; args[x.campo] = x.valor; r = x.resto.replace(LIGA, ''); }
  const ks = Object.keys(args); if (!ks.length || id[0] === 'e' && ks.length === 1 && ks[0] === 'responsaveis') return null; // só o responsável da etapa, as frases prontas já leem
  const tipo = id[0] === 't' ? 'tarefa' : 'etapa'; return pronto(`${tipo}.${ks[0]}`, { [tipo]: id, ...args });
}
/** "Na verdade, o tipo é dúvida" se basta: não é o fim da fala de antes. */
export const trazDado = (texto, ctx) => !texto.includes('?') && !!dados(simples(texto), ctx);

/* ---- "Abre o responsável ali para eu ver quem é" ---- */
const CAMPO = { responsavel: 'responsável', responsaveis: 'responsável', prioridade: 'prioridade', status: 'status', tipo: 'tipo de entrega' };
const ABRE = new RegExp(`^${FILLER}(?:pode )?(?:abre|abrir|abra|abriu|mostra|mostrar) (?:[ao]s? )?(?:menu d[aeo] |opcoes d[aeo] |lista d[aeo] )?(${Object.keys(CAMPO).join('|')})(?: (?:ali|ai|la|aqui|del[ae]|dess[ae]|dess[ae] tarefa|dess[ae] etapa|por favor))*(?: (?:pra|para) (?:eu|mim|a gente) (?:ver|escolher|trocar|mudar|olhar)\\b.*)?$`);
function abrirCampo(s, ctx) { const campo = ABRE.exec(s)?.[1], id = alvo(ctx); return campo && id && (id[0] === 't' || id[0] === 'e' && /^(?:responsav|status)/.test(campo)) ? pronto('opcoes.abrir', { campo: CAMPO[campo], item: id }) : null; }

/* ---- "A tarefa é…", logo depois de criar ---- */
/** O item que acabou de nascer, se foi só um, e desde então só ele mudou. */
function recemCriado() {
  const l = recentes().filter((x) => x.fim && !x.desfeito && x.mudancas?.length && performance.now() - x.em < LOGO), i = l.findLastIndex((h) => h.mudancas.some((m) => !m.campo && m.depois)); if (i < 0) return null;
  const novos = l[i].mudancas.filter((m) => !m.campo && m.depois && ['etapas', 'tarefas'].includes(m.t)), id = novos.length === 1 && novos[0].id; return id && (tab.etapas[id] || tab.tarefas[id]) && l.slice(i + 1).every((h) => h.mudancas.every((m) => m.id === id)) ? id : null;
}
const E_O_NOME = /^(?:(?:nao|e|isso|esse|essa) )*(?:e|eh) o nome(?: (?:da|do|dela|dele)(?: (?:tarefa|etapa))?)?$/, NOME_E = /^(?:(?:e|então|ah|não|opa|ih)[ ,]+)*(?:(a (?:tarefa|etapa))|o nome(?: d[ae](?:la)?(?: (?:tarefa|etapa))?)?|ela se chama)(?: na verdade)? (?:é |era )?(?!é )(\S.*)$/iu;
const NAO_E_NOME = new RegExp(`^(?:d[aeo]s?|com|para|pra|muito|bem|mais|a mesma|essa|esse|isso|ess[ae] ai|${['prioridade', 'tipo_tarefa', 'status_tarefa', 'status_etapa'].map(opcoes).join('|')})(?: |$)`);
export const falaDoNome = (texto) => E_O_NOME.test(simples(texto));
function nomeDoNovo(texto, s) {
  const id = recemCriado(); if (!id) return null; const etapa = id[0] === 'e', velho = etapa ? tab.etapas[id].nome : tab.tarefas[id].titulo; if (E_O_NOME.test(s)) return { dizer: `Certo, ${etapa ? 'a etapa' : 'a tarefa'} é “${velho}”.`, itens: [id] };
  const m = NOME_E.exec(texto), novo = m && m[2].replace(/[\s.,;!]+$/, ''); if (!novo || NAO_E_NOME.test(simples(novo)) || acharPessoa(novo).length || m[1] && (!/ (?:é|era) $/i.test(texto.slice(0, texto.length - m[2].length)) || !/^\p{L}{2,}[aeio]r(?![\p{L}])/iu.test(novo) && !palavrasEmComum(novo, velho))) return null;
  if (chave(novo) === chave(velho)) return { dizer: `Certo, ${etapa ? 'a etapa' : 'a tarefa'} é “${velho}”.`, itens: [id] }; return etapa ? pronto('etapa.nome', { etapa: id, nome: maiuscula(novo) }) : pronto('tarefa.titulo', { tarefa: id, titulo: maiuscula(novo) });
}

/* ---- "Adiciona uma nova tarefa" ---- */
const SO_CRIA = /^(?:(?:e|ai|entao|agora|ta|bom|pode|quero|queria|preciso(?: de)?) )*(?:(?:cri|adicion|acrescent|inclu|cadastr)\w* (?:mais )?(?:uma? )?(?:nov[ao] |outr[ao] )?|(?:mais uma|uma nova|outra|nova) )tarefa(?: nova)?(?: (aqui|ai|nela|ness[ae] etapa|nest[ae] etapa))?(?: por favor| pra mim)*$/;
/** Sem a etapa, vale a que a pessoa aponta ou a de que se fala; se não houver, a tela pergunta as duas coisas. */
/* "Inclui uma tarefa que é falar com Madalena sobre isso", com a gaveta de uma etapa aberta: o nome é o que vem depois. */
const CRIA_QUE = /^(?:(?:e|aí|agora|pode|então|tá|bom)[ ,]+)*(?:cri|adicion|acrescent|inclu|cadastr|coloc|bot|p[õo]e)\p{L}* (?:mais )?(?:uma |a )?(?:nova |outra )?tarefa(?: nova)?(?: aqui| aí| ali| nela)?[ ,]*(?:que (?:é|seria|vai ser)|chamada|com o nome(?: de)?)[ ,:]+(\p{L}{2,}[aeio]r(?![\p{L}]).*)$/iu;
const TEM_MAIS = /\b(?:prioridade|urgente|responsave(?:l|is)|bug|melhoria|duvida|etapa|status|tarefas?)\b/;
function criaDita(texto) {
  const nome = CRIA_QUE.exec(texto)?.[1].replace(/[\s.,;!]+$/, ''), abertas = [...tarefasAbertas]; if (!nome || abertas.length !== 1 || nome.split(' ').length > 14 || /,/.test(nome) || TEM_MAIS.test(simples(nome)) || etapasDe().some((e) => e.id !== abertas[0] && cobreTudo(simples(e.nome).split(' '), nome))) return null;
  return pronto('tarefa.criar', { etapa: abertas[0], titulos: [maiuscula(nome)] }, { espera: 'provavel' });
}
function soCria(s, ctx) { if (!SO_CRIA.test(s)) return null; const id = alvo(ctx), etapa = id?.[0] === 'e' ? id : id?.[0] === 't' ? etapaDaTarefa(id)?.id : null; return pronto('tarefa.criar', etapa ? { etapa } : {}, { espera: 'provavel' }); }

/** livre: nada espera resposta na tela. */
export function lerRecem(texto, ctx) { if (texto.includes('?')) return null; const s = simples(texto); return soCria(s, ctx) || (ctx.livre ? criaDita(texto) : null) || (ctx.livre ? dados(s, ctx) || abrirCampo(s, ctx) || nomeDoNovo(texto, s) : null); }
