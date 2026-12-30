// @ts-nocheck
import { clearInterval, clearTimeout, setInterval, setTimeout } from '../ciclo';
/* Voz: abre o microfone, liga o reconhecimento (TinyASR, neste computador) e cuida da sessão.
   Decisão do usuário, 30/12/2026: o som nunca sai do computador para ser reconhecido. A voz do navegador não entra nem como reserva (voz.test.ts confere).
   Quando a fala vira pedido é assunto de turno.js; o que a frase é, de frase.js; nomes da tela, de nomes.js; ouvir de novo, de eco.js. */
import { criarTranscricao, criarTurno } from './turno.js';
import { corrigirNomes, esperadas, melhor } from './nomes.js';
import { canonico, simples } from './frase.js';
import { abrirMicrofone, criarOuvido } from './ouvido.js';
import { criarMotor, criarReconhecedor, guardado, serve } from './tiny.js';
import { criarGravador, semSom } from './gravador.js';
import * as diario from './sessao.js';
import { nestaVez } from '../ciclo';

const LINGUA = 'pt-BR', SOZINHA = 30000, COM_PERGUNTA = 90000, SEM_VOZ = `A voz não está disponível agora. Escreva com ${/Mac/.test(navigator.platform) ? '⌘K' : 'Ctrl+K'}, ou ligue a seta de novo para tentar outra vez.`;
/* Voz sem texto novo: 1,5 s falando sem parar, ou meio segundo quando a pessoa já parou, é sinal de que o reconhecedor perdeu um pedaço.
   Nos áudios de teste, o texto fica parado mais de 0,6 s em 2% da fala corrida, e chega até 0,2 s depois da última palavra. */
const MUDO_FALANDO = 1500, MUDO_NO_FIM = 550, MUDO_SEM_NADA = 350, MUDO_RESPOSTA = 150, /* um "não" dura 0,3 s */ CALOU = 450, MAX_REPETIR = 2;
const palavrasDe = (l) => new Set(l.flatMap((n) => simples(n).split(' ')).filter((x) => x.length > 2 && !['com', 'dos', 'das', 'para', 'uma'].includes(x)));
export const contaEco = { repetiu: 0, recuperou: 0, nao: 0, quando: [] };

/** nomes() → { gente, itens }, o que está escrito na tela. entende(texto, continua) → { plano, completo } ou null:
    null: precisa da IA, ou de mais fala. completo: solta já. completo falso: vale a espera da frase, sem gastar chamada antecipada.
    responde(texto): sim, não, para, desfaz e parecidos, que valem como estão. aoSom(): há voz no microfone, várias vezes por segundo.
    esperaSim(): há uma pergunta de sim ou não na tela. aoCansar(): 30 s sem comando. */
export function criarVoz({ aoPedir, aoPrever = () => false, aoApontar = () => {}, aoEsquecer = () => {}, aoSegurar = () => {}, aoSoltar = () => {}, aoParar = () => {}, aoMudar, aoFalhar, aoSom = () => {}, aoCansar, aoIgnorar = () => {}, aoSobrar = () => {}, entende = () => null, inteira = () => null, lembra = () => false, dirigida = () => false, manda = () => false, cancela = () => false, soVerbo = () => false, acertar = (t) => t, dita = () => false, ditava = () => false, responde = () => false, esperaSim = () => false, ocupado = () => false, pendente = () => false, nomes = () => ({ gente: [], itens: [] }), aoBaixar = () => {}, aoPreparar = () => {} }) {
  let Rec = null, motor = null; const podeTiny = serve(); let tinyCaiu = !podeTiny; const tiny = () => !!motor && !!Rec, frasesDoTiny = (n) => esperadas(n).map(([t]) => t).filter((t) => t !== 'não'); // ele já ouve bem o "não"; na lista, passa a ouvir onde não há ("sim" virava "sim, não")
  const ligarMotor = () => { if (motor?.vivo()) return motor; motor = criarMotor({ aoBaixar }); const este = motor; este.pronto.catch(() => { if (motor === este) { motor = null; tinyCaiu = true; } }); return motor; };
  /** Já baixado: usa desde a primeira palavra (o som espera o modelo abrir, uns 0,2 s). Primeira vez: a pessoa lê que está baixando, e o som espera. */
  async function escolherTiny() {
    Rec = null; if (tinyCaiu) return false; const ja = motor?.estado() || await guardado(), m = ligarMotor(); Rec = criarReconhecedor(m); if (!ja) { aoPreparar(true); m.pronto.then(() => aoPreparar(false), () => aoPreparar(false)); } return true;
  }
  let rec = null, ligada = false, fluxo = null, fecharOuvido = null, eco = null, gravador = null, vozDaFala = null, reouviuNaFala = 0, fala = null, falhas = 0, local = false, trocar = false, vigia = 0, pulso = 0, sessao = 0, ouviu = '';
  let motorDaFala = '', motorNoRegistro = ''; const qual = () => 'tiny';
  let falado = 0, desde = 0, ultimaVoz = 0, texto = '', fimDoEco = 0, repeticoes = 0, inicioDaFala = 0, antesDoEco = -1;
  const repetindo = () => !!fala?.repetindo() || performance.now() < fimDoEco;
  const transcricao = criarTranscricao({ agora: () => performance.now(), escolher: (l) => l.length > 1 ? melhor(l, nomes()) : l[0] || '', reescreve: () => tiny() });
  const turno = criarTurno({
    transcricao, corrigir: (t) => corrigirNomes(acertar(t), nomes()), atraso: () => local ? 150 : 250,
    saidas: { pedir: aoPedir, prever: aoPrever, apontar: aoApontar, esquecer: aoEsquecer, segurar: aoSegurar, soltar: aoSoltar, parar: () => { diario.destino('parou'); aoParar(); }, ignorar: (t) => { diario.destino('ignorada', { texto: t }); aoIgnorar(t); },
      fechou: (x) => diario.destino('pedido', x), sobrou: (t) => { diario.destino('sobra', { texto: t }); aoSobrar(t); } },
    olhar: { reescreve: () => tiny(), entende, inteira, lembra, dirigida, manda, cancela, soVerbo, dita, ditava, responde, ocupado, pendente, conferindo: () => repetindo() || perdeu(), tela: () => { const n = nomes(); return { itens: palavrasDe(n.itens), gente: palavrasDe(n.gente) }; } }
  });

  /** `deNovo`: começa pelo som guardado desde o início desta fala. */
  function comecar(deNovo = false) {
    rec = new Rec(); const este = rec, n = nomes(); Object.assign(rec, { lang: LINGUA, continuous: true, interimResults: true, maxAlternatives: 5 }); if (local) rec.processLocally = true; trocar = false; ouviu = JSON.stringify(n); const motorDeste = qual(); if (motorDeste !== motorNoRegistro) diario.anotar('escuta', { ligada: true, motor: motorDeste, ...(motorNoRegistro && { trocou: true }), n: undefined }); motorNoRegistro = motorDeste;
    if (tiny()) rec.phrases = frasesDoTiny(n);
    if (tiny()) { eco?.fechar(); eco = null; } eco?.parar(); fala = deNovo ? eco.abrir(inicioDaFala - 80) : null; const minha = fala; if (minha) rec.onstart = () => minha.tocar();
    rec.onresult = (e) => {
      if (este !== rec) return; falhas = 0; motorDaFala = motorDeste; diario.ouviu([...e.results]); const r = transcricao.receber(e.results), t = canonico([...e.results].map((x) => x[0].transcript).join(' ')); if (t !== texto) { texto = t; falado = 0; if (desde) desde = performance.now(); if (performance.now() < fimDoEco || minha?.repetindo()) fimDoEco = performance.now() + 250; if (antesDoEco >= 0 && t.length > antesDoEco) { contaEco.recuperou++; antesDoEco = -1; } }
      if (!fecharOuvido) aoSom(); turno.texto(r); if (transcricao.vazia()) terminouFala();
    };
    rec.onerror = (e) => {
      if (este !== rec) return; if (e.error === 'motor') { motor?.fechar(); motor = null; return desligar(SEM_VOZ); }
      if (['not-allowed', 'service-not-allowed'].includes(e.error)) desligar('Microfone sem permissão. Digite o pedido.'); else if (e.error === 'audio-capture') desligar('Nenhum microfone encontrado. Digite o pedido.');
    };
    rec.onend = () => { if (ligada && este === rec) setTimeout(() => { if (ligada && este === rec) reabrir(desde > 0 || falado > 0, true); }, falhas ? 200 : 0); }; // o navegador encerra sozinho de tempos em tempos
    try { const faixa = fala?.faixa || fluxo?.getAudioTracks()[0]; if (faixa) { try { rec.start(faixa); } catch { eco = null; fala = null; rec.start(); } } else rec.start(); } catch { desligar('Não foi possível ligar o microfone. Digite o pedido.'); }
  }
  const podeRepetir = () => local && !!eco && !!inicioDaFala && repeticoes < MAX_REPETIR && eco.tem(inicioDaFala - 80);
  function reabrir(ouvirDeNovo = false, acabou = false) {
    const velho = rec, deNovo = ouvirDeNovo && podeRepetir(); rec = null; falado = 0; if (desde) desde = performance.now(); if (deNovo) { antesDoEco = texto.length; repeticoes++; reouviuNaFala++; contaEco.repetiu++; contaEco.quando.push(performance.now()); transcricao.repetir(); fimDoEco = performance.now() + 1200; } else transcricao.reabrir(); texto = '';
    /* A escuta nova só começa depois que a velha avisa que acabou; antes disso o Chrome a ignora, calado. */
    const eu = sessao; let foi = false; const ja = () => { if (foi) return; foi = true; clearTimeout(prazo); if (ligada && eu === sessao && !rec) comecar(deNovo); }, prazo = setTimeout(ja, 300);
    if (!velho || acabou) return ja(); velho.onend = ja; try { velho.abort(); } catch { ja(); }
  }
  /* ---- Ouvir de novo ---- */
  function mudouVoz(ha, t) {
    const agora = performance.now(); if (desde) falado += Math.max(0, (ha ? agora : t) - desde); desde = ha ? t : 0; ultimaVoz = t; if (ha && diario.resolvida() && turno.semResto()) fecharNoRegistro(); /* a fala de antes já teve destino: esta é outra */ gravador?.voz(ha); vozDaFala = ha ? [vozDaFala?.[0] ?? t, t] : vozDaFala && [vozDaFala[0], t]; if (ha && !inicioDaFala) { inicioDaFala = t; eco?.lembrar(t); }
    clearInterval(pulso); if (ha) { aoSom(); pulso = setInterval(aoSom, 220); } turno.voz(ha, t);
  }
  /** Tudo o que foi dito já virou pedido, ou foi ignorado: o som pode sumir. */
  function terminouFala() { if (desde) return; fecharNoRegistro(); inicioDaFala = 0; repeticoes = 0; falado = 0; texto = ''; eco?.esquecer(); }
  function fecharNoRegistro() { diario.fecharFala({ voz: vozDaFala, reouviu: reouviuNaFala, motor: motorDaFala || motorNoRegistro }); motorDaFala = ''; gravador?.terminar(); vozDaFala = null; reouviuNaFala = 0; }
  const semTexto = () => falado + (desde ? performance.now() - desde : 0);
  /** O reconhecedor perdeu um pedaço? */
  function perdeu() { if (!podeRepetir() || repetindo()) return false; const m = semTexto(); return desde ? m > MUDO_FALANDO : performance.now() - ultimaVoz > 200 && m > (texto ? MUDO_NO_FIM : pendente() ? MUDO_RESPOSTA : MUDO_SEM_NADA); }
  function conferir() {
    if (!rec || repetindo()) return; const quieto = performance.now() - ultimaVoz, durou = ultimaVoz - inicioDaFala;
    /* Só com o português local do Chrome, que às vezes não escreve um "não" sozinho: com uma pergunta de sim ou não na tela, uma palavra curta que ele
       não entendeu nem ouvindo de novo vale como não; cancelar nunca muda nada. O TinyASR ouve o "não" (29 de 30 vozes de gente): som que não vira palavra não responde nada. */
    if (!tiny() && !desde && inicioDaFala && !texto && repeticoes && esperaSim() && quieto > CALOU && durou > 120 && durou < 800 && transcricao.vazia()) { contaEco.nao++; diario.destino('pedido', { texto: 'não', tipo: 'som curto sem palavra, com pergunta de sim ou não' }); terminouFala(); return aoPedir('não', {}); }
    /* Só o verbo ("abre a"), ou o dia sem o mês ("dia dois de"), e a pessoa já calou: quase sempre o fim se perdeu. Ouve de novo uma vez, antes de perguntar o que faltou. */
    if (!desde && texto && !repeticoes && quieto < 1500 && podeRepetir() && (quieto > 500 && soVerbo(texto) || quieto > 900 && /\b(?:dia|de) \S+ de$/.test(texto))) return reabrir(true);
    if (perdeu() && (desde || performance.now() - ultimaVoz > CALOU)) return reabrir(true);
    if (desde && !podeRepetir() && semTexto() > MUDO_FALANDO * 2) return reabrir(); if (!desde && inicioDaFala && performance.now() - ultimaVoz > 2500 && transcricao.vazia()) terminouFala(); // barulho que nunca foi palavra
  }
  /** Uma vez por segundo: desliga sozinha, e troca a escuta quando há nome novo na tela ou o português local chegou. */
  let voltas = 0; function vigiar() {
    conferir(); if (++voltas % 10) return; if (ocupado() || !turno.parado()) return; if (turno.desdeComando() > (pendente() ? COM_PERGUNTA : SOZINHA)) return aoCansar ? aoCansar() : desligar(); if (pendente()) return;
    if (tiny() && !trocar) { const n = JSON.stringify(nomes()); if (n !== ouviu) { ouviu = n; rec.phrases = frasesDoTiny(nomes()); } return; } // nome novo na tela: entra sem reabrir
    if (trocar || JSON.stringify(nomes()) !== ouviu) reabrir();
  }
  async function ligar() {
    tinyCaiu = !podeTiny; /* caiu antes: ligar de novo tenta de novo */ const eu = ++sessao; ligada = true; turno.zerar(); transcricao.reabrir(); zerarFala(); aoMudar(true);
    const escolha = escolherTiny().then((sim) => { local = sim; }); if (navigator.mediaDevices?.getUserMedia) { try { const novo = await abrirMicrofone(); if (eu !== sessao) return novo.getTracks().forEach((t) => t.stop()); /* desligou antes de o navegador liberar */ fluxo = novo; } catch (e) { if (eu !== sessao) return; return desligar(e.name === 'NotFoundError' ? 'Nenhum microfone encontrado. Digite o pedido.' : 'Microfone sem permissão. Digite o pedido.'); } }
    await escolha; if (eu !== sessao || !ligada) return eu === sessao ? soltarMicrofone() : undefined; if (!Rec) return desligar(SEM_VOZ);
    if (fluxo) { try { fecharOuvido = criarOuvido(fluxo, mudouVoz); turno.voz(false); } catch { turno.semOuvido(); } try { gravador = fecharOuvido ? criarGravador(fluxo.getAudioTracks()[0]) : semSom('a página não conseguiu medir a voz'); } catch (e) { gravador = semSom(`o gravador não abriu: ${e?.message || e}`); } } else semSom('o navegador não deu o microfone à página'); motorNoRegistro = ''; comecar(); vigia = setInterval(vigiar, 100);
  }
  function zerarFala() { desde = 0; falado = 0; texto = ''; fimDoEco = 0; repeticoes = 0; inicioDaFala = 0; fala = null; }
  function soltarMicrofone() { gravador?.fechar(); gravador = null; fecharOuvido?.(); fecharOuvido = null; eco?.fechar(); eco = null; fluxo?.getTracks().forEach((t) => t.stop()); fluxo = null; }
  function desligar(motivo) { sessao++; const era = ligada, r = rec; ligada = false; rec = null; clearInterval(vigia); clearInterval(pulso); if (era) { fecharNoRegistro(); diario.anotar('escuta', { ligada: false, n: undefined, ...(motivo && { motivo }) }); try { r?.abort(); } catch { /* já parou */ } } turno.zerar(); transcricao.reabrir(); soltarMicrofone(); zerarFala(); aoMudar(false); if (motivo) aoFalhar(motivo); }
  nestaVez(() => { if (ligada) desligar(); motor?.fechar(); motor = null; }); // o trabalhador da voz não fica para trás
  /** alternar(); alternar.comando(): a pessoa fez algo sem a voz (digitou, desfez); a próxima fala não completa a anterior. */
  return Object.assign(() => { if (ligada) return desligar(); if (!podeTiny) return aoFalhar(SEM_VOZ); ligar(); }, { local: () => local, pronta: () => !!motor?.estado(), qual, /** Com a página parada: deixa o modelo aberto, e o primeiro clique responde na hora. Só o servidor desta máquina baixa sem a pessoa pedir; pela rede, são 35 MB de quem talvez nem use a voz. */ aquecer: async () => { if (!tinyCaiu && (await guardado())) ligarMotor(); }, comando: () => turno.outroComando() });
}
