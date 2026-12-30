// @ts-nocheck
import { clearInterval, setInterval } from '../ciclo';
/* Os últimos segundos do microfone, só na memória. O reconhecimento local às vezes emudece no meio da fala, ou perde o começo dela;
   a escuta reabre e ouve de novo, bem mais depressa do que foi dito, o que ficou guardado. Depois segue com o som ao vivo.
   O que já foi entendido é jogado fora na hora; em silêncio, guarda só meio segundo. */
const GUARDA = 20000, FOLGA = 500, VEZES = 6; // a 6 vezes a velocidade o reconhecedor acompanha; tudo de uma vez, ele perde pedaços

export function criarEco(faixa) {
  if (!window.MediaStreamTrackProcessor || !window.MediaStreamTrackGenerator || !window.AudioData) return null;
  const copia = faixa.clone(), leitor = new MediaStreamTrackProcessor({ track: copia }).readable.getReader(), som = []; let vivo = true, saida = null, inicio = Infinity;
  (async () => {
    while (vivo) {
      const { value: a, done } = await leitor.read(); if (done) break; const d = new Float32Array(a.numberOfFrames); a.copyTo(d, { planeIndex: 0, format: 'f32-planar' });
      const b = { t: performance.now(), d, taxa: a.sampleRate }; a.close(); som.push(b); const corte = Math.max(b.t - GUARDA, Math.min(inicio, b.t) - FOLGA); while (som.length && som[0].t < corte) som.shift(); saida?.fila.push(b);
    }
  })().catch(() => {});
  function parar() { if (!saida) return; clearInterval(saida.relogio); saida.escritor.close().catch(() => {}); saida.faixa.stop(); saida = null; }
  return {
    /** Uma fala começou em `t`: daqui para trás não some até esquecer(). */
    lembrar(t) { inicio = Math.min(inicio, t); },
    esquecer() { inicio = Infinity; },
    /** Dá para ouvir de novo desde `t`? */
    tem: (t) => som.length > 0 && som[0].t <= t + 200,
    /** Uma faixa que começa em `t` e chega ao vivo. Só começa a tocar quando o reconhecedor avisar: tocar(). */
    abrir(t) {
      parar(); const faixaNova = new MediaStreamTrackGenerator({ kind: 'audio' }), eu = saida = { faixa: faixaNova, escritor: faixaNova.writable.getWriter(), fila: som.filter((b) => b.t >= t), relogio: 0, falta: true }; let ts = 0, credito = 0, antes = 0;
      const mandar = (b) => { const ms = b.d.length / b.taxa * 1000; eu.escritor.write(new AudioData({ format: 'f32-planar', sampleRate: b.taxa, numberOfFrames: b.d.length, numberOfChannels: 1, timestamp: ts, data: b.d })).catch(() => {}); ts += ms * 1000; return ms; };
      let podeTocar = false; const passo = () => {
        if (!podeTocar) { const b = som.at(-1); if (b) mandar({ d: new Float32Array(b.d.length), taxa: b.taxa }); return; } // sem som correndo na faixa, o reconhecedor nem avisa que começou
        const agora = performance.now(); credito = Math.min(credito + (agora - antes) * VEZES, 400); antes = agora;
        while (eu.fila.length && credito > 0) credito -= mandar(eu.fila.shift());
        if (eu.fila.length < 4) eu.falta = false;
      };
      passo(); eu.relogio = setInterval(passo, 10);
      return { faixa: faixaNova, tocar() { antes = performance.now(); podeTocar = true; }, repetindo: () => saida === eu && eu.falta };
    },
    parar, fechar() { vivo = false; parar(); copia.stop(); som.length = 0; leitor.cancel().catch(() => {}); }
  };
}
