// @ts-nocheck
/* Ditar na observação. Com ela expandida, ou logo depois de escrever nela, "escreve…", "anota…", "põe…" e "pula uma linha" são ordens para ela.
   O texto entra como foi dito, com maiúscula no começo, sem ir à IA. Corrigir logo depois mexe só no que se acabou de ditar.
   Mesma forma de lerVerbo (verbo.js), mais `espera`: quanto a voz aguarda antes de fechar (turno.js). */
import { acaoDe, simples } from './mapa.js';
import { chave, palavrasEmComum } from './procurar.js';
import { etapasDe } from './loja.js';
import { estaExpandida } from './observacao.js';
import { textoDaObservacao } from './apoio.js';
import { maiuscula } from './frases-texto.js';
import { oQueFalta, parecenca } from './frase.js';
import { recentes } from './conversa.js';

const LOGO = 60000, ESCREVE = 'observacao_escrever';
/** A última coisa escrita na observação pela voz ou pelo texto, se nada além de andar pela página veio depois: { texto, abre }. */
export function ultimoDitado() {
  for (const h of recentes().reverse()) {
    if (!h.fim || performance.now() - h.em > LOGO) return null; const x = !h.desfeito && h.mudancas?.some((m) => m.campo === 'observacao') && h.chamadas?.findLast((c) => c.nome === ESCREVE && c.args.modo !== 'reescrever'); if (x) return { texto: String(x.args.texto || ''), abre: !!x.args.abre };
    if (h.mudancas?.length || /perguntou/.test(h.extra || '')) return null;
  } return null;
}
const aberta = () => estaExpandida() || !!ultimoDitado();

/* ---- As palavras da ordem ---- */
const ANTES = '(?:(?:e|a[íi]|ent[ãa]o|agora|depois|ah|t[áa]|t[áa] bom|bom|ok|isso|por favor|pode|voc[êe] pode)[ ,]+)*';
const FORTE = '(?:escrev[ae]r?|anot[ae]r?|digit[ae]r?)', FRACO = '(?:coloc[ae]r?|coloque|p[õo]e|ponha|bot[ae]r?|acrescent[ae]r?|adicion[ae]r?|inclu[ia]r?)';
const AI = '(?:[ ,:]+(?:a[íi]|aqui|pra mim|para mim|por favor|assim|embaixo|na linha(?: de baixo| nova)?|nela|n[ao]s? observaç(?:ão|ões)(?: do projeto)?|(?:o )?seguinte|que)(?![\\p{L}]))*';
const ESCREVA = new RegExp(`^${ANTES}(?:(${FORTE})|(${FRACO}))(?![\\p{L}])(${AI})[ ,:]*(.*)$`, 'iu');
const LINHA = new RegExp(`^${ANTES}(?:(pul[ae]r?|d[áaê]r?|deix[ae]r?|quebr[ae]r?)(?: (?:s[óo] )?(?:mais )?(uma|1|duas|2))? linhas?(?: em branco)?(?: a[íi])?|(?:(?:cri[ae]r?|abr[ea]|abrir|faz|come[çc]a|vai (?:pra|para)|coloca|p[õo]e) )?(?:em |a |o |um |uma )?(?:nova linha|outra linha|linha nova|pr[óo]xima linha|linha de baixo|quebra de linha|novo par[áa]grafo|outro par[áa]grafo|par[áa]grafo novo))(?![\\p{L}])[ ,.:]*(.*)$`, 'iu');
const EMENDA = /^(?:(?:e|aí|depois|então)[ ,]+)+/iu, NO_MEIO = /[ ,]+(?:e |aí |depois )*pul[ae] uma linha(?:[ ,]+(?:e |aí |depois )*(?:(?:escrev|anot|coloc)[ae]|p[õo]e)(?![\p{L}])(?: a[íi])?)?[ ,:]+/iu;

/* ---- O que não é texto para ela ---- */
/* Outro campo, outro item ou a aparência: "põe prioridade alta", "coloca o título em negrito", "adiciona uma tarefa". */
const OUTRA_COISA = /\b(?:etapas?|fases?|tarefas?|prioridades?|status|links?|documentos?|arquivos?|comentarios?|descricao|titulo|responsave(?:l|is)|processos?|sei|colunas?|negrito|italico|topicos?|lista|numerada|checklist|caixinhas?|cor|vermelho|azul|verde|amarelo|laranja|marca texto|data de (?:inicio|fim))\b/;
const NO_CAMPO = /\b(?:n[ao]|d[ao]|como|o|um) (?:comentario|descricao|titulo|nome)\b/;
/* Papel, telefone e gente: a pessoa fala com alguém ao lado. */
const FORA = /\b(?:n[ao]s?|num|numa) (?:caderno|papel|agenda|quadro|whatsapp|zap|email|e mail|grupo|celular|telefone|bloco|mao|chat|mesa|cadeira|copo|geladeira|bolsa|mochila)\b|^(?:(?:um|uma|o|a|esse|aquele) )?(?:e ?mail|mensagem|whatsapp|zap|carta|bilhete)\b|^(?:pr[ao]|para|a|ao|com) (?:el[ae]s?|voce|a gente|gente)\b/;
const ELOGIO = /^(?:nem|muito|bem|mal|errado|certo|direito|devagar|rapido|demais|melhor|pior|igual|tudo errado|que nem|feito)\b/, VAGO = /^(?:(?:isso|isto|uma coisa|algo|um texto|alguma coisa|um negocio|o que eu (?:falar|disser)|ai|aqui|pra mim|uma nota|uma observacao)(?: (?:ai|aqui|pra mim|por favor))*)?$/;
/* Sem "aí", "na linha" ou "que", "coloca a mesa ali" é conversa; "coloca comprar café" e "põe reunião na sexta" são texto. */
const SOLTO = /^(?:[ao]s?|ess[ae]s?|est[ae]s?|aquel[ae]s?|el[ae]s?|meu|minha|mais|isso|tudo) /, citaItem = (t) => etapasDe().some((e) => palavrasEmComum(t, e.nome));
function serveDeTexto(texto, { forte, marcado }) {
  const s = simples(texto); if (FORA.test(s) || ELOGIO.test(s)) return false; if (forte) return !NO_CAMPO.test(s.split(' ').slice(0, 3).join(' '));
  return !OUTRA_COISA.test(s) && (marcado || !SOLTO.test(s) && s.split(' ').length > 1 && !citaItem(texto));
}
const limpo = (t) => t.trim().replace(/^[,.:;\s]+|[\s,;:]+$/g, '');
const escrever = (args, espera) => ({ acao: acaoDe('observacao.editar'), funcao: ESCREVE, args: { modo: 'acrescentar', ...args }, completo: false, conferido: !!(args.texto || args.linhas), espera });
const quanto = (texto) => ['solta', 'obvio'].includes(oQueFalta(texto)) ? 'solta' : 'quase'; // quem dita faz pausas; o resto que vier depois ainda se junta (turno.js)

/** "Escreve agendar a reunião", "anota aí: levar a ata". null quando não é ordem de escrever. */
function lerEscrita(texto, livre) {
  const m = ESCREVA.exec(texto); if (!m) return null; const [, forte, , marcas, resto] = m, nela = /observa/i.test(marcas), dito = limpo(resto); if (!livre && !nela) return null;
  if (VAGO.test(simples(dito))) return forte || nela ? { pergunta: true } : null; return nela || serveDeTexto(dito, { forte: !!forte, marcado: !!simples(marcas) }) ? { texto: dito } : null;
}
/** "Pula uma linha", "nova linha e escreve X", "pula uma linha, comprar café". linhas: quantas ficam em branco. */
function lerLinha(texto, livre) {
  const m = LINHA.exec(texto); if (!m) return null; const [, pula, quantas, resto] = m, nova = !pula; if (pula && !/^pul/i.test(pula) && !quantas) return null; if (!livre && !/observa/i.test(resto)) return null;
  const linhas = nova ? 0 : /^(?:duas|2)$/i.test(quantas || '') ? 2 : 1, cauda = limpo(resto), depois = cauda.replace(EMENDA, ''); if (!depois) return { linhas: linhas || 1, abre: nova, espera: cauda ? 'obvio' : null };
  const x = lerEscrita(depois, true); if (x?.texto) return { linhas, texto: x.texto }; if (x?.pergunta) return { linhas: linhas || 1, abre: nova, espera: 'obvio' };
  return !new RegExp(`^${FORTE}`, 'iu').test(depois) && /^\S+[aei]r\b/.test(simples(depois)) && serveDeTexto(depois, { marcado: true }) ? { linhas, texto: depois } : null;
}

/* ---- Corrigir o que se acabou de ditar ---- */
const NEGA = /^(?:(?:ah|opa|ih|ei|e|aí|ai)[\s,]+)*(?:n[ãa]o[\s,.!]+)+/iu, CARINHO = /^(?:(?:meu|minha) (?:amor|bem|filho|filha|querid[ao]|anjo|deus)|querid[ao]|amor|amigo|cara|gente|é|era|eu disse|eu falei|[ée] pra escrever)[\s,.!]+/iu;
const RUIDO = /(?:[ ,]+(?:tamb[ée]m|n[ãa]o|viu|né|t[áa]))+$/iu, TROCA = /^(.+?)[ ,]+(?:e )?n[ãa]o(?: [ée])? (.+)$/iu, NEGA_E = /^n[ãa]o (?:[ée]|era) (.+?)[ ,]+(?:[ée]|era|e sim|mas(?: sim)?) (.+)$/iu, NO_TEXTO = /(?:[ ,]+(?:(?:n|d)[ao]s? (?:texto|frase|linha|observaç(?:ão|ões))|a[íi]|ali|por favor))+$/iu, POR = /^(?:troca|corrige|muda) (.+?) (?:por|para|pra) (.+)$/iu;
const nua = (w) => chave(w), conteudo = (t) => nua(t).split(' ').filter((w) => w.length > 3);
const perto = (a, b) => a === b || Math.min(a.length, b.length) > 3 && (a.endsWith(b) || b.endsWith(a) || parecenca(a, b) >= .7);
/** Põe o pedaço dito de novo no lugar do que se parece com ele: ('Agendar união com a Madalena', 'agendar a reunião') → 'Agendar a reunião com a Madalena'. null quando não se encaixa. */
export function encaixar(ditado, pedaco) {
  const d = ditado.split(/\s+/), p = pedaco.split(/\s+/).filter(Boolean), cheia = (w) => nua(w).length > 3, novas = p.filter(cheia); if (!novas.length || p.length > d.length + 3) return null;
  const casa = novas.map((w) => d.findIndex((x) => perto(nua(x), nua(w)))); if (casa.some((i) => i < 0) || !casa.some((i, k) => d[i] && nua(d[i]) === nua(novas[k])) && novas.length > 1 || casa.some((i, k) => k && i <= casa[k - 1])) return null;
  const antes = p.findIndex(cheia), fim = p.length - 1 - [...p].reverse().findIndex(cheia), meio = p.slice(antes, fim + 1), r = [...d.slice(0, casa[0]), ...meio, ...d.slice(casa.at(-1) + 1)].join(' '); return maiuscula(r);
}
function trocarNele(ditado, sai, entra) { const i = nua(sai) && ditado.toLowerCase().indexOf(sai.trim().toLowerCase()); return i >= 0 && nua(sai) ? maiuscula(ditado.slice(0, i) + entra.trim() + ditado.slice(i + sai.trim().length)) : null; }
/** A fala conserta o texto ditado há pouco? { trecho, texto }. */
function lerConserto(texto) {
  const u = ultimoDitado(), velho = u?.texto; if (!velho || velho.includes('\n') || !textoDaObservacao().includes(velho) || texto.includes('?')) return null; const pronto = (novo) => novo && { trecho: velho, texto: novo };
  const par = NEGA_E.exec(texto) || POR.exec(texto); if (par) return pronto(trocarNele(velho, par[1], par[2].replace(NO_TEXTO, ''))); const negou = NEGA.test(texto); let t = texto.replace(NEGA, ''); while (CARINHO.test(t)) t = t.replace(CARINHO, '');
  const escrita = negou && lerEscrita(t, true); if (escrita?.texto) { const novas = conteudo(escrita.texto), velhas = conteudo(velho); return novas.some((w) => velhas.some((v) => perto(v, w))) ? pronto(maiuscula(escrita.texto)) : null; }
  const troca = TROCA.exec(t); if (troca && encaixar(velho, troca[1]) && conteudo(troca[2]).some((w) => conteudo(velho).includes(w))) return pronto(trocarNele(velho, troca[2], troca[1]) || encaixar(velho, troca[1]));
  t = limpo(t.replace(RUIDO, '')); const novo = t.split(/\s+/).length <= 12 && (negou || conteudo(t).length > 1) && encaixar(velho, t); return novo && (negou || novo !== velho) ? pronto(novo) : null; // "a reunião", solta, é conversa
}

/** lerDitado('pula uma linha e escreve agendar a reunião') → { funcao: 'observacao_escrever', args: { linhas: 1, texto: 'Agendar a reunião' } }, ou null. */
export function lerDitado(texto, { consertos = true } = {}) {
  if (!texto || texto.includes('?')) return null; const livre = aberta(), conserto = consertos && lerConserto(texto);
  if (conserto) return conserto.texto === conserto.trecho ? { dizer: `Já está escrito “${conserto.trecho}”.` } : { ...escrever({ ...conserto, modo: 'trocar', ultimo: true }, 'completa'), conserta: true };
  const l = lerLinha(texto, livre); if (l && !l.texto) return escrever({ linhas: l.linhas, ...(l.abre && { abre: true }) }, l.espera || 'quase');
  const e = l || lerEscrita(texto, livre); if (!e) return null; if (e.pergunta) return escrever({}, 'obvio');
  const partes = e.texto.split(NO_MEIO).map(limpo).filter(Boolean).map(maiuscula), naVazia = !l?.linhas && ultimoDitado()?.abre; return escrever({ texto: partes.join('\n\n'), ...(l?.linhas && { linhas: l.linhas }), ...(naVazia && { na_vazia: true }) }, quanto(texto));
}
/** Fala de escrever, mas não manda escrever aqui: "você escreve muito bem", "anota no caderno pra mim". A IA, com a observação aberta, põe isso no texto. */
export function soFalaDeEscrever(texto) {
  if (/observa/i.test(texto)) return false; const s = simples(texto); if (/^(?:(?:e|mas|nossa|ai) )*(?:voce|ele|ela|eu|a gente) (?:nao |ja |so |sempre |nunca )*(?:escrev|anot|digit)\w*/.test(s)) return true;
  const m = ESCREVA.exec(texto), dito = m && simples(limpo(m[4])); return !!m && (FORA.test(dito) || ELOGIO.test(dito));
}
/** O que a IA quer pôr no fim da observação foi mandado? Sem verbo de escrever e sem citar a observação, só a emenda do que se acabou de ditar ("e também a ata"). */
export const mandouPor = (texto, verbo) => { const s = simples(texto); return verbo.test(s) || /\bobserva/.test(s) || !!ultimoDitado() && /^(?:e|mais|tambem|outra) /.test(s); };
/** "Escreve…", "anota…", "pula uma linha": com a observação expandida, ganham até da pergunta que ficou na tela. */
export const mandaEscrever = (texto) => estaExpandida() && new RegExp(`^${ANTES}(?:${FORTE}|pul[ae]r?)(?![\\p{L}])`, 'iu').test(texto);
/** A frase de antes foi um ditado para a observação aberta: o que vier colado, sem verbo, ainda é texto dele. */
export const ditava = (texto) => { const x = lerDitado(texto, { consertos: false }); return !!x?.args.texto; };
