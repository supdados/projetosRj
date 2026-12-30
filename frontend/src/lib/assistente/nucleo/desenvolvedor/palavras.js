// @ts-nocheck
/* A que ação leva cada palavra que muda de sentido. Pura: usa os itens e as notas de regra.js.
   Prioridade alta escolhe o item; não autoriza ação cara. */
export const PALAVRAS = [
  { palavra: 'Fecha', acoes: ['tela.fechar', 'observacao.encolher', 'tarefas.esconder', 'assistente.nao'], nada: 'Nada aberto para fechar' },
  { palavra: 'Abre', acoes: ['documento.abrir', 'documento.nova_aba', 'tarefas.mostrar', 'sei.abrir', 'observacao.expandir', 'link.abrir', 'opcoes.abrir'], nada: 'Nada para abrir' },
  { palavra: 'Conclui', acoes: ['assistente.sim', 'tarefa.status', 'etapa.concluir', 'projeto.concluir'], sim: /conclu/i, nada: 'Nada para concluir' },
  { palavra: 'Apaga', acoes: ['assistente.sim', 'documento.excluir', 'tarefa.excluir', 'etapa.excluir', 'sei.tirar', 'link.tirar', 'observacao.apagar', 'eegd.apagar'], sim: /exclu/i, nada: 'Nada para apagar' },
  { palavra: 'Adiciona', acoes: ['tarefa.criar', 'etapa.criar', 'link.adicionar', 'documento.adicionar', 'sei.adicionar'], nada: 'Nada para adicionar' }
];
/** O nome da ação em poucas palavras, para caber ao lado da palavra dita. */
export const CURTO = { 'tela.fechar': 'Fechar', 'observacao.encolher': 'Encolher', 'tarefas.esconder': 'Esconder tarefas', 'assistente.nao': 'Cancelar', 'documento.abrir': 'Abrir documento', 'documento.nova_aba': 'Abrir em nova aba', 'tarefas.mostrar': 'Mostrar tarefas', 'sei.abrir': 'Ver processos', 'observacao.expandir': 'Expandir', 'link.abrir': 'Abrir link', 'opcoes.abrir': 'Abrir opções', 'assistente.sim': 'Confirmar', 'tarefa.status': 'Concluir tarefa', 'etapa.concluir': 'Concluir etapa', 'projeto.concluir': 'Concluir projeto', 'documento.excluir': 'Excluir documento', 'tarefa.excluir': 'Excluir tarefa', 'etapa.excluir': 'Excluir etapa', 'sei.tirar': 'Tirar processo', 'link.tirar': 'Tirar link', 'observacao.apagar': 'Apagar observação', 'eegd.apagar': 'Apagar EEGD', 'tarefa.criar': 'Criar tarefa', 'etapa.criar': 'Criar etapa', 'link.adicionar': 'Adicionar link', 'documento.adicionar': 'Adicionar documento', 'sei.adicionar': 'Adicionar processo' };
/** Só excluir pede confirmação; o resto se faz na hora. */
export const CARAS = new Set(['etapa.excluir', 'tarefa.excluir', 'documento.excluir', 'link.tirar']);

/* A nota de quem está em volta conta: com o ponteiro numa tarefa, "fecha" acha a etapa dela. Empate se decide pelo próprio item. */
function candidatos({ palavra, acoes, sim }, itens, notas) {
  const nota = (i) => notas.get(i.id).nota, l = [];
  for (const i of itens) for (const acao of i.acoes) {
    if (!acoes.includes(acao) || (acao === 'assistente.sim' && !sim?.test(i.texto)) || (palavra === 'Conclui' && i.pronta)) continue;
    const perto = itens.filter((x) => i.linha ? x.linha === i.linha || x.pai === i.linha : x.grupo === i.grupo), melhor = perto.reduce((m, x) => nota(x) > nota(m) ? x : m, i);
    l.push({ acao, item: i, em: nota(melhor), propria: nota(i), motivos: notas.get(melhor.id).motivos });
  }
  return l.sort((a, b) => b.em - a.em || b.propria - a.propria || acoes.indexOf(a.acao) - acoes.indexOf(b.acao));
}
/** entender(PALAVRAS[0], itens, notas) → { palavra, como: 'faz' | 'confirma' | 'pergunta' | 'nada', acao, item, motivo, empate } */
export function entender(regra, itens, notas) {
  const l = candidatos(regra, itens, notas), [a] = l, { palavra } = regra; if (!a) return { palavra, como: 'nada', texto: regra.nada };
  const empate = l.filter((x) => x.em === a.em && x.propria === a.propria && (x.acao === a.acao || !a.item.linha || x.item.linha !== a.item.linha)); // duas ações na mesma linha não são dúvida: vale a primeira da ordem da palavra
  if (empate.length > 1) return { palavra, como: 'pergunta', empate };
  return { palavra, como: CARAS.has(a.acao) ? 'confirma' : 'faz', acao: a.acao, item: a.item, motivo: a.motivos[0] };
}
