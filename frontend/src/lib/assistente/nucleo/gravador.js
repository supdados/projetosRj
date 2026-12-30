// @ts-nocheck
import { addEventListener, clearTimeout, setTimeout } from '../ciclo';
import { enviar } from '../rede';
/* Guarda o som de cada fala, para conferir depois o que o reconhecedor devia ter ouvido. Só com a configuração ligada e só com a escuta ligada.
   Mono, 16 kHz, 16 bits. O silêncio fica de fora: entra meio segundo antes da voz e um pouco depois. Sai em pedaços enquanto a pessoa fala,
   para nada se perder se a página fechar; quem monta o WAV é o servidor. Se não der para gravar, a sessão diz por quê. */
import { abrirFala, anotar, comAudio, id } from './sessao.js';

const TAXA = 16000, ANTES = 450, DEPOIS = 600, PEDACO = 500, TAPS = 24, SEM_SOM = 4000;
/** Muda a taxa aos poucos, guardando o fim de cada bloco para emendar no próximo: criarReducao(48000)(Float32Array) → Int16Array. */
export function criarReducao(de) {
  const passo = de / TAXA, corte = Math.min(1, TAXA / de) * .94, meio = Math.ceil(TAPS / corte / 2); let resto = new Float32Array(meio * 2), pos = meio;
  const nucleo = (x) => { const a = Math.PI * x * corte; return (x === 0 ? 1 : Math.sin(a) / a) * corte * (.5 + .5 * Math.cos(Math.PI * x / meio)); };
  return (bloco) => {
    const d = new Float32Array(resto.length + bloco.length); d.set(resto); d.set(bloco, resto.length); const r = []; while (pos + meio < d.length) { const i0 = Math.ceil(pos - meio + 1e-9), i1 = Math.floor(pos + meio); let s = 0; for (let i = i0; i <= i1; i++) s += d[i] * nucleo(i - pos); r.push(Math.max(-32768, Math.min(32767, Math.round(s * 32767)))); pos += passo; }
    const corta = Math.max(0, Math.floor(pos) - meio); resto = d.slice(corta); pos -= corta; return Int16Array.from(r);
  };
}
const paraInteiro = (d) => Int16Array.from(d, (x) => Math.max(-32768, Math.min(32767, Math.round(x * 32767))));
/** A sessão guarda que não houve gravação, e o motivo. */
export function semSom(motivo) { if (comAudio) anotar('som', { n: undefined, gravando: false, motivo }); return null; }

/* ---- De onde vem o som: cada fonte chama receber(amostras, taxa) e devolve como parar ---- */
/** Chrome: os quadros da faixa, direto. A faixa é copiada; a original não muda. */
function pelaFaixa(faixa, receber, falhou) {
  const copia = faixa.clone(), leitor = new MediaStreamTrackProcessor({ track: copia }).readable.getReader(); let vivo = true;
  (async () => { while (vivo) { const { value: a, done } = await leitor.read(); if (done) break; const d = new Float32Array(a.numberOfFrames); a.copyTo(d, { planeIndex: 0, format: 'f32-planar' }); const taxa = a.sampleRate; a.close(); receber(d, taxa); } })().catch(falhou);
  return () => { vivo = false; copia.stop(); leitor.cancel().catch(() => {}); };
}
/** Safari e Firefox não dão os quadros à página: o mesmo nó que serve o TinyASR (voz/faixa.js) entrega o som já em 16 kHz. O contexto é só daqui, e o reconhecedor não o percebe.
    Ele nasce depois da permissão do microfone: antes dela, a taxa do aparelho ainda pode mudar. */
function peloNo(faixa, receber, falhou) {
  const ac = new AudioContext(), { port1, port2 } = new MessageChannel(); let no = null, vivo = true; port2.onmessage = ({ data }) => receber(data, TAXA);
  (async () => {
    await ac.audioWorklet.addModule('/api/assistente/voz/faixa.js'); if (!vivo) return; no = new AudioWorkletNode(ac, 'faixa-voz', { numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' }); no.port.postMessage({ porta: port1 }, [port1]);
    ac.createMediaStreamSource(new MediaStream([faixa])).connect(no); no.connect(ac.destination); /* saída muda: só para o navegador não parar o nó */ await ac.resume();
  })().catch(falhou);
  return () => { vivo = false; port2.close(); no?.port.postMessage({ fim: 1 }); no?.disconnect(); ac.close().catch(() => {}); };
}
/** criarGravador(faixa) → { voz(ha), terminar(), fechar() }, ou null quando não há o que gravar. */
export function criarGravador(faixa) {
  if (!comAudio) return null; if (!faixa) return semSom('o navegador não entregou a faixa do microfone'); const direto = typeof MediaStreamTrackProcessor === 'function'; if (!direto && typeof AudioWorkletNode !== 'function') return semSom('este navegador não deixa a página ler o som do microfone');
  let antes = [], gravando = false, ate = 0, fala = 0, caixa = [], tam = 0, reduz = null, relogio = 0, avisou = false; const falhou = (motivo) => { if (avisou) return; avisou = true; semSom(motivo); };
  const partes = new Map(); // quantos pedaços de cada fala já saíram
  function mandar(fim = false, saindo = false) {
    clearTimeout(relogio); relogio = 0; if (!fala || (!tam && !fim)) return; const d = new Int16Array(tam); let o = 0; for (const x of caixa) { d.set(x, o); o += x.length; } caixa = []; tam = 0; const p = (partes.get(fala) || 0) + 1; partes.set(fala, p);
    const url = `/api/assistente/som?sessao=${id}&fala=${fala}&parte=${p}&fim=${fim ? 1 : 0}&teste=${navigator.webdriver ? 1 : 0}`, corpo = new Blob([d], { type: 'application/octet-stream' }); if (saindo) enviar(url, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: corpo, keepalive: true }).catch(() => {}); else enviar(url, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: corpo, priority: 'low' }).then((r) => { if (!r.ok) falhou(`o servidor recusou o som (${r.status})`); }, () => falhou('o som não chegou ao servidor'));
  }
  const por = (b) => { const x = reduz(b); if (x.length) { caixa.push(x); tam += x.length; } if (!relogio) relogio = setTimeout(mandar, PEDACO); };
  const parar = () => { if (!gravando) return; gravando = false; mandar(); };
  const vigia = setTimeout(() => falhou('o som do microfone não chegou ao gravador'), SEM_SOM);
  function receber(d, taxa) {
    const t = performance.now(); if (!reduz) { clearTimeout(vigia); reduz = taxa === TAXA ? paraInteiro : criarReducao(taxa); anotar('som', { n: undefined, gravando: true, por: direto ? 'faixa' : 'no' }); }
    if (gravando && t > ate) parar(); if (gravando) por(d); else { antes.push([t, d]); while (antes[0] && antes[0][0] < t - ANTES) antes.shift(); }
  }
  const largar = (direto ? pelaFaixa : peloNo)(faixa, receber, (e) => falhou(`a leitura do microfone falhou: ${e?.message || e}`));
  const adeus = () => { avisou = true; /* o envio que a saída corta não é defeito */ if (fala) mandar(true, true); }; addEventListener('pagehide', adeus);
  return {
    /** O microfone percebeu voz, ou silêncio. */
    voz(ha) { if (!ha) { ate = performance.now() + DEPOIS; return; } ate = Infinity; fala = abrirFala(); if (!gravando) { gravando = true; if (reduz) antes.splice(0).forEach(([, d]) => por(d)); } },
    /** A fala acabou: o que falta sai, e o servidor fecha o arquivo. Se a voz ainda estiver nos 0,6 s finais, espera por eles. */
    terminar() { const f = fala; if (!f) return; const resto = gravando && ate !== Infinity ? Math.max(0, ate - performance.now()) : 0; if (!resto) { mandar(true); fala = 0; return; } setTimeout(() => { if (fala === f && ate !== Infinity) { parar(); mandar(true); fala = 0; } }, resto + 20); },
    fechar() { clearTimeout(vigia); gravando = false; if (fala) mandar(true); fala = 0; removeEventListener('pagehide', adeus); largar(); antes = []; }
  };
}
