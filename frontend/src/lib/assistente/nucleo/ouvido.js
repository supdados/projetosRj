// @ts-nocheck
import { clearInterval, setInterval } from '../ciclo';
/* Sabe se há voz no microfone agora. O texto do Chrome chega com atraso (0,7 s na primeira palavra depois de uma pausa);
   o som, na hora: é ele que diz que a pessoa parou, ou que voltou a falar. */
export async function abrirMicrofone() { return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
export function criarOuvido(fluxo, aoMudar) {
  const ac = new AudioContext(), a = ac.createAnalyser(), d = new Float32Array(a.fftSize = 1024); ac.createMediaStreamSource(fluxo).connect(a); ac.resume();
  let chao = .002, voz = false, ultima = 0, seguidas = 0, baixos = [1], inicio = performance.now();
  const relogio = setInterval(() => {
    a.getFloatTimeDomainData(d); let s = 0; for (const x of d) s += x * x; const r = Math.sqrt(s / d.length), agora = performance.now();
    baixos[baixos.length - 1] = Math.min(baixos.at(-1), r); if (agora - inicio > 250) { inicio = agora; baixos.push(r); if (baixos.length > 6) baixos.shift(); }
    chao = Math.min(...baixos); const alto = r > Math.max(.004, chao * 2.5); // o chão é o ponto mais baixo dos últimos 1,5 s: entre as palavras sempre sobra um; barulho contínuo vira chão
    seguidas = alto ? seguidas + 1 : 0; if (alto) ultima = agora; const nova = voz ? agora - ultima < 90 : seguidas >= 2; if (nova !== voz) { voz = nova; aoMudar(voz, voz ? agora : ultima); }
  }, 20);
  return () => { clearInterval(relogio); ac.close(); };
}
