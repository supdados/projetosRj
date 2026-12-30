// @ts-nocheck
/* O app tem centenas de pessoas e de áreas. À IA e à voz vão as do projeto, as ditas e umas quantas mais; o nome dito é procurado na lista inteira por procurar.js. */
import { etapasDe, tarefasDe } from './loja.js';
import { chave } from './procurar.js';

const DITAS = 25;
/** Quem está em alguma etapa ou tarefa do projeto. */
export const emUso = () => new Set(etapasDe().flatMap((e) => [...e.responsaveis, ...tarefasDe(e).flatMap((t) => t.responsaveis)]));
/** quemImporta(PESSOAS, 'passa pra Carla', 40) → { nomes, faltam }: as do projeto, as Carlas e as primeiras da lista, até o teto. */
export function quemImporta(todos, fala, teto) {
  const usados = emUso(), ditas = new Set(chave(fala).split(' ').filter((w) => w.length > 2)), nomes = new Set(todos.filter((n) => usados.has(n)));
  todos.filter((n) => chave(n).split(' ').some((w) => ditas.has(w))).slice(0, DITAS).forEach((n) => nomes.add(n));
  for (const n of todos) { if (nomes.size >= teto) break; nomes.add(n); } return { nomes: [...nomes], faltam: todos.length - nomes.size };
}
/** 'Ana, Bruno e mais 300 (use o nome que a pessoa disser)' */
export const emTexto = ({ nomes, faltam }) => `${nomes.join(', ')}${faltam > 0 ? ` e mais ${faltam}, fora desta lista: use o nome como a pessoa disse, e a tela procura` : ''}`;
