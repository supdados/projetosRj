// @ts-nocheck
/* Pessoa ou área que não existe: quem mostrar para a pessoa escolher. Os nomes parecidos; sem nenhum, todos, se forem poucos. */
import { AREAS, PESSOAS } from './dados.js';
import { parecenca } from './frase.js';
import { chave } from './procurar.js';

const POUCOS = 12, PARECIDOS = 4, PARECE = .6, palavras = (t) => chave(t).split(' ').filter((w) => w.length > 2 && !['area', 'equipe'].includes(w));
/** quemExiste('Fernando') → ['Fernanda Rocha']; quemExiste('Júnior') → todos, se couberem na pergunta; [] quando são muitos e nenhum parece. */
export function quemExiste(falado, todos = [...PESSOAS, ...AREAS]) {
  const ditas = palavras(falado), nota = (n) => Math.max(0, ...ditas.flatMap((a) => palavras(n).map((b) => parecenca(a, b))));
  const l = /^(?:a |da )?area\b/i.test(chave(falado)) ? todos.filter((n) => AREAS.includes(n)) : todos, perto = l.map((n) => ({ n, p: nota(n) })).filter((x) => x.p >= PARECE).sort((a, b) => b.p - a.p).slice(0, PARECIDOS).map((x) => x.n);
  return perto.length ? perto : l.length <= POUCOS ? l : [];
}
