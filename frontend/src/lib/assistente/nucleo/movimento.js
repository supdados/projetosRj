// @ts-nocheck
/* Movimento comum da seta e da carta. Só transform e opacity; com menos movimento pedido no sistema, nada anima. */
export const calmo = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

/** Mola amostrada numa curva de CSS. `amortece` perto de 1 não passa do ponto; abaixo disso, passa um pouco e assenta. */
function mola(amortece, voltas) {
  const w = voltas * 2 * Math.PI, wd = w * Math.sqrt(1 - amortece ** 2), n = 32, p = [];
  for (let i = 0; i <= n; i++) { const t = i / n; p.push(i === n ? 1 : +(1 - Math.exp(-amortece * w * t) * (Math.cos(wd * t) + (amortece * w / wd) * Math.sin(wd * t))).toFixed(4)); }
  return `linear(${p.join(',')})`;
}
export const QUEDA = mola(.5, 1.75), POUSO = mola(.9, 1.3), VOO = 'cubic-bezier(.2,.8,.2,1)', RECOLHE = 'cubic-bezier(.5,.02,.2,1)';

/** el.animate que some quando a pessoa pediu menos movimento. */
export const animar = (el, quadros, opcoes) => calmo() ? null : el.animate(quadros, { fill: 'backwards', ...opcoes });
