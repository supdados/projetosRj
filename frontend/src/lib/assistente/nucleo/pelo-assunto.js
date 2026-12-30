// @ts-nocheck
/* O valor que a fala não diz, mas a última mudança diz: "e o fim acompanha", "junto com quem já tava", "põe carga e segurança" logo depois de mudar o nome.
   A IA às vezes inventa um; aqui ele é conta. Só vale sobre o item que acabou de mudar. */
import { deslocar, entre } from './datas.js';
import { simples } from './mapa.js';

const ACOMPANHA = /\b(?:fim|final|prazo|termino)\b.*\b(?:acompanh\w*|(?:vai|anda|muda) junto)\b/, JA_ESTAVA = /\bjunto (?:com|de) quem (?:ja )?(?:estava|tava|esta|ta)\b/ /* "deixa com quem tava" é voltar, e a IA já lê */, COMENTAR = /\b(?:coment|observ|anot|avis|recad|escrev|registr)\w*|\bnota\b/;
/** pelaMudanca({ fim: '2027-04-15' }, 'e o fim acompanha', etapa, última fala) → { fim: '2027-04-02', contas: ['fim'] }, ou null quando a fala não é destas. */
export function pelaMudanca(args, fala, etapa, ultima) {
  const s = simples(fala), mudou = (campo) => (ultima?.mudancas || []).find((m) => m.id === etapa.id && m.campo === campo && !ultima.desfeito);
  if (args.fim && !args.inicio && !/\d/.test(s) && ACOMPANHA.test(s) && mudou('inicio')?.antes) { const i = mudou('inicio'); return { ...args, fim: mudou('fim') ? etapa.fim : deslocar(etapa.fim, entre(i.antes, i.depois), 'dias'), contas: ['fim'] }; }
  if (args.responsaveis !== undefined && JA_ESTAVA.test(s) && mudou('responsaveis')) { const m = mudou('responsaveis'), { responsaveis_modo, no_lugar_de, ...resto } = args; return { ...resto, responsaveis: [...new Set([...m.antes, ...m.depois])], contas: ['responsaveis'] }; }
  if (args.comentario && args.nome === undefined && mudou('nome') && !COMENTAR.test(s)) { const { comentario, ...resto } = args; return { ...resto, nome: comentario }; }
  return null;
}
