// @ts-nocheck
import { aoSair } from '../ciclo';
/* Fala em palavras: cada uma guarda como foi dita (para nomes novos) e como se compara (sem acento, sem contração). */
import { simples } from './mapa.js';

const CONTRAI = { do: 'de o', da: 'de a', dos: 'de os', das: 'de as', no: 'em o', na: 'em a', nos: 'em os', nas: 'em as', num: 'em um', numa: 'em uma', pro: 'para o', pra: 'para', pros: 'para os', pras: 'para as', pelo: 'por o', pela: 'por a', pelos: 'por os', pelas: 'por as', ao: 'ate o', aos: 'ate os',
  desse: 'de esse', dessa: 'de essa', deste: 'de este', desta: 'de esta', nesse: 'em esse', nessa: 'em essa', neste: 'em este', nesta: 'em esta', dele: 'de ele', dela: 'de ela', nele: 'em ele', nela: 'em ela', praquela: 'para aquela', pressa: 'para essa', pressas: 'para essas', disso: 'de isso', nisso: 'em isso' };
/* O acento muda o sentido: "é" não é "e", "dá" não é "da", "concluí" já aconteceu. */
const COM_ACENTO = { 'é': 'eh', 'dá': 'dah', 'dê': 'dah', 'pôr': 'porh', 'pára': 'parah', 'às': 'ate as', 'à': 'ate a' };
const passado = (b) => /[^aeo]í$/.test(b) && b.length > 4;

/** palavrasDe('Exclui a etapa do login') → [{ n: 'exclui', b: 'Exclui', i: 0, f: 6, pausa: false }, …] */
export function palavrasDe(texto) {
  const l = []; let fim = 0; texto = texto.normalize('NFC');
  for (const m of texto.matchAll(/[\p{L}\p{N}]+/gu)) {
    const b = m[0].toLowerCase(), entre = texto.slice(fim, m.index), pausa = l.length > 0 && /[,.;:!?…]/.test(entre), junto = entre === '/' || entre === '-' || entre === '.', base = { b: m[0], i: m.index, f: m.index + m[0].length };
    fim = base.f; const n = passado(b) ? `${simples(b)}0` : simples(b.replace(/[ºª]/g, '')), ns = (COM_ACENTO[b] || CONTRAI[n] || n).split(' ');
    if (!n || (!pausa && !/\d/.test(n) && !/^(zero|um|dois|tres|quatro|cinco|seis|sete|oito|nove|meia)$/.test(n) && l.length && l.at(-1).inteira === b)) { if (l.length && n) l.at(-1).f = base.f; continue; } // "cria cria uma etapa"
    ns.forEach((x, k) => l.push({ ...base, n: x, pausa: pausa && !k, dois: pausa && !k && entre.includes(':'), junto: junto && !k, inteira: b, meio: k > 0 }));
  }
  return l;
}
/** O pedaço como a pessoa disse. */
export const comoDito = (texto, l) => texto.normalize('NFC').slice(l[0].i, l.at(-1).f).replace(/\s+/g, ' ');
/** Como soa: "finalisa" e "finaliza", "descrissão" e "descrição", "baxa" e "baixa" são a mesma coisa. */
const sons = new Map();
export function som(w) { let r = sons.get(w); if (r === undefined) { if (sons.size > 5000) sons.clear(); r = w.length < 4 || /\d/.test(w) ? w : w.replace(/ph/g, 'f').replace(/sc(?=[ei])|c(?=[ei])|ss|z/g, 's').replace(/ch/g, 'x').replace(/k|qu(?=[aeio])/g, 'c').replace(/aix/g, 'ax').replace(/eix/g, 'ex').replace(/ou/g, 'o').replace(/^h/, '').replace(/y/g, 'i').replace(/([a-z])\1+/g, '$1'); sons.set(w, r); } return r; }
export const maiuscula = (t) => t && t.charAt(0).toUpperCase() + t.slice(1);

/** Quantas letras mudam de uma palavra para a outra; acima de 2 devolve 3. */
export function distancia(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3; let ant = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const lin = [i]; for (let j = 1; j <= b.length; j++) lin[j] = Math.min(ant[j] + 1, lin[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = lin; }
  return Math.min(3, ant.at(-1));
}

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { sons.clear(); });
