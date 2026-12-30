// @ts-nocheck
/* A tela como as frases prontas a enxergam: nomes, ids e o que está sendo perguntado. Só leitura. */
import { atual, documentosDe, etapasDe, tab, tarefasDe } from './loja.js';
import { AREAS, PESSOAS } from './dados.js';
import { hoje } from './datas.js';
import { finalizado } from './regras.js';
import { falta, pendentes } from './pendencias.js';

/** apontados: o que está sob o mouse e o último item mexido ('e3.inicio' vale 'e3'). */
export function telaAgora(apontados = []) {
  const es = etapasDe(), abertos = pendentes().filter((x) => falta(x).length);
  return {
    hoje: hoje(), itens: { etapa: es.map((e) => ({ id: e.id, nome: e.nome, quem: e.responsaveis })), tarefa: es.flatMap((e) => tarefasDe(e).map((t) => ({ id: t.id, nome: t.titulo, de: e.id, quem: t.responsaveis }))), documento: documentosDe().map((d) => ({ id: d.id, nome: d.nome.replace(/\.\w+$/, '') })) },
    pessoas: PESSOAS, areas: AREAS, sei: atual().sei, finalizado: finalizado(), apontados: apontados.filter(Boolean).map((r) => r.split('.')[0]).filter((id) => tab.etapas[id] || tab.tarefas[id] || tab.documentos[id]),
    pendente: abertos.length === 1 ? { funcao: abertos[0].funcao, falta: falta(abertos[0]) } : abertos.length ? { funcao: '', falta: abertos.flatMap(falta) } : null
  };
}
