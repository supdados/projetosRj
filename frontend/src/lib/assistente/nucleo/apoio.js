// @ts-nocheck
/* Nenhuma mudança vinda da IA acontece sem apoio. O item vem da fala, do que está apontado ou do assunto; o campo e o valor, da fala.
   Este arquivo diz o que tem apoio; lote.js diz se o item foi indicado; quem pergunta ou deixa passar é o maestro. */
import { letraDaArea } from './areas.js';
import { atual, etapasDe, tab } from './loja.js';
import { AREAS, PRIORIDADES, STATUS, STATUS_ETAPA, STATUS_TAREFA, TIPOS_ENTREGA, TIPOS_TAREFA } from './dados.js';
import { palavras, simples } from './mapa.js';
import { acharPessoa, chave, palavrasEmComum, todasTarefas } from './procurar.js';
import { temVerbo } from './frase.js';
import { dataImpossivel, normal } from './prazo.js';
import { paraTexto } from './texto.js';
import { entre, hoje, maisDias } from './datas.js';
import * as conversa from './conversa.js';
import { resumo } from './resumo.js';
import { alvos } from './lote.js';
import { soODito } from './so-o-dito.js';

/* O valor pode vir da conversa ("os dois", "como era", "sobe um nível"), se a fala aponta para ela. */
const LEVA = /\b(?:volt\w*|era|estava|tava|estavam|antes|antig[ao]|anterior|mesm[ao]s?|mant\w*|deix\w*|fic\w*|continu\w*|tambem|idem|igual|junt[ao]s?|dois|duas|amb[ao]s|(?:d|n)?el[ae]s?|(?:d|n)?ess[ae]s?|outr[ao]s?|troc\w*|invert\w*|contrario|so|quem|isso|la|melhor)\b/, NIVEL = /\b(?:sob\w*|desc\w*|aument\w*|diminu\w*|abaix\w*|nivel|niveis|mais|menos|acima|maxim\w*|minim\w*)\b/;
const lista = (v) => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v]).map((x) => String(x?.nome ?? x)).filter((x) => x.trim());

/* ---- Antes da IA: número de etapa, data que não existe, alvo vago ---- */
const DITA = /\b(?:anot|escrev|coment|registr|acrescent)\p{L}*\b.*?(?:\bque\b|:)/iu, CRIA = /\b(?:cri|nov[ao]|adicion|inclu)\w*/;
const ORDINAIS = 'primeira segunda terceira quarta quinta sexta setima oitava nona decima'.split(' '), DEZ = { 'decima primeira': 11, 'decima segunda': 12, vigesima: 20 };
/** 'conclui a etapa 1.4' → { texto: 'conclui a etapa Testes internos' }; 'a etapa 1.9' → { nao: 'Não há etapa 1.9…' }. O que é ditado não se mexe. */
export function numerar(texto) {
  const corte = DITA.exec(texto), cabeca = corte ? texto.slice(0, corte.index + corte[0].length) : texto, resto = texto.slice(cabeca.length), es = etapasDe(), n = atual().numero, criando = CRIA.test(simples(cabeca)); let nao = null;
  const falta = (dito) => { nao ??= es.length ? `Não há etapa ${dito}. ${es.length === 1 ? `Só existe a ${n}.1` : `As etapas vão de ${n}.1 a ${n}.${es.length}`}.` : 'Este projeto ainda não tem etapas.'; return dito; };
  const temNoNome = (d) => es.some((e) => simples(e.nome).split(' ').includes(String(d))), UNIDADE = '(?!\\s*(?:%|dias?\\b|semanas?\\b|m[eê]s|meses|horas?|mil|reais|de\\s+\\p{L}))';
  let t = cabeca.replace(new RegExp(`(\\b(?:etapa|fase)\\s+(?:n[uú]mero\\s+)?)?(?<![\\d./,-])(\\d{1,3})(?:\\.|,|\\s+ponto\\s+)(\\d{1,3})(?![\\d/])${UNIDADE}`, 'giu'), (tudo, pre, a, b, onde, inteiro) => {
    if (!pre && (+a !== n || /\b(?:dia|até|às|sei|vers[aã]o)\s*$/iu.test(inteiro.slice(0, onde)))) return tudo; if (+a !== n || !es[b - 1]) { falta(`${a}.${b}`); return tudo; } return `etapa ${es[b - 1].nome}`; });
  if (!criando && !nao) t = t.replace(new RegExp(`\\betapa\\s+(?:n[uú]mero\\s+)?(\\d{1,3})\\b(?![.,/]\\d)${UNIDADE}`, 'giu'), (tudo, b) => { if (temNoNome(b)) return tudo; if (!es[b - 1]) { falta(b); return tudo; } return `etapa ${es[b - 1].nome}`; });
  const s = simples(cabeca); if (!criando && !nao) { const m = /\b(decima primeira|decima segunda|vigesima|\w+ma|setima|oitava|nona|decima|sexta|quinta|quarta) etapa\b/.exec(s), k = m && (DEZ[m[1]] || ORDINAIS.indexOf(m[1]) + 1); if (k > es.length) { falta(''); nao = nao.replace('Não há etapa .', `Não há ${k}ª etapa.`); } const tf = /\btarefa (?:numero )?(\d{1,3})\b(?! (?:dias?|semanas?|de )\b)/.exec(s); if (tf && !todasTarefas().some((x) => simples(x.titulo).split(' ').includes(tf[1]))) nao = 'Tarefa não tem número. Diga o nome dela.'; }
  if (nao) return { nao }; const data = dataImpossivel(cabeca); return data ? { nao: `${data} Não mudei nada.` } : { texto: t + resto };
}

const AJUDA = /^(?:(?:oi|ola|opa|bom dia|boa tarde|boa noite|e ai|ei) ?(?:tudo bem|tudo bom|assistente|beleza|como vai)?|(?:(?:oi|ola|entao|e) )?(?:mas )?(?:o que|oq|que coisas|que) (?:e que )?(?:voce|vc) (?:faz|sabe(?: fazer)?|consegue(?: fazer)?|pode(?: fazer)?|sabe)(?: por mim| aqui| ai)?|(?:me )?(?:ajuda|ajude|help)(?: me| aqui| ai| eu)?|(?:quero|preciso de|preciso) ajuda|como (?:isso |voce |vc |e que isso )?(?:funciona|te uso|uso isso|eu uso isso))$/;
/** Cumprimento ou "o que você faz?": sempre a mesma resposta, com um exemplo desta tela. */
export function ajuda(texto) {
  if (/^(?:muito )?(?:obrigad[ao]|brigad[ao]|valeu)(?: viu| mesmo| demais)?$/.test(simples(texto))) return 'De nada.'; if (/^(?:pode )?(?:apaga|apagar|exclui|excluir|deleta|deletar|remove|remover) (?:o |esse |este )?projeto(?: inteiro| todo)?$/.test(simples(texto))) return 'Esta tela não exclui projetos. Não mudei nada.'; if (!AJUDA.test(simples(texto))) return null; const e = etapasDe().findLast((x) => x.status !== 'Concluída');
  return `Eu crio, mudo, movo e excluo etapas e tarefas, mudo os dados do projeto, escrevo na observação, abro documentos e ando pela página. ${e ? `Diga, por exemplo: “adia a etapa ${e.nome} uma semana”.` : 'Diga, por exemplo: “cria uma etapa de treinamento”.'}`;
}

const APAGA = { apag: 'Apagar', delet: 'Apagar', limp: 'Limpar', tir: 'Tirar', remov: 'Remover', exclu: 'Excluir', elimin: 'Apagar' }, MEXE = { mud: 'Mudar', alter: 'Mudar', troc: 'Trocar', arrum: 'Arrumar', ajust: 'Ajustar', ajeit: 'Ajeitar', mex: 'Mudar', consert: 'Consertar', corrig: 'Corrigir', edit: 'Mudar', bot: 'Colocar', poe: 'Colocar', ponh: 'Colocar', coloc: 'Colocar', faz: 'Fazer', faca: 'Fazer', renome: 'Renomear', cri: 'Criar', adicion: 'Adicionar', acrescent: 'Acrescentar', melhor: 'Mudar' }, FECHA = { conclu: 'Concluir', finaliz: 'Finalizar', marc: 'Marcar', inici: 'Iniciar', reabr: 'Reabrir' };
const NADA = /^(?:n|d)?(?:ess[ae]s?|est[ae]s?|iss?o|isto|el[ae]s?|aquel[ae]s?|aquilo)$|^(?:ai|dai|aqui|la|ali|tudo|todo|toda|outr[ao]s?|coisas?|negocios?|trecos?|trocos?|trens?|bagulhos?|parada|fora|logo|agora|ja|pra|mim|gente|a|o|uma?|da|dar|deu|pode|podia|vai|vamos|quero|queria|preciso|jeito|ver|por|favor|so|mais|de|novo)$/;
const raiz = (w, o) => Object.keys(o).find((k) => w.startsWith(k));
/** 'apaga isso aí' → { verbo: 'Apagar', apaga: true }: há ordem, mas nada diz em quê. null quando sobra alguma palavra com sentido. */
export function vago(texto) {
  const ws = simples(texto).split(' ').filter((w) => w && !palavras.hesitacao.has(w)); let v = null;
  for (const w of ws) { const k = raiz(w, APAGA) || raiz(w, MEXE) || raiz(w, FECHA); if (k && (!v || !NADA.test(w))) { if (v) return null; v = k; } else if (!NADA.test(w) && !palavras.neutras.has(w)) return null; }
  return v && { verbo: APAGA[v] || MEXE[v] || FECHA[v], apaga: v in APAGA, semValor: v in MEXE };
}

/** Só o verbo chegou ("abre a", "conclui"): o resto se perdeu, ou ainda vem. */
export const soVerbo = (texto) => { const m = /^(\S+)(?: (?:a|o|as|os|um|uma|de|da|do|na|no|para|pra|etapa|tarefa))*$/.exec(simples(texto)); return !!m && /^(?:abre|mostra|exclui|apaga|tira|remove|conclui|adia|antecipa|renomeia|muda|troca|coloca|bota|passa)$/.test(m[1]); };

/* ---- O tom da fala ---- */
const TALVEZ = /\b(?:talvez|tomara|quem sabe|sera que|seria (?:bom|melhor|legal)|fosse (?:bom|melhor)|vai que|qualquer (?:dia|hora)|depois (?:eu |a gente )?(?:vejo|ve|decido|decide|olho|penso)|imagina se)\b/, SE = /^(?:(?:e|mas|ai) )*(?:se|caso|quando) (?!(?:for )?possivel|der\b|puder|nao for|voce puder)/, SUGERE = /\b(?:podia|poderia|podiamos|devia|deveria|deviamos)\b/, MANDA = /\b(?:faz isso|pode fazer|faz ai|manda ver|pode ser)\b/;
const GOSTO = /\b(?:certinho|joia|combinado|fechado|blz|fei[ao]s?|bonit\w*|lind[ao]s?|ruim|ruins|pessim\w*|otim[ao]s?|horriv\w*|legal|massa|show|bacana|confus[ao]s?|bagunc\w*|estranh[ao]s?|esquisit\w*|perfeit\w*|maravilh\w*|gostei|curti|amei|odiei|melhor|pior|grande|enorme|pequen\w*|chat[ao]|complicad\w*)\b/, VALOR = /\b(?:priorid\w*|alta|baixa|media|urgente|dias?|semanas?|mes|meses|\d+|uma?|dois|duas|tres|quatro|cinco|seis|dez|quinze|vinte)\b/, temGente = (s) => s.split(' ').some((w) => w.length > 2 && acharPessoa(w).length > 0);
const NOTICIA = /\b(?:saiu|sairam|teve|tiveram|houve|reclam\w+|falou|falaram|disse\w*|comentou|pediu|pediram|perguntou|ligou|viaj\w+|adoeceu|esqueceu|sumiu|ferias|ontem|nao vai|nao sei|nao da conta|dar conta)\b/, DECIDE = /\b(?:decidi\w*|combin\w*|ficou|vai|vao|agora|passa|passou|comec\w*|termin\w*|acab\w*)\b/;
/** "quem cuida é a Joana" é resposta, não pergunta. */
export const AFIRMA = /^(?:(?:e|mas|entao|ah) )*(?:quem|o que) (?!e\b)\S.* (?:e|sera|vai ser) \S/;
const ordena = (t) => String(t).split(/[,.;!?…]+|\s(?:e|aí|então|né|mas)\s/iu).some((x) => temVerbo(x));
/** 'ordem' passa; 'opiniao' não muda nada; 'talvez' (hipótese, notícia, pergunta) só muda com um sim. */
export function tom(texto) {
  const s = simples(texto), manda = ordena(texto) || MANDA.test(s); if (TALVEZ.test(s) || SE.test(s) || (SUGERE.test(s) && !MANDA.test(s) && !/^(?:voce |vc |ai )?(?:podia|poderia)\b/.test(s))) return 'talvez';
  if (!manda && GOSTO.test(s) && !VALOR.test(s) && !temGente(s)) return 'opiniao'; if (!manda && (/\?\s*$/.test(texto) || palavras.perguntas.has(s.split(' ')[0]) && !AFIRMA.test(s))) return 'talvez';
  if (!manda && NOTICIA.test(s) && !(VALOR.test(s) && DECIDE.test(s))) return 'talvez'; return 'ordem';
}

/* ---- O campo e o valor ---- */
const TIRA = /\b(?:sai|sair|saem|tir\w*|remov\w*|apag\w*|limp\w*|delet\w*|exclu\w*|sem|ningu?em|nenhum\w*|zer\w*|saiu|esvazi\w*)\b/;
const DIZ = {
  Urgente: /urgen|maxim|mais alta|altissim|pra ontem/, Alta: /\balt[ao]\b|importan/, 'Média': /\bmedi[ao]\b|normal/, Baixa: /\bbaix[ao]\b|abaix/, Suspenso: /suspen|\bpaus|congel|\bpar[ae]\b/, Vigente: /vigent|retom|\bvolt|\bativ|reativ|despaus/,
  'Concluída': /conclu|termin|finaliz|\bfech|acab|encerr|pront|\bfeit|entreg|resolv|complet/, Iniciada: /inici|comec|\banda|abert|retom|reabr|rolando|\bvolt|tocando/, 'Não iniciada': /nao (?:foi )?(?:inici|comec)|reabr|\bvolt/, 'Para validação': /valid/, 'Para ajustes': /ajust/, Outro: /\boutr/, Outros: /\boutr/, Bug: /\bbugs?\b|erro|defeito/
}; Object.assign(DIZ, { Finalizada: DIZ['Concluída'], 'Em andamento': DIZ.Iniciada });
const junta = (l) => `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`;
const disse = (fala, v) => palavrasEmComum(fala, v);
/** As palavras que entram e não estavam no trecho. */
const tiraDe = (novo, velho) => { const v = new Set(chave(velho || '').split(' ')); return chave(novo || '').split(' ').filter((w) => !v.has(w)).join(' '); };
/** Todas as palavras do texto foram mesmo ditas? */
const ditado = (fala, texto) => soODito(texto, fala);
const MES = 'janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro', RELATIVA = /\b(?:hoje|amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo|semanas?|dias?|mes|meses|quinzena|estic\w*|prolong\w*|encurt\w*|prazo)\b/;
function dataDita(fala, iso) {
  const s = normal(fala), nums = [...s.matchAll(/\b\d{1,2}\b/g)].map((m) => +m[0]), meses = [...s.matchAll(new RegExp(`\\b(?:${MES})\\b`, 'g'))].map((m) => MES.split('|').indexOf(m[0]) + 1), d = +iso.slice(8), m = +iso.slice(5, 7);
  if (nums.some((n) => n === d) || RELATIVA.test(s.replace(/\bdia \d+/g, ''))) return true; if (new RegExp(`\\b\\d{1,2} (?:de |do )?(?:${MES})\\b`).test(s)) return false; /* disse o dia: outro dia do mesmo mês não serve */ return meses.includes(m) || (meses.length > 0 && d <= 4);
}
/** "Não, para 12 de junho", e a IA repetiu o dia 10: { fim: '2027-06-12' }. null quando a data bate, ou quando a fala não traz uma data inteira e só uma. */
export function dataTrocada(args, fala) {
  const s = normal(fala), l = [...s.matchAll(new RegExp(`\\b(\\d{1,2}) (?:de |do )?(${MES})\\b`, 'g'))], ks = ['inicio', 'fim'].filter((k) => args[k] && !dataDita(fala, String(args[k]))); if (l.length !== 1 || ks.length !== 1) return null;
  const m = MES.split('|').indexOf(l[0][2]) + 1, h = hoje(), dois = (n) => String(n).padStart(2, '0'), iso = `${+h.slice(0, 4) + (m < +h.slice(5, 7) ? 1 : 0)}-${dois(m)}-${dois(l[0][1])}`; return { certo: { [ks[0]]: iso }, texto: `A fala diz ${iso}, e a chamada põe ${args[ks[0]]}.` };
}
const TEXTOS = ['nome', 'titulo', 'comentario', 'descricao_curta', 'orgao'];
const POR_EXTENSO = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, dez: 10, quinze: 15 };
/** "acho que duas é melhor", depois de "mais uma semana": o número dito, na unidade da última conta, sobre o valor de antes dela (com "mais", sobre o de agora). null quando não há conta a fazer. */
function contaEsperada(campo, ids, s) {
  if (/\b(?:volt\w*|era|eram|original|antes)\b/.test(s)) return null; const ws = s.split(' '), ns = ws.map((w, i) => /^(?:dia|de|em|os|as|dos|das|nos|nas)$/.test(ws[i - 1] || '') ? null : POR_EXTENSO[w] ?? (/^\d{1,2}$/.test(w) ? +w : null)).filter(Boolean); if (ns.length !== 1 || new RegExp(`\\b(?:${MES})\\b`).test(s)) return null; const m = conversa.recentes().slice(-4).flatMap((h) => h.desfeito ? [] : (h.mudancas || []).filter((x) => x.campo === campo && ids.includes(x.id) && x.antes && x.depois)).at(-1); if (!m) return null;
  const d = entre(m.antes, m.depois), un = /\bdias?\b/.test(s) ? 1 : /\bsemanas?\b/.test(s) || Math.abs(d) >= 6 && Math.abs(d) % 7 < 3 ? 7 : 1; return maisDias(/\bmais\b/.test(s) && !/\b(?:melhor|pensando|acho|alias|nao)\b/.test(s) ? m.depois : m.antes, Math.sign(d) * ns[0] * un);
}
/* "Resume", "melhora a descrição": o texto novo sai do que já estava lá. */
const REFAZ = /\b(?:resum\w*|reescrev\w*|melhor[ae]\w*|organiz\w*|encurt\w*|simplif\w*|corrig\w*|revis\w*)\b/, DE_TEXTO = ['nome', 'titulo', 'comentario', 'descricao_curta'];
/** A IA pôs num campo um texto que a pessoa não disse? Devolve o aviso, ou null. */
export function textoInventado(nome, a, fala) {
  const s = normal(fala); if (nome === 'observacao_escrever') {
    const t = String(a.texto || '').trim(), modo = a.modo || 'acrescentar', antes = `${fala} ${conversa.gente().texto}`; if (!t || modo === 'apagar') return null; if (MONTA.test(s) && soODito(t, `${antes} ${resumo()}`)) return null;
    const ok = modo === 'reescrever' ? REESCREVE.test(s) || soODito(t, `${antes} ${textoDaObservacao()}`) : modo === 'trocar' ? REFAZ.test(s) || soODito(tiraDe(t, a.trecho), antes) : soODito(t, LEVA.test(s) ? antes : fala); return ok ? null : 'Não mudei nada. Para escrever na observação, diga “anota que…”.';
  }
  if (!/_atualizar$/.test(nome)) return null; const ids = alvos(nome, a), k = DE_TEXTO.find((c) => a[c] && !valorDito(c, a[c], fala, s, ids) && !(REFAZ.test(s) && /^(?:comentario|descricao_curta)$/.test(c))); return k ? FALTA[k] : null;
}
/** "O Bruno já validou com a equipe": disse que alguém fez, com um verbo que não é o do status. */
const JA_FEZ = /\bja\b.*\b\w{3,}(?:ou|eu|iu|aram|eram|iram)\b/;
export const relatou = (fala, a) => { const s = normal(fala); return ['Finalizada', 'Concluída'].includes(a.status) && !DIZ[a.status].test(s) && JA_FEZ.test(s); };
/** O que "não, duas" daria neste item: { inicio, fim }, ou null. Serve de provável quando a IA não soube responder. */
export function contaDe(id, fala) { const l = ['inicio', 'fim'].map((k) => [k, contaEsperada(k, [id], normal(fala))]).filter(([, v]) => v); return l.length ? Object.fromEntries(l) : null; }
const REPETE = /\b(?:tambem|idem|igual|mesm[ao]s?|de novo|outr[ao])\b/, PAR = { 'Concluída': 'Finalizada', Iniciada: 'Em andamento' }, equivale = (a, v) => a !== undefined && (String(a ?? '') === String(v ?? '') || PAR[a] === v || PAR[v] === a);
function valorDito(campo, v, fala, s, ids) {
  if (campo === 'sem_data') return TIRA.test(s);
  if (campo === 'responsaveis') { const so = /\bso\b/.test(s) && !/\b(?:volt\w*|era|estava|tava|antes)\b/.test(s), g = conversa.gente(), ja = ids.flatMap((id) => (tab.etapas[id] || tab.tarefas[id])?.responsaveis || []), l = lista(v); if (!l.length) return TIRA.test(s) || /\bsem\b/.test(s); return l.every((x) => disse(fala, x) || (AREAS.includes(x) && letraDaArea(x, AREAS) && /\barea/.test(s)) || ja.includes(x) || (LEVA.test(s) && !so && (g.de.has(x) || chave(x).split(' ').some((w) => w.length > 2 && ` ${g.texto} `.includes(` ${w} `)))) || /\b(?:eu|mim)\b/.test(s)); }
  if (LEVA.test(s) && conversa.valorDeAntes(campo, v, ids)) return true; if (REPETE.test(s) && equivale(conversa.ultimoValor(campo), v)) return true; if (campo === 'prioridade' && NIVEL.test(s)) return true;
  if (v === '' || (Array.isArray(v) && !v.length) || /^Sem /.test(v)) return TIRA.test(s) || /\bsem\b/.test(s); if (TEXTOS.includes(campo)) return ditado(fala, v) || (conversa.desdiz(fala) && ditado(`${fala} ${conversa.gente().texto}`, v));
  if (campo === 'area') return /\barea/.test(s) || disse(fala, v); if (campo === 'inicio' || campo === 'fim') return dataDita(fala, String(v)) || Math.abs(entre(contaEsperada(campo, ids, s) || '1970-01-01', String(v))) <= 2 || (LEVA.test(s) && conversa.citou(v)); if (DIZ[v]) return DIZ[v].test(s) || (campo === 'status' && relatou(fala, { status: v })); return disse(fala, String(v));
}
/** Este valor está na própria fala, sem ajuda da conversa? */
export function ditoAgora(campo, v, antes, fala) {
  const s = normal(fala); if (campo === 'responsaveis') { const l = lista(v), saiu = lista(antes).filter((x) => !l.includes(x)), entrou = l.filter((x) => !lista(antes).includes(x)), diz = (x) => disse(fala, x) || (AREAS.includes(x) && letraDaArea(x, AREAS) && new RegExp(`\\barea ${letraDaArea(x, AREAS)}\\b`).test(s)); return entrou.every(diz) && (entrou.length > 0 || saiu.every(diz) || /\b(?:responsave\w*|ninguem)\b/.test(s)); }
  if (campo === 'inicio' || campo === 'fim') return dataDita(s, String(v || '')) && !LEVA.test(s.replace(/\b(?:fic\w*|so|la|melhor|deix\w*)\b/g, '')) && (campo === 'fim' ? /\b(?:fim|final|termin\w*|acab\w*|prazo|ate|entreg\w*|a)\b/ : /\b(?:inicio|comec\w*|inici\w*|de|a partir)\b/).test(s);
  if (v === null || v === '' || v === undefined) return TIRA.test(s) || /\bsem\b/.test(s); if (['nome', 'titulo', 'comentario', 'descricao', 'orgao'].includes(campo)) return ditado(fala, v); if (DIZ[v]) return DIZ[v].test(s); return disse(fala, String(v)) || (campo === 'area' && /\barea\b/.test(s));
}
const FALTA = { prioridade: `Não entendi qual prioridade. As opções são ${junta(PRIORIDADES)}.`, tipo_entrega: `Não há esse tipo de entrega. As opções são ${junta(TIPOS_ENTREGA)}.`, tipo: `Não entendi o tipo. As opções são ${junta(TIPOS_TAREFA)}.`, responsaveis: 'Não entendi quem fica responsável.', inicio: 'Não entendi a data de início.', fim: 'Não entendi a data de fim.', nome: 'Não entendi o novo nome.', titulo: 'Não entendi o novo nome.', comentario: 'Não entendi o que escrever no comentário.', descricao_curta: 'Não entendi a nova descrição.', orgao: 'Não entendi qual é o órgão.', area: 'Não entendi qual é a área.', projeto_especial: 'Não entendi qual é a categoria especial.' };
const ALVO = new Set(['etapa', 'etapas', 'tarefa', 'tarefas', 'responsaveis_modo', 'no_lugar_de', 'so_inicio']), STATUS_DE = { projeto_atualizar: STATUS, etapa_atualizar: STATUS_ETAPA, tarefa_atualizar: STATUS_TAREFA };
export const ESCREVE = /\b(?:anot\w*|escrev\w*|observ\w*|registr\w*|acrescent\w*|adicion\w*|coloc\w*|bot\w*|poe|ponh\w*|lembr\w*|inclu\w*|nota|notas)\b/, REESCREVE = /\b(?:resum\w*|reescrev\w*|organiz\w*|melhor[ae]\w*|corrig\w*|encurt\w*|revis\w*|arrum\w*|troc\w*|mud\w*|simplif\w*|topicos?|substitu\w*|deix\w*|transform\w*|traduz\w*|ajeit\w*|formata\w*)\b/, OBS = /\b(?:observ\w*|texto|anotac\w*|notas?|escrito|resum\w*)\b/;
/** A IA só desfaz se a pessoa desdisse ou mandou voltar. "coloca na 1.5, não, na 1.4" se corrige sozinha, na mesma frase. */
export const querDesfazer = (texto) => /\b(?:desfa\w*|volta|voltar|volte|revert\w*|cancel\w*|anul\w*|esquec\w*|tira isso|de volta|como (?:era|estava|tava)|nao era|nao foi|nao gostei|nao e ess[ae]|a outra|o outro|era n[ao]s?)\b|^(?:(?:ah|opa|ops|e|ai|hum|putz|xi) )*(?:nao|errei|era|na verdade|alias|quer dizer|errado)\b/.test(simples(texto));
/** "duas semanas" sustenta 2 semanas ou 14 dias; "melhor três" vale na unidade da última conta; "faz igual" vale a conta de antes. */
function quantidadeDita(a, s) {
  const DIAS = { dias: 1, semanas: 7, meses: 30 }, q = Math.abs(a.quantidade) * (DIAS[a.unidade] || 1), nums = s.split(' ').map((w) => POR_EXTENSO[w] ?? (/^\d{1,3}$/.test(w) ? +w : null)), ditas = nums.flatMap((n, i) => { if (n === null) return []; const u = s.split(' ').slice(i + 1, i + 3).find((w) => /^(?:dias?|semanas?|mes|meses|quinzenas?)$/.test(w)); return u ? [n * (/^d/.test(u) ? 1 : /^s/.test(u) ? 7 : /^q/.test(u) ? 15 : 30)] : s.split(' ')[i - 1] === 'dia' ? [] : [n, n * 7]; });
  if (ditas.some((d) => Math.abs(d - q) <= (d >= 28 ? 3 : 0)) || (/\bquinzena\b/.test(s) && [14, 15].includes(q)) || (/\b(?:semana|semaninha)\b/.test(s) && !ditas.length && q === 7) || (/\bmes\b/.test(s) && !ditas.length && q >= 28 && q <= 31)) return true;
  return !ditas.length && !/\bdia \d/.test(s) && (conversa.deslocou(a.quantidade, a.unidade) || new RegExp(`\\b(?:${MES}|amanha)\\b`).test(s)) || (LEVA.test(s) && !ditas.length && conversa.recentes().slice(-4).some((h) => (h.mudancas || []).some((m) => ['inicio', 'fim'].includes(m.campo) && m.antes && m.depois && Math.abs(Math.abs(entre(m.antes, m.depois)) - q) <= 2)));
}
/** O que sobra da chamada depois de tirar o que a pessoa não disse: { args, avisos } — sem args, não há o que fazer. */
/** feitas: os campos cuja data a tela calculou. */
export function comApoio(nome, args, fala, agora = fala, corrige = null, feitas = []) {
  /* "Na homologação também": repete a ação, e trocar não vira somar. */
  if (args.responsaveis_modo === 'acrescentar' && /\btambem\b/.test(normal(agora)) && !lista(args.responsaveis).some((x) => disse(agora, x)) && conversa.ultimoModo() !== 'acrescentar') { args = { ...args }; delete args.responsaveis_modo; }
  /* "os de usuários também": sem "em diante" na fala, a conta é só dos itens citados. */
  if (nome === 'etapa_deslocar_datas' && args.a_partir_de && args.etapas?.length && !/\b(?:diante|partir|depois|seguintes|proximas|frente)\b/.test(normal(agora))) args = { ...args, a_partir_de: undefined };
  const s = normal(fala), a = { ...args }, avisos = [], ids = alvos(nome, args);
  /* "terminou semana passada" conclui; não é data nova. */
  if (nome === 'etapa_atualizar' && a.status && (a.fim || a.inicio) && !/\d/.test(s)) { delete a.fim; delete a.inicio; args = a; }
  if (nome === 'tarefa_atualizar' && a.etapa && a.tarefa && !disse(agora, a.etapa) && !(tab.etapas[a.etapa] && disse(agora, tab.etapas[a.etapa].nome)) && !/\b(?:la|ali|n?ess[ae]|nel[ae]|outra)\b/.test(s)) { delete a.etapa; delete args.etapa; } // ninguém disse para onde ela iria
  if (/^(?:projeto|etapa|tarefa)_atualizar$/.test(nome)) {
    for (const k of ['inicio', 'fim']) { const certa = a[k] && !feitas.includes(k) && nome === 'etapa_atualizar' && !dataDita(agora, String(a[k])) && contaEsperada(k, ids, normal(agora)); if (certa && Math.abs(entre(certa, String(a[k]))) > 2) return { args: null, avisos, certo: { [k]: certa }, conserto: `A conta dá outra data: ${k} ${certa}.` }; }
    for (const [k, v] of Object.entries(args)) { if (ALVO.has(k) || feitas.includes(k) || v === undefined || v === null) continue; if (!valorDito(k, v, fala, s, ids)) { delete a[k]; avisos.push(k === 'status' ? `Não entendi qual status. As opções são ${junta(STATUS_DE[nome])}.` : FALTA[k] || 'Não entendi o que mudar.'); } }
    return { args: Object.keys(a).some((k) => !ALVO.has(k)) || (nome === 'tarefa_atualizar' && a.etapa && a.tarefa) ? a : null, avisos };
  }
  /* "Muito pouco, cinco", depois de tirar três dias: a conta é refeita do valor de antes, no mesmo sentido. */
  if (nome === 'etapa_deslocar_datas' && ids.length === 1 && !/\bmais \w+ (?:dias?|semanas?|mes|meses)\b/.test(normal(agora)) && (conversa.desdiz(agora) || /\b(?:pouco|demais|melhor|muito)\b/.test(normal(agora)) || normal(agora).split(' ').length <= 2)) {
    const quais = ['inicio', 'fim'].map((k) => [k, contaEsperada(k, ids, normal(agora))]).filter(([, v]) => v), e = tab.etapas[ids[0]]; if (quais.length) return { args: null, avisos, certo: Object.fromEntries(quais), troca: 'etapa_atualizar', conserto: `A pessoa conserta a conta anterior: ${quais.map(([k, v]) => `${k} de ${ids[0]} ${v}`).join(', ')}, com etapa_atualizar (hoje ${quais.map(([k]) => e[k]).join(', ')}).` };
  }
  if (nome === 'etapa_deslocar_datas') return quantidadeDita(a, s) ? { args: a, avisos } : { args: null, avisos: [/\bdia \d/.test(s) ? 'Não entendi a data.' : 'Quanto tempo? Diga, por exemplo, “uma semana”.'], conserto: /\b(?:dia \d|\d+ de )/.test(s) ? 'A pessoa disse uma data, não uma quantidade: mude inicio ou fim com etapa_atualizar.' : null };
  if (nome === 'projeto_concluir') return /\b(?:conclu|finaliz|encerr|termin|fech|acab)\w*/.test(s) ? { args: a, avisos } : { args: null, avisos: ['Não entendi o que fazer com o projeto. Não mudei nada.'] };
  if (nome === 'tarefa_trocar_responsavel') return disse(fala, a.para || '') ? { args: a, avisos } : { args: null, avisos: ['Passar as tarefas para quem?'] };
  if (nome === 'observacao_escrever') {
    const apaga = a.modo === 'apagar' || (a.modo === 'reescrever' && !String(a.texto || '').trim()), dela = conversa.semItem() === 'observacao' || /observa/i.test(conversa.ultima(new Set([conversa.ultima()]))?.pedido || '') || conversa.ultimaResposta(/observa|combinad|anotad|termo|texto/i), minha = OBS.test(s) || dela;
    if (a.modo === 'trocar' && TIRA.test(normal(agora)) && chave(a.texto || '') === chave(a.trecho || '')) a.texto = ''; // "pode tirar", e a IA repetiu o texto
    if (a.modo === 'trocar' && String(a.texto || '').trim() && chave(a.texto) === chave(a.trecho || '')) return { args: null, avisos: ['Não entendi o que muda no texto da observação.'] };
    if (a.modo === 'trocar') { const novas = tiraDe(a.texto, a.trecho), dito = `${fala} ${dela ? conversa.gente().texto : ''}`; return String(a.trecho || '').trim() && (minha || disse(fala, a.trecho)) && (String(a.texto || '').trim() ? ditado(dito, novas) : TIRA.test(s) || /\bvolt|\bdesfa/.test(s)) ? { args: a, avisos } : { args: null, avisos: ['O que muda no texto da observação?'] }; }
    if (apaga ? TIRA.test(s) && OBS.test(s) : a.modo === 'reescrever' ? REESCREVE.test(s) && minha || (TIRA.test(s) && minha) : (ESCREVE.test(s) || dela) && (ditado(fala, a.texto) || MONTA.test(s) && soODito(a.texto, `${fala} ${resumo()}`))) return { args: a, avisos };
    return { args: null, avisos: [apaga ? 'Apagar o quê?' : 'Não mudei nada. Para escrever na observação, diga “anota que…”.'] };
  }
  if (nome === 'observacao_formatar') return /\b(?:negrit\w*|italic\w*|titul\w*|cor|cores|pint\w*|marc\w*|list\w*|numer\w*|checklist|caixinh\w*|destac\w*|format\w*|amarel\w*|azul|verde|vermelh\w*|laranja|rosa|topicos?|normal)\b/.test(normal(agora)) ? { args: a, avisos } : { args: null, avisos: ['Não mudei nada na observação. Diga o que fazer com o texto.'] };
  if (nome === 'projeto_definir_metas_eegd') return /\b(?:eegd|egd|objetiv\w*|resultad\w*|indicador\w*|metas?)\b/.test(s) || ['objetivo', 'resultado', 'indicadores'].some((k) => lista(a[k]).some((v) => disse(fala, v))) ? { args: a, avisos } : { args: null, avisos: ['Não entendi o que mudar na EEGD.'] };
  return { args: a, avisos };
}
/* ---- Observação: não perder as menções ---- */
/* "Lista as etapas atrasadas na observação": aí o texto sai do que está na tela. */
const MONTA = /\b(?:resum\w*|list[ae]\w*|topicos?)\b/;
const mencoes = (t) => [...new Set([...t.matchAll(/@\[([^\]]+)\]/g)].map((m) => m[1]))];
export const textoDaObservacao = () => paraTexto(atual().observacao);
/** O texto novo com as menções de antes: a que virou texto comum volta a ser menção, e a que sumiu vai para o fim. */
export function comMencoes(novo) {
  let t = String(novo); const faltam = []; for (const m of mencoes(textoDaObservacao()).sort((a, b) => b.length - a.length)) { if (t.includes(`@[${m}]`)) continue; const i = t.search(new RegExp(`(?<![\\p{L}\\d@[])${m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d\\]])`, 'iu')); if (i >= 0) t = `${t.slice(0, i)}@[${m}]${t.slice(i + m.length)}`; else faltam.push(`@[${m}]`); }
  return faltam.length ? `${t.trimEnd()} (${faltam.join(', ')})` : t;
}
/** O texto com um trecho trocado; o trecho casa como foi escrito, sem ligar para caixa, acento e menção. null quando não está lá. ultimo: entre repetidos, o que foi escrito por último. */
export function trocarTrecho(texto, trecho, novo, ultimo = false) {
  const alvo = String(trecho || '').trim(); if (!alvo) return null; const i = ultimo ? texto.lastIndexOf(alvo) : texto.indexOf(alvo); if (i >= 0) return `${texto.slice(0, i)}${novo}${texto.slice(i + alvo.length)}`.replace(/\n[ \t]*(?:- |\d+\. )?[ \t]*(?=\n|$)/g, (m) => novo ? m : ''); 
  const liso = (t) => chave(t.replace(/@\[([^\]]+)\]/g, '$1')), q = liso(alvo), l = texto.split('\n'), nota = l.map((x) => { const a = liso(x).split(' ').filter((w) => w.length > 2), b = q.split(' ').filter((w) => w.length > 2); return a.length && b.length ? 2 * b.filter((w) => a.includes(w)).length / (a.length + b.length) : 0; }), k = nota.indexOf(Math.max(...nota)); if (!(nota[k] >= .6)) return null;
  const marca = /^\s*(?:- |\d+\. |#+ |\[[ x]\] )/.exec(l[k])?.[0] || ''; if (novo.trim()) l[k] = comMencoesDe(l[k], marca + novo.replace(/^\s*(?:- |\d+\. )/, '')); else l.splice(k, 1); return l.join('\n');
}
const comMencoesDe = (velha, nova) => [...velha.matchAll(/@\[([^\]]+)\]/g)].reduce((t, [m, nome]) => t.includes(m) ? t : t.replace(nome, m), nova);
