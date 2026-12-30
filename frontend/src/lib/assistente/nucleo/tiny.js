// @ts-nocheck
import { clearTimeout, setTimeout } from '../ciclo';
/* O TinyASR com a mesma cara do SpeechRecognition do navegador: start(faixa), stop(), abort(), onstart, onresult, onerror, onend, results com isFinal.
   Quem já usa o do Chrome (voz.js) só troca a classe. O modelo carrega uma vez por página e fica pronto entre uma escuta e outra. */
export const ARQUIVOS = {
  modelo: { nome: 'en-es-it-pt.tzf.gz', sha256: '7f2dcfcf16abd076769291aff538afa48ae08697c1ec69b90c7b9896f28b2e20', tamanho: 32201841 }, voz: { nome: 'silero_vad.onnx.gz', sha256: '4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13', tamanho: 1936861 },
  wasm: { nome: 'tinyasr.wasm', sha256: '2719d16bb488b25c1632bbf23aad26cf3d4f0dca23dab6013487b0df6b1739c2', tamanho: 886659 }, wasmRapido: { nome: 'tinyasr-relaxed.wasm', sha256: 'd750610ab74f6016c8b6f7f4198b1edf07f14a27b9dac01b46a1af0572f7cf16', tamanho: 882058 }
};
/** O navegador tem o que é preciso? (WebAssembly com SIMD, AudioWorklet, descompressão) */
export const serve = () => { try { return typeof AudioWorkletNode === 'function' && typeof DecompressionStream === 'function' && !!globalThis.crypto?.subtle && WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { return false; } };

/** O modelo já está neste navegador? */
export async function guardado({ base = '/api/assistente/voz/', arquivos = ARQUIVOS } = {}) { try { const l = await caches.open('voz-tinyasr'), a = arquivos.modelo; return !!await l.match(new URL(base + a.nome + '?v=' + a.sha256.slice(0, 12), location.href).href); } catch { return false; } }

/** Um motor por página. pronto: promessa que se cumpre quando dá para ouvir. aoCair: o trabalhador morreu depois de pronto. */
export function criarMotor({ base = '/api/assistente/voz/', arquivos = ARQUIVOS, feixe = 0, forca = 0, poupar = 0, aoBaixar = () => {} } = {}) {
  const w = new Worker(base + 'trabalhador.js'), ouvintes = new Map(); let n = 0, vivo = true, estado = null, ok, nao; const pronto = new Promise((a, b) => { ok = a; nao = b; }); pronto.catch(() => {});
  const cair = (e) => { if (!vivo) return; vivo = false; w.terminate(); nao(e); for (const o of ouvintes.values()) o({ t: 'erro', mensagem: e.message }); ouvintes.clear(); };
  w.onerror = (e) => { e.preventDefault?.(); cair(new Error(e.message || 'o trabalhador da voz não abriu')); };
  w.onmessage = ({ data: m }) => { if (m.t === 'progresso') aoBaixar(m.baixou, m.total); else if (m.t === 'pronto') { estado = m; ok(m); } else if (m.t === 'erro') cair(new Error(m.mensagem)); else if (motor[m.t]) motor[m.t](m); else ouvintes.get(m.id)?.(m); };
  w.postMessage({ t: 'abrir', base, arquivos });
  const motor = {
    pronto, base, vivo: () => vivo, estado: () => estado, mandar: (m, passar) => { if (vivo) w.postMessage(m, passar || []); }, fechar: () => cair(new Error('fechado')),
    escutar(frases, ouvinte) { const id = ++n; if (!vivo) { setTimeout(() => ouvinte({ t: 'erro', mensagem: 'o motor da voz parou' })); return { id, frases() {}, acabar() {}, fechar() {}, largar() {} }; } ouvintes.set(id, ouvinte); motor.mandar({ t: 'sessao', id, frases, forca, feixe, poupar }); return { id, frases: (f) => motor.mandar({ t: 'frases', frases: f, forca }), acabar: () => motor.mandar({ t: 'acabar', id }), fechar: () => { ouvintes.delete(id); motor.mandar({ t: 'fechar', id }); }, largar: () => ouvintes.delete(id) }; },
    medir: () => new Promise((r) => { motor.medida = r; w.postMessage({ t: 'medir' }); })
  };
  return motor;
}

/** Como o Chrome escreve: sem pontuação e sem maiúscula de começo de frase. O TinyASR põe ponto em toda pausa ("25. De março"), e a página lê maiúscula como nome próprio.
    `nomes`: palavras que ficam com maiúscula mesmo no começo ("Carla"). Número com ponto, barra ou traço por dentro fica como está.
    Um sinal fica: a vírgula depois do "não" que abre a frase, porque ela muda o pedido ("não, pode fechar" manda; "não pode fechar" nega). testes/audio/nao.mjs mede se dá para confiar nela. */
export function comoDoNavegador(texto, nomes = new Set()) {
  let comeco = true, soNao = true; return texto.split(/\s+/).filter(Boolean).map((p) => { const w = p.replace(/^[«"“'(¿¡]+|[.,;:!?…»"”')]+$/g, ''), x = comeco && !nomes.has(w) && !/^\p{Lu}+$/u.test(w.slice(0, 2)) ? w.charAt(0).toLowerCase() + w.slice(1) : w === 'E' || w === 'A' || w === 'O' || w === 'É' ? w.toLowerCase() : w; const nao = soNao && /^n[ãa]o$/i.test(w), sinal = nao && /[,.;:!?…]$/.test(p); soNao &&= nao || /^(?:ah|opa|ih|ei|e|aí|ai)$/i.test(w); comeco = /[.!?…]["”»']?$/.test(p); if (comeco && !nao) soNao = true; return x + (sinal ? ',' : ''); }).filter(Boolean).join(' ');
}

/** A classe que ocupa o lugar de window.SpeechRecognition. */
export function criarReconhecedor(motor) {
  return class {
    static motor = motor;
    static available = async () => 'available'; // já é no próprio computador
    static install = async () => true;
    lang = 'pt-BR'; continuous = true; interimResults = true; maxAlternatives = 1; processLocally = true; onstart = null; onresult = null; onerror = null; onend = null; onpausa = null;
    #sessao = null; #ac = null; #no = null; #meu = null; #fechados = []; #aberto = ''; #acabou = false; #frases = []; #nomes = new Set(); #prazo = 0;
    /** Aceita SpeechRecognitionPhrase ou texto. Pode mudar no meio da escuta: vale para o que vier. */
    get phrases() { return this.#frases; }
    set phrases(l) { this.#frases = [...l]; this.#nomes = new Set(this.#textos().flatMap((f) => f.split(/\s+/)).filter((w) => /^\p{Lu}/u.test(w))); this.#sessao?.frases(this.#textos()); }
    #textos() { return this.#frases.map((f) => typeof f === 'string' ? f : f.phrase); }
    start(faixa) { this.#abrir(faixa).catch((e) => this.#erro(e.name === 'NotAllowedError' ? 'not-allowed' : e.name === 'NotFoundError' ? 'audio-capture' : 'motor', e)); }
    async #abrir(faixa) {
      if (!faixa) { this.#meu = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); faixa = this.#meu.getAudioTracks()[0]; }
      const ac = this.#ac = new AudioContext(); await ac.audioWorklet.addModule(motor.base + 'faixa.js'); if (this.#acabou) return this.#soltar(); const no = this.#no = new AudioWorkletNode(ac, 'faixa-voz', { numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' }), { port1, port2 } = new MessageChannel();
      motor.mandar({ t: 'porta', porta: port2 }, [port2]); this.#sessao = motor.escutar(this.#textos(), (m) => this.#receber(m)); no.port.postMessage({ porta: port1 }, [port1]); // o modelo pode ainda estar abrindo: o som espera por ele
      ac.createMediaStreamSource(new MediaStream([faixa])).connect(no); no.connect(ac.destination); /* saída muda: só para o navegador não parar o nó */ ac.resume(); await motor.pronto; if (!this.#acabou) this.#prazo = setTimeout(() => this.#erro('motor', new Error('o som do microfone não chegou')), 4000);
    }
    #receber(m) {
      if (m.t === 'erro') return this.#erro('motor', new Error(m.mensagem)); if (m.t === 'acabou') return this.#fim(); if (m.t === 'ouvindo') { clearTimeout(this.#prazo); this.onstart?.({ type: 'start' }); return; }
      if (m.t !== 'texto') return; const antes = this.#fechados.length; for (const f of m.fechados) { const x = comoDoNavegador(f.texto, this.#nomes); if (x) this.#fechados.push(x); } if (m.aberto !== null) this.#aberto = comoDoNavegador(m.aberto, this.#nomes);
      if (m.pausa) this.onpausa?.({ type: 'pausa', p: m.pausa.p }); if (!m.fechados.length && m.aberto === null) return;
      const r = (transcript, isFinal) => Object.assign([{ transcript, confidence: 0 }], { isFinal }), results = [...this.#fechados.map((t) => r(t, true)), ...(this.#aberto ? [r(this.#aberto, false)] : [])]; if (results.length) this.onresult?.({ type: 'result', resultIndex: Math.min(antes, results.length - 1), results });
    }
    #erro(error, e) { if (this.#acabou) return; this.onerror?.({ type: 'error', error, message: e?.message || '' }); this.#fim(); }
    #soltar() { clearTimeout(this.#prazo); this.#no?.port.postMessage({ fim: 1 }); this.#no?.disconnect(); this.#ac?.close().catch(() => {}); this.#meu?.getTracks().forEach((t) => t.stop()); this.#ac = this.#no = this.#meu = null; }
    #fim() { if (this.#acabou) return; this.#acabou = true; this.#sessao?.largar(); this.#soltar(); this.onend?.({ type: 'end' }); }
    /** Fecha com o que já ouviu: o texto final ainda chega antes do onend. */
    stop() { if (this.#acabou) return; this.#soltar(); if (this.#sessao && motor.vivo()) this.#sessao.acabar(); else this.#fim(); }
    abort() { if (this.#acabou) return; this.#sessao?.fechar(); globalThis.setTimeout(() => this.#fim()); /* fora do ciclo: fecha o som mesmo com o projeto já fora da tela */ }
  };
}
