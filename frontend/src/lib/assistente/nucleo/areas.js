// @ts-nocheck
/* Áreas pelo que se diz delas. "Área B" só escolhe pela letra quando a lista inteira é desse feitio (AREAA, AREAB, AREAC). Com siglas de verdade
   (SUPIM, ASSCOM, "ASSCOM - SUBDGD"), só a sigla dita escolhe, e uma letra solta nunca. Puro: a lista vem de fora. */
import { simples } from './frase.js';

const FEITIO = /^area ?([a-z])$/;
/** letraDaArea('AREAB', ['AREAA', 'AREAB']) → 'b' · letraDaArea('SUPIM', ['SUPIM', 'SETD']) → '' */
export function letraDaArea(area, areas) { const letras = areas.map((a) => FEITIO.exec(simples(a))?.[1]); return letras.every(Boolean) && new Set(letras).size === letras.length ? FEITIO.exec(simples(area))?.[1] || '' : ''; }
/** As áreas que estas palavras dizem: a sigla inteira ganha; sem ela, a sigla antes do complemento. Mais de uma é dúvida, e quem chama pergunta.
    areasDitas('asscom', ['ASSCOM - SUBDGD', 'ASSCOM - SUPIM']) → as duas */
export function areasDitas(texto, areas) {
  const s = simples(texto), unicas = [...new Set(areas)], inteira = (q) => unicas.filter((a) => simples(a) === q); if (inteira(s).length) return inteira(s);
  const q = s.replace(/^(?:(?:a|o|da|do|area|equipe) )+/, ''); if (q.length === 1) return /\barea /.test(s) ? unicas.filter((a) => letraDaArea(a, areas) === q) : [];
  if (inteira(q).length) return inteira(q); const ditas = q.split(' '); return q ? unicas.filter((a) => { const p = simples(a).split(' '); return p.length > 1 && p[0].length > 1 && p[0] === ditas[0] && ditas.every((w) => p.includes(w)); }) : [];
}
