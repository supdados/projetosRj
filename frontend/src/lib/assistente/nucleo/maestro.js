// @ts-nocheck
import { addEventListener, aoSair, clearTimeout, noAlvo, setTimeout } from '../ciclo';
import { enviar, motivoDe } from '../rede';
/* Do pedido à tela: manda à IA, executa cada função assim que ela fecha, e guarda o que foi feito para desfazer. */
import { avisar } from './base.js';
import { atual, espiar, etapasDe, gravando, idReal, porQueNaoVolta, tab, temVolta, voltar } from './loja.js';
import { gravou } from '../ponte/gravar';
import { finalizado, Recusa } from './regras.js';
import { ACOES, Duvida, ouvir } from './acoes.js';
import { abrirTarefas, campoDoMenu, elemento, marcarMexido, refDe, tarefasAbertas, ultimoMexido } from './tela.js';
import { acender, alvoAtual, confirmar, desmarcar, dormir, esconder, esperandoSim, levar, marcar, marcadas, Parado } from './cursor.js';
import { nomeDe, resumo } from './resumo.js';
import { chave, palavrasEmComum } from './procurar.js';
import * as P from './procurar.js';
import { AREAS, PESSOAS } from './dados.js';
import { deslocar, hoje } from './datas.js';
import * as barra from './barra.js';
import { pousar } from './repouso.js';
import { aviso, conferirValores, imediata, MAPA, proibidaNoFinalizado, simples } from './mapa.js';
import { ehCalar, ehComandoCurto, ehDesfazer, ehNao, ehParar, ehRefazer, ehSim, naHora, planejar, soRola } from './hora.js';
import { telaAgora } from './frases-tela.js';
import { acertarRolagem, lembrarLugar, temAberto, ultimaDirecao } from './andar.js';
import * as falta from './pendencias.js';
import * as rascunho from './rascunho.js';
import { escolherNoMenu, fecharLista, listaAberta, opcaoNoMenu } from './menu.js';
import { pelaOpcao } from './opcao-dita.js';
import { documentoDito, lerClique } from './clicar.js';
import { alvos, falaInteira, julgar, soOsDitos } from './lote.js';
import { marcasDe, MAXIMO, semRepetir, temConserto } from './retorno.js';
import { desfeito, observar } from './registro.js';
import { avesso, cadeia, devolver, portao, recolher, semAnterior, trocar } from './continuacao.js';
import { jaEsta, usarPrevia } from './antecipada.js';
import { ajuda, comApoio, ESCREVE, contaDe, ditoAgora, numerar, querDesfazer, dataTrocada, relatou, soVerbo, textoInventado, tom, vago } from './apoio.js';
import { ajustar } from './prazo.js';
import { ler, temAlgo } from './respostas.js';
import { perguntaDeAtraso, respostaDeAtraso } from './atraso.js';
import { docAberto, fecharDoc } from './documentos.js';
import { encolher } from './observacao.js';
import * as conversa from './conversa.js';
import { contaSolta, contas, dataDoAssunto, dataPerto, efeito, encerra, sentidoDito, suspeitas } from './leitura.js';
import { contrario, qualDelas, eraDaEtapa, eraParaManter, eraPrioridade, voltaComConta, genteErrada, naoEOriginal, opcaoErrada, ordemDeVolta, outroDado, pegouDemais, trocouDeItem } from './aponta.js';
import { responderConta, semBase } from './fatos.js';
import { depoisDoNao, emendar, naoSemSinal, pendurada, semPonta, temVerbo } from './frase.js';
import { serveDeNome } from './frases.js';
import { ehPergunta, hojeE, linha, pareceMudanca, provaveis, provaveisItens } from './contexto.js';
import * as lugar from './lugar.js';
import { naMao } from './ponteiro.js';
import * as sessao from './sessao.js';
import { contar } from './olheiro.js';
import { acertarVerbo, comItem, lerVerbo, outroVerbo, qualConcluir } from './verbo.js';
import { correcao, ehCancela, lerDireto, maisProvavel, naOrdem, sobreExcluir } from './direto.js';
import { porQueNaoEPedido, temCaraDePedido } from './pedido.js';
import { lugarDecide } from './onde.js';
import * as aberta from './pergunta.js';
import { deNovo, repeticao } from './repetir.js';
import { lerDitado, mandaEscrever, mandouPor, soFalaDeEscrever, ultimoDitado } from './ditado.js';
import { ehRespostaLivre, responderLivre } from './resposta-livre.js';
import { falaDoNome, lerRecem, trazDado } from './recem.js';
import { ouviCerto } from './ouvi-certo.js';
import { semInterno } from './para-pessoa.js';
import { estaExpandida } from './observacao.js';

conversa.ligarTela({ ...lugar, ultimoMexido, docAberto, tarefasAbertas, campoDoMenu });

const CORRIGE = /^(nao|espera|para|na verdade|quer dizer|errei|opa)\b/;
/* Para a voz: soltar logo. Sim e não só contam quando há algo esperando resposta. */
export const ehComando = (t) => ehComandoCurto(t) || ehCancela(t) || (temPergunta() && (ehSim(t) || ehNao(t)));

const pilha = [], voltas = [] /* desfeitos, para refazer */, fila = []; let agora = null, duvidas = [], limpar = 0;
export const medidas = [];
/* Depois de um tempo parado, o primeiro pedido à IBM demora: acorda o modelo quando a pessoa chega à barra. */
let acordado = 0;
export function acordar() { if (performance.now() - acordado < 240000 && acordado) return; acordado = performance.now(); enviar('/api/assistente/acordar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {}); }
let desfazendo = false;
export const ocupado = () => !!agora || fila.length > 0 || desfazendo;
export const temPergunta = () => duvidas.length > 0 || !!esperandoSim() || falta.haPendencia() || esperandoResto();
export const esperaSim = () => !!esperandoSim();
let calar = () => {}; export const aoCalar = (f) => { calar = f; };

/** Tudo o que a pessoa fala ou digita entra por aqui. O que é certo age na hora; o resto vai para a IA.
    continua: o pedido que este completa ou corrige; o texto já vem inteiro e toma o lugar dele. Devolve o item da fila, quando há.
    incerta: por voz, pode ser só comentário; só vira mudança se tiver cara de pedido. */
export function pedir(texto, { continua, incerta = false, origem = 'texto', inicio } = {}) {
  if (!simples(texto.trim())) return; sessao.pedido({ texto, origem, continua: continua?.n, incerta, assunto: conversa.resumida() }); lugar.fechou(texto.trim(), continua); let item; try { item = decidir(texto, { continua, incerta, inicio }); } finally { lugar.acabou(); } sessao.respondeuNaHora(item); return item;
}
/* A ORDEM DAS DECISÕES. A fala só desce um degrau quando o de cima não é dela.
   1. Resposta à pergunta aberta: a frase que ficou no ar ("chamada…"), "não, pode fechar", o sim ou não, a escolha entre candidatos e o que falta na etapa nova. Vem antes de tudo porque "ela começa", "a dois" e
      "fecha" sozinhas têm outro sentido. Fala que começou antes de a pergunta aparecer (cedo) não responde a ela. Parar e desfazer ficam no meio: valem sempre, menos quando a palavra já respondeu ao balão.
   2. "De novo", e o que se responde sem mudar nada: conta, atraso, o campo que não pode ficar vazio.
   3. Verbo conforme a tela (verbo.js, dentro de pronta): antes da frase pronta, que só conhece um sentido de "fecha", "abre" e "baixa".
   4. Frase pronta. Depois dela, a frase incompleta: a tela pergunta o que falta em vez de mandar metade à IA. Só o nome ("etapa chamada…") passa na frente da frase pronta, que criaria sem ele.
   5. IA. O que ela responde passa, em rodar(), por: item de nome parecido, verbo conforme a tela, resposta lida como mudança em outro item, valores, item e dado conferidos com a fala.
   6. Fazer, sem confirmar. Só excluir espera um sim (acoes.js). O que não é pedido (pedido.js) não muda nada; entre leituras diferentes, vale a mais provável. */
function decidir(texto, { continua, incerta, inicio }) {
  if (continua) recolher(continua, { fila, agora });
  let t = texto.trim(), s = simples(t); const t0 = performance.now(); if (!s) return;
  const balao = esperandoSim(), cedo = temPergunta() && aberta.antesDela(inicio, balao), parte = meia; veioAntes = cedo;
  if (parte && (ehNao(t) || !cedo && soFecha(t) && !temAberto())) { if (cedo) return void sessao.decidiu({ quem: 'dito antes da pergunta' }); meia = null; sessao.decidiu({ quem: 'resposta à pergunta', porque: 'Desistiu da frase que ficou no ar' }); return deixarParte(t, parte); }
  const emenda = emendada(t); meia = null; deixada = emenda ? null : parte; if (emenda) { t = emenda; s = simples(t); continua ??= parte.continua; lugar.fechou(t, parte); sessao.anotar('emendou', { texto: t }); }
  if (cedo && soFecha(depoisDoNao(t))) { t = depoisDoNao(t); s = simples(t); } // o "não" era de antes: não responde a esta pergunta
  if (!cedo && (soFecha(depoisDoNao(t)) || (balao || duvidas.length) && soFecha(naoSemSinal(t)))) return naoEFecha(t, t0); // com uma pergunta de sim ou não na tela, o "não" é dela, com ou sem vírgula
  if (!cedo && podeSerFechar(t)) return naoEFecha(t, t0); // "não pode fechar isso": fechar não muda dado nenhum, e é o que mais se quer dizer
  if (balao && !cedo) { const denovo_ = !continua && !ehNao(t) && sobreExcluir(t, balao.texto); if (denovo_) { sessao.decidiu({ quem: 'resposta à pergunta', porque: denovo_ === 'sim' ? 'Repetiu a ordem de excluir: é o sim' : 'Só repetiu o item: a pergunta continua' }); return denovo_ === 'sim' ? balao.responder(true) : undefined; } if (ehNao(t)) { sessao.decidiu({ quem: 'resposta à pergunta', porque: 'Não ao que ia ser feito' }); return balao.responder(false); } if (ehSim(t) && !outroVerbo(t, balao.texto)) { sessao.decidiu({ quem: 'resposta à pergunta', porque: 'Sim ao que ia ser feito' }); return balao.responder(true); } if (soFecha(t) && !ATRAS.test(s)) { sessao.decidiu({ quem: 'resposta à pergunta', porque: '“Fecha”, com o balão na frente, é não' }); return balao.responder(false); } }
  if (ehCancela(t) && !balao && !agora && !desfazendo && !temPergunta()) return cancelarUltima(t, t0);
  if (ehCalar(t)) { sessao.decidiu({ quem: 'comando', porque: 'Para de ouvir' }); return calar(); } if (ehParar(t)) { sessao.decidiu({ quem: 'comando', porque: 'Para tudo' }); return void parar(); }
  if (ehDesfazer(t)) { sessao.decidiu({ quem: 'comando', porque: 'Desfaz a última mudança' }); if (agora) parar(); return void desfazer(); } if (ehRefazer(t)) { sessao.decidiu({ quem: 'comando', porque: 'Refaz o que foi desfeito' }); return void refazer(); }
  if (cedo && (ehSim(t) || ehNao(t) || duvidas.length && escolhida(s, duvidas[0].opcoes))) return void sessao.decidiu({ quem: 'dito antes da pergunta' }); // a pergunta continua na tela, à espera
  if (!cedo && (balao || duvidas.length) && /^(?:e )?(?:ess[ae]|isso) mesm[ao]$/.test(s)) { sessao.decidiu({ quem: 'resposta à pergunta', porque: '“Essa mesma”: a oferecida ou a do ponteiro' }); return essaMesma(balao); }
  /* Pela ação, e não pelo clique: assim a escolha entra na conversa e o Desfazer a alcança. */
  const noMenu = (nomes) => escolhida(s, nomes.map((nome, i) => ({ nome, i })))?.i ?? -1, pela = pelaOpcao(campoDoMenu(), opcaoNoMenu(noMenu)); if (pela) { fecharLista(); sessao.decidiu({ quem: 'resposta à pergunta', porque: 'Escolheu no menu aberto' }); fila.push({ texto: t, chamada: pela, t0 }); if (!agora) seguir(); return; }
  if (escolherNoMenu(noMenu)) return void sessao.decidiu({ quem: 'resposta à pergunta', porque: 'Escolheu no menu aberto' });
  if (duvidas.length) { const d = duvidas[0], v = d.livre ? null : d.opcoes.length === 1 && ehSim(t) ? d.opcoes[0] : escolhida(s, d.opcoes); if (v) { sessao.decidiu({ quem: 'resposta à pergunta', porque: 'Escolheu uma das opções' }); if (balao) balao.responder(false); return responderDuvida(v); } if (ehNao(t)) sessao.decidiu({ quem: 'resposta à pergunta', porque: 'Não às opções' }); if (ehNao(t)) return largarDuvida(t); if (!cedo && soFecha(t) && !temAberto()) { sessao.decidiu({ quem: 'resposta à pergunta', porque: '“Fecha” responde à pergunta' }); return dispensar(t); } if (d.opcoes.length > 1 && aberta.qualNumero(s, d.opcoes.length) === -1) { sessao.decidiu({ quem: 'resposta à pergunta', porque: 'O número passa do fim da lista' }); return void mostrarDuvida([`São só ${d.opcoes.length} opções.`]); } }
  if (falta.haPendencia() && ehNao(t)) sessao.decidiu({ quem: 'resposta à pergunta', porque: falta.soCampo() ? 'Não a esse dado: volta a pergunta inteira' : 'Não: a etapa nova sai' });
  if (falta.haPendencia() && ehNao(t)) return falta.soCampo() ? voltarAoRascunho(t) : cancelarRascunho(t);
  if (falta.haPendencia() && !balao && !agora && !cedo && (soFecha(t) || soFecha(naoSemSinal(t))) && !temAberto()) { sessao.decidiu({ quem: 'resposta à pergunta', porque: '“Fecha” não apaga o rascunho, e nada está aberto' }); conversa.anotar(t, { extra: ` perguntou "${falta.pergunta()}"`, abriu: aberta.viva() }); return mostrarFalta(['Nada aberto para fechar.']); } // o rascunho só sai com "não" ou "cancela": já tem dado dentro
  if (!balao && !agora && !duvidas.length && !conversando(ehNao(t) || !/se quiser|posso/i.test(conversa.ultima()?.extra || '')) && (ehNao(t) || /^(sim|ok|isso|confirma|claro|beleza)( |$)/.test(s) && ehSim(t) && !peloVerbo(t))) { conversa.anotar(t); sessao.decidiu({ quem: 'resposta pronta', porque: 'Nada esperava resposta' }); return barra.painel({ texto: ehNao(t) ? pilha.length ? 'Para voltar a última mudança, diga “desfaz”.' : 'Certo.' : 'Não há nada esperando resposta.' }); }
  if (!balao && !agora && !duvidas.length && falta.haPendencia()) {
    if (!cedo && !ditado_(t) && responderLivre(t, outraOrdem)) { sessao.decidiu({ quem: 'resposta à pergunta', porque: 'A pergunta esperava um texto' }); return completou(t, t0); }
    const i = !cedo && naFalta.nomes.length ? aberta.qualNumero(s, naFalta.nomes.length) : null; if (i >= 0 && i !== null && !/\b(?:segunda|terca|quarta|quinta|sexta)\b/.test(s)) { sessao.decidiu({ quem: 'resposta à pergunta', porque: 'Escolheu um dos nomes' }); return naFalta.escolher(i); } // "segunda" pode ser o dia
    if (aberta.lerComoResposta(t)) { sessao.decidiu({ quem: 'resposta à pergunta', porque: 'Diz o que faltava' }); return completou(t, t0); }
  }
  const denovo = !balao && !duvidas.length && !agora && !aberta.viva() && repeticao(t, conversa.ultima()); if (denovo) return dizer(t, { ...denovo, quem: 'de novo' }, t0);
  if (!duvidas.length && !falta.pendentes().some((x) => x.funcao !== 'projeto_definir_links')) { const ordem = balao ? agora?.fazendo : ordemAnterior(), troca = ordem && correcao(t, ordem, balao ? { foco: citados(ordem.args).map(String).filter((x) => /^[et]\d+$/.test(x)) } : quemSeFala()); if (troca) { balao?.responder(false); sessao.decidiu({ quem: 'frase pronta', frases: ['troca do item'], porque: 'Corrigiu o item da ordem anterior' }); return troca.dizer ? dizer(t, troca, t0) : enfileirar({ texto: t, fala: t, lote: [troca], volta: ordem.h?.mudancas?.length ? ordem.h : null, t0 }); } }
  if (!balao) { const sei = semAnterior(continua, () => semIA(t)); if (sei.dizer) return dizer(t, sei, t0); if (naOrdem(t) !== t) contar('nota', { q: 'acertou', texto: 'A ordem veio no fim da frase' }); t = sei.texto; }
  const solta = !balao && !agora && !duvidas.length && !falta.haPendencia() && contaSolta(t, conversa.ultima()); if (solta) { sessao.decidiu({ quem: 'conta da tela' }); return enfileirar({ texto: t, fala: t, continua, lote: solta, conta: true, t0 }); } // "duas", logo depois de "mais uma semana"
  const local = semAnterior(continua, () => pronta(t, !!continua)), resta = pendurada(t);
  if (resta && (!local || resta.falta === 'nome') && !(balao && aberta.viva()) /* espera a vez, e responde à etapa nova que estava aberta antes do balão */) { if (!cedo) balao?.responder(false); return perguntarResto(t, resta, continua, t0); }
  if (local) { sessao.decidiu({ quem: 'frase pronta', frases: local.map((x) => x.linha || x.acao.id), ...('completo' in local[0] && { porque: 'Verbo conforme a tela' }) }); if (!/^tela_(fechar|rolar)$/.test(local[0].acao.funcao)) fecharLista(); if (local.every((x) => x.acao.funcao && imediata(x.funcao || x.acao.funcao))) { meia = deixada; return ja(local, t, t0); }; if (balao && !cedo) balao.responder(false);
    if (local[0].funcao === 'completar' && !agora && falta.aplicar(local[0].args)) return completou(t, t0);
    return enfileirar({ texto: t, fala: t, continua, lote: local.map((x) => ({ nome: x.funcao || x.acao.funcao || 'tela_acionar', args: x.acao.acionar ? { botao: x.acao.acionar } : x.args, ...(x.conferido && { conferido: true }) })), t0 }); }
  if (balao) { if (!cedo) balao.responder(false); } else if (agora && CORRIGE.test(s)) parar(true);
  if (falta.haPendencia() && !agora && perguntouAgora() && falta.responderAqui(t)) { sessao.decidiu({ quem: 'resposta à pergunta', porque: 'Diz o que faltava' }); return completou(t, t0); }
  fecharLista(); return enfileirar({ texto: t, continua, t0, oferece: incerta });
}
/* ---- A frase que ficou no ar ---- */
/* "Adiciona uma nova etapa chamada…", e a pessoa parou. Não vai à IA pela metade: a tela pergunta só o que falta, e a fala seguinte entra no fim desta. */
let meia = null, deixada = null; // { texto, pergunta, falta, continua, ponto, em }; deixada: a que esta fala não respondeu, e que volta se ela só abriu ou andou
const ESPERA_RESTO = 90000, esperandoResto = () => !!meia && performance.now() - meia.em < ESPERA_RESTO;
function perguntarResto(t, { falta: qual, pergunta }, continua, t0) { fecharLista(); dizer(t, { dizer: pergunta, perguntou: true, abriu: aberta.viva(), quem: 'frase incompleta' }, t0); meia = { texto: t, pergunta, falta: qual, continua, ponto: lugar.daFala(), em: performance.now() }; }
/** Desistiu da frase. Se ainda há um rascunho na tela, a pergunta dele volta. */
function deixarParte(t, { falta: qual }) { conversa.anotar(t); if (falta.haPendencia()) return mostrarFalta(); barra.painel({ texto: qual === 'nome' ? 'Certo, não criei nada.' : 'Certo, não mudei nada.' }); }
/* Respostas que trazem outro dado da etapa, e não o nome dela. */
const PAPO = /\b(?:me|te|eu|voce|ontem|disse|falou|ligou)\b/, OUTRO_DADO = /^(?:e )?(?:(?:[ao] )?responsavel|(?:comec|inici|termin|acab)\w* |e d[ao] )/;
/** A frase que ficou no ar com esta fala no fim, ou null: não há frase no ar, ou esta fala é outra coisa (um pedido inteiro, uma pergunta, "não"). */
export function emendada(t) {
  if (!esperandoResto() || ehComandoCurto(t) || ehNao(t) || ehSim(t) || ehPergunta(t) || peloVerbo(t)) return null; t = depoisDoNao(t) || t; const s = simples(t), n = s.split(' ').length, data = meia.falta === 'data', l = n && naHora(t, { soltas: false, tela: telaDaqui() }); if (!s || n > 14 || (l && !(data && l.every((x) => x.funcao === 'completar')))) return null;
  if (meia.falta === 'nome') {
    if (OUTRO_DADO.test(s) || falaDeDado(t)) return `${semPonta(meia.texto)}, ${t}`; const nome = t.replace(falta.RODEIO, '').replace(/^chamad[ao]\s+/i, '').trim(); if (!nome) return null;
    return serveDeNome(nome) || naHora(emendar(meia.texto, nome), { soltas: false, tela: telaDaqui() }) || !PAPO.test(s) && !(temVerbo(nome) && !/^\S+r\b/.test(simples(nome))) ? emendar(meia.texto, nome) : null;
  }
  const mesmoVerbo = simples(meia.texto).split(' ').at(-1) === s.split(' ')[0]; return PAPO.test(s) || (temVerbo(t) && !mesmoVerbo) ? null : emendar(meia.texto, t); // com a etapa nova esperando resposta, "ela começa" nem chega aqui: é dela (pergunta.js)
}
/** "Com a Carla", "de 1 a 5 de março": respondeu outra coisa, e não o nome. */
const falaDeDado = (t) => { const r = ler(t); return temAlgo(r) && !r.sobra.length; };

/* ---- "Não, pode fechar isso" ---- */
const soFecha = (t) => { const l = t && naHora(t, { soltas: false }); return !!l && l.every((x) => x.acao.funcao === 'tela_fechar'); };
/** "Não pode fechar isso", "não fechar a aba": lê-se dos dois jeitos. "Não fecha isso" só nega. */
const podeSerFechar = (t) => { const r = naoSemSinal(t); return /^(?:pode |podia )?fechar\b/.test(r) && soFecha(r) && temAberto(); };
/* "Fecha o documento", com o balão na frente, diz o que fechar; "fecha" sozinho é o balão. */
const ATRAS = /\b(?:documento|arquivo|pdf|imagem|listas?|menu|observacao|processos|tarefas)\b/;
/** Duas coisas numa fala: o "não" responde ao que esperava resposta, e o resto fecha o que está aberto. */
function naoEFecha(t, t0) {
  const balao = esperandoSim(), havia = !!balao || duvidas.length > 0, resto = depoisDoNao(t) || naoSemSinal(t); if (!temAberto() && (havia || falta.haPendencia())) sessao.decidiu({ quem: 'resposta à pergunta', porque: '“Não” e “fecha” dizem o mesmo: desiste' }); if (balao) balao.responder(false); else agora?.freio?.abort(); if (duvidas.length) { duvidas = []; tirarPainel(); }
  if (!temAberto() && (havia || falta.haPendencia())) { if (falta.haPendencia()) return cancelarRascunho(t); return void conversa.anotar(t); }
  const verbo = peloVerbo(resto); sessao.decidiu({ quem: 'frase pronta', frases: ['não, fecha'], porque: 'O “não” é uma coisa, e fechar é outra' }); return ja(verbo && imediata(verbo.funcao) ? [verbo] : naHora(resto, { soltas: false }), t, t0);
}
/** "Cancela isso", e nada está em andamento: volta o que ele acabou de fazer, se acabou de mudar algo. */
function cancelarUltima(t, t0) {
  const h = conversa.ultima(); if (h?.mudancas?.length && !h.desfeito && pilha.at(-1) === h && performance.now() - h.em < 60000) { sessao.decidiu({ quem: 'comando', porque: '“Cancela”, logo depois de uma mudança: desfaz' }); return void desfazer(); }
  return dizer(t, { dizer: 'Não há nada para cancelar.' }, t0);
}
/** A ordem que a fala de agora pode estar corrigindo: a última feita, há pouco. */
function ordemAnterior() { const h = conversa.ultima(), x = h?.fim && !h.desfeito && performance.now() - h.em < 20000 && (h.chamadas || []).findLast((y) => ACOES[y.nome]); return x ? { ...x, h } : null; }
/** "Fecha", com uma escolha na tela e nada aberto: a pergunta sai, e o rascunho que estava aberto continua. */
function dispensar(t) { duvidas = []; tirarPainel(); conversa.anotar(t); if (falta.haPendencia()) mostrarFalta(); }
/** "Não" a uma escolha: a pergunta deixa de valer também na conversa, senão a fala seguinte passaria por resposta. */
function largarDuvida(t) { encerrarDuvida(); conversa.anotar(t); }
/** "Não" a "quando começa?": desistiu só desse dado. A pergunta inteira volta; outro "não" cancela. */
function voltarAoRascunho(t) { falta.perguntarSo(null); conversa.anotar(t, { extra: ` perguntou "${falta.pergunta()}"`, abriu: true }); mostrarFalta(); }
function cancelarRascunho(t) { const soLink = !!falta.linkQueEspera(); falta.esquecer(); rascunho.limpar(); tirarPainel(); conversa.anotar(t, { extra: 'cancelou o que estava aberto; nada foi criado' }); return barra.painel({ texto: soLink ? 'Certo, o link fica como está.' : 'Certo, não criei nada.' }); }
/* Concluir e excluir não têm meio-termo: um "não" colado na ordem nega. */
const CARA = (nome, args) => /_excluir$|^projeto_concluir$/.test(nome) || /^(?:etapa|tarefa)_atualizar$/.test(nome) && ['Concluída', 'Finalizada'].includes(args.status);

/* ---- Frase pronta: só quando se basta sozinha ---- */
let prontas = true; /** Só para os testes: desliga as frases prontas e manda tudo à IA. */ export const usarProntas = (sim) => { prontas = sim; };
/* "essa etapa" só vale para o que a mão apontou; sem conversa nenhuma, também para o último item mexido. */
/* A fala que pede a ação. Quem escolheu “Homologação: status Iniciada → Concluída” no balão já disse concluir. */
const ditaEm = (p) => p.chamada && /concluída|finalizada/i.test(p.texto) ? p.texto : p.fala || p.texto;
/* O verbo que muda de sentido com o que está aberto: lido antes de tudo, com ou sem conversa. */
export function peloVerbo(t) {
  if (!prontas) return null; const dita = ditado_(t); if (dita) return dita; const clique = !duvidas.length && !esperandoSim() && lerClique(t); if (clique) return clique; const o = naOrdem(t), quem = quemSeFala(), v = lerVerbo(o, { ...quem, livre: !temPergunta() && !conversando(true), emCurso: conversa.emCurso() }); if (v) return v;
  const espera = duvidas.length > 0 || !!esperandoSim() || esperandoResto() || falta.disputaAVez(), d = !duvidas.length && !esperandoSim() && lerRecem(o, { ...quem, livre: !espera }) || lerDireto(o, { ...quem, livre: !espera && (falta.haPendencia() || !conversando(true)), ultimoLink: [...conversa.recentes().slice(-4).flatMap((h) => h.chamadas || []).map((x) => ({ funcao: x.nome, args: x.args })), ...falta.pendentes()].findLast((x) => x.funcao === 'projeto_definir_links')?.args.nome });
  return d && !d.dizer && !imediata(d.funcao) && porQueNaoEPedido(t) ? null : d; // o endereço que falta num link não disputa a vez com um item
}
/* Ditar na observação aberta. Com uma pergunta ou um rascunho na tela, a fala é deles. */
const ditado_ = (t) => prontas && !duvidas.length && !esperandoSim() && !esperandoResto() && (!aberta.viva() || mandaEscrever(t)) ? lerDitado(t) : null;
/* Um pedido inteiro, e não o texto que a pergunta espera. */
const outraOrdem = (t) => { const o = naOrdem(t), quem = quemSeFala(), d = lerDireto(o, { ...quem, livre: true }), tela = telaDaqui(); return !!lerVerbo(o, { ...quem, livre: true }) || !!d && !d.soNome || !!naHora(t, { soltas: false, tela: tela && { ...tela, pendente: null } }); };
export const esperaTexto = (t) => !duvidas.length && !esperandoSim() && !agora && !ditado_(t) && ehRespostaLivre(t, outraOrdem);
/** Para a voz: conserta o que o reconhecedor costuma trocar, só onde o contexto não deixa dúvida. */
export const acertarOuvido = (t) => ouviCerto(t, { observacao: estaExpandida() || !!ultimoDitado(), tarefa: quemSeFala().foco.some((id) => id[0] === 't') });
/** Fala que se basta: ordem de ditar, conserto do ditado, "é o nome da tarefa", ou resposta a um menu aberto. Não é o fim da frase de antes. */
export const dita = (t) => listaAberta() || falaDoNome(t) || !!ditado_(t) || prontas && !temPergunta() && (soRola(t) || !!lerClique(t) || trazDado(t, quemSeFala()));
/** "Desce" já andou, e "um pouco" ou "muito" chegou depois: acerta o quanto. */
export function sobrouDaRolagem(t) { const s = simples(t), quanto = /\bpouc|pouquinh/.test(s) ? 'pouco' : /\btudo\b/.test(s) ? 'tudo' : /\b(?:muito|bastante)\b/.test(s) ? 'muito' : ''; if (quanto && /^andou/.test(conversa.ultima()?.feito?.[0] || '') && acertarRolagem(quanto)) contar('nota', { q: 'acertou', texto: 'O quanto chegou depois' }); }
const quemSeFala = () => ({ apontado: conversa.apontado(), foco: conversa.foco() });
const MEXE = (nome) => MUDA.test(nome) || /_excluir$|^projeto_criar$/.test(nome);
const telaDaqui = (parou = false) => prontas ? telaAgora(ocupado() && !parou ? [] : [conversa.apontado(), !conversa.emCurso() && ultimoMexido()]) : null;
function pronta(t, continua = false) {
  const verbo = peloVerbo(t); if (verbo && !verbo.dizer) return [verbo];
  if (/^(?:agora |e )?volta(?:r)?(?: so| mais)?(?: um)? (?:pouco|pouquinho|tiquinho|tantinho)$/.test(simples(t)) && /^andou/.test(conversa.ultima()?.feito[0] || '')) return [{ acao: MAPA.acoes.find((a) => a.id === (['baixo', 'fim'].includes(ultimaDirecao()) ? 'rolar.subir' : 'rolar.descer')), funcao: 'tela_rolar', args: { direcao: ['baixo', 'fim'].includes(ultimaDirecao()) ? 'cima' : 'baixo', quanto: 'pouco' } }]; // o contrário do último movimento
  const l = naHora(t, { soltas: !falta.haPendencia() && !duvidas.length, tela: telaDaqui(continua) }); if (l?.some((x) => MEXE(x.funcao || x.acao.funcao || '')) && porQueNaoEPedido(t)) return null; return l && seBasta(l.map((x) => ({ funcao: x.funcao || x.acao.funcao || 'tela_acionar', args: x.args || {} })), t) ? l : null; }
/* A pergunta do que falta foi a última coisa dita, e tudo o que falta é do mesmo pedido? */
const perguntouAgora = () => falta.mesmoPedido() && !!conversa.ultima()?.abriu;
/** Esta leitura vale sem a conversa? Na dúvida, não: a IA lê com ela. */
function seBasta(plano, t) {
  const antes = conversa.ultima(), f = plano.map((x) => x.funcao), ids = plano.flatMap((x) => ['etapa', 'etapas', 'tarefa', 'tarefas'].flatMap((k) => x.args[k] || [])), mao = conversa.apontado();
  if (plano.some((x) => x.args.direcao === 'repete') && conversa.emCurso() && !/^andou/.test(antes.feito[0] || '')) return false; // "mais um", depois de mudar um dado
  if (conversa.emCurso() && (/\b(?:tambem|idem)\b/.test(simples(t)) || /^e\b/i.test(t.trim()) && /\?\s*$/.test(t))) return false; // "a de baixo também", "e a área responsável?"
  if (f.includes('tela_rolar') && mao && /\b(?:ess[ae]|est[ae]|el[ae])\b/.test(simples(t))) return false; // "essa aqui baixa", apontando para uma tarefa: é a prioridade
  if (f.includes('tela_rolar') && simples(t).split(' ').length <= 3 && conversa.emCurso() && /\bprioridade\b/i.test(`${antes.pedido} ${antes.extra} ${antes.feito.join()}`)) return false; // "sobe", falando da prioridade
  if (f.every(imediata) && conversa.recentes().slice(-4).some((h) => h.mudancas?.some((m) => ['inicio', 'fim'].includes(m.campo))) && /\b(?:comeco|inicio|fim|final)\b/.test(simples(t)) && !/\b(?:pagina|tela|topo)\b/.test(simples(t))) return false; // "volta só o começo", depois de mexer nas datas
  if (f.every(imediata)) return !conversa.emCurso() || !f.some((x) => /^tela_(voltar|fechar)$/.test(x)) || !antes.mudancas.length && !/perguntou/.test(antes.extra) || (f[0] === 'tela_fechar' && !!docAberto());
  if (f[0] === 'completar') return falta.mesmoPedido(); if (!conversa.emCurso()) return true; if (conversa.desdiz(t)) return false;
  if (plano.some((x) => x.funcao === 'projeto_atualizar' && (x.args.prioridade || x.args.tipo_entrega)) && !/\bprojeto\b/.test(simples(t)) && conversa.foco().some((id) => id[0] === 't')) return false; // "prioridade alta", logo depois de falar de uma tarefa
  if (plano.some((x) => x.funcao === 'tarefa_criar' && !x.args.etapa)) return false; return !conversa.depende(t) || (!!mao && ids.length > 0 && ids.every((id) => id === mao));
}
/* ---- Para a voz ---- */
/** A fala não é o fim da anterior: aponta para a conversa ("a outra também"). */
export const lembraDisso = (t) => prontas && conversa.emCurso() && !falta.haPendencia() && conversa.depende(t) && !conversa.desdiz(t);
/** "A etapa X você pode apagar": a ordem vem no fim. */
export const mandaNoFim = (t) => naOrdem(t) !== t;
/** "Cancela isso", e nada está em andamento: é sobre a última mudança. */
export const cancelaAgora = (t) => ehCancela(t) && !ocupado() && !temPergunta();
/** Só o verbo chegou ("abre a"). */
export const soVerboAgora = (t) => !falta.haPendencia() && soVerbo(t);
/** Ninguém entendeu, mas acabaram de conversar e a fala se apoia nisso: a IA decide, e uma mudança espera o sim. */
export const dirigida = (t) => { const h = conversa.ultima(), n = simples(t).split(' ').length; return !!h && performance.now() - h.em < 20000 && n <= 14 && (n <= 4 || conversa.depende(t)); };
/** A fala ia ser ignorada: se era um pedaço de pedido (só o verbo), diz o que faltou. Devolve se disse. */
export function faltouOuvir(t) {
  const resta = !ocupado() && conversa.emCurso() && simples(t).split(' ').length <= 4 && pendurada(t); if (resta) { sessao.pedido({ texto: t, origem: 'voz', incerta: true, assunto: conversa.resumida() }); if (aberta.lerComoResposta(t)) { sessao.decidiu({ quem: 'resposta à pergunta', porque: 'Diz o que faltava' }); completou(t, performance.now()); } else perguntarResto(t, resta, null, performance.now()); return true; } // "ela começa…", falando com ele há pouco
  if (ocupado() || duvidas.length || esperandoSim() || falta.haPendencia() || !soVerbo(t)) return false;
  sessao.pedido({ texto: t, origem: 'voz', incerta: true, assunto: conversa.resumida() }); dizer(t, { dizer: 'Não ouvi o resto. Em qual item?', perguntou: true }, performance.now()); return true;
}
function essaMesma(balao) { if (balao) return balao.responder(true); const d = duvidas[0], m = conversa.apontado(), v = d.opcoes.length === 1 ? d.opcoes[0] : d.opcoes.find((o) => o.ref && o.ref === m); return v ? responderDuvida(v) : mostrarDuvida(); }
/* O que o código sabe sem a IA e sem a conversa: "1.4" é uma etapa, 31 de abril não existe, atraso é conta, e "apaga", sem nada em jogo, não diz o quê. */
function semIA(t) {
  const ditada = ditado_(t); if (ditada) return ditada.dizer ? ditada : { texto: t }; // o que se dita não se lê como pedido
  const n = numerar(naOrdem(t)); if (n.nao) return { dizer: n.nao }; const oi = ajuda(t); if (oi) return { dizer: oi }; if (conversa.emCurso() && !temPergunta() && !conversando(true) && encerra(t)) return { dizer: 'Certo.' }; if (perguntaDeAtraso(t)) { const { texto, itens } = respostaDeAtraso(t); return { dizer: texto, itens }; } const conta = responderConta(t); if (conta) return { dizer: conta.texto, itens: conta.itens };
  const verbo = peloVerbo(t); if (verbo?.dizer) return verbo; const v = !verbo && !temPergunta() && !conversa.foco().length && !conversando() && !/observ/.test(conversa.ultima()?.feito.join() || '') && !naHora(t) && vago(t); return v ? { dizer: `${v.verbo} o quê?`, perguntou: true } : { texto: n.texto };
}
/** Responde sem a IA e sem mudar nada. */
function dizer(t, { dizer: texto, itens = [], perguntou = false, abriu = false, quem = 'resposta pronta' }, t0) {
  duvidas = []; tirarPainel(); const refs = itens.filter(elemento), ms = performance.now() - t0, h = conversa.anotar(t, { itens: refs, extra: ` ${perguntou ? 'perguntou' : 'respondeu'} "${texto}"`, abriu }); medidas.push({ pedido: t, primeira: ms, total: ms, feito: [], extra: h.extra, local: true });
  observar({ pedido: t, quem: 'frase pronta', resultado: perguntou ? 'perguntou' : 'feito', primeira: ms, total: ms }); sessao.decidiu({ quem }); sessao.terminou({ resultado: perguntou ? 'perguntou' : 'feito', extra: h.extra, primeira: ms, total: ms });
  barra.painel({ texto, pergunta: perguntou, perto: refs.length ? refs : undefined, some: !perguntou }); if (refs.length) { lugar.agiu(refs[0], h.em); marcar(refs); levar(elemento(refs[0])).catch(() => {}); }
}
/** Para a voz, com a fala em andamento: { plano, completo } ou null. Não muda nada. continua: olha a tela como era antes do pedido que este completa. */
export const planejarAgora = (t, continua) => semAnterior(continua, () => { t = emendada(t) || t; if (esperaTexto(t)) return { plano: [{ funcao: 'completar', args: {} }], completo: false, espera: 'quase' }; if (duvidas.length && !duvidas[0].livre && escolhida(simples(t), duvidas[0].opcoes)) return { plano: [{ funcao: 'completar', args: {} }], completo: false }; if (!duvidas.length && !esperandoSim() && !agora && falta.haPendencia() && perguntouAgora() && falta.cabeAqui(t)) return { plano: [{ funcao: 'completar', args: {} }], completo: false }; const solta = soFecha(depoisDoNao(t)); if (solta || podeSerFechar(t)) return { plano: [{ funcao: 'tela_fechar', args: {} }], completo: solta }; const troca = !duvidas.length && !falta.haPendencia() && correcao(t, ordemAnterior(), quemSeFala()); if (troca) return { plano: troca.dizer ? [{ funcao: 'tela_mostrar', args: { alvo: troca.itens[0] } }] : [{ funcao: troca.nome, args: troca.args }], completo: false }; t = ditado_(t) ? t : numerar(naOrdem(t)).texto || t; const verbo = peloVerbo(t); if (verbo?.dizer) return verbo.itens?.length ? { plano: [{ funcao: 'tela_mostrar', args: { alvo: verbo.itens[0] } }], completo: false } : null; if (verbo) return { plano: [{ funcao: verbo.funcao, args: verbo.args }], completo: verbo.completo, soNome: verbo.soNome, espera: verbo.espera }; const r = planejar(t, telaDaqui(!!continua)); return r && seBasta(r.plano, t) && !(r.plano.some((x) => MEXE(x.funcao)) && porQueNaoEPedido(t)) ? r : null; });
/* Os itens que a frase pronta leu na fala, um a um. "todas" e "as do Bruno" não entram: quem julga é lote.js. */
const citados = (a) => ['etapa', 'tarefa', 'etapas', 'tarefas'].flatMap((k) => a[k] || []);
/* "sim" e "não" podem responder a algo que a IA acabou de dizer. */
const conversando = (soPergunta = false) => falta.haPendencia() || (soPergunta ? /^(?!.*disse não).*(?:perguntou|respondeu "[^"]*\?")/s : /perguntou|respondeu/).test(conversa.ultima()?.extra || '');
/* veioAntes: esta fala começou antes de a pergunta aparecer; ela é atendida, e a pergunta continua valendo. */
let veioAntes = false;
function enfileirar(p) { p.n ??= sessao.atual(); p.cedo = veioAntes; p.meia = deixada; p.ponto ??= lugar.daFala(); if (!esperandoSim()) { p.espera = duvidas; p.comNomes = naFalta.nomes.length > 0; duvidas = []; tirarPainel(); } fila.push(p); mostrarEstado(); if (!agora && !desfazendo) seguir(); return p; }
/* Andar pela página não espera a fila nem atrapalha o que a IA está fazendo. */
function ja(l, t, t0) {
  const livre = !duvidas.length && !falta.haPendencia() && !esperandoSim() && !meia; let recusou = false; if (livre) tirarPainel();
  try { for (const x of l) { ACOES[x.acao.funcao].fazer(x.args, null); } lembrarAndar(t, l); } catch (e) { lembrarAndar(t, []); if (!(e instanceof Recusa)) throw e; recusou = true; if (livre) barra.painel({ texto: e.message }); else avisar(e.message); /* há uma pergunta aberta: o aviso não toma o lugar dela */ }
  sessao.terminou({ feito: l.map((x) => x.acao.nome), chamadas: l.map((x) => ({ nome: x.acao.funcao, args: x.args, ok: !recusou })), resultado: recusou ? 'recusado' : 'feito', primeira: performance.now() - t0, total: performance.now() - t0 });
  observar({ pedido: t, quem: 'frase pronta', chamadas: l.map((x) => ({ nome: x.acao.id })), resultado: recusou ? 'recusado' : 'feito', primeira: performance.now() - t0, total: performance.now() - t0 });
  medidas.push({ pedido: t, primeira: performance.now() - t0, total: performance.now() - t0, feito: l.map((x) => x.acao.id), extra: '', local: true });
}
/* Andar também é conversa: "adia ela" depois de "mostra a homologação". */
const ANDOU = { tela_rolar: 'andou pela página', tela_voltar: 'voltou ao lugar de antes na página', tela_fechar: 'fechou o que estava aberto', tela_mostrar: 'mostrou' };
function lembrarAndar(t, l) {
  const ids = l.map((x) => x.acao.funcao === 'tela_mostrar' && String(x.args.alvo || '')).filter(Boolean), itens = ids.filter((id) => /^[etd]\d+$/.test(id) && elemento(id)); conversa.anotar(t, { itens, chamadas: l.map((x) => ({ nome: x.acao.funcao, args: x.args })), feito: !l.length ? ['andou pela página e já estava no fim'] : l.map((x) => `${ANDOU[x.acao.funcao] || x.acao.nome}${x.acao.funcao === 'tela_mostrar' ? ` ${nomeDe(x.args.alvo)}` : ''}`) });
  if (!l.length) return; if (itens.length) { lugar.agiu(itens.at(-1), conversa.ultima().em); return pousar(elemento(itens.at(-1))); } const parte = ids.length && ids.at(-1) !== 'cabecalho' && MAPA.partes[ids.at(-1)]; if (parte) pousar(document.querySelector(parte.seletor));
}
/* O pedido que ia tomar o lugar de outro parou numa pergunta: a troca só acontece quando a resposta chegar. */
let trocaDepois = null;
/* A resposta entrou nos itens: faz os que ficaram prontos, ou pergunta o que ainda falta. */
function completou(t, t0) {
  const l = falta.prontos(); if (l.length) { tirarPainel(); fila.push({ n: sessao.atual(), texto: t, lote: l.map((x) => ({ nome: x.funcao, args: x.args, conferido: true })), continua: trocaDepois, ponto: lugar.daFala(), t0 }); trocaDepois = null; mostrarEstado(); if (!agora && !desfazendo) seguir(); return; }
  const extra = ` perguntou "${falta.pergunta()}"`; sessao.terminou({ resultado: 'perguntou', extra, primeira: performance.now() - t0, total: performance.now() - t0 }); medidas.push({ pedido: t, primeira: performance.now() - t0, total: performance.now() - t0, feito: [], extra, local: true }); conversa.anotar(t, { extra, abriu: true }); mostrarFalta();
}
function escolhida(s, opcoes) {
  const n = aberta.qualNumero(s, opcoes.length); if (n !== null) return opcoes[n]; s = s.replace(/^(?:(?:e|foi|quero|bota|coloca|escolhe|marca|poe) )+/, '');
  const q = chave(s).split(' ').filter((x) => !['a', 'o', 'e', 'da', 'do', 'de', 'com', 'os', 'as', 'dos', 'das', 'na', 'no', 'nas', 'nos', 'etapa', 'tarefa', 'documento'].includes(x)); if (!q.length || q.length > 4) return null;
  const l = opcoes.filter((o) => { const p = chave(o.nome).split(' '); return q.every((w) => p.includes(w)); }); return l.length === 1 ? l[0] : null;
}
/* Esperou a vez numa confirmação, e responde à pergunta que estava aberta antes dela. */
function respondeuAntes(p) { if (p.lote || p.chamada || p.escolheu || p.continua || !aberta.lerComoResposta(p.texto || '')) return false; agora = null; sessao.usar(p.n, p); sessao.decidiu({ quem: 'resposta à pergunta', porque: 'Esperou a vez e diz o que faltava' }); completou(p.texto, p.t0); return true; }
async function seguir() {
  while ((agora = fila.shift())) { if (respondeuAntes(agora)) { if (agora) return; continue; } clearTimeout(limpar); sessao.usar(agora.n, agora); try { await rodar(agora); } finally { agora = null; lugar.daVez(null); } }
  mostrarEstado(); limpar = setTimeout(esconder, 500);
}

async function rodar(p) {
  lugar.daVez(p); const sumiu = !p.chamada && !p.lote && lugar.semItem(p.texto);
  const tinhaFalta = falta.haPendencia(); p.viva = aberta.viva(); if (!tinhaFalta) trocaDepois = null;
  const reg = { n: p.n, pedido: p.texto, feito: [], extra: '', mudancas: [] }, freio = new AbortController(), sinal = freio.signal, depois = [], notas = []; Object.assign(p, { freio, reg });
  const substitui = new Set(cadeia(p.continua).map((x) => x.reg)), antes = conversa.ultima(substitui), veio = p.chamada || p.lote ? { fala: p.fala || '' } : falaInteira(p.texto, antes), porIA = !p.chamada && !p.lote; reg.fala = veio.fala.slice(-600);
  const c = contexto(p, reg, sinal, notas), foco = conversa.foco(substitui), pilhaDeItens = conversa.pilha(substitui).map((x) => x.id), mao = p.mao = conversa.apontado(); ouvir(p.chamada || p.lote || p.escolheu ? '' : p.texto, foco, pilhaDeItens); lembrarLugar(); c.rotulo(p.lote ? '' : 'Pensando');
  acordado = performance.now();
  /* resultados, erros e feitas: o que volta à IA quando algo falha. contra: por que esta fala não é pedido. */
  const jeito = porIA ? tom(p.texto) : 'ordem', contra = porIA ? porQueNaoEPedido(p.texto) : '', onde = { ...veio, foco, pilha: pilhaDeItens, apontados: [mao, ...(foco.length === 1 ? foco : [])], lembrados: antes?.itens || [] }, resultados = [], feitas = new Set(), chamadas = []; let ida = 0, erros = [];
  conversa.abrir(reg); const alvoAntes = alvoAtual(); let montando = false, anterior = null;
  const recusadas = [], barrou = (nome, args, x) => { const { texto, certo, troca, desfaz } = typeof x === 'string' ? { texto: x } : x; p.agiu = true; if (desfaz) return desfazerFala(desfaz); if (certo && !p.acertou) { p.acertou = true; resultados.push({ nome, args, ok: false, texto }); return executar(troca || nome, { ...(troca ? { etapa: alvos(nome, args)[0] } : args), ...certo }); } /* o valor certo é conta, não palpite: não precisa voltar à IA */ recusadas.push({ nome: troca || nome, args: troca ? { etapa: alvos(nome, args)[0] } : args, certo }); resultados.push({ nome, args, ok: false, texto }); reg.extra += ` não fez ${nome}: ${texto}`; erros.push({ nome, motivo: texto, ida, interno: true }); };
  const falhou = (nome, args, motivo, conserto) => { if (!conserto) motivo = semInterno(motivo); resultados.push({ nome, args, ok: false, texto: motivo }); reg.extra += ` não fez ${nome}: ${motivo}`; if (conserto && porIA) erros.push({ nome, motivo, ida }); else c.nota(motivo); };
  /* Deu certo numa ida a mais: o erro que ela veio consertar não precisa mais aparecer. */
  const consertou = (nome) => { if (!ida) return; const velhos = erros.filter((e) => e.ida < ida), e = velhos.find((x) => x.nome === nome) || velhos[0]; erros = erros.filter((x) => x !== e); };
  /* "para" segura aqui; e o que este pedido substitui sai da tela logo antes da primeira ação. */
  const vez = async () => { await portao(sinal); if (sinal.aborted) throw new Parado(); trocar(p, pilha); };
  const fazer = async (nome, args) => { await vez(); p.agiu = true; p.fazendo = { nome, args }; const marcas = marcasDe(nome, args), m = reg.mudancas.length, n = reg.feito.length;
    if (p.corrige && porIA) { args = porId(args); consertar(nome, args); } // o nome pode ser justamente o que volta
    c.rascunho = nome === 'etapa_criar' ? args : null; if (nome === 'projeto_criar') rascunho.limpar();
    try { await aberta.semMudar(() => ACOES[nome].fazer(args, c)); if (/_criar$/.test(nome) && reg.mudancas.length > m) falta.nasceu(nome, args, p.n || p); if (nome === 'etapa_criar') anterior = args; marcas.forEach((x) => feitas.add(x)); resultados.push({ nome, args, ok: true, texto: reg.feito.slice(n).join('; ') }); if (reg.feito.length > n) consertou(nome); } catch (e) {
      if (e instanceof Duvida) { duvidas.push({ texto: e.message, opcoes: e.opcoes, seguir: e.seguir, fala: veio.fala, continua: p.continua }); marcas.forEach((x) => feitas.add(x)); consertou(nome); resultados.push({ nome, args, ok: true, texto: 'a tela já perguntou à pessoa qual é' }); reg.extra += ` perguntou "${e.message}" (${e.opcoes.map((o, i) => `${i + 1}: ${o.ref || ''} ${o.nome}`).join(', ')})`; }
      else if (e instanceof Recusa) { const mexidos = new Set(reg.mudancas.slice(m).map((x) => x.id)); if (/^(?:O fim ficaria|O início ficaria|Não entendi a data)/.test(e.message)) desfazerDatas(reg, args.etapa); marcas.filter((x) => mexidos.has(x.split(':')[1])).forEach((x) => feitas.add(x)); falhou(nome, args, e.message, temConserto(nome, e)); } else throw e;
    }
  };
  /* Conserto: tira o que a outra fala fez nos mesmos campos deste item; se a mudança era para outro item, tira tudo. Entra nas mudanças deste pedido, para o Desfazer. */
  const aConsertar = (nome, args) => {
    if (nome === 'observacao_escrever' && args.modo !== 'acrescentar') return; /* trocar um trecho já é o conserto: tirar a linha antes a perderia */ const u = conversa.desfazivel(p.corrige); if (!u) return; const ids = alvos(nome, args), campos = nome === 'etapa_deslocar_datas' || args.inicio && !args.fim && !args.so_inicio ? [...new Set([...Object.keys(args), 'inicio', 'fim'])] /* o fim acompanha o início: os dois voltam antes */ : Object.keys(args), dele = u.mudancas.filter((m) => ids.includes(m.id) || (m.t === 'projetos' && /^projeto_|^observacao_/.test(nome)));
    if (/_criar$/.test(nome) && !u.mudancas.some((m) => !m.campo)) return; if (!dele.length && !querDesfazer(p.texto)) return;
    if (!dele.length && !u.mudancas.some((m) => campos.includes(m.campo) || (!m.campo && /_criar$/.test(nome)))) return; // conserto é a mesma mudança em outro item; assunto diferente não desfaz nada
    return { dele, l: dele.length ? dele.filter((m) => m.campo && campos.includes(m.campo) || campos.some((k) => ({ descricao_curta: 'descricao', tipo_entrega: 'tipo', projeto_especial: 'especial' })[k] === m.campo && !!m.campo) || (nome === 'observacao_escrever' && m.campo === 'observacao')) : u.mudancas };
  };
  const consertar = (nome, args) => {
    const x = aConsertar(nome, args); p.corrige = null; if (!x?.l.length) return; const { dele, l } = x;
    const v = gravando(() => voltar(l)); reg.mudancas.push(...v); if (v.length) reg.feito.push(`voltou ${conversa.contar(v).join('; ')}`); if (!dele.length) c.nota(`Voltei ${conversa.humano(avesso(l))}.`);
  };
  /* fala inteira: se a pessoa só continuou a frase (pausa no meio), o pedido e a continuação têm de vir juntos aqui. */
  /* Com uma pergunta aberta, mudar um item que a fala não diz nem o mouse aponta: o mais provável é que fosse a resposta, e a pergunta continua. */
  const alheio = (nome, args) => porIA && (p.viva || tinhaFalta && aberta.citaRascunho(p.texto)) && /^(?:etapa|tarefa)_(?:atualizar|deslocar_datas|reordenar|trocar_responsavel)$/.test(nome) && RESPONDE.some((k) => args[k] !== undefined) /* "já está em andamento" não responde a quem nem a quando */ && julgar(nome, args, p.texto, { apontados: [mao] }).naoDitos.length > 0;
  /* Nada espera um sim, fora excluir. Por isso o que não é pedido para aqui, com o motivo: conversa, hipótese, condição, "não conclui isso". */
  const RESPONDE = ['responsaveis', 'inicio', 'fim', 'duracao', 'nome', 'titulo', 'quantidade', 'para'];
  const naFala = (nome, args) => nome === 'etapa_deslocar_datas' ? /\b(?:dias?|semanas?|mes|meses|quinzena)\b/.test(simples(p.texto)) : Object.entries(args).some(([k, v]) => !['etapa', 'etapas', 'tarefa', 'tarefas', 'corrige', 'responsaveis_modo', 'contas'].includes(k) && v && ditoAgora({ descricao_curta: 'descricao', tipo_entrega: 'tipo' }[k] || k, v, null, p.texto));
  const naoPedido = (nome, args) => !porIA || !MEXE(nome) ? '' : contra || (nome === 'observacao_escrever' && (soFalaDeEscrever(p.texto) || (args.modo || 'acrescentar') === 'acrescentar' && (jeito === 'opiniao' || !mandouPor(p.texto, ESCREVE) || chave(args.texto || '') === chave(p.texto))) ? 'Fala de escrever, não manda escrever aqui' : '') || (CARA(nome, args) && naoSemSinal(p.texto) ? 'O “não” nega a ordem' : jeito === 'talvez' && !relatou(p.texto, args) ? 'Dúvida, hipótese ou notícia' : jeito === 'opiniao' && !naFala(nome, args) ? 'Parece opinião' : p.oferece && !temCaraDePedido(p.texto) && !pareceMudanca(p.texto) && !naFala(nome, args) ? 'Pode ser só comentário' : '');
  const passar = async (nome, args) => {
    if (alheio(nome, args)) { p.agiu = p.tocouFalta = true; return c.nota('Não entendi.'); } if (porIA && jaE(nome, args)) return void await fazer(nome, args);
    const j = julgar(nome, args, veio.fala, onde), calado = porIA && j.todos.length > 0 && j.naoDitos.length === j.todos.length; if (calado && (p.palpite || reg.mudancas.length) && !p.conversa) { p.agiu = true; return; } /* um palpite só: o resto ninguém disse */ if (calado) p.palpite = true;
    if (calado && CARA(nome, args) && /_atualizar$/.test(nome) && !(foco.length === 1 && j.todos.includes(foco[0])) && !jaE(nome, args)) { const qual = qualConcluir('etapa_atualizar', { status: 'Concluída' }); if (qual && !qual.faz) { p.agiu = true; duvidas.push({ ...qual, fala: veio.fala }); reg.extra += ` perguntou "${qual.texto}"`; return; } } // concluir custa caro: o item tem de ter sido dito, apontado ou ser o assunto
    const certo = soOsDitos(nome, args, j, { porIA, emConversa: !!p.conversa }); if (!certo) { p.agiu = p.semApoio = true; return; } await fazer(nome, certo);
  };
  /* Do que a IA mandou ao que se faz: valores do mapa, só o que a pessoa disse, e nada pela metade. */
  /* "Não, a outra": o valor é o que tinha ido para o item errado. */
  const doOutro = (nome, args, ids) => { const u = p.desfeita || conversa.desfazivel(p.corrige), m = u && ids.length > 0 && !/\b(?:volt\w*|era|estava|tava|antes)\b/.test(simples(p.texto)) && !u.mudancas.some((x) => ids.includes(x.id)) && u.mudancas.find((x) => x.campo && args[x.campo] !== undefined && ![args[x.campo]].flat().some((v) => palavrasEmComum(p.texto, String(v))) && String([args[x.campo]].flat().map((v) => P.acharPessoa(String(v))[0] || v)) !== String([x.depois].flat())); return m || null; };
  /* Três ou mais em jogo, e a fala não diz qual: nenhum modelo sabe. O lugar decide; se nem ele, é empate, e a pergunta é da pessoa. */
  const quais = async (nome, args, l) => { const k = nome === 'tarefa_atualizar' ? 'tarefa' : nome === 'etapa_deslocar_datas' ? 'etapas' : 'etapa', um = lugarDecide(l, { fala: p.texto, caro: CARA(nome, args) }); p.agiu = true; if (um) return passar(nome, { ...args, [k]: k === 'etapas' ? [um] : um }); duvidas.push({ texto: 'Qual delas?', opcoes: l.map((id) => ({ ref: id, nome: nomeDe(id) })), seguir: (v) => ({ nome, args: { ...args, [k]: k === 'etapas' ? [v] : v } }), fala: veio.fala }); reg.extra += ` perguntou "Qual delas?" (${l.map((id, i) => `${i + 1}: ${id} ${nomeDe(id)}`).join(', ')})`; };
  const executar = async (nome, bruto) => { await vez(); if (p.duvidou) return; /* outra leitura já foi pedida */ const lida = nome; [nome, bruto] = acertarVerbo(nome, comItem(nome, bruto), ditaEm(p)); if (nome !== lida) contar('nota', { q: 'acertou', texto: 'Verbo conforme a tela' }); if (nome === 'dizer') { p.agiu = true; const l = (bruto.itens || []).filter(elemento); if (l.length) { reg.itens = l; await levar(elemento(l[0]), sinal, 200); acender(elemento(l[0])); } return c.nota(bruto.dizer); } { const vale = conferirValores(nome, bruto).args, ja_ = porIA && jaE(nome, vale), m = !ja_ && naoPedido(nome, bruto); if (ja_ && (p.segunda || jeito === 'talvez')) { chamadas.push({ nome, args: vale }); return passar(nome, vale); } /* perguntou, e a IA repetiu o que já está: diz como está */ if (m) { p.agiu = true; if (!p.naoPedido) sessao.anotar('segurou', { texto: m, nome }); p.naoPedido = m; return; } } const qual = qualConcluir(nome, bruto, ditaEm(p)); if (qual?.faz) [nome, bruto] = qual.faz; else if (qual) { p.agiu = true; duvidas.push({ ...qual, fala: veio.fala }); reg.extra += ` perguntou "${qual.texto}" (${qual.opcoes.map((o, i) => `${i + 1}: ${o.ref} ${o.nome}`).join(', ')})`; return; } if (nome === 'etapa_deslocar_datas') bruto = sentidoDito(bruto, p.texto); if (p.conversa && !bruto.contas) { const l = contas(nome, bruto, p.texto, foco, antes); if (l.length > 1 || l[0][0] !== nome || l[0][1].contas) { for (const [n, a] of l) await executar(n, { ...a, contas: a.contas || [] }); return; } bruto = l[0][1]; } const { contas: calculadas = [], ...semContas } = bruto; bruto = semContas; const rascunhada = !['completar', 'etapa_criar'].includes(nome) && typeof bruto.etapa === 'string' && !P.acharEtapa(bruto.etapa).length && falta.citados([bruto.etapa]); if (rascunhada) { p.agiu = p.tocouFalta = true; return c.nota(`“${bruto.etapa}” ainda não existe.`); }
    if (alheio(nome, bruto) && aberta.comoResposta(bruto, p.texto)) { p.agiu = p.tocouFalta = true; return; }
    { const de = porIA ? aberta.repetida(nome, bruto, p.texto) : null; if (de !== null) { p.agiu = p.tocouFalta = true; if (!de) c.nota('Não entendi.'); return; } }
    const { args: certos, erros: ruins } = conferirValores(nome, bruto); if (ruins.length && p.conversa && !ida && !p.segunda && !reg.mudancas.length) { p.duvidou = ruins; return; } if (ruins.length) { p.agiu = true; const dito = Object.keys(bruto).some((k) => !(k in certos) && palavrasEmComum(p.texto, String(bruto[k]))); ruins.forEach((x) => falhou(nome, bruto, x, !dito)); if (!Object.keys(certos).some((k) => !['etapa', 'tarefa', 'responsaveis_modo'].includes(k))) return; }
    if (finalizado() && proibidaNoFinalizado(nome) && !montando) { p.agiu = true; return c.nota(aviso('finalizado')); }
    if (certos.corrige !== undefined) { const s = simples(p.texto); p.corrige = deNovo(p.texto) || /\bmais\b/.test(s) && !/\b(?:nao|melhor|era|errei|vez|pouco)\b/.test(s) ? null : certos.corrige; delete certos.corrige; } // "mais uma semana" soma, não conserta
    let args = falta.limpar(nome, certos, p.chamada || p.lote ? '' : p.texto, onde); if (ida && !(args = semRepetir(nome, args, feitas))) return; chamadas.push({ nome, args: { ...args, ...args.outro } });
    if (porIA && nome === 'indisponivel' && args.assunto) { const f = MAPA.acoes.find((x) => x.fora && x.id.endsWith(`.${args.assunto}`)); if (!f || !palavrasEmComum(p.texto, `${f.sobre_o_que} ${f.frases.join(' ')}`)) { if (!args.o_que || !palavrasEmComum(p.texto, args.o_que)) { p.agiu = p.semApoio = true; return; } args = { ...args, assunto: undefined }; } } // o motivo também tem de ter a ver com a fala
    { const inventou = porIA && MUDA.test(nome) && textoInventado(nome, args, veio.fala); if (inventou) { p.agiu = p.semApoio = true; return falhou(nome, args, inventou, !ida); } } // texto que ninguém disse não se grava, com ou sem conversa
    if (porIA && p.conversa && MUDA.test(nome)) {
      const ids = alvos(nome, args), certa = !/_criar$/.test(nome) && [voltaComConta(nome, ids, p.texto, p.corrige), eraPrioridade(nome, args, p.texto), opcaoErrada(nome, args, p.texto), naoEOriginal(args, p.texto, ids), comApoio(nome, args, veio.fala, p.texto, p.corrige, calculadas)].find((x) => x?.certo); // é conta da tela, não palpite
      if (certa && !p.acertou) { p.acertou = true; if (certa.troca) { nome = certa.troca; args = { etapa: ids[0], ...certa.certo }; } else args = { ...args, ...certa.certo }; sessao.anotar('acertou', { texto: certa.texto || certa.conserto }); }
      if (!p.corrige && !p.desfeita && antes?.mudancas?.length && !antes.desfeito && /^(?:(?:ah|ih|opa) )?(?:nao|opa|ops|errei|ih)\b.*\b(?:outr[ao]|era (?:n|pr|pra |d)?[ao])\b/.test(simples(p.texto)) && !/_criar$/.test(nome) && !antes.mudancas.some((m) => ids.includes(m.id)) && antes.mudancas.some((m) => args[m.campo] !== undefined || nome === 'etapa_deslocar_datas' && ['inicio', 'fim'].includes(m.campo))) p.corrige = antes.k; // "não, a outra": a primeira volta
      const posto = (p.corrige || p.desfeita) && doOutro(nome, args, ids); if (posto) args = { ...args, [posto.campo]: posto.depois, responsaveis_modo: undefined, no_lugar_de: undefined };
      const acerto = !certa && comApoio(nome, args, veio.fala, p.texto, p.corrige, calculadas); if (acerto?.args && !acerto.avisos.length) args = acerto.args; // "na homologação também" troca, e não soma
      const tres = !/_criar$/.test(nome) && qualDelas(ids, p.texto, foco, antes); if (tres?.length > 2) return quais(nome, args, tres);
      const volta = ordemDeVolta(nome, p.texto); if (volta) return desfazerFala(volta.desfaz);
      const porque = certa || p.segunda ? [] : suspeitas(nome, { ...args, contas: calculadas }, { fala: veio.fala, texto: p.texto, jeito, foco, antes, onde, corrige: p.corrige }); if (porque.length && !ida && !reg.mudancas.length) { p.duvidou = porque; return; } if (porque.some((x) => /^(?:demais|valor|contrario|manter|nome|dado)/.test(x))) { p.agiu = true; return; } /* já fez os citados; este não era, ou o valor não é o da fala */
      if (!/_criar$/.test(nome)) {
      const velho = p.corrige && aConsertar(nome, args)?.l, l = velho?.length ? espiar(() => { voltar(velho); return ajustar(nome, args, veio.fala); }) : ajustar(nome, args, veio.fala); for (const y of l) await passar(y.nome, y.args); return; }
    }
    if (porIA && !p.conversa && (p.corrige || p.desfeita) && MUDA.test(nome)) { // "não, a outra": o valor é o que tinha ido para o item errado
      const ids = alvos(nome, args), m = doOutro(nome, args, ids);
      if (m) { return barrou(nome, args, { texto: `O valor é o que você tinha posto na fala ${(p.desfeita || conversa.desfazivel(p.corrige)).k}: ${m.campo} ${[m.depois].flat().join(' e ')}.`, certo: { [m.campo]: m.depois, responsaveis_modo: undefined, no_lugar_de: undefined } }); }
    }
    if (porIA && !p.conversa && nome === 'etapa_atualizar') { const e = P.acharEtapa(String(args.etapa || '-')); if (e.length === 1) for (const k of ['inicio', 'fim']) if (args[k]) args = { ...args, [k]: dataPerto(args[k], p.texto, e[0][k]) }; } // data sem ano: a mais perto da que o item já tem
    if (porIA && !p.conversa && MUDA.test(nome)) {
      const ids = alvos(nome, args), outro = !/_criar$/.test(nome) && (voltaComConta(nome, ids, p.texto, p.corrige) || eraPrioridade(nome, args, p.texto) || ordemDeVolta(nome, p.texto) || trocouDeItem(ids, p.texto, foco) || pegouDemais(ids, p.texto, foco, antes?.mudancas?.length ? conversa.itensDe(antes) : []) || (!ida && outroDado(nome, args, p.texto, ids)) || contrario(nome, args, p.texto, ids) || genteErrada(ids, args, p.texto) || opcaoErrada(nome, args, p.texto) || eraParaManter(args, p.texto, ids) || naoEOriginal(args, p.texto, ids) || (!ida && eraDaEtapa(nome, ids, p.texto, foco, args))); if (outro) return barrou(nome, args, outro);
      if (jeito === 'opiniao') { p.agiu = p.semApoio = true; return c.nota('Não mudei nada. Para mudar, diga o que e como, por exemplo “muda a descrição pra…”.'); }
      const x = comApoio(nome, args, veio.fala, p.texto, p.corrige), j = x.args ? null : julgar(nome, args, veio.fala, onde); if (j?.todos.length && j.naoDitos.length === j.todos.length) { p.agiu = p.semApoio = true; return; } /* nem o item nem o valor foram ditos: é invenção, não assunto para aviso */ if (!x.args && x.conserto) return barrou(nome, args, { texto: x.conserto, certo: x.certo, troca: x.troca }); if (!x.args && !ida && jeito === 'ordem') { p.agiu = true; return void falhou(nome, args, x.avisos.join(' '), true); } x.avisos.forEach((t) => c.nota(t)); if (x.avisos.length) p.agiu = p.semApoio = true; if (!x.args) return; args = x.args;
      const velho = p.corrige && aConsertar(nome, args)?.l, l = velho?.length ? espiar(() => { voltar(velho); return ajustar(nome, args, veio.fala); }) : ajustar(nome, args, veio.fala); if (l.length !== 1 || l[0].args !== args) { for (const y of l) await passar(y.nome, y.args); return; }
    }
    { const outra = porIA && !MUDA.test(nome) && eraPrioridade(nome, args, p.texto); if (outra) return barrou(nome, args, outra); }
    if (nome === 'tela_mostrar' && porIA && /^d\d+$/.test(P.acharDocumento(String(args.alvo || '-'))[0]?.id || '') && !P.acharEtapa(String(args.alvo)).length && !MAPA.partes[args.alvo] && (/\b(?:mostr|abr|ver|quero|cade)\w*\b/.test(simples(p.texto)) || foco[0]?.[0] === 'd')) { nome = 'documento_abrir'; args = { documento: args.alvo }; } // mostrar um documento é abrir
    if (porIA && nome === 'tela_acionar' && !docAberto() && MAPA.acoes.find((x) => x.acionar === args.botao)?.so_se === 'documento_aberto') { const x = documentoDito(p.texto); if (!x) return barrou(nome, args, 'Não há documento aberto. Clicar ou ver um documento é documento_abrir, com o nome dele'); nome = x.funcao; args = x.args; } // botão de dentro do documento, com ele fechado
    if (nome === 'documento_abrir') p.abriuDoc = true; if (nome === 'tela_fechar' && p.abriuDoc) return; // "fecha e abre a planilha"
    if (nome === 'completar') {
      const outra = porIA && dataTrocada(args, p.texto); if (outra) return barrou(nome, args, outra);
      const quais = falta.soDoUltimo(falta.citados(args.itens), p.texto), { itens: _, titulo, ...r } = args, nao = falta.naoCabe({ ...r, nome: r.nome || titulo }, quais, p.texto); p.agiu = true; if (nao) { p.semCompletar = true; return barrou(nome, args, nao); }
      p.tocouFalta = true; if (!falta.aplicar({ ...r, nome: r.nome || titulo }, quais)) { p.tocouFalta = false; falhou(nome, args, 'Não entendi a resposta.', true); } return;
    }
    if (nome === 'projeto_criar') { if (p.texto && !/projeto/i.test(p.texto)) return; /* a IA às vezes "cria" o projeto aberto antes das etapas */ if (args.titulo && chave(args.titulo) === chave(atual().titulo)) return; montando = true; c.rotulo('Montando o projeto'); falta.esquecer(); falta.guardarSeFalta(nome, args, { junto: true, de: p.n || p }); p.tocouFalta = true; return; }
    if (falta.guardarSeFalta(nome, args, { anterior, junto: montando, pergunta: p.pergunta, de: p.n || p })) { p.agiu = p.tocouFalta = true; if (montando && nome === 'etapa_criar' && !falta.pendentes().some((x) => falta.falta(x).length)) await soltar(); return; }
    await passar(nome, args);
  };
  const soltar = async () => { montando = false; for (const x of falta.prontos()) await fazer(x.funcao, x.args); };
  /* "É bug, com a Ana": a IA fez a metade. Alguém dito na fala, que nenhuma chamada usou, volta a ela uma vez. */
  const faltouAlguem = () => {
    /* "Não, era nos testes com usuários", e a IA só desfez. */
    if (!ida && porIA && p.desfez && !reg.feito.length) { const voltou = reg.itens || [], cita = [...etapasDe().map((e) => e.id), ...P.todasTarefas().map((t) => t.id)].filter((id) => !voltou.includes(id) && P.cobreTudo(simples(nomeDe(id)).split(' ').slice(0, 1), p.texto) && palavrasEmComum(p.texto, nomeDe(id))); const outra = /\boutr[ao]\b/.test(simples(p.texto)); if (cita.length || outra) { resultados.push({ nome: 'nada', args: {}, ok: false, texto: `falta fazer em ${cita.map(nomeDe).join(' ou ') || '“a outra”'} o que você desfez` }); return true; } }
    if (ida || !porIA || !reg.mudancas.length || jeito !== 'ordem') return false; const usado = chave(JSON.stringify([chamadas, reg.mudancas.map((m) => [m.antes, m.depois])])), s = simples(p.texto), quem = [...PESSOAS, ...AREAS].filter((x) => { const n = chave(x).split(' ')[0], l = PESSOAS.filter((y) => chave(y).split(' ')[0] === n); return new RegExp(`(?:^|, |\\be |\\be passa |\\be deixa |\\be fica )(?:com|pra|para) (?:a |o )?${n}\\b`).test(p.texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()) && chamadas.every((y) => /^(?:etapa|tarefa)_(?:criar|atualizar)$/.test(y.nome)) && l.length < 2 && !usado.includes(n); });
    if (!quem.length) return false; resultados.push({ nome: 'nada', args: {}, ok: false, texto: `a fala cita ${quem.join(' e ')} e nenhuma chamada usou` }); return true;
  };
  /* A mesma chamada recusada duas vezes: insistir só gasta tempo. */
  const respondeuPedido = () => { if (ida || contra || jeito === 'talvez' || !p.guardada || reg.mudancas.length || recusadas.length || duvidas.length || p.tocouFalta) return false; resultados.push({ nome: 'responder', args: {}, ok: false, texto: 'a fala não é pergunta: traz um valor novo, uma notícia ou um conserto do item em jogo. Chame a função que muda esse dado' }); return true; };
  const teimou = () => { const l = resultados.filter((x) => !x.ok).map((x) => JSON.stringify([x.nome, x.args])); return ida > 0 && l.length > 1 && l.at(-1) === l.at(-2); };
  const desfazerFala = async (fala) => {
    const u = conversa.desfazivel(fala) || conversa.desfazivel(); if (!querDesfazer(p.texto)) return; p.agiu = true; if (!u) { c.nota('Não achei essa mudança nas últimas falas. Para voltar a última, diga “desfaz”.'); return; }
    if (conversa.confirmaValor(u, p.texto)) { c.nota('Certo, fica assim.'); return; } if (!conversa.podeVoltar(u, p.texto)) { c.nota('Certo, não mudei nada agora. Para voltar uma mudança de antes, diga qual.'); return; }
    p.desfez = true; p.desfeita = u; const nao = await voltarFala(u, sinal, reg); resultados.push({ nome: 'desfazer', args: { fala }, ok: !nao, texto: nao || `voltou a fala ${u.k}` }); c.nota(nao || `Voltei ${conversa.humano(avesso(u.mudancas))}.`);
  };
  /* A chamada não combina com a fala, ou a IA perguntou: outro modelo lê a mesma coisa. Duas leituras iguais: faz. A segunda sem nada estranho: vale ela. Senão, a mais provável das duas. */
  const segundaLeitura = async (corpo) => {
    const muda = (l) => l.filter((x) => MUDA.test(x.nome) || /_excluir$|^desfazer$/.test(x.nome)), porque = p.duvidou, A = p.lidas, B = []; p.segunda = true; p.duvidou = null; chamadas.length = 0; c.rotulo('Pensando');
    for await (const ev of fluxo({ ...corpo, segunda: true }, sinal)) { if (ev.t === 'funcao') B.push({ nome: ev.nome, args: ev.args || {} }); if (ev.t === 'texto') B.push({ nome: 'responder', args: { texto: ev.texto } }); }
    const prontas_ = (l) => muda(l).flatMap((x) => contas(x.nome, x.args, p.texto, foco, antes).map(([nome, args]) => { const { args: v } = conferirValores(nome, Object.fromEntries(Object.entries(args).filter(([k]) => k !== 'contas' && k !== 'corrige'))); return { nome, args: { ...v, ...(args.contas && { contas: args.contas }), ...(args.corrige && { corrige: args.corrige }) } }; })), a = prontas_(A), b = prontas_(B), iguais = a.length > 0 && !porque.some((x) => /^(?:nome|talvez|item)/.test(x) || x === 'opiniao' && !a.some((y) => antes?.mudancas?.some((m) => alvos(y.nome, y.args).includes(m.id) && y.args[m.campo] !== undefined))) /* "melhor com cidadãos" conserta o que acabou de mudar; "ficou feio" é opinião */ && efeito(a, p.texto) === efeito(b, p.texto), criou = b.some((x) => /_criar$/.test(x.nome)) && !a.some((x) => /_criar$/.test(x.nome)) && !/\b(?:etapas?|fases?|tarefas?|atividades?|cri\w*|nov[ao]s?|outr[ao]s?|mais|adicion\w*|acrescent\w*|inclu\w*|precis\w*|falt\w*)\b/.test(simples(p.texto)) /* só a segunda leitura quer criar, e ninguém falou nisso */, limpa = !criou && b.length > 0 && b.every((x) => !MUDA.test(x.nome) || !suspeitas(x.nome, x.args, { fala: veio.fala, texto: p.texto, jeito, foco, antes, onde, corrige: x.args.corrige }).length);
    const clara = !a.length && !b.length && jeito === 'ordem' && dataDoAssunto(p.texto, foco); if (clara) { p.confirmada = true; sessao.anotar('acertou', { texto: 'a data e o campo estão na fala' }); return passar(clara.nome, clara.args); }
    const vale = iguais ? 'iguais' : limpa ? 'segunda' : !b.length && B.some((x) => x.nome === 'responder') && (jeito !== 'ordem' || !a.length) ? 'resposta' : '';
    if (vale) { sessao.anotar('segunda', { porque, primeira: A, segunda: B, vale }); p.confirmada = true; for (const x of vale === 'iguais' ? A : B) await despachar(x.nome, x.args); return; }
    /* Nenhuma convenceu: faz a mais provável, e o que mudou aparece no item. "A segunda" é a segunda da lista: aí quem sabe é a tela. */
    const estranha = (x) => suspeitas(x.nome, x.args, { fala: veio.fala, texto: p.texto, jeito: 'ordem', foco, antes, onde, corrige: x.args.corrige }), lista_ = porque.some((x) => /^item/.test(x)) && provaveis(a, p.texto, foco, simular)[0]?.chamada, l = lista_ ? [lista_] : maisProvavel([a, b].map((x) => { const q = x.filter((y) => MUDA.test(y.nome)); return { chamadas: q, porque: q.map(estranha) }; }));
    sessao.anotar('segunda', { porque, primeira: A, segunda: B, vale: l.length ? 'provavel' : 'nada' }); if (l.length) { p.confirmada = true; for (const x of l) await despachar(x.nome, noAssunto(x)); return; }
    if (/\b(?:volta|desfaz)\b/.test(simples(p.texto)) && simples(p.texto).split(' ').length <= 4 && antes?.mudancas?.length && !antes.desfeito) return desfazerFala(antes.k); // "brincadeira, volta"
    const q = [...A, ...B].find((x) => x.nome === 'perguntar') || [...B, ...A].find((x) => x.nome === 'responder'); if (q) await despachar(q.nome, q.args); else for (const x of (B.length ? B : A).filter((y) => !MEXE(y.nome))) await despachar(x.nome, x.args);
  };
  /* A IA pôs a mudança num item que ninguém disse, e a conversa é sobre outro, um só: é nele. */
  const noAssunto = ({ nome, args }) => { const k = { etapa_atualizar: 'etapa', tarefa_atualizar: 'tarefa' }[nome], ids = k ? alvos(nome, args) : []; return ids.length === 1 && foco.length === 1 && foco[0][0] === ids[0][0] && foco[0] !== ids[0] && !args.tarefas && julgar(nome, args, veio.fala, onde).naoDitos.length ? { ...args, [k]: foco[0] } : args; };
  const despachar = async (nome, args) => {
    if (nome === 'responder') await responder(String(args.texto || ''), args.marcar, c); else if (nome === 'perguntar') perguntar(p, String(args.texto || 'Qual deles?'), args.candidatos, reg); else if (nome === 'desfazer') await desfazerFala(args.fala); else await executar(nome, args);
  };
  const ir = async () => {
    /* A resposta antecipada da voz só serve na ida 0: as outras levam o que deu errado. */
    const corpo = montarCorpo(p.texto, p.continua, reg, p.semCompletar), aoFim = (f) => { p.modelo = f.modelo; }; if (!ida) { p.conversa = !!corpo.conversa && !corpo.aberto; p.lidas = []; } if (ida) corpo.tentativa = resultados;
    for await (const ev of (ida ? null : usarPrevia(corpo, sinal, aoFim)) ?? fluxo(corpo, sinal, aoFim)) {
      if (ev.t === 'comeca') { const ref = ACOES[ev.nome]?.inicio?.(); if (ref && !ACOES[ev.nome].depois && !naMao()) levar(elemento(ref), sinal, 170).catch(() => {}); continue; }
      if (ev.t === 'falhou' && !ida && p.conversa && !p.segunda && !reg.mudancas.length) { p.duvidou ||= ['não chegou inteira']; continue; }
      if (ev.t === 'falhou') { falhou(ev.nome, {}, ev.nome === 'responder' ? 'Não consegui fazer. Diga de outro jeito.' : 'Uma parte do pedido não chegou inteira. Diga de novo.', true); continue; }
      if (ev.t === 'erro') { if (!ida) { notas.push(ev.mensagem); p.semIA = true; } break; }
      if (ida && (ev.t === 'texto' || ['responder', 'indisponivel', 'desfazer'].includes(ev.nome))) continue; // na volta só vale consertar; o aviso é o da tela
      if (ev.t === 'texto') { if (!ida && pareceMudanca(p.texto) && !reg.mudancas.length) p.guardada = [ev.texto.slice(0, 900), []]; else await responder(ev.texto.slice(0, 900), [], c); continue; }
      const { nome, args = {} } = ev; if (['responder', 'perguntar'].includes(nome) && !String(args.texto || '').trim()) continue; if (!ida && p.conversa) p.lidas.push({ nome, args }); if (p.duvidou) continue;
      if (nome === 'perguntar' && (p.oferece || contra)) { p.agiu = true; p.naoPedido = contra || 'Pode ser só comentário'; continue; } if (!ida && p.conversa && !p.segunda && !contra && !reg.mudancas.length && (nome === 'perguntar' && jeito === 'ordem' || nome === 'responder' && jeito === 'ordem' && !p.lidas.slice(0, -1).length && MANDA.test(simples(p.texto)) && !ehPergunta(p.texto))) { p.duvidou = [nome === 'perguntar' ? 'perguntou' : 'respondeu a uma ordem']; continue; }
      if (nome === 'responder') { if (!ida && pareceMudanca(p.texto) && !reg.mudancas.length) p.guardada = [String(args.texto || ''), args.marcar]; else await responder(String(args.texto || ''), args.marcar, c); }
      else if (nome === 'perguntar') { if (!ida || refs(args.candidatos).length) { perguntar(p, String(args.texto || 'Qual deles?'), args.candidatos, reg); consertou(nome); } }
      else if (nome === 'desfazer') await desfazerFala(args.fala);
      else if (ACOES[nome].depois) depois.push([nome, args]); else await executar(nome, args);
    }
    if (!ida && p.conversa && !p.segunda && !p.semIA && !p.lidas.length && !p.guardada && !p.respondeu) p.duvidou = ['não respondeu'];
    if (p.duvidou && !p.segunda) await segundaLeitura(corpo);
    if (falta.haPendencia() && p.tocouFalta) await soltar(); for (const [n, a] of depois.splice(0)) await executar(n, a);
  };
  try {
    if (sumiu) { p.agiu = true; c.nota(sumiu); } else if (p.lote) { if (p.volta) await voltarFala(p.volta, sinal, reg); for (const x of p.lote) { if (x.conferido) chamadas.push(x); await (x.conferido ? fazer : executar)(x.nome, x.args); } if (falta.haPendencia()) await soltar(); } else if (p.chamada) await executar(p.chamada.nome, p.chamada.args);
    else { await ir(); if (p.guardada && p.conversa && !p.segunda && !contra && jeito === 'ordem' && !reg.mudancas.length && !duvidas.length && !p.tocouFalta) { p.duvidou = ['respondeu a um pedido']; const g = p.guardada; p.guardada = null; await segundaLeitura(montarCorpo(p.texto, p.continua, reg, p.semCompletar)); if (!reg.mudancas.length && !p.respondeu && !duvidas.length && !p.agiu) p.guardada = g; } while (ida < MAXIMO && !p.semIA && (erros.some((e) => e.ida === ida) || faltouAlguem() || respondeuPedido())) { if (teimou()) break; ida++; c.rotulo('Pensando'); await ir(); } }
    if (p.guardada && !reg.mudancas.length && !p.respondeu && !recusadas.length && !duvidas.length && !p.tocouFalta) { notas.length = 0; erros = []; await responder(...p.guardada, c); }
    const vivos = erros.filter((e) => !erros.some((x) => x.ida < e.ida)); [...new Set(vivos.filter((e) => !e.interno).map((e) => e.motivo))].forEach((x) => notas.push(semInterno(x))); // vale o primeiro motivo: é o que fala do que a pessoa disse
    if (!reg.feito.length && !reg.extra && !notas.length && !duvidas.length && !p.respondeu && !depois.length) { if (falta.haPendencia()) { if (!p.tocouFalta) { p.tocouFalta = true; notas.push('Não entendi.'); } } else if (p.segue) { /* já foi reler, com o item escolhido */ } else if (p.naoPedido) { if (!p.oferece) notas.push('Não mudei nada. Se é um pedido, diga direto, como “adia a homologação uma semana”.'); } else { p.naoEntendi = !p.agiu; p.naoEntendi ||= !!p.semApoio; notas.push(!p.agiu || p.semApoio ? aviso('nao_entendi') : semDizer(chamadas) || jaEsta_(chamadas)); if (notas.at(-1) === MOSTROU) notas.pop(); } }
  } catch (e) { if (!(e instanceof Parado) && e.name !== 'AbortError') { console.error(e); notas.push('Algo deu errado nesta ação.'); } else reg.extra += ' interrompido pela pessoa'; freio.abort(); }
  if (porIA && !sinal.aborted && !p.semIA && !reg.mudancas.length && !p.desfeita && !p.respondeu && !duvidas.length && !p.tocouFalta && !/disse não/.test(reg.extra) && (p.naoEntendi || recusadas.length || erros.some((e) => e.nome === 'responder')) && jeito !== 'opiniao' && !p.naoPedido && !p.segue) { if (p.oferece) notas.length = 0; /* não era com ele */ else if (p.viva) { p.tocouFalta = true; notas.splice(0, notas.length, 'Não entendi.'); } else faltouEntender(p, recusadas, foco, notas, reg); } // com uma pergunta aberta, é ela que volta
  const semServidor = await naoGravadas(reg, reg.mudancas); if (semServidor) { if (!reg.mudancas.length) reg.feito.length = 0; reg.extra += ` não gravou: ${semServidor}`; notas.push(reg.mudancas.length ? `Uma parte não foi gravada. ${semServidor}` : semServidor); }
  devolver(p, pilha); if (reg.mudancas.length) pilha.push(reg); medidas.push({ pedido: p.texto, primeira: p.primeira ?? null, total: performance.now() - p.t0, feito: reg.feito, extra: reg.extra, idas: ida, quem: p.modelo });
  if (reg.mudancas.length && !p.tocouFalta) falta.largarVazias(); if (reg.mudancas.length) voltas.length = 0; reg.chamadas = resultados.filter((x) => x.ok).map(({ nome, args }) => ({ nome, args }));
  sessao.terminou({ n: p.n, quem: p.lote || p.chamada ? null : p.modelo, idas: ida, chamadas: resultados, feito: reg.feito, extra: reg.extra, mudancas: reg.mudancas, resultado: sinal.aborted ? 'parado' : p.naoEntendi ? 'nao_entendi' : !reg.feito.length && chamadas.some((x) => x.nome === 'indisponivel') ? 'nao_sei' : /disse não/.test(reg.extra) && !reg.feito.length ? 'cancelado' : duvidas.length || (falta.haPendencia() && p.tocouFalta) ? 'perguntou' : reg.feito.length || p.respondeu || p.desfeita ? 'feito' : 'recusado', primeira: p.primeira, total: performance.now() - p.t0 });
  reg.itens = itensDoPedido(p, reg, resultados, chamadas); reg.fim = true; if (alvoAtual() !== alvoAntes || reg.feito.length) lugar.agiu(lugar.itemDaSeta() || (reg.itens?.length === 1 ? reg.itens[0] : null), reg.em); reg.abriu = !!p.tocouFalta && falta.haPendencia();
  if (!p.chamada && !p.semIA && !(p.desfez && !reg.feito.length)) reg.obs = observar({ pedido: p.texto, quem: p.lote ? 'frase pronta' : p.modelo, chamadas, idas: ida, primeira: p.primeira, total: performance.now() - p.t0, resultado: sinal.aborted ? 'parado' : p.naoEntendi ? 'nao_entendi' : !reg.feito.length && chamadas.some((x) => x.nome === 'indisponivel') ? 'nao_sei' : duvidas.length || (falta.haPendencia() && p.tocouFalta) ? 'perguntou' : reg.feito.length || p.respondeu || p.desfeita ? 'feito' : 'recusado' });
  if (sinal.aborted) falta.esquecer(); if (falta.haPendencia() && p.tocouFalta) reg.extra += ` perguntou "${falta.pergunta()}"`;
  if (reg.mudancas.length) notas.splice(0, notas.length, ...notas.filter((t) => !/^Não mudei nada/.test(t))); // uma parte foi recusada, mas algo mudou
  const soMostrou = !reg.mudancas.length && !notas.length && !p.respondeu && chamadas.length > 0 && chamadas.every((x) => /^(?:tela_|tarefas_mostrar$)/.test(x.nome)), volta = !sinal.aborted && !duvidas.length && p.espera?.length > 0 && (p.cedo || soMostrou), voltaMeia = !sinal.aborted && !duvidas.length && p.meia && (p.cedo || soMostrou); duvidas.forEach((d) => { d.ponto ??= p.ponto; }); /* a escolha é sobre a fala de antes: vale o item que ela apontava */ // só abriu ou andou: a pergunta que estava na tela continua
  if (voltaMeia) { meia = { ...p.meia, em: performance.now() }; reg.extra += ` perguntou "${meia.pergunta}"`; barra.painel({ texto: [...notas, p.respondeu || '', meia.pergunta].filter(Boolean).join(' '), pergunta: true }); } else if (volta) { duvidas = p.espera; reg.extra += ` perguntou "${duvidas[0].texto}"`; mostrarDuvida([...notas, p.respondeu || ''].filter(Boolean), true); } else if (duvidas.length && !sinal.aborted) mostrarDuvida(notas); else if (falta.haPendencia() && (p.tocouFalta || !tinhaFalta || p.viva && soMostrou && (p.comNomes || !falta.rascunhos().length))) { const m = medidas.at(-1); m.primeira ??= performance.now() - p.t0; m.extra = reg.extra; mostrarFalta([...notas, p.respondeu || '']); } else if (notas.length) { barra.painel({ texto: [...new Set(notas)].join(' ') }); }
  if (!falta.haPendencia()) rascunho.limpar(); trocaDepois = !falta.haPendencia() ? null : p.continua && !p.continua.trocado ? p.continua : trocaDepois;
}
/** O que a chamada mudaria, sem mudar. */
function simular(nome, args) {
  const a = conferirValores(nome, args).args, id = alvos(nome, a)[0]; if (!id) return null; const x = tab.etapas[id] || tab.tarefas[id], t = id[0] === 'e' ? 'etapas' : 'tarefas'; if (!x) return null; /* processo ou link: não há campo para comparar */ if (nome === 'etapa_deslocar_datas') { const n = Number(a.quantidade); if (!n) return null; return ['inicio', 'fim'].filter((k) => x[k] && !(a.parte === 'so_fim' && k === 'inicio') && !(a.parte === 'so_inicio' && k === 'fim')).map((k) => ({ t, id, campo: k, antes: x[k], depois: deslocar(x[k], n, a.unidade) })); }
  return Object.entries(a).filter(([k, v]) => k in x && !['id', 'tarefas'].includes(k) && v !== undefined).map(([k, v]) => ({ t, id, campo: k, antes: x[k], depois: k === 'responsaveis' ? [...new Set([...(a.responsaveis_modo === 'acrescentar' ? x[k] : []), ...[v].flat().map((f) => { const l = P.acharPessoa(String(f)); return l.length === 1 ? l[0] : f; })])] : v })).filter((m) => String(m.antes ?? '') !== String(m.depois ?? ''));
}
/* Falou com ele e nada aconteceu. Se a tela sabe qual é a mudança mais provável, faz; senão, diz o que faltou entender, sem perguntar. */
function faltouEntender(p, recusadas, foco, notas, reg) {
  const conta = !recusadas.length && foco.length === 1 && foco[0][0] === 'e' && contaDe(foco[0], p.texto); if (conta) recusadas = [{ nome: 'etapa_atualizar', args: { etapa: foco[0] }, certo: conta }];
  const [certa] = p.escolheu ? [] : provaveis(recusadas, p.texto, foco, simular), { ids } = provaveisItens(p.texto, foco); notas.length = 0; if (certa) { p.segue = true; return void fila.unshift({ texto: p.texto, chamada: certa.chamada, fala: p.texto, continua: p.continua, ponto: p.ponto, n: p.n, t0: p.t0 }); }
  p.naoEntendi = true; if (ids.length !== 1) return void notas.push(aviso('nao_entendi')); reg.itens = [ids[0]]; notas.push(`Entendi que é sobre “${nomeDe(ids[0])}”, mas não ${ehPergunta(p.texto) ? 'o que você quer saber' : 'o que mudar'}.`); reg.extra += ` perguntou "${notas[0]}"`;
}
/* De que itens esta fala tratou, mesmo sem mudar nada: é o que "ela" vai querer dizer na próxima. */
function itensDoPedido(p, reg, resultados, chamadas) {
  const mudados = conversa.itensDe({ mudancas: reg.mudancas }); if (mudados.length || reg.itens?.length) return mudados.length ? mudados : reg.itens; if (duvidas.length) { const l = duvidas[0].opcoes.map((o) => o.ref).filter(Boolean); return l.length ? l : conversa.citadosEm(duvidas[0].texto); }
  if (p.respondeu) { const l = (p.marcados || []).filter((x) => /^[etd]\d+$/.test(x)); return l.length ? l : conversa.citadosEm(p.respondeu).length ? conversa.citadosEm(p.respondeu) : conversa.citadosEm(p.texto).length ? conversa.citadosEm(p.texto) : lugar.aponta(p.texto) && p.mao ? [p.mao] /* "essa termina quando?": a resposta não diz o nome, mas é dela que se fala */ : falados(chamadas, p); }
  const vistos = resultados.filter((x) => x.ok).flatMap(({ nome, args }) => nome === 'documento_abrir' ? [docAberto()?.id] : nome === 'tela_mostrar' ? [args.alvo] : nome === 'tarefas_mostrar' ? [args.etapas].flat().flatMap((e) => P.acharEtapa(String(e || '-')).map((x) => x.id)) : []).filter((x) => /^[etd]\d+$/.test(x || '')); return vistos.length ? vistos : falados(chamadas, p);
}
/** O que vai para a IA. Num pedido que completa outro, a tela e o histórico vão como eram antes do outro. */
export function montarCorpo(pedido, continua, menos, fechado = false) {
  fechado ||= aberta.deLado(pedido); const fora = new Set(cadeia(continua).map((x) => x.reg)); if (menos) fora.add(menos); pedido = semAnterior(continua, () => numerar(pedido).texto) || pedido; lugar.dizendo(pedido);
  return semAnterior(continua, () => ({ pedido, tela: resumo(pedido, fora), conversa: conversa.paraIA(fora) && `${conversa.paraIA(fora)}${pareceMudanca(pedido) && tom(pedido) === 'ordem' ? '\nO pedido não é pergunta: conta uma novidade ou traz um valor. Mude o dado.' : ''}`, estados: estadosAgora().filter((x) => !fechado || x !== 'pergunta'), aberto: falta.haPendencia() && !fechado ? falta.paraIA() : '' }));
}
function contexto(p, reg, sinal, notas) {
  return {
    sinal, agora: () => { if (sinal.aborted) throw new Parado(); p.primeira ??= performance.now() - p.t0; }, rotulo: (t) => { p.rotulo = t; mostrarEstado(); }, feito: (t) => { reg.feito.push(t); }, nota: (t) => { notas.push(t); reg.extra += ` disse "${t}"`; },
    /** Leva o cursor, muda e acende o que mudou. A mudança em si é instantânea: parar nunca deixa nada pela metade. */
    async passo(ref, rotulo, f, ms = 200) {
      const linha = rascunho.refDe(this.rascunho); if (linha) ref = linha; // a etapa nasce onde estava o rascunho dela
      if (docAberto() && ref && !/^d\d/.test(ref)) fecharDoc(); if (ref && ref !== 'observacao') encolher(); // a mudança tem de ser vista
      if (rotulo) this.rotulo(rotulo); if (ref) { const la = p.primeira === undefined && jaEsta(ref), ida = levar(elemento(ref), sinal, p.primeira === undefined ? Math.min(ms, 130) : ms); if (la) ida.catch(() => {}); else await ida; } // com a seta já esperando no item, a mudança é imediata
      await portao(sinal); if (sinal.aborted) throw new Parado(); // sem elemento na tela, levar não confere
      const n = reg.feito.length; let r; const novas = gravando(() => { r = f(); }); reg.mudancas.push(...novas); rascunho.tirar(this.rascunho); p.primeira ??= performance.now() - p.t0;
      if (novas.some((m) => !m.campo)) { const nao = await naoGravadas(reg, novas); if (nao) { reg.feito.length = n; throw new Recusa(nao); } if (typeof r === 'string') r = idReal(r); } // o que nasce só aparece na tela depois que o servidor responde
      const fica = typeof r === 'string' ? r : ref; if (fica && fica !== 'nova') { marcarMexido(fica); acender(elemento(fica)); } return r;
    },
    /* O sim vale para o que a pergunta mostrava. Se os dados mudaram por baixo dela, refaz: mesma pergunta, vale; outra, pergunta de novo. */
    async confirmar(o) {
      const dita = [o.texto, o.detalhe].join(' '), refs = o.refs || [o.ref]; if (p.jaDisse === dita) { p.jaDisse = p.mudouTela = ''; return true; } contar('confirma', o);
      this.rotulo('Aguardando seu sim'); p.primeira ??= performance.now() - p.t0; const antes = aberta.foto(refs), sim = await confirmar(p.mudouTela ? { ...o, texto: p.mudouTela + o.texto } : o, sinal); p.mudouTela = '';
      if (sim && aberta.sumiu(antes)) { this.nota('Esse item não está mais na tela.'); return false; } if (sim && !aberta.mesma(antes, aberta.foto(refs))) { p.jaDisse = dita; p.mudouTela = 'A tela mudou. '; throw new aberta.Mudou(); }
      if (!sim) reg.extra += ' a pessoa disse não, nada foi feito'; return sim;
    }
  };
}

/* ---- Apoio na fala: só o que muda dado; andar e abrir ficam livres ---- */
const MANDA = /\b(?:volta|desfaz|tira|poe|bota|coloca|muda|troca|passa|adia|empurra|antecipa|puxa|conclui|exclui|apaga|cria|reabre|suspende|renomeia|some)\b/, MUDA = /^(?:projeto_(?:atualizar|definir\w*)|etapa_(?:criar|atualizar|deslocar_datas|reordenar)|tarefa_(?:criar|atualizar|trocar_responsavel)|observacao_\w+|projeto_concluir)$/, MOSTROU = '\0';
/* A chamada só repete o que a etapa ou a tarefa já tem? */
function jaE(nome, a) {
  const m = /^(etapa|tarefa)_atualizar$/.exec(nome), l = m && alvos(nome, a); if (!l || l.length !== 1 || !['trocar', undefined, null].includes(a.responsaveis_modo)) return false; const x = tab[`${l[0][0] === 'e' ? 'etapa' : 'tarefa'}s`][l[0]], ks = Object.keys(a).filter((k) => !['etapa', 'tarefa', 'tarefas', 'so_inicio', 'responsaveis_modo', 'no_lugar_de'].includes(k) && a[k] !== undefined);
  return ks.length > 0 && !(nome === 'tarefa_atualizar' && a.etapa) && ks.every((k) => k === 'responsaveis' ? [a[k]].flat().map((f) => P.acharPessoa(f)).every((g) => g.length === 1 && x[k].includes(g[0])) && [a[k]].flat().length === x[k].length : String(a[k]) === String(x[k]));
}
/* "Já está assim", com o que está: serve também para quem só queria saber. */
const jaEsta_ = (l) => { const x = l.find((y) => alvos(y.nome, y.args).length === 1), id = x && alvos(x.nome, x.args)[0], h = id && hojeE(x.nome, x.args, [id]); return h ? `“${nomeDe(id)}” já está assim: ${h.replace(/^Hoje: |\.$/g, '')}.` : 'Já está assim.'; };
/* Nada mudou: o valor já era esse, faltou dizer o valor, ou era só para mostrar? */
function semDizer(chamadas) {
  if (chamadas.every((x) => /^(?:tela_|tarefas_|documento_|link_|opcoes_)/.test(x.nome))) return MOSTROU; const x = chamadas.find((y) => /^(?:etapa|tarefa|projeto)_atualizar$/.test(y.nome)); if (!x) return null;
  const vazia = !Object.entries(x.args).some(([k, v]) => v !== undefined && !['etapa', 'tarefa', 'tarefas', 'responsaveis_modo'].includes(k)); if (!vazia) return null; const id = [x.args.etapa || x.args.tarefa].flat()[0]; return id && tab.etapas[id] ? `O que mudar em “${nomeDe(id)}”?` : 'Mudar o quê?';
}
/* Uma data não coube: a outra data do mesmo pedido, na mesma etapa, também volta. Não se faz metade reclamando. */
function desfazerDatas(reg, falado) {
  const l = P.acharEtapa(falado || ''), id = l.length === 1 && l[0].id, meu = (m) => m.id === id && ['inicio', 'fim'].includes(m.campo), datas = reg.mudancas.filter(meu); if (!datas.length) return; voltar(datas); reg.mudancas = reg.mudancas.filter((m) => !meu(m)); reg.feito = reg.feito.filter((t) => !t.startsWith(`${id} `));
}
const porId = (a) => { const r = { ...a }, um = (achar, v) => { const l = typeof v === 'string' ? achar(v) : []; return l.length === 1 ? l[0].id : v; }; if (r.etapa) r.etapa = um(P.acharEtapa, r.etapa); if (r.tarefa) r.tarefa = um(P.acharTarefa, r.tarefa); if (Array.isArray(r.etapas)) r.etapas = r.etapas.map((x) => um(P.acharEtapa, x)); return r; };
/* Os itens de que se falou sem mudar nada: "quem é o responsável pelo desenvolvimento?", "da homologação". */
const falados = (chamadas, p) => [...new Set([...chamadas.flatMap((x) => [...alvos(x.nome, x.args), ...[x.args?.etapas, x.args?.alvo].flat().filter(Boolean).flatMap((f) => P.acharEtapa(String(f)).map((e) => e.id))]), ...etapasDe().filter((e) => palavrasEmComum(p.texto, e.nome)).map((e) => e.id)])].filter((x) => tab.etapas[x] || tab.tarefas[x]);

/* Em que estado a tela está: o servidor só manda à IA as funções que cabem nele. */
function estadosAgora() {
  const p = atual(), sim = { pergunta: falta.haPendencia(), outros_projetos: Object.keys(tab.projetos).length > 1, documentos: p.documentos.length, documento_aberto: !!docAberto(), etapas: p.etapas.length, tarefas: p.etapas.some((x) => tab.etapas[x].tarefas.length), links: Object.values(p.links).some(Boolean) || p.personalizados.length, aberto: !finalizado() };
  return Object.keys(sim).filter((k) => sim[k]);
}

/* ---- Fluxo do servidor ---- */
export async function* fluxo(corpo, sinal, aoFim) {
  /* O servidor desiste em 12 s. Se nem ele responder, a página não fica pensando para sempre. */
  const teto = new AbortController(), parar = () => teto.abort(); let relogio = setTimeout(parar, TETO), estourou = false; teto.signal.addEventListener('abort', () => { estourou = !sinal.aborted; }); sinal.addEventListener('abort', parar, { once: true }); const demorou = { t: 'erro', mensagem: 'A IA demorou demais. Tente de novo.' };
  try { yield* lerFluxo(corpo, sinal, teto.signal, aoFim, () => { clearTimeout(relogio); relogio = setTimeout(parar, TETO); }, () => estourou && demorou); } finally { clearTimeout(relogio); sinal.removeEventListener('abort', parar); }
}
const TETO = 15000;
async function* lerFluxo(corpo, sinal, corte, aoFim, vivo, estouro) {
  contar('mandou', { corpo });
  let r; try { r = await enviar('/api/assistente/agir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: corte }); } catch (e) { if (sinal.aborted) throw new Parado(); yield estouro() || { t: 'erro', mensagem: 'O servidor do assistente está desligado.' }; return; }
  if (!r.ok) { yield { t: 'erro', mensagem: await motivoDe(r) }; return; }
  const chegou = []; let acorda = () => {}, fim = false, erro = null;
  (async () => { // lê sem esperar as ações: a próxima já fica pronta enquanto a anterior acontece
    const l = r.body.pipeThrough(new TextDecoderStream()).getReader(); let resto = '';
    for (;;) { const { done, value } = await l.read(); if (done) break; vivo(); const p = (resto + value).split('\n'); resto = p.pop(); p.filter(Boolean).forEach((x) => chegou.push(JSON.parse(x))); acorda(); }
  })().catch((e) => { erro = e; }).finally(() => { fim = true; acorda(); });
  for (;;) {
    if (sinal.aborted) throw new Parado();
    if (chegou.length) { const e = chegou.shift(); if (e.t === 'fim') return void aoFim?.(e); if (e.t === 'comeca' && chegou.length) continue; yield e; continue; }
    if (fim) { if (erro) yield estouro() || { t: 'erro', mensagem: 'A conexão caiu no meio. Tente de novo.' }; return; }
    await new Promise((ok) => { acorda = ok; });
  }
}

/* ---- Respostas e perguntas ---- */
const refs = (l) => [...new Set((Array.isArray(l) ? l : l ? [l] : []).map((x) => String(x).trim()).map((x) => /^[ETD]\d+$/.test(x) ? x.toLowerCase() : x))].filter((r) => { if (/^t\d+$/.test(r) && tab.tarefas[r]) abrirTarefas(r); return !!elemento(r); });
/** Nem etiqueta, nem data de máquina, nem o número interno de um item: '</responder>', '2027-03-08', 'e3 Desenvolvimento'. */
const semCodigo = (t) => { const semId = (x, id, depois) => { const n = nomeDe(id.toLowerCase()); return n === id.toLowerCase() ? x : chave(depois).startsWith(chave(n)) ? '' : `“${n}”`; }; return t.replace(/<\/?\w+>/g, '').replace(/\s*\((?:[etd]\d+(?:,? (?:e )?)?)+\)/g, '').replace(/\b([etd]\d+)\b[\s:,-]*(?=(.{0,60}))/g, (x, id, depois) => { const r = semId(x, id, depois); return r === x ? x : r && r + (/^[\s]/.test(x.slice(id.length)) ? ' ' : x.slice(id.length)); }).replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3/$2/$1').replace(/ {2,}/g, ' ').trim(); };
async function responder(texto, marcas, c) {
  texto = semCodigo(texto); if (!texto) return; agora.respondeu = texto; { const soltos = semBase(texto, `${resumo()} ${conversa.paraIA()} ${agora.texto} ${hoje()}`); if (soltos.length) sessao.anotar('duvidosa', { numeros: soltos }); } agora.reg.extra += ` respondeu "${texto}"`; const l = refs(conversa.marcasCertas(marcas, texto)); barra.painel({ texto, perto: l.length ? l : undefined, some: true }); agora.primeira ??= performance.now() - agora.t0;
  if (l.length) { agora.marcados = l; marcar(l); await levar(elemento(l[0]), c.sinal); }
}
/* A IA perguntou. Se o lugar ou o assunto já dizem qual é, não se pergunta: ela relê com o item escolhido. Pedir confirmação não é pergunta que se faça. */
const CONFIRMA = /^(?:(?:entao|voce|vc) )*(?:quer|posso|devo|confirma|tem certeza|e (?:isso|para|pra)|seria|gostaria|deseja)\b/;
function perguntar(p, texto, candidatos, reg) { texto = semCodigo(texto);
  const l = refs(candidatos), um = l.length ? lugarDecide(l, { fala: p.texto }) : null; if (um && !p.escolheu) { p.agiu = p.segue = true; return void fila.unshift({ texto: `${p.texto} (a pessoa escolheu ${um}, "${nomeDe(um)}")`, escolheu: true, continua: p.continua, ponto: p.ponto, n: p.n, t0: p.t0 }); }
  if (l.length < 2 && CONFIRMA.test(simples(texto))) { p.agiu = p.semApoio = true; return; } reg.extra += ` perguntou "${texto}"${l.length ? ` (${l.map((x, i) => `${i + 1}: ${x} ${nomeDe(x)}`).join(', ')})` : ''}`;
  duvidas.push({ texto, livre: !l.length, opcoes: l.map((r) => ({ ref: r, nome: nomeDe(r) })), seguir: (v, o) => ({ pedido: `${p.texto} (a pessoa escolheu ${v}, "${o.nome}")` }) });
}
/** A pergunta do que falta: a frase num balão. O que tem linha na tabela aparece nela como rascunho, e se responde clicando ali. */
function mostrarFalta(notas = []) {
  const { xaras, etapas, gente, no_lugar_de, donos } = falta.clicaveis(), nomes = xaras.length ? xaras : gente, escolher = (i) => clicouFalta({ responsaveis: [nomes[i]], no_lugar_de }, nomes[i], xaras.length ? undefined : donos), semNome = falta.pendentes().find((x) => x.funcao === 'tarefa_criar' && falta.falta(x).join() === 'titulos'), naEtapa = semNome && P.acharEtapa(semNome.args.etapa)[0]?.id; if (naEtapa) abrirTarefas(naEtapa);
  const refs = rascunho.mostrar(falta.rascunhos(), falta.projetoNovo()); if (naEtapa) refs.push(rascunho.mostrarTarefa(semNome, naEtapa)); if (falta.linkQueEspera()) refs.push(falta.linkQueEspera()); etapasParaTarefa = etapas ? atual().etapas.filter((id) => tab.etapas[id].status !== 'Concluída') : [];
  barra.painel({ texto: [...new Set(notas), falta.pergunta({ curta: refs.length > 0 })].filter(Boolean).join(' '), pergunta: true, escrever: falta.paraEscrever(), perto: refs.length ? refs : undefined, opcoes: nomes, escolher }); naFalta = { nomes, escolher };
  if (refs.length) levar(elemento(refs[0]), agora?.freio.signal, 200, elemento(refs.at(-1))).catch(() => {}); // sem esperar: a pergunta já está na tela
  if (etapasParaTarefa.length) { marcar(etapasParaTarefa); rascunho.trazerEtapas(); } // clicar na etapa marcada responde
}
let etapasParaTarefa = [], naFalta = { nomes: [] }; // o que a pergunta do que falta oferece para escolher
function clicouFalta(r, nome, quais) { if (agora) return; const t0 = performance.now(); if (falta.aplicar(r, quais)) completou(nome, t0); }
rascunho.iniciarRascunho((r, item, nome) => { if (falta.pendentes().includes(item)) clicouFalta(r, nome, [item]); });
/* O que esta opção mudaria, com o valor de agora: se for outro na hora da escolha, a pergunta ficou velha. */
const previsto = (o) => o.valor?.nome ? linha(simular(o.valor.nome, o.valor.args) || []) : '';
async function mostrarDuvida(notas = [], parado = false) {
  const d = duvidas[0], l = d.opcoes.map((o) => o.ref).filter(Boolean); l.filter((r) => tab.tarefas[r]).forEach(abrirTarefas); /* o número aparece ao lado da linha */ d.opcoes.forEach((o) => { o.previsto = previsto(o); }); if (agora) agora.primeira ??= performance.now() - agora.t0; barra.painel({ texto: [...new Set(notas), d.texto].join(' '), opcoes: d.opcoes.map((o) => o.nome), escolher: (i) => responderDuvida(d.opcoes[i]), perto: l.length ? l : undefined });
  if (l.length) { marcar([...new Set(l)], { numerar: new Set(l).size === l.length }); /* duas mudanças no mesmo item: o número fica só no balão */ if (!parado) try { await levar(elemento(l[0]), agora?.freio.signal); } catch { /* parou */ } }
}
function responderDuvida(o) {
  if (o.previsto && previsto(o) !== o.previsto) { const d = duvidas[0]; d.opcoes = d.opcoes.map((x) => x.previsto ? { ...x, nome: previsto(x) } : x).filter((x) => x.nome); if (d.opcoes.length) return void mostrarDuvida(['A tela mudou.']); encerrarDuvida(); return barra.painel({ texto: 'Já está assim.' }); }
  const d = duvidas.shift(), s = d.seguir(o.valor ?? o.ref, o); tirarPainel(!duvidas.length); sessao.anotar('escolheu', { texto: o.nome }); if (s.controle) return void (s.controle === 'refazer' ? refazer() : desfazer());
  fila.push(s.pedido ? { texto: s.pedido, escolheu: true, continua: d.continua, ponto: d.ponto, t0: performance.now() } : { texto: o.nome, chamada: s, clara: d.clara, continua: d.continua, ponto: d.ponto, fala: d.fala && `${d.fala} . ${o.nome}`, n: sessao.atual(), t0: performance.now() }); if (!agora) seguir();
}
function encerrarDuvida() { duvidas = []; meia = null; falta.esquecer(); rascunho.limpar(); tirarPainel(); }
function tirarPainel() { etapasParaTarefa = []; naFalta = { nomes: [] }; barra.painel(null); if (!esperandoSim()) desmarcar(); }

/* ---- Parar e desfazer ---- */
/** Só para os testes: como se a IA tivesse chamado a função. */
export const chamar = (nome, args) => { fila.push({ texto: '', chamada: { nome, args }, t0: performance.now() }); if (!agora) seguir(); };
/** Para tudo o que está em andamento. Devolve se havia algo. */
export function parar(mantemFila = false) {
  const havia = ocupado() || temPergunta() || barra.temPainel(); falta.esquecer(); if (!mantemFila) fila.length = 0; agora?.freio?.abort(); if (!agora) esperandoSim()?.responder(false); /* a pergunta da lixeira */ encerrarDuvida(); esconder(); mostrarEstado(); return havia;
}
/* O servidor tem a última palavra: o que ele não gravou sai do que foi feito, e o motivo dele é o que se diz. '' quando gravou tudo. */
async function naoGravadas(reg, mudancas) { const falhas = await gravou(mudancas), fora = new Set(falhas.flatMap((x) => x.mudancas)); if (fora.size) reg.mudancas = reg.mudancas.filter((m) => !fora.has(m)); return [...new Set(falhas.map((x) => x.motivo))].join(' '); }
async function voltarUltimo(sinal, atualReg) {
  const u = pilha.pop(); if (!u) return false; const fica = porQueNaoVolta(u.mudancas); u.naoVoltou = fica || ''; if (!temVolta(u.mudancas)) { barra.painel({ texto: fica }); return true; } const ultima = u.mudancas.at(-1), ref = ultima && ultima.t !== 'geral' && ultima.t !== 'projetos' ? ultima.id : ultima?.campo;
  if (elemento(ref)) await levar(elemento(ref), sinal, 160); const nao = (await gravou(voltar(u.mudancas))).map((x) => x.motivo).join(' '); if (nao) { pilha.push(u); u.naoVoltou = `Não consegui desfazer. ${nao}`; barra.painel({ texto: u.naoVoltou }); return true; } if (fica) barra.painel({ texto: `Uma parte não volta. ${fica}` }); u.desfeito = true; voltas.push(u); if (!atualReg) lembrarVolta(u, 'desfaz'); sessao.anotar('desfez', { pedido: u.pedido, de: u.n, mudancas: sessao.legiveis(avesso(u.mudancas)) }); desfeito(u.obs); /* só quando a pessoa desfaz: a troca interna de uma continuação não passa por aqui */ if (atualReg) { atualReg.extra += ` desfez a fala ${u.k}: ${conversa.contar(avesso(u.mudancas)).join('; ')}`; atualReg.itens = conversa.itensDe(u); } if (agora) agora.primeira ??= performance.now() - agora.t0;
  u.mudancas.filter((m) => m.t === 'etapas' || m.t === 'tarefas').slice(0, 12).forEach((m) => acender(elemento(m.campo ? `${m.id}.${m.campo}` : m.id))); u.mudancas.filter((m) => m.t === 'projetos' && m.campo).forEach((m) => acender(elemento(m.campo))); return true;
}
const lembrarVolta = (u, pedido) => conversa.anotar(pedido, { itens: conversa.itensDe(u), extra: ` ${pedido === 'refaz' ? 'refez' : 'desfez'} a fala ${u.k}: ${conversa.contar(pedido === 'refaz' ? u.mudancas : avesso(u.mudancas)).join('; ')}` });
/** Volta uma fala que não é a última: só se nada do que ela mudou foi mexido de novo depois. Devolve por que não deu, ou ''. */
async function voltarFala(u, sinal, reg) {
  if (pilha.at(-1) === u) return await voltarUltimo(sinal, reg) ? u.naoVoltou || '' : 'Nada para desfazer.'; const i = pilha.indexOf(u); if (i < 0) return 'Nada para desfazer.';
  const mexido = pilha.slice(i + 1).find((h) => h.mudancas.some((m) => u.mudancas.some((x) => x.id === m.id && (!x.campo || !m.campo || x.campo === m.campo) && x.campo !== 'etapas'))); if (mexido) return 'Isso mudou de novo depois. Diga o que volta, por exemplo “volta o responsável da homologação”.';
  pilha.splice(i, 1); pilha.push(u); return await voltarUltimo(sinal, reg) ? u.naoVoltou || '' : 'Nada para desfazer.';
}
/** Põe de volta o que o último "desfaz" tirou. */
export async function refazer() {
  if (desfazendo) return; desfazendo = true; encerrarDuvida();
  try {
    while (agora) await dormir(20); const u = voltas.pop(); if (!u) { barra.painel({ texto: 'Nada para refazer.' }); return; } const alvo = u.mudancas.at(-1), ref = alvo.t === 'geral' ? null : alvo.t === 'projetos' ? alvo.campo : alvo.id;
    if (elemento(ref)) await levar(elemento(ref), undefined, 160); const nao = (await gravou(voltar(avesso(u.mudancas)))).map((x) => x.motivo).join(' '); if (nao) { voltas.push(u); barra.painel({ texto: `Não consegui refazer. ${nao}` }); return; } u.desfeito = false; pilha.push(u); medidas.push({ pedido: 'refaz', primeira: 0, total: 0, feito: u.feito, extra: ' refez', local: true });
    u.mudancas.filter((m) => m.campo && m.t !== 'geral').slice(0, 12).forEach((m) => acender(elemento(m.t === 'projetos' ? m.campo : `${m.id}.${m.campo}`))); lembrarVolta(u, 'refaz'); sessao.anotar('refez', { pedido: u.pedido, de: u.n, mudancas: sessao.legiveis(u.mudancas) });
  } finally { desfazendo = false; mostrarEstado(); }
  if (fila.length && !agora) seguir(); limpar = setTimeout(esconder, 500);
}
export async function desfazer() {
  if (desfazendo) return; const mao = document.querySelector('.recado.visivel button:not([hidden])'); if (mao) return void mao.click(); /* a última mudança foi à mão */ desfazendo = true; encerrarDuvida();
  try { while (agora) await dormir(20); if (!await voltarUltimo()) barra.painel({ texto: 'Nada para desfazer.' }); } finally { desfazendo = false; }
  mostrarEstado(); if (fila.length && !agora) seguir(); limpar = setTimeout(esconder, 500);
}
function mostrarEstado() { barra.estado({ agindo: !!agora, rotulo: agora?.rotulo || '', espera: fila.length }); }

/* Abriu um campo de data com o mouse: "põe 12 de março" é dele. */
noAlvo(document, 'click', (e) => { const m = e.target.closest?.('main') && /^(e\d+)\.(inicio|fim)$/.exec(refDe(e.target) || ''); if (m) conversa.apontouCampo(m[1], m[2]); });
/* Tocou num campo do projeto: "a mais alta" é dele. */
noAlvo(document, 'click', (e) => { const q = e.target.closest?.('main') && refDe(e.target); if (q && !/^[etd]\d/.test(q)) conversa.apontouCampo('projeto', q); }, true);
/* Clicar no candidato marcado responde a pergunta; clicar em outro lugar tira as marcas da resposta. */
noAlvo(document, 'click', (e) => {
  if (e.target.closest('.assistente, .confirma')) return; const d = duvidas[0];
  if (d) { const r = marcadas().find((x) => elemento(x)?.contains(e.target)), so = d.opcoes.filter((x) => x.ref === r), o = so.length === 1 && so[0]; if (o) { e.preventDefault(); e.stopPropagation(); responderDuvida(o); } return; }
  const et = etapasParaTarefa.find((x) => elemento(x)?.contains(e.target)); if (et && !agora) { e.preventDefault(); e.stopPropagation(); return clicouFalta({ etapa: et }, tab.etapas[et].nome); }
  if (!agora && marcadas().length && !falta.haPendencia()) tirarPainel();
}, true);

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { pilha.length = 0; voltas.length = 0; fila.length = 0; agora = null; duvidas = []; limpar = 0; medidas.length = 0; acordado = 0; desfazendo = false; meia = null; deixada = null; prontas = true; veioAntes = false; trocaDepois = null; etapasParaTarefa = []; naFalta = { nomes: [] }; });
