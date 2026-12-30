// @ts-nocheck
import { clearTimeout, setTimeout } from '../ciclo';
/* Quando a fala vira pedido. Recebe o texto do reconhecedor e o sinal de "há voz agora"; decide esperar, adiantar, fechar, juntar ou ignorar.
   Sem navegador: o relógio vem de fora e testes/turno.mjs o adianta à mão. */
import { arrumar, canonico, depoisDe, fichas, juntar, mudouDeVerdade, oQueFalta, paraATela, parecenca, pareceResposta, primeiraParte, relacao, simples, corrigeAlgo, ehDitado, emenda, temVerbo } from './frase.js';

/* De onde vêm os tempos (ms de silêncio):
   - Em fala corrida, nos áudios de teste, o texto fica parado mais de 250 ms em 22% das vezes, 480 em 5% e 600 em 2%: por isso
     quem manda é o silêncio no microfone, e o texto parado só confirma. Sem microfone próprio, soma-se SEM_OUVIDO.
   - Pausas dentro da frase: em geral de 200 a 1000 ms, e perto de 1500 quando a pessoa pensa (Campione e Véronis, 2002).
   - Serviços de voz usam de 0,3 a 0,5 s com a frase completa e de 2,5 a 3 s com ela incompleta (LiveKit). */
export const ESPERA = { frase: 200, andar: 300, parada: 500, completa: 350, quase: 700, provavel: 1200, verbo: 1800, ditado: 1500, obvio: 1800, solta: 2500 };
/* A IA é chamada antes: com a frase completa, 90 ms de silêncio; se costuma vir mais, 250; num ditado, 600. */
const ADIANTAR = { completa: 90, quase: 250, provavel: 250, ditado: 600 }, SEM_OUVIDO = 200, TETO_SEM_SILENCIO = 2500, TETO_FINAL = 1000, REVISAO = 2500, RELEITURA = 900, MAX_PREVIAS = 3; // o teto vale quando o microfone nunca silencia (barulho); se o reconhecedor já deu a frase por final, vale o menor
/* O fim da fala que já virou pedido: "desce um pouco" fechou, e "a tela" chega depois. Sozinho não é nada; colado no pedido seguinte ("a tela mais um pouco") ele o estraga. */
const RABO = /^(?:(?:a|o|da|na|de|nessa|essa|dessa|ate) )*(?:tela|pagina|ai|la|aqui|por favor|por gentileza|ne|viu|entao)(?: (?:(?:a|da|na|de|ate) )*(?:tela|pagina|ai|la|aqui|por favor|ne|viu|entao))*(?= |$)/, COLADO = 5000, COLADO_AO_DITADO = 1800, OUVIR = 1000; // o texto da primeira palavra chega até 1 s depois dela
/* "desce" fechou, e "um pouco", "muito" ou "tudo" chega depois. Só vale quando a fala anterior era de andar pela página, e acerta o quanto ela andou. */
const RABO_ANDANDO = /^(?:(?:so|mas|bem|mais) )*(?:(?:um |1 )?(?:pouco|pouquinho)|muito(?: mais)?|bastante|tudo)(?: (?:a |na |da )?(?:tela|pagina|ai|so))*(?= |$)/, ANDANDO = /\b(?:mais|mas|desce|sobe|rola|volta|baixo|cima)$/;
const SO_ANDA = /^(?:(?:e|ai|agora|pode|vai) )*(?:desce|sobe|descer|subir|rola)(?: (?:ai|a tela|a pagina))?$/;
const PARADA = /^(?:para|pare|parar|pode parar|para tudo|para ai|chega|espera|espera ai|cancela|cancelar|cancela isso|cancela tudo)$/;
const RESPOSTA = /^(?:sim|nao|nao nao|isso|isso mesmo|pode|pode sim|claro|ok|confirmo|confirma|deixa|deixa pra la|desfaz|desfazer|desfaz isso|desfaz tudo|desfaz ai)$/;

/** O texto da sessão, mesmo quando o Chrome troca a frase inteira por outra depois de uma pausa, e o que dele já virou pedido.
    reescreve(): o reconhecedor de agora corrige o que escreveu, e o que ele tira é palpite que caiu ("suzinho" antes de "suspende"): nada se guarda. É o TinyASR. */
export function criarTranscricao({ agora, escolher = (l) => l[0], reescreve = () => false }) {
  let relendo = false, base = 0, preso = [], visto = '', quando = 0, usadas = [], ultimo = 0, n = 0, todas = [];
  const custo = (a, b) => { let k = 0, soma = 0; for (const x of a) { let m = 0; for (let j = k; j < Math.min(b.length, k + 3); j++) { const p = b[j].c.startsWith(x.c) ? 1 : parecenca(x.c, b[j].c); if (p > m) { m = p; if (p > .7) k = j + 1; } } soma += 1 - m; } return soma / a.length; };
  return {
    receber(resultados) {
      n = resultados.length; const partes = []; let final = true;
      for (let i = base; i < n; i++) { partes.push(escolher([...resultados[i]].map((a) => a.transcript)).trim()); final &&= resultados[i].isFinal; }
      let t = partes.filter(Boolean).join(' '); const a = fichas(visto), b = fichas(t);
      const parou = agora() - quando; // às vezes o reconhecedor troca tudo o que já tinha escrito pelo que vem depois, sem dar por final: guarda o que sumiu
      if (reescreve() && !b.length && usadas.length) return { resto: '', revisto: null, final: false }; // já virou pedido e sumiu do rascunho: se voltar no fechamento, não é outro pedido
      if (!reescreve() && a.length && (parou > 600 && (!b.length || custo(a, b) > .6) || parou > 150 && b.length && visto.length > 3 && custo(a, b) > .8)) preso.push(visto);
      else if (/^n[ãa]?o,? /i.test(visto) && b.length && b.length === a.length - 1 && a[1].c === b[0].c) t = `${/^\S+,/.test(visto) ? 'não,' : 'não'} ${t}`; // a versão final às vezes perde o "não" do começo
      if (canonico(t) !== canonico(visto)) quando = agora(); visto = t; todas = fichas([...preso, visto].join(' '));
      /* Ouvindo de novo: até passar do que já virou pedido, não há novidade nem correção. */
      if (relendo) { if (todas.length <= usadas.length && !(final && todas.length === usadas.length)) return { resto: '', revisto: null, final: false }; relendo = todas.length <= usadas.length + 1; const k = depoisDe(usadas, todas); if (relendo || k < todas.length) { const r = todas.slice(k); if (final && !r.length) { base = n; preso = []; visto = ''; usadas = []; ultimo = 0; todas = []; relendo = false; } return { resto: r.map((x) => x.t).join(' '), revisto: null, final }; } }
      const k = depoisDe(usadas, todas), resto = todas.slice(k); let revisto = null;
      if (usadas.length) { const de = depoisDe(usadas.slice(0, ultimo), todas.slice(0, k)), novo = todas.slice(de, k); if (mudouDeVerdade(usadas.slice(ultimo), novo)) revisto = novo.map((x) => x.t).join(' '); usadas = [...todas.slice(0, k)]; ultimo = de; }
      if (final && !resto.length) { base = n; preso = []; visto = ''; usadas = []; ultimo = 0; todas = []; }
      return { resto: resto.map((x) => x.t).join(' '), revisto, final };
    },
    /** As próximas `q` palavras viraram pedido. */
    usar(q = Infinity) { const k = depoisDe(usadas, todas), l = todas.slice(k, k + q); usadas = todas.slice(0, k + l.length); ultimo = k; return l.map((x) => x.t).join(' '); },
    vazia: () => !todas.length,
    /** A escuta vai ouvir esta fala de novo, desde o começo: esquece o texto e guarda só o que já virou pedido. */
    repetir() { base = n = 0; preso = []; visto = ''; todas = [...usadas]; relendo = usadas.length > 0; },
    /** O navegador vai abrir outra escuta: o que sobrou sem virar pedido continua valendo. */
    reabrir() { relendo = false; const r = todas.slice(depoisDe(usadas, todas)).map((x) => x.t).join(' '); base = n = 0; preso = r ? [r] : []; visto = ''; usadas = []; ultimo = 0; todas = fichas(r); }
  };
}

/** saidas: pedir(texto, { continua }) → item, prever(texto, continua), apontar(plano), esquecer(), segurar(), soltar(), parar(), ignorar(texto), sobrou(texto).
    manda(texto): a ordem vem depois do item ("a etapa X você pode apagar"). cancela(texto): "cancela isso", sem nada em andamento.
    lembra(texto): a fala se completa com o que veio antes, e não é o fim da anterior. dirigida(texto): ninguém entendeu, mas parece ser com ele.
    olhar: inteira(texto) → a frase que ficou no ar emendada com este texto, ou null. entende(texto, continua) → { plano, completo } ou null (é o planejarAgora do maestro: não muda nada na tela), responde(texto), conferindo(), ocupado(), pendente(), tela() → { itens, gente }. */
export function criarTurno({ agora = () => performance.now(), depois = (f, ms) => setTimeout(f, ms), tirar = (id) => clearTimeout(id), transcricao, corrigir = (t) => t, saidas, olhar, atraso = () => 150 }) {
  let final = false, resto = '', tTexto = 0, tInicio = 0, voz = null, tFim = 0, relogio = 0, parteVista = '', previa = '', previas = 0, seguro = false, ultimo = null, tFeito = -1e9, tFala = '', tComando = agora(), tPedido = -1e9, tVoz = 0, tSom = 0, tComeco = 0; // tComeco: quando a pessoa começou a dizer isto, para não valer como resposta à pergunta que apareceu depois
  const limpo = (t) => corrigir(arrumar(t).replace(/,$/, '')).replace(/^(?:e|aí|então|depois)\s+(?=\p{L}+)/iu, (m, i, s) => relacao(s, ultimo?.texto, 0) === 'novo' ? '' : m);
  const esquecer = () => { if (previa) saidas.esquecer(); previa = ''; };
  const soltar = () => { if (seguro) { seguro = false; saidas.soltar(); } };

  function montar(t) {
    if (olhar.pendente() || !ultimo || olhar.dita?.(t)) return { tipo: 'novo', texto: t }; if (tInicio - ultimo.fim < COLADO_AO_DITADO && olhar.ditava?.(ultimo.texto) && !temVerbo(t) && !resposta(t) && !plano(t) && !PARADA.test(simples(t))) return { tipo: 'continua', texto: juntar(ultimo.texto, t, 'continua'), continua: ultimo }; /* quem dita para no meio */ if (/prioridade/i.test(ultimo.texto)) t = t.replace(/\bbaixar$/i, 'baixa'); /* "não, baixa" chega como "não, baixar"; longe da prioridade, baixar é baixar */ if (ehDitado(ultimo.texto) && !['obvio', 'solta'].includes(oQueFalta(ultimo.texto)) && plano(t)) return { tipo: 'novo', texto: t }; /* "prioridade alta", depois de ditar: não é o resto do texto */ const passou = tInicio - ultimo.fim, r = olhar.lembra?.(t) && !['obvio', 'solta'].includes(oQueFalta(ultimo.texto)) ? 'memoria' : relacao(t, ultimo.texto, passou, olhar.tela().gente); if (r === 'memoria') return { tipo: 'novo', texto: t }; const tipo = r === 'novo' && passou < 700 && t.split(' ').length <= 4 && !RESPOSTA.test(simples(t)) && !PARADA.test(simples(t)) && !temVerbo(t) && !plano(t) ? 'continua' : r; // colado no anterior, sem verbo: é o fim dele
    return tipo === 'novo' ? { tipo, texto: t } : { tipo, texto: juntar(ultimo.texto, t, tipo, olhar.tela().gente), continua: ultimo };
  }
  function quantoEspera(t, m) {
    const s = simples(t); if (PARADA.test(s)) return 'parada'; if (s === 'nao' && !olhar.pendente()) return 'provavel'; /* "não... a Fernanda" */ if (resposta(t)) return 'frase'; const espera = m.tipo === 'novo' && plano(t)?.espera; if (espera) return oQueFalta(t) === 'solta' ? 'solta' : espera; if (plano(m.texto, m.continua?.item)?.completo && oQueFalta(t) !== 'solta') return SO_ANDA.test(s) ? 'andar' : 'frase'; // o quanto costuma vir colado: "desce… um pouco"
    const inteira = olhar.inteira?.(t); if (inteira) return oQueFalta(inteira) || 'quase'; // responde ao que ficou faltando: vale a espera da frase já emendada, e um nome costuma ter mais de uma palavra
    if (m.tipo === 'novo' && plano(t)?.soNome) return 'provavel'; // "homologação": a seta já vai até lá, e a ordem ainda pode vir
    if (m.tipo === 'novo' && !temVerbo(t) && !serve(t, m) && citaItem(s)) return 'obvio'; // "homologação...": o verbo se perdeu, ou ainda vem
    if (m.tipo === 'novo' && olhar.soVerbo?.(t)) return 'verbo'; // "abre a…": se o nome não veio logo, o reconhecedor o perdeu; pergunta
    return oQueFalta(t) === 'solta' ? 'solta' : oQueFalta(m.tipo === 'corrige' ? t : m.texto) || 'completa';
  }
  const citaItem = (s) => s.split(' ').length <= 4 && s.split(' ').some((x) => x.length > 3 && olhar.tela().itens.has(x));
  /** Quantas palavras do começo do texto novo são sobra do pedido anterior. */
  function sobraDoAnterior() {
    if (agora() - tFeito > COLADO || olhar.pendente()) return 0; const f = fichas(resto), l = f.map((x) => simples(x.t)), m = RABO.exec(l.join(' ')) || (ANDANDO.test(simples(tFala)) && RABO_ANDANDO.exec(l.join(' '))); if (!m || resposta(limpo(resto)) || plano(limpo(resto))) return 0; const k = m[0].split(' ').length; if (k >= l.length) return l.join(' ') === 'la' ? 0 : l.length; /* 'lá' pode ser o começo de 'lá em cima' */
    const depois_ = limpo(f.slice(k).map((x) => x.t).join(' ')); return serve(depois_, montar(depois_)) ? k : 0;
  }
  function avaliar() {
    tirar(relogio); if (!resto) return; const k = sobraDoAnterior(); if (k) { const l = fichas(resto); transcricao.usar(k); saidas.sobrou?.(l.slice(0, k).map((x) => x.t).join(' ')); resto = l.slice(k).map((x) => x.t).join(' '); if (!resto) return; }
    const t = limpo(resto), s = simples(t), parada = PARADA.test(s), eu = agora(); if (!s) return;
    /* "para" congela na hora o que está acontecendo; só vira parada se nada vier depois. "para... a homologação" solta e segue. */
    if (parada && !seguro) { seguro = true; saidas.segurar(); } else if (!parada) soltar();
    const m = montar(t), parte = olhar.dita?.(m.texto) ? null : primeiraParte(m.tipo === 'novo' ? resto : m.tipo === 'continua' ? m.texto : ''), cabeca = parte ? fichas(parte).length - (m.continua ? fichas(ultimo.texto).length : 0) : 0;
    if (cabeca > 0 && parte === parteVista) { fechar(cabeca); return; } parteVista = cabeca > 0 ? parte : ''; // o pedido já fechou e a pessoa emendou outro
    if (olhar.conferindo()) { relogio = depois(avaliar, 25); return; } // está ouvindo de novo um pedaço perdido: ainda não dá para fechar
    const tipo = quantoEspera(t, m), espera = ESPERA[tipo] + (voz === null ? SEM_OUVIDO : 0), silencio = voz === null ? eu - tTexto : voz ? 0 : eu - Math.max(tFim, tInicio), parado = eu - tTexto, folga = Math.min(espera, atraso());
    /* Ia ser ignorada, e o reconhecedor ainda vai reler a frase inteira ("suspendi" vira "suspende" 0,6 s depois da voz): ignorar não tem pressa. */
    if (olhar.reescreve?.() && !final && silencio < RELEITURA && parado < espera + RELEITURA && !(RESPOSTA.test(s) || parada || serve(t, m))) { relogio = depois(avaliar, 25); return; }
    /* Quem parou em "chamada" ainda vai dizer o nome: ter dado o texto por final não encurta essa espera. */
    if ((silencio >= espera && parado >= folga) || parado >= espera + (final && tipo !== 'solta' ? TETO_FINAL : TETO_SEM_SILENCIO)) return fechar();
    const c = canonico(m.texto); if (previa && previa !== c) esquecer();
    const cabe = !previa && previas < MAX_PREVIAS && ADIANTAR[tipo] && serve(t, m), jaPode = (voz === null ? parado >= 250 : !voz && silencio >= ADIANTAR[tipo] && parado >= Math.min(folga, tipo === 'completa' ? 60 : 150));
    /* Com frase pronta não há o que perguntar à IA: a seta já vai para o item, e a mudança espera a frase fechar. */
    if (cabe && jaPode) { const x = plano(m.texto, m.continua?.item); if (x) { saidas.apontar(x.plano); previa = c; } else if (saidas.prever(m.texto, m.continua?.item)) { previa = c; previas++; } }
    relogio = depois(avaliar, 25);
  }
  const serve = (t, m) => m.tipo !== 'novo' || !!olhar.inteira?.(t) || olhar.pendente() && pareceResposta(t, olhar.tela().gente) || paraATela(t, olhar.tela()) || resposta(t) || (corrigeAlgo(t) || emenda(t)) && agora() - tPedido < 20000 || !!olhar.manda?.(t) || !!plano(t);
  /* Sim, não, para, desfaz. "sim" solto, sem pergunta na tela, é conversa. */
  const resposta = (t) => { const s = simples(t); return olhar.responde(t) || PARADA.test(s) || RESPOSTA.test(s) && (olhar.pendente() || /^desfa/.test(s) || /^nao/.test(s) && agora() - tPedido < 8000); };
  /* A frase pronta é consultada várias vezes por segundo; o mesmo texto só é planejado uma vez. */
  const planos = new Map(), plano = (t, continua) => { const k = `${continua ? '+' : ''}${t}`; if (!planos.has(k)) planos.set(k, olhar.entende(t, continua) || null); return planos.get(k); };
  function fechar(quantas) {
    tirar(relogio); const t = limpo(quantas ? fichas(resto).slice(0, quantas).map((x) => x.t).join(' ') : resto), m = montar(t), s = simples(t); transcricao.usar(quantas); seguro = false; parteVista = ''; tVoz = 0; planos.clear(); const inicio = tComeco;
    const sobra = quantas ? fichas(resto).slice(quantas).map((x) => x.t).join(' ') : '', certa = resposta(t) || serve(t, m), incerta = !certa && !!olhar.dirigida?.(t), servia = certa || incerta, eraPergunta = olhar.pendente(), fimDaFala = voz === null ? tTexto : voz ? agora() : Math.max(tFim, tInicio); resto = sobra; if (sobra) { tInicio = tComeco = agora(); } previas = 0;
    if (!servia) { esquecer(); saidas.ignorar(t); return; }
    tComando = tPedido = tFeito = agora(); tFala = t; saidas.fechou?.({ texto: t, tipo: m.tipo, partiu: !!quantas, inteiro: m.texto, silencio: Math.round(agora() - fimDaFala) }); if (PARADA.test(s) && !olhar.pendente() && !olhar.cancela?.(t)) { esquecer(); ultimo = null; saidas.parar(); return; }
    previa = ''; const item = saidas.pedir(m.texto, { continua: m.continua?.item, inicio, ...(incerta && { incerta }) });
    ultimo = eraPergunta || resposta(t) || !item ? null : { texto: m.texto, antes: m.continua ? m.continua.texto : '', tipo: m.tipo, item, fim: fimDaFala, quando: agora() };
    if (sobra) avaliar();
  }
  return {
    texto({ resto: r, revisto, final: f }) { final = f;
      if (revisto && ultimo && agora() - ultimo.quando < REVISAO && !olhar.pendente()) { const t = limpo(revisto), novo = ultimo.antes ? juntar(ultimo.antes, t, ultimo.tipo, olhar.tela().gente) : t; const piorou = !!oQueFalta(novo) && !oQueFalta(ultimo.texto); /* a versão final às vezes come dígitos de um número que já estava inteiro */ if (!piorou && canonico(novo) !== canonico(ultimo.texto)) { saidas.fechou?.({ texto: t, tipo: 'revisto', inteiro: novo }); ultimo = { ...ultimo, texto: novo, item: saidas.pedir(novo, { continua: ultimo.item }), quando: agora() }; } }
      if (canonico(r) !== canonico(resto)) { if (!resto) { tInicio = voz === null || !tVoz ? agora() : tVoz; tComeco = Math.max(tSom, agora() - OUVIR); previas = 0; } tTexto = agora(); planos.clear(); } resto = r;
      if (!r) { esquecer(); soltar(); tirar(relogio); return; } avaliar();
    },
    voz(ha, quando = agora()) { voz = ha; if (ha) tSom = quando; if (!ha) tFim = quando; else if (!tVoz) tVoz = quando; // a primeira desde o último pedido
      if (resto) avaliar(); },
    /** Sem microfone próprio, vale só o texto. */
    semOuvido() { voz = null; },
    outroComando() { ultimo = null; tComando = agora(); },
    parado: () => !resto && !voz, semResto: () => !resto, desdeComando: () => agora() - tComando, zerar() { tirar(relogio); esquecer(); soltar(); resto = ''; ultimo = null; tComando = agora(); voz = null; tVoz = 0; }
  };
}
