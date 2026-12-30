// @ts-nocheck
/* Como a seta mostra que está ativa: um ciclo que roda sem parar enquanto ela ouve, e uma reação a cada pedaço de fala.
   Só transform, em camadas próprias, para o navegador animar sem repintar. */
const q = (offset, x, y, giro, escala = 1) => ({ offset, transform: `translate(${x}px,${y}px) rotate(${giro}deg) scale(${escala})`, easing: 'ease-in-out' });

/* Atenta: paira, se sacode de leve, olha para a página, olha de volta. */
const ATENTA = [q(0, 0, 0, 0), q(.09, 1, -4, 3), q(.17, 0, -1, 0), q(.19, 0, -2, -13), q(.21, 0, -2, 11), q(.23, 0, -2, -8), q(.25, 0, -2, 5), q(.28, 0, -2, 0), q(.37, 0, 2, -2), q(.45, -1, -3, 0), q(.5, -4, 1, -24), q(.62, -4, 2, -22), q(.67, 1, -2, 13), q(.78, 1, -1, 11), q(.84, 0, -4, 0), q(.92, 0, 2, 0), q(1, 0, 0, 0)];

export const ATIVA = { ciclo: ATENTA, dura: 6400, fala: { dura: 300, quadros: ['none', 'translate(-3px,-6px) rotate(-9deg) scale(1.2)', 'translate(1px,1px) rotate(5deg) scale(.97)', 'none'].map((transform) => ({ transform })) } };
/* Pensando é outra coisa: fica no lugar, vira do avesso (branca, com o traço correndo) e balança como agulha de bússola. */
export const PENSANDO = { ciclo: [q(0, 0, 0, -18, .96), q(.5, 0, 0, 18, .96), q(1, 0, 0, -18, .96)], dura: 1500 };
