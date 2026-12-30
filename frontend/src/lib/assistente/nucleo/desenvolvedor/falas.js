// @ts-nocheck
import { aoSair } from '../../ciclo';
/* Cada fala, do que se ouviu ao que se fez, montada só com o que o assistente conta (olheiro.js). Aqui não se decide nada. */
import { priorizar } from '../prioridade.js';
import { estadoDaTela } from '../onde.js';
import * as conversa from '../conversa.js';
import { nomeDe } from '../resumo.js';
import { olhar } from '../olheiro.js';
import { temPergunta } from '../maestro.js';

const GUARDA = 40, FRACOS = /^(?:À vista|Fora da tela|Atrás da janela)$/;
/** As falas, da mais velha à mais nova. ouvindo: o que o microfone está ouvindo agora. */
export const falas = [], vivo = { ouvindo: '' };
let entrando = null, vez = null, tocada = null, ouvida = null, donas = new WeakMap(), mudou = () => {};
const nova = (d) => { const f = { em: Date.now(), acertos: [], confirma: [], disse: [], chamadas: [], idas: 0, ...d }; falas.push(f); if (falas.length > GUARDA) falas.shift(); tocada = f; return f; };
const dona = () => entrando || vez || tocada;

/* Por que desconfiou da primeira leitura. */
const ESTRANHO = { opiniao: 'Parece opinião', talvez: 'Fala em dúvida', relato: 'Notícia, não pedido', item: 'O item não é o da fala', demais: 'Pegou item demais', dado: 'O dado não é o da fala', contrario: 'O contrário do que foi dito', pessoa: 'A pessoa não bate com a fala', valor: 'O valor não está na fala', indicado: 'Item não foi dito', manter: 'A fala pede para manter', nome: 'Ninguém falou em mudar o nome', perguntou: 'A IA ia perguntar' };
export const porExtenso = (l) => [...new Set((l || []).map((x) => ESTRANHO[String(x).split(':')[0]] || String(x).replace(/^./, (c) => c.toUpperCase())))].join(' · ');
/* Os caminhos que não dizem por quê: o nome deles já é a razão, menos nestes. */
const PORQUE = { ia: 'Nenhuma resposta nem frase pronta serviu', 'resposta pronta': 'A tela responde sem a IA', 'dito antes da pergunta': 'Começou antes de a pergunta aparecer; ela continua valendo', 'de novo': 'Repete a última resposta ou ação', 'frase incompleta': 'Falta um pedaço: pergunta só ele', 'conta da tela': 'Continua a última mudança' };
/* A prioridade daquele instante, com a mesma leitura que o assistente faz. */
const guardarLugar = (f, estado, notas) => { f.lugar = { estado, notas, nomes: new Map(estado.itens.map(({ id }) => [id, nomeDe(id)])) }; }; // o item pode sair do projeto depois
const fotografar = (f) => { if (!f.lugar) { const estado = estadoDaTela(f.texto); guardarLugar(f, estado, priorizar(estado)); } };

const CHEGOU = {
  ouviu: (r) => { vivo.ouvindo = r.map((x) => x[0].transcript.trim()).join(' ').trim(); },
  destino: ({ como, texto }) => { vivo.ouvindo = ''; if (['ignorada', 'sobra'].includes(como) && texto) { nova({ texto, origem: 'voz', caminho: como }); ouvida = tocada; } },
  pedido: ({ texto, origem, continua, incerta }) => { vivo.ouvindo = ''; const aberta = temPergunta() && perguntaNaTela()?.texto; const f = entrando = nova({ aberta, texto, origem, incerta, completa: continua?.texto }); if (origem === 'voz') ouvida = f; queueMicrotask(() => { if (entrando === f) entrando = null; }); }, // nem todo caminho avisa que entrou
  entrou: (item) => { if (item && entrando) { donas.set(item, entrando); if (!entrando.caminho) { entrando.caminho = 'ia'; entrando.porque = PORQUE.ia; } } entrando = null; },
  vez: (p) => { if (!p) return; vez = donas.get(p) || entrando || vez || tocada; if (!vez) return; vez.escolheu ||= p.chamada && p.texto; if (!p.lote && !p.chamada) { vez.caminho = 'ia'; vez.porque = PORQUE.ia; } if (p.escolheu) vez.releu = true; },
  decidiu: ({ quem, frases, porque }) => { const f = dona(); if (!f) return; f.caminho = quem; f.porque = porque || PORQUE[quem] || ''; if (frases) f.frases = frases; fotografar(f); },
  bloco: ({ estado, notas }) => { const f = vez || entrando; if (f && !f.corpo) guardarLugar(f, estado, notas); }, // vale o que foi à IA; depois disso a tela é lida de novo por outros motivos
  mandou: ({ corpo, antes }) => { const f = vez || entrando; if (!f) return; f.idas++; f.corpo ||= corpo; f.antes ||= antes; },
  desempate: (d) => { const f = dona(); if (f && !f.desempate) f.desempate = d; },
  confirma: (o) => { const f = dona(); f?.confirma.push({ texto: o.texto, motivo: 'Excluir sempre pede' }); },
  terminou: ({ quem, chamadas, feito, resultado, primeira, total }) => {
    const f = vez || entrando || tocada; if (!f) return; Object.assign(f, { modelo: quem || f.modelo, chamadas: [...f.chamadas, ...(chamadas || [])], feito, resultado, primeira, total, fim: true });
    fotografar(f); queueMicrotask(() => { const h = conversa.ultima(); if (h?.fim && h.projeto) f.itens = conversa.itensDe(h); mudou(); }); vez = null;
  },
  nota: ({ q, ...d }) => {
    const f = dona(); if (!f) return;
    if (q === 'segunda') f.segunda = { porque: porExtenso(d.porque), vale: d.vale }; else if (q === 'segurou') f.segurou = d.texto; else if (q === 'emendou') f.emenda = d.texto; else if (q === 'acertou') { if (d.texto && !f.acertos.includes(d.texto)) f.acertos.push(d.texto); } else if (q === 'disse' && (d.pergunta || !f.disse.length)) f.disse.push(d); else if (q === 'escolheu') f.escolheu = d.texto;
    else if (q === 'desfez' || q === 'refez') { f.resultado = q; f.fim = true; } else if (q === 'ouvido' && ouvida) { ouvida.alternativas = d.alternativas; ouvida.motor = d.motor; if (d.final && d.final !== ouvida.texto) ouvida.cru = d.final; ouvida = null; } else if (q === 'escuta' && !d.ligada) vivo.ouvindo = '';
  }
};
export function acompanhar(aoMudar) { mudou = aoMudar; olhar((q, d) => { CHEGOU[q]?.(d); aoMudar(q); }); }
export function parar() { olhar(null); falas.length = 0; vivo.ouvindo = ''; entrando = vez = tocada = ouvida = null; donas = new WeakMap(); mudou = () => {}; }

/** A última pergunta mostrada, com as opções. */
export const perguntaNaTela = () => falas.flatMap((f) => f.disse).findLast((d) => d.pergunta) || null;
/** O que a IA recebeu sobre o lugar: as linhas do bloco que abre a TELA, e o ASSUNTO da conversa. */
export function recebeu(f) { const c = f.corpo; if (!c) return null; const i = c.tela.indexOf('\nPROJETO ABERTO'); return { bloco: c.tela.slice(0, i < 0 ? 0 : i).split('\n').slice(1), assunto: /(?:^|\n)ASSUNTO: ([^\n]*)/.exec(c.conversa || '')?.[1] || '' }; }
/** Os candidatos daquela fala, na ordem da prioridade, e quem ganhou. → { l: [{ id, nome, faixa, motivos, ganhou }], motivo } */
export function candidatos(f) {
  if (!f.lugar) return { l: [], motivo: '' }; const { notas } = f.lugar, d = f.desempate, dela = (f.itens || []).filter((id) => notas.has(id)), fortes = [...notas].filter(([, n]) => n.motivos.some((m) => !FRACOS.test(m) && m !== 'Tarefas abertas')).sort(([, a], [, b]) => b.nota - a.nota).map(([id]) => id);
  const ganhou = new Set(d ? d.ficaram.length === 1 ? d.ficaram : [] : f.fim && dela.length < 6 ? dela : []), ids = d ? d.ordem : [...new Set([...fortes.slice(0, 4), ...dela.slice(0, 5)])].sort((a, b) => notas.get(b).nota - notas.get(a).nota);
  const l = ids.map((id) => ({ id, nome: f.lugar.nomes.get(id) || nomeDe(id), faixa: notas.get(id)?.faixa.id || 'baixa', motivos: notas.get(id)?.motivos || [], ganhou: ganhou.has(id) })), quem = l.find((x) => x.ganhou);
  if (d) { const outros = new Set(l.filter((x) => !x.ganhou).flatMap((x) => x.motivos)); return { l, motivo: d.ficaram.length > 1 ? 'Empate' : d.folga && d.primeiro === d.ficaram[0] ? quem.motivos.find((m) => !outros.has(m)) || quem.motivos[0] : 'Do que se falava' }; }
  if (ganhou.size > 1) return { l, motivo: '' }; if (quem && quem !== l[0]) return { l, motivo: f.caminho === 'ia' ? 'A IA escolheu pela fala' : 'Dito na fala' };
  return { l, motivo: quem ? quem.motivos.filter((m) => !FRACOS.test(m)).join(' · ') || quem.motivos[0] || '' : '' };
}

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { falas.length = 0; entrando = null; vez = null; tocada = null; ouvida = null; donas = new WeakMap(); });
