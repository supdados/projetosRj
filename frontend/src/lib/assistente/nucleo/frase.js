// @ts-nocheck
/* O que uma fala é, só pelas palavras: terminou? falta um pedaço? completa ou corrige a anterior? é com a tela?
   Funções puras, sem navegador: testes/frase.mjs roda em milissegundos. */
export const simples = (t) => String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/(\d)[.](?=\d{3}\b)/g, '$1').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/* ---- Números: "vinte e cinco" e "25" são a mesma palavra ---- */
const UNI = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, meia: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19 };
const DEZ = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 }, CEM = { cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };
const valor = (w) => w in UNI ? UNI[w] : w in DEZ ? DEZ[w] : w in CEM ? CEM[w] : /^\d{1,3}$/.test(w) ? +w : null;
/** Lê um número por extenso a partir de w[i]. Devolve [valor, quantas palavras] ou null. */
function numeroEm(w, i) {
  let total = 0, parte = valor(w[i]), n = 1; if (parte === null) return w[i] === 'mil' ? [1000, 1] : null; let menor = parte >= 100 ? 100 : parte >= 20 ? 10 : 1, usou = /^\d/.test(w[i]);
  for (;;) {
    if (w[i + n] === 'mil' && !total) { total = parte * 1000; parte = 0; menor = 1000; n++; usou = false; }
    const v = w[i + n] === 'e' ? valor(w[i + n + 1] || '') : null; if (v === null || v >= menor || (usou && !total) || v === 0) break;
    parte += v; menor = v >= 100 ? 100 : v >= 20 ? 10 : 1; n += 2;
  }
  return [total + parte, n];
}
/** Palavras com a forma que se compara e o pedaço original que ela cobre. */
export function fichas(texto) {
  const orig = String(texto).trim().split(/\s+/).filter(Boolean), w = orig.map(simples), l = [];
  for (let i = 0; i < w.length;) { if (!w[i]) { i++; continue; } const n = numeroEm(w, i); if (n) { l.push({ c: String(n[0]), t: orig.slice(i, i + n[1]).join(' ') }); i += n[1]; } else l.push({ c: w[i], t: orig[i++] }); }
  return l;
}
export const canonico = (t) => fichas(t).map((x) => x.c).join(' ');

/* ---- Semelhança e alinhamento ---- */
export function distancia(a, b) { let l = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let ant = l[0]; l[0] = i; for (let j = 1; j <= b.length; j++) { const x = l[j]; l[j] = Math.min(l[j] + 1, l[j - 1] + 1, ant + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = x; } } return l[b.length]; }
export const parecenca = (a, b) => a === b ? 1 : /\d/.test(a + b) ? 0 : 1 - distancia(a, b) / Math.max(a.length, b.length);
/** Onde terminam, no texto novo, as palavras já usadas. Compara pelo conteúdo, não pela conta: a transcrição muda depois da pausa. */
export function depoisDe(usadas, novas) {
  let l = novas.map((_, j) => (j + 1) * .9); l.unshift(0);
  for (const u of usadas) { const n = [l[0] + 1]; for (let j = 1; j <= novas.length; j++) n[j] = Math.min(l[j] + 1, n[j - 1] + .9, l[j - 1] + (u.c === novas[j - 1].c ? 0 : 1.2 * (1 - parecenca(u.c, novas[j - 1].c)) + .05)); l = n; }
  let k = 0; for (let j = 1; j <= novas.length; j++) if (l[j] <= l[k] + 1e-9) k = j; return k;
}
/** A correção da transcrição muda o pedido? "cria"/"criar" não; "12"/"2" ou "Carla"/"Carta" sim. */
export function mudouDeVerdade(a, b) { if (a.length !== b.length) { const s = (l) => l.map((x) => x.c).filter((c) => !SOLTAS.has(c)); return s(a).join(' ') !== s(b).join(' ') && Math.abs(s(a).length - s(b).length) > 0; } return a.some((x, i) => x.c !== b[i].c && !(SOLTAS.has(x.c) && SOLTAS.has(b[i].c)) && parecenca(x.c, b[i].c) < .75); }

/* ---- Vocabulário ---- */
const SOLTAS = new Set('a o as os e de da do das dos em na no nas nos com para pra pro pros pras por pelo pela que um uma ate entre dia mais ou se ao aos sem sobre desde como chamada chamado'.split(' ').concat('1'));
const HESITA = /^(e|eh|hum|hm|ahn|ah|uh|tipo|entao)$/;
export const VERBO = '(?:cri[ae]r?|bot[ae]r?|p[oõ]e|coloc[ae]r?|coloque|mud[ae]r?|alter[ae]r?|troc[ae]r?|troque|pass[ae]r?|exclu[ia]r?|apag[au]e?r?|tir[ae]r?|remov[ea]r?|conclu[ia]r?|finaliz[ae]r?|termin[ae]r?|marc[ae]r?|marque|adi[ae]r?|empurr[ae]r?|antecip[ae]r?|adiant[ae]r?|atras[ae]r?|escrev[ea]r?|anot[ae]r?|renomei[ae]|renomear|renomei|mov[ea]r?|jog[au]e?r?|mand[ae]r?|abr[ea]|abrir|fech[ae]r?|reabr[ea]|reabrir|adicion[ae]r?|acrescent[ae]r?|inclu[ia]r?|volt[ae]r?|desfa[zç]a?|refa[zç]a?|suspend[ea]r?|inici[ae]r?|comec[ae]r?|mostr[ae]r?|desc[ea]r?|sob[ea]|subir|rol[ae]r?|scrolla|vai|expand[ea]|recolh[ea]|busc[ae]r?|busque|procur[ae]r?|filtr[ae]r?|resum[ea]|list[ae]r?|deix[ae]|reescrev[ea]|orden[ae])';
const ABERTURA = '(?:(?:e|ai|entao|depois|agora|tambem|por favor|ah|eh|bom|olha|tipo|oi|voce)\\s+)*(?:(?:pode|podia|poderia|consegue|da pra|quero que(?: voce)?|queria que|quero|queria|preciso|vamos|me)\\s+)*';
/* "Nova tarefa no protótipo" é "cria uma tarefa no protótipo". */
const NASCE = '(?:nov[ao] (?:etapa|tarefa|projeto|link)|(?:mais (?:1|uma?)|outr[ao]) (?:etapa|tarefa|link))', comCria = (t) => new RegExp(`^${ABERTURA}${NASCE}\\b`).test(t) ? `cria ${t.replace(new RegExp(`^${ABERTURA}`), '')}` : t;
/* "O fim do protótipo": disse o dado e o item, e falta o valor. */
const SO_O_DADO = /^(?:(?:[ao]s?|1|uma?) )?(?:fim|final|inicio|comeco|termino|prazo|nome|comentario|responsavel|status)(?: d[aeo]s? \S+(?: \S+){0,3})?$/;
const COM_VERBO = new RegExp(`^${ABERTURA}(?:${VERBO}|${NASCE})\\b`), PERGUNTA = /^(?:e |ai |entao )*(?:qua(?:l|is)|quem|quando|quant[oa]s?|onde|como|o que|que|cade|tem|ha|existe|esta|ta)\b/;
const MES = '(?:janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)', TEMPO = new RegExp(`\\b(?:${MES}|segunda|terca|quarta|quinta|sexta|sabado|domingo|hoje|amanha|semanas?|mes|meses|dias?|ano|quinzena|\\d+)\\b`), DITADO = /\b(?:escreve|escreva|anota|anote|acrescenta|acrescente|adiciona) (?:ai )?(?:n[ao]|que|uma nota|a|:)?\s*(?:observa|que\b|nota)/;
/** Está ditando um texto? O que vem depois da pausa costuma ser o resto dele. */
export const ehDitado = (t) => DITADO.test(canonico(t)) || /\bcomentario\b/.test(canonico(t));
export const temVerbo = (t) => COM_VERBO.test(simples(t));

const CORTE = new RegExp(`^(${VERBO}\\b.{6,}?),?\\s+(?:e|aí|e aí|depois|e depois|então)\\s+(?=${VERBO}\\b)`, 'iu');
/** Primeiro pedido completo dentro de uma fala que continua, ou null. */
export function primeiraParte(t) { if (DITADO.test(simples(t))) return null; const m = CORTE.exec(t); return m && !oQueFalta(m[1]) ? m[1] : null; }

/* ---- Terminou? ---- */
/** null: completo. 'solta': acaba em "para", "de", "com". 'obvio': sem isso não dá para agir. 'provavel' e 'quase': dá para agir, mas costuma vir mais. */
export function oQueFalta(texto) {
  const f = fichas(texto), t = comCria(f.map((x) => x.c).join(' ')), fim = f.at(-1)?.c; if (!f.length) return 'obvio';
  if (/\b(?:quem|qual|onde|como|o que) (?:que )?é$/iu.test(texto.trim())) return null; // "para eu ver quem é" termina aí
  if (HESITA.test(fim) && f.length > 1 || SOLTAS.has(simples(f.at(-1).t))) return 'solta';
  if (/\S (?:voce|vc|ce) (?:pode|podia|poderia|consegue)$/.test(t)) return 'obvio'; // "a etapa X você pode…": o verbo ainda vem
  const v = new RegExp(`^${ABERTURA}(${VERBO})\\b\\s*(.*)$`).exec(t); if (!v && (/\b(?:terminam?|acabam?|comecam?|vai|vao|ficam?|passam?|precisam?|mudam?|tem que|vai ser|vao ser|agora e|vai para|ate)$/.test(t) && f.length > 1 || /^(?:terminam|acabam|comecam|ficam|passam)$/.test(t))) return pendurada(texto) ? 'solta' : 'obvio'; // "a homologação termina": falta quando
  if (!v && SO_O_DADO.test(t)) return 'obvio';
  if (!v) return new RegExp(`\\b(?:dia|de|para|pra|ate|a) \\d{1,2}$`).test(t) ? 'provavel' : null;
  const verbo = v[1], r = v[2];
  if (/\b(?:comentario|nota)\b/.test(r) && !/\b(?:que|dizendo|falando|para|pra)\b/.test(r) && /^(?:bot|coloc|coloq|poe|escrev|anot|adicion|acrescent|cri|inclu)/.test(verbo) || /^(?:coment|anot|escrev)/.test(verbo) && !/\b(?:que|dizendo)\b/.test(r) && r.split(' ').length <= 4) return 'obvio'; // "coloca um comentário no desenvolvimento": falta o texto
  if (!r) return /^(desc|sob|rol|scroll|volt|desfa|refa|suspend|reabr|fech)/.test(verbo) ? null : 'obvio';
  if (/\b(?:sei|processo)\b/.test(t) && /\d/.test(r)) return r.replace(/\D/g, '').length < 16 ? 'obvio' : null;
  if (/^(?:o |a |os |as |1 |ess[ae] |nov[ao] )*(?:etapa|tarefa|tarefas|etapas|projeto|documento|processo|processo sei|link|prioridade|status|responsavel|inicio|fim|data|nome)$/.test(r) && !/\bess[ae]\b/.test(r) && !(/projeto$/.test(r) && !/^cri/.test(verbo))) return 'obvio';
  if (/^(mud|alter|troc|troque|renome|pass|mov|jog|mand)/.test(verbo) && !/\b(?:para|pra|pro|pros|pras|por|pelo|pela|como|antes|depois|em|n[ao]s?)\b/.test(r)) return 'obvio';
  if (/^(adi[ae]|empurr|antecip|adiant|atras)/.test(verbo) && !/^adic/.test(verbo) && !TEMPO.test(r)) return 'obvio';
  if (/^(bot|coloc|coloq|poe)/.test(verbo) && !/\b(?:n[ao]s?|em|como|para|pra|pro|del[ea]|nel[ea])\b/.test(r) && !/\b(?:prioridade|status|alta|baixa|media|urgente)\b/.test(r)) return 'obvio';
  if (/^cri/.test(verbo) && /\btarefas?\b/.test(r) && (!/\bn[ao]s?\b|\bem\b|\bnel[ea]\b/.test(r) || /^(?:1 |uma? |nov[ao] |mais |outr[ao] )*tarefas? (?:n[ao]s?|em|nel[ea]) (?:etapa (?:d[aeo]s? )?)?\S+$/.test(r))) return 'obvio'; // "tarefa no protótipo": falta qual
  if (/\b(?:dia|de|para|pra|ate|a) \d{1,2}$/.test(t)) return 'provavel'; // o mês pode vir
  if (/^cri/.test(verbo) && /\betapa\b/.test(r)) { if (!TEMPO.test(r.replace(/^1\b/, ''))) return 'provavel'; if (!/\bcom\b/.test(r)) return 'quase'; } // etapa pede datas e responsável
  if (DITADO.test(t)) return 'ditado'; return null;
}

/* ---- Parou onde a língua pede mais ---- */
const ITEM = 'etapa|fase|tarefa|atividade|projeto', NOME_DE = { etapa: 'da etapa', fase: 'da etapa', tarefa: 'da tarefa', atividade: 'da tarefa', projeto: 'do projeto' };
const PEDE_NOME = new RegExp(`\\b(${ITEM})\\b(?!.*\\b(?:a|uma|na|da|de|essa|nossa|outra) chamada$).* ?\\b(?:chamad[ao]|(?:que )?(?:se )?chama|nomead[ao]|intitulad[ao]|com (?:o )?(?:nome|titulo)(?: de)?)$`), CRIA_DE = new RegExp(`^${ABERTURA}(?:(?:cri|adicion|acrescent|inclu|bot|coloc|coloq|poe|faz|faca|mont)\\w* .*?|(?:mais )?(?:uma? )?(?:nov[ao] |outr[ao] )?)\\b(${ITEM})(?: nov[ao])? (?:de|para|pra)$`);
const LIGA = '(?:para|pra|pro|pros|pras|com|de|do|da|dos|das|no|na|nos|nas|pelo|pela|por|entre|ate|desde)', PEDE_VALOR = new RegExp(`\\b(?:comecam?|terminam?|acabam?|ficam?|passam?|vai|vao|mudam?|e|sera) ${LIGA}$`);
/** A frase acabou numa palavra que pede complemento, e sem ele não há pedido? Diz o que falta e como perguntar; null quando a frase para em pé.
    pendurada('adiciona uma nova etapa chamada') → { falta: 'nome', pergunta: 'Qual é o nome da etapa?' } · pendurada('ela começa') → { falta: 'data', pergunta: 'Quando começa?' } */
export function pendurada(texto) {
  const cru = String(texto).trim().replace(/[\s,.;:!…]+$/, ''), s = simples(cru), w = s.split(' '), fim = cru.split(/\s+/).at(-1); if (w.length < 2 || /\?\s*$/.test(texto) || PERGUNTA.test(s) || /\b(?:quando|qual|quais|quem|onde|que horas|que dia)\b/.test(s) || / ponto com$/.test(s) || !/^\p{L}+$/u.test(fim) /* "exemplo.com" não acaba em "com" */ || /^(?:dá|nós|pôr)$/i.test(fim)) return null;
  const nome = PEDE_NOME.exec(s) || CRIA_DE.exec(s); if (nome) return { falta: 'nome', pergunta: `Qual é o nome ${NOME_DE[nome[1]]}?` };
  if (/\b(?:comecam?|iniciam?|terminam?|acabam?)$/.test(s) && !/\b(?:ja|que|nao|se|como|assim|enquanto|onde)\b/.test(s)) return { falta: 'data', pergunta: `Quando ${fim.toLowerCase()}?` };
  if (/\b(?:no|pro|para|pra|ate|de|em|comecam?|terminam?|acabam?)(?: o)? dia$/.test(s)) return { falta: 'data', pergunta: 'Que dia?' };
  if (new RegExp(` ${LIGA}$`).test(s) && w.length > 2 && (COM_VERBO.test(s) || PEDE_VALOR.test(s))) return { falta: 'resto', pergunta: `Não ouvi o fim. “${cru.charAt(0).toUpperCase() + cru.slice(1)}…” o quê?` }; return null;
}
/** Junta o que faltava: 'ela começa' + 'começa dia 15' → 'ela começa dia 15'. A palavra repetida na emenda sai. */
export function emendar(inicio, resto) {
  const a = inicio.trim().replace(/[\s,.;:!…]+$/, '').split(/\s+/), b = resto.trim().split(/\s+/), ua = simples(a.at(-1)), pb = simples(b[0] || ''), liga = new RegExp(`^${LIGA}$`);
  if (ua === pb && b.length > 1) b.shift(); else if (liga.test(ua) && liga.test(pb)) a.pop(); return [...a, ...b].join(' ');
}

/** 'adiciona uma nova etapa chamada' → 'adiciona uma nova etapa' */
export const semPonta = (texto) => texto.trim().replace(/\s+(?:chamad[ao]|(?:que )?(?:se )?chama|nomead[ao]|intitulad[ao]|com (?:o )?(?:nome|t[íi]tulo)(?: de)?|de|para|pra)[\s,.;:!…]*$/i, '');

/* ---- "Não" solto, ou "não" que nega? ---- */
const NAO_SOLTO = /^\s*(?:(?:ah|opa|ih|ei|e|aí|ai)[\s,]+)*(?:n[ãa]o[\s,.!]+)*n[ãa]o\s*[,.;:!?…—-]+\s*(?=[\p{L}\d])/iu, NAO_COLADO = /^(?:(?:ah|opa|ih|ei|e|ai) )*(?:nao )+/;
/** O que vem depois de um "não" separado por vírgula ou ponto: 'não, pode fechar isso' → 'pode fechar isso'. '' quando não há sinal. */
export const depoisDoNao = (texto) => { const m = NAO_SOLTO.exec(texto); return m ? texto.slice(m[0].length) : ''; };
/** "não pode fechar", sem sinal nenhum e com verbo depois: tanto nega quanto manda. Devolve o que viria depois do "não"; '' quando não é o caso. */
export function naoSemSinal(texto) { const s = simples(texto), m = NAO_COLADO.exec(s), r = m && !NAO_SOLTO.test(texto) ? s.slice(m[0].length) : ''; return r && COM_VERBO.test(r) ? r : ''; }

/* ---- Completa, corrige ou é outra coisa? ---- */
const CORRIGE = /^(?:nao|na verdade|quer dizer|alias|digo|errei|opa|ops|ou melhor|melhor)\b\s*(?:nao |na verdade |quer dizer |e |era |eh |errei |espera )*(.*)$/;
/** "não, com o Diego", "na verdade...": só faz sentido por causa do que veio antes. */
export const corrigeAlgo = (t) => !!CORRIGE.exec(canonico(t))?.[1];
/** "E começam dia quinze", "a outra também", "igual na de baixo": só é pedido por causa do que se acabou de falar. */
export const emenda = (t) => { const s = canonico(t).replace(/^(?:e|ai|agora) /, ''); return /^(?:comec|inici|termin|acab)\w* /.test(s) && TEMPO.test(s) || s.split(' ').length <= 6 && /\b(?:tambem|idem)$|^(?:faz )?(?:o mesmo|igual|a mesma coisa)\b|^(?:n|d)?[ao]s? outr[ao]s?\b/.test(s); };
/** 'continua' e 'corrige' refazem o pedido anterior com o novo pedaço; 'novo' é pedido à parte. */
export function relacao(texto, anterior, passou, gente = new Set()) {
  if (!anterior) return 'novo'; const t = canonico(texto).replace(/^no (?=para|pra|dia|[ao] |\d)/, passou < 8000 ? 'nao ' : 'no ');
  const c = CORRIGE.exec(t); if (c) return !c[1] || /^(?:[ao]s? )?outr|^(?:foi|era|assim|gostei|isso|ess[ae])\b/.test(c[1]) || COM_VERBO.test(c[1]) || PERGUNTA.test(c[1]) || passou > 20000 ? 'novo' : 'corrige';
  if (passou < 6000 && !COM_VERBO.test(t) && ehDitado(anterior) && !PERGUNTA.test(t)) return 'continua'; // o texto ditado segue depois da pausa
  if (/^(?:dizendo|falando) /.test(t) && passou < 8000) return 'continua'; if (passou < 8000 && SO_O_DADO.test(canonico(anterior)) && /^(?:passa|vai|muda|fica|e|eh|sera|agora|para|pra|termina|comeca)\b/.test(t)) return 'continua'; if (COM_VERBO.test(t) || passou > 8000) return 'novo'; if (mesmoLugar(t, canonico(anterior), gente)) return 'corrige'; if (PERGUNTA.test(t) && !/^(?:e )?(?:que|como) /.test(t)) return 'novo';
  if (/^n[ao]s? (?!.*\be (?:escrev|coloc|bot|poe))(?:\S+ ){1,8}(?:escrev[ae]|coloc[ae]|coloque|bot[ae]|poe|ponha)\b/.test(t)) return 'novo'; // "na tabela, na segunda linha, escreve ata": o lugar vem antes do verbo, e a ordem é outra
  if (/^(?:e |tambem |mais )*(?:de|do|da|dos|das|com|para|pra|pro|ate|em|n[ao]s?|dia|por|pel[ao]|comecando|terminando|a partir|entre|antes|depois|sem|como)\b/.test(t)) return 'continua';
  if (['obvio', 'solta'].includes(oQueFalta(anterior))) return 'continua';
  return t.split(' ').length <= 5 && /^(?:e (?:[ao]s? |mais )|tambem |\d+ (?:dias?|semanas?|mes|meses)\b|\d+ de )/.test(t) ? 'continua' : 'novo';
}
const PRIORIDADE = /\b(?:baixa|media|alta|urgente)\b/, DURACAO = /\b\d+ (?:dias?|semanas?|mes|meses)\b/, DATA = new RegExp(`\\b(?:para|pra|dia) (?:(?:o )?dia )?(?:\\d+(?: de ${MES})?|segunda|terca|quarta|quinta|sexta|sabado|domingo|amanha|hoje)\\b`);
/** "adia uma semana ... duas semanas", "com a Ana ... com a Carla" (somar seria "e com a Carla"): o pedaço novo ocupa o lugar de um que já foi dito, então corrige, mesmo que o "não" se perca na transcrição. */
function mesmoLugar(t, a, gente) {
  if (/^(?:e|tambem|mais)\b/.test(t) || t.split(' ').length > 6 || /\b(?:comec|inici|termin|acab)\w*/.test(t)) return false; // "começam dia 15", depois de "terminam dia 26": é a outra data
  const so = (r) => r.test(a) && r.test(t) && t.replace(r, '').trim().split(' ').filter(Boolean).length <= 1; if (so(PRIORIDADE) || so(DURACAO) || so(DATA)) return true;
  const w = t.split(' ').filter((x) => !/^(?:[ao]|com|para|pra|pro)$/.test(x)); return w.length > 0 && w.length <= 2 && w.every((x) => gente.has(x)) && a.split(' ').some((x) => gente.has(x));
}
/** "coloca o Diego nos testes" + "não, a Fernanda" → "coloca a Fernanda nos testes". Quando dá para trocar a palavra no lugar, a IA nem precisa saber que houve correção. */
function trocarNoLugar(anterior, novo, gente) {
  const a = fichas(anterior), b = fichas(novo.replace(/^(?:não|nao|na verdade|quer dizer|aliás|digo|errei|opa|ops|ou melhor|melhor)[ ,]+/iu, '')), tb = b.map((x) => x.c).join(' ');
  const colar = (i, n, l) => [...a.slice(0, i), ...l, ...a.slice(i + n)].map((x) => x.t).join(' '), achar = (r) => { const m = r.exec(a.map((x) => x.c).join(' ')); return m && [a.map((x) => x.c).join(' ').slice(0, m.index).split(' ').filter(Boolean).length, m[0].split(' ').length]; };
  if (!mesmoLugar(tb, a.map((x) => x.c).join(' '), gente)) return null;
  for (const r of [PRIORIDADE, DURACAO, DATA]) { const m = r.exec(tb), onde = m && achar(r); if (onde) { const de = tb.slice(0, m.index).split(' ').filter(Boolean).length; return colar(...onde, b.slice(de, de + m[0].split(' ').length)); } }
  let f = a.length; while (f && !gente.has(a[f - 1].c)) f--; let i = f; while (i && gente.has(a[i - 1].c)) i--; if (!f) return null; const p = b.findIndex((x) => gente.has(x.c)), meu = i > 0 && /^[ao]$/.test(a[i - 1].c) ? 1 : 0, dele = p > 0 && /^[ao]$/.test(b[p - 1].c) && (meu || !i || /^(?:com|para|pra|e|coloca|bota|poe)$/.test(a[i - 1].c)) ? 1 : 0; return colar(i - meu, f - i + meu, b.slice(p - dele)); // o artigo vai com a pessoa
}
export function juntar(anterior, novo, tipo, gente = new Set()) { if (tipo !== 'corrige') return `${anterior} ${novo}`; const direto = trocarNoLugar(anterior, novo, gente); if (direto) return direto; const n = novo.replace(/^no (?=(para|pra|dia|[ao]) )/i, 'não '); const m = /^(não|nao|na verdade|quer dizer|aliás|digo|errei|opa|ops|ou melhor|melhor)[ ,]+(.*)$/iu.exec(n); return `${anterior}, ${m ? m[1] : 'não'}, ${m ? m[2] : n}`; }

/* ---- É com a tela? ---- */
const FORTE = /^(cri[ae]|exclu|apag|renome|conclu|finaliz|adi[ae]|adiant|antecip|empurr|suspend|reabr|desfa|refa|desc[ea]|sob[ea]|subir|rol[ae]|scroll|anot|adicion|acrescent|inici|filtr|reescrev|expand|recolh)/;
const ASSUNTO = /\b(etapas?|tarefas?|projetos?|prioridade|status|prazos?|responsave(?:l|is)|observac(?:ao|oes)|documentos?|sei|processos?|link|links|github|orgao|area|eegd|objetivo|indicador(?:es)?|resultado|comentario|descricao|titulo|datas?|inicio|fim|tela|pagina|atrasad[ao]s?|urgente|alta|media|baixa|vigente|suspenso|concluid[ao]s?|ata)\b/;
const NAO_SEI = new RegExp(`^${ABERTURA}(?:export|imprim|duplic|copi|envi|salv|ger[ae]r?\\b)`); // a tela não faz, mas é com ela: tem de responder que não sabe
const MUDA = /\b(vai|vao|fica|ficou|passa|passou|termin|acabei|acabou|comeca|atras|adiant|agora|precisa|sera|ate|muda)\w*/, APONTA = /\b(ess[ae]|est[ae]|iss?o|aqui|nel[ae]|del[ae]|el[ae]|ultim[ao]|outr[ao])\b/;
/** `itens` são as palavras dos nomes de etapas, tarefas e documentos; `gente`, as das pessoas e áreas. */
export function paraATela(texto, { itens = new Set(), gente = new Set() } = {}) {
  const t = comCria(canonico(texto)), w = t.split(' '), item = w.some((x) => x.length > 3 && itens.has(x)), assunto = item || ASSUNTO.test(t), pessoa = w.some((x) => gente.has(x)); if (!t) return false;
  const v = new RegExp(`^${ABERTURA}(${VERBO})\\b`).exec(t); if (v) return FORTE.test(v[1]) || assunto || pessoa || w.length <= 3 && /^(volt|abr|fech|mostr)/.test(v[1]) || APONTA.test(t) && /^(mud|tir|troc|marc|coloc|bot|pass|remov)/.test(v[1]);
  if (assunto && NAO_SEI.test(t)) return true;
  if (PERGUNTA.test(t)) return assunto || pessoa && /\b(faz|cuida|tem|fazendo)\b/.test(t); return item && pessoa && w.length <= 7 && !/\b(?:me|te|eu|voce|ontem|disse|falou|ligou)\b/.test(t) || assunto && (MUDA.test(t) || /\be\b/.test(t) || TEMPO.test(t));
}

/** Com uma pergunta na tela: curto, pedaço de frase, ou fala de data ou de gente. "a Carla de 1 a 12 de fevereiro" sim; "você viu o jogo ontem" não. */
export function pareceResposta(texto, gente = new Set()) { const t = canonico(texto), w = t.split(' '); return w.length <= 5 || !/\b(?:me|te|eu|voce|ontem|disse|falou|ligou)\b/.test(t) && (relacao(t, 'x', 0) === 'continua' || TEMPO.test(t.replace(/\b1\b/g, '')) || w.some((x) => gente.has(x))); }

/* ---- Acertos que valem em qualquer tela ---- */
const N12 = { dose: 12, doze: 12, tres: 3, cinco: 5, seis: 6, sete: 7, dez: 10 };
/** Enganos vistos nos áudios de teste: "de uma 12 de fevereiro" é "de 1 a 12"; "a dia" no começo é "adia"; "430 mil e cinco" é um número só. */
export function arrumar(texto) {
  let t = String(texto).replace(/(\blinks? (?:d[oa]|n[oa]) )(?:gith?|gif|kit) ?(?:r|h|w)?a(?:b|bi|be|vi)\b/i, '$1GitHub').replace(/\s+/g, ' ').trim().replace(/^a dia\b(?: é)?/i, 'adia').replace(/\b(muda|troca|bota|coloca|põe|passa|marca) ela (?=(?:prioridade|etapa|tarefa|descrição|área|observação|data)\b)/i, '$1 a ').replace(/^fase (?=igual\b)/i, 'faz ').replace(/\b(prioridade (?:para |pra |como )?)baixar\b/i, '$1baixa').replace(/^a nota (?=n[ao]\b|que\b|aí\b|ai\b)/i, 'anota ').replace(/ ou (?=também\b)/i, ' ').replace(/^(anota na observação) o (?=que\b)/i, '$1 ').replace(/ ou (?=(?:termina|acaba|começa)\b)/i, ' ').replace(/^adiar?a (?=\p{L})/iu, 'adia a ').replace(/^(adia|empurra|antecipa|atrasa)\b(.*) (?:ou|há) (?=(?:uma?|dois|duas|três|dez|\d+) (?:dias?|semanas?|mês|meses)\b)/iu, '$1$2 ').replace(/ ou (?=para (?!não\b))/i, ' ').replace(/^renomei ela\b|^renomeia ela (?=etapa|tarefa)/i, 'renomeia a ').replace(/^renomei\b/i, 'renomeia').replace(/^mode (?=[oa]s? )/i, 'muda ').replace(/\s+/g, ' ');
  t = t.replace(new RegExp(`\\bde uma? (?:a )?(\\d{1,2}|dose|doze|três|cinco|seis|sete|dez)(?= de ${MES.replace('marco', 'março')})`, 'giu'), (_, n) => `de 1 a ${/\d/.test(n) ? n : N12[simples(n)]}`);
  return fichas(t).map((f) => /\s/.test(f.t) ? f.c : f.t).join(' ');
}
