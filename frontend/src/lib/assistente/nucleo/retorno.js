// @ts-nocheck
/* O que volta à IA quando algo não deu certo, e a garantia de que o que já foi feito não se repete. */
import { alvos } from './lote.js';
import { Corrigivel } from './regras.js';
import { chave } from './procurar.js';

export const MAXIMO = 2; // idas a mais, além da primeira
const lista = (v) => (Array.isArray(v) ? v : v ? [v] : []).map(String);
/** Vale tentar de novo? Exclusão nunca: a IA poderia escolher outro item para apagar. */
export const temConserto = (nome, erro) => erro instanceof Corrigivel && !/_excluir$|^projeto_abrir$/.test(nome);
/** Marcas do que uma chamada faz, item a item: ['etapa_deslocar_datas:e2', 'etapa_deslocar_datas:e3'] */
export function marcasDe(nome, a) {
  if (nome === 'etapa_criar') return [`${nome}:${chave(a.nome || '')}`]; if (nome === 'tarefa_criar') return lista(a.titulos).map((t) => `${nome}:${chave(t)}`);
  const l = alvos(nome, a), campos = Object.keys(a).filter((k) => !['etapa', 'etapas', 'tarefa', 'tarefas', 'responsaveis_modo', 'no_lugar_de', 'quantidade', 'unidade', 'a_partir_de'].includes(k)).sort().join('+');
  if (l.length) return l.map((r) => `${nome}:${r}:${campos}`); if (nome === 'projeto_atualizar') return Object.keys(a).map((k) => `${nome}:${k}`); return [`${nome}:${nome === 'observacao_escrever' ? '' : JSON.stringify(a)}`];
}
/** Tira da chamada o que já foi feito neste pedido. null: não sobrou nada. */
export function semRepetir(nome, a, feitas) {
  const m = marcasDe(nome, a), sobra = m.filter((x) => !feitas.has(x)); if (sobra.length === m.length) return a; if (!sobra.length) return null;
  if (nome === 'tarefa_criar') return { ...a, titulos: lista(a.titulos).filter((t) => !feitas.has(`${nome}:${chave(t)}`)) }; if (nome === 'projeto_atualizar') return Object.fromEntries(Object.entries(a).filter(([k]) => !feitas.has(`${nome}:${k}`)));
  const ids = sobra.map((x) => x.split(':')[1]); if (nome === 'etapa_deslocar_datas') return { ...a, etapas: ids, a_partir_de: undefined }; if (nome === 'tarefa_atualizar') return { ...a, tarefa: undefined, tarefas: ids }; return a;
}
