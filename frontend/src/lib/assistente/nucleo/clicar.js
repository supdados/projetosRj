// @ts-nocheck
/* "Clica ali na imagem", "abre a certidão", "deixa eu ver o pdf", "é o documento da certidão", "clica nele".
   Documento se abre por qualquer jeito de falar: pelo nome ou parte dele, pelo tipo e pelo lugar. "Clica aqui" vale para o que está sob o ponteiro.
   Mesma forma de lerVerbo (verbo.js): { acao, funcao, args, completo }, { dizer } quando não há em que clicar, ou null quando não é daqui. */
import { atual, documentosDe, etapasDe, tab } from './loja.js';
import { acaoDe, simples } from './mapa.js';
import { chave, todasTarefas } from './procurar.js';
import { docAberto } from './documentos.js';
import { estaExpandida } from './observacao.js';
import { aVista, mencaoAVista } from './tela.js';
import * as lugar from './lugar.js';
import * as conversa from './conversa.js';

const conjunto = (s) => new Set(s.split(' '));
const CLICA = conjunto('clica clicar clique clico aperta apertar'), VE = conjunto('abre abrir abra abri mostra mostrar mostre ve ver veja olha olhar visualiza visualizar exibe');
const TIPOS = { imagem: conjunto('imagem foto figura print captura png jpg'), pdf: conjunto('pdf'), planilha: conjunto('planilha excel xlsx'), slides: conjunto('apresentacao slides slide powerpoint'), video: conjunto('video'), audio: conjunto('audio gravacao'), texto: conjunto('texto word docx txt') };
const COISA = conjunto('documento arquivo anexo'), MUITOS = /\b(?:documentos|arquivos|anexos|imagens|fotos|pdfs|planilhas)\b/;
const AQUI = conjunto('ali la ai aqui esse essa este esta isso isto nele nela nesse nessa neste nesta nisso nisto ele ela aquele aquela naquele naquela');
const CALCO = conjunto('a o as os um uma de da do das dos em no na nos nas e eh era foi pra para por favor me mim eu voce quero queria deixa pode poderia agora entao so ta tah bom ok beleza tela ja que esta estao tem chamado chamada com mesmo tambem olha la nao ah opa meu amor filho gente observacao texto');
/* Outro verbo na frase: "baixa o pdf", "apaga essa imagem", "coloca um documento novo", "escreve…" não são daqui. */
const OUTRO = /\b(?:baix|apag|exclu|delet|remov|tir[ae]|adicion|coloc|inclu|acrescent|bot[ae]|poe|escrev|anot|cri[ae]|nov[ao]|fech|conclu|troc|mud|renome|proxim|anterior|seguinte|aument|aproxim|afast|expand|sobe|desce|envi|mand|compartilh)\w*/;
const PERGUNTA = /^(?:(?:e|ai|mas) )*(?:qual|quais|quem|quando|quant[oa]s?|onde|por que|como|o que|tem|cade)\b/, SO_O_ITEM = /^(?:(?:nao|e|eh|era|foi|quero|ah|opa) )*(?:[oa]|n[oa]) /, LOGO = 40000;
const palavras = (t) => chave(t.replace(/\.(\w+)$/, ' $1')).split(' ').filter(Boolean);
/* "Certidão" e "certidao.pdf", "contrato" e "contratos"; número só inteiro. */
const mesma = (dita, n) => dita === n || !/\d/.test(dita) && Math.min(dita.length, n.length) >= 4 && (n.startsWith(dita.slice(0, -1)) || dita.startsWith(n.slice(0, -1)) && n.length > 4);
const cobre = (ditas, nome) => { const ns = palavras(nome); return ditas.every((w) => ns.some((n) => mesma(w, n))); };

const abrir = (l) => ({ acao: acaoDe('documento.abrir'), funcao: 'documento_abrir', args: l.length === 1 ? { documento: l[0].id } : { documento: '', entre: l.map((d) => d.id) }, completo: false, conferido: true });
const clicarAqui = () => ({ acao: acaoDe('item.clicar'), funcao: 'tela_acionar', args: { botao: 'clicar_aqui' }, completo: false, conferido: true });

/** Falou-se de documento há pouco: do que se abriu, ou do que se pediu e não deu. */
function deDocumento() {
  return conversa.recentes().slice(-3).some((h) => performance.now() - h.em < LOGO && ((h.chamadas || []).some((x) => /^documento_/.test(x.nome) || /^documento_/.test(x.args?.botao || '')) || /\b(?:documentos?|arquivos?|anexos?|imagem|foto|pdf|planilha|clica)\b/.test(simples(h.pedido || ''))));
}
const ultimoAberto = () => { for (const h of conversa.recentes().reverse()) for (const x of [...(h.chamadas || [])].reverse()) if (x.nome === 'documento_abrir' && tab.documentos[x.args.documento] && atual().documentos.includes(x.args.documento)) return tab.documentos[x.args.documento]; return null; };
/** Entre os que servem: o que está sob o ponteiro, o citado na observação e à vista, o que está à vista. Sobrando mais de um, a pergunta é da pessoa. */
function osDaTela(l) {
  if (l.length < 2) return l; const p = lugar.ponteiro(); if (p?.por === 'Mouse' && l.some((d) => d.id === p.id)) return l.filter((d) => d.id === p.id);
  for (const vale of [(d) => mencaoAVista(d.id), (d) => aVista(d.id)]) { const r = l.filter(vale); if (r.length) return r; } return l;
}
/** O nome dito também é de uma etapa ou tarefa? Sem dizer "documento", só o citado na observação expandida ganha dela. */
const deOutro = (ditas) => [...etapasDe().map((e) => e.nome), ...todasTarefas().map((t) => t.titulo)].some((n) => cobre(ditas, n));

function pecas(texto) {
  const s = simples(texto).replace(/ (?:pra|para) (?:eu|mim|gente|a gente|nos)(?: .*)?$/, '').replace(/ (?:que )?el[ea] (?:esta|ta) .*$/, ''), ws = s.split(' ').filter(Boolean); if (!ws.length || ws.length > 14 || texto.includes('?') || PERGUNTA.test(s) || MUITOS.test(s) || OUTRO.test(s)) return null;
  const tipo = Object.keys(TIPOS).find((k) => ws.some((w) => TIPOS[k].has(w))), coisa = ws.some((w) => COISA.has(w)), clica = ws.some((w) => CLICA.has(w)), ve = ws.some((w) => VE.has(w));
  const ditas = palavras(ws.filter((w) => !CLICA.has(w) && !VE.has(w) && !COISA.has(w) && !AQUI.has(w) && !CALCO.has(w) && !(tipo && TIPOS[tipo].has(w))).join(' '));
  return { s, tipo, coisa, clica, ve, ditas, aqui: ws.some((w) => AQUI.has(w)) };
}
/** lerClique('clica ali na imagem para eu ver qual que é') → documento_abrir da imagem que está à vista. */
export function lerClique(texto) {
  const x = pecas(texto); if (!x) return null; const { s, tipo, coisa, clica, ve, ditas, aqui } = x, docs = documentosDe();
  if (!tipo && !coisa && !ditas.length) return clica && (aqui || s.split(' ').length > 1) || ve && aqui && lugar.ponteiro()?.id?.[0] === 'd' ? noPonteiro(docs) : null;
  if (!clica && !ve && !(SO_O_ITEM.test(`${s} `) && s.split(' ').length <= 9 && (docAberto() || deDocumento()))) return null;
  if (/^(?:(?:e|ai|agora|pode|ta|bom) )*(?:abre|mostra|ve|ver) (?:a |o )?(?:observacao|texto)\b/.test(s) && !coisa) return null; // "abre a observação", "mostra o texto"
  const doTipo = (d) => !tipo || d.tipo === tipo || palavras(d.nome).some((w) => TIPOS[tipo].has(w)); let l = docs.filter((d) => doTipo(d) && cobre(ditas, d.nome)); if (!l.length && tipo && ditas.length) l = docs.filter((d) => cobre(ditas, d.nome));
  if (!l.length) return null; const fica = osDaTela(l); if (!tipo && !coisa && deOutro(ditas) && !(estaExpandida() && fica.some((d) => mencaoAVista(d.id)))) return null; return abrir(fica);
}
/* "Clica nele", "clica aqui": o que está sob o ponteiro; se ele não está em nada, o documento de que se falava; se ninguém falou de um, o que está à vista. */
function noPonteiro(docs) {
  const p = lugar.ponteiro(); if (p?.por === 'Mouse' && p.id?.[0] === 'd' && !/\.lixeira$/.test(p.ref)) return abrir([tab.documentos[p.id]]);
  const alvo = lugar.clicavel(), falou = deDocumento(); if (alvo && (lugar.mexeuAgora() || !falou)) return clicarAqui();
  const antes = falou && !docAberto() && ultimoAberto(); if (antes) return abrir([antes]); const vistos = docs.filter((d) => mencaoAVista(d.id)); if (vistos.length && !docAberto()) return abrir(vistos);
  return alvo ? clicarAqui() : { dizer: 'Não sei em que clicar. Ponha a seta em cima e diga “clica aqui”, ou diga o nome.', itens: [] };
}
/** A IA escolheu um botão de dentro do documento, e não há documento aberto: o que a fala diz, com qualquer verbo. null: ela lê de novo. */
export function documentoDito(texto) { const x = pecas(`clica ${texto}`); return x && (x.tipo || x.coisa || x.ditas.length) ? lerClique(`clica ${texto}`) : null; }
