// @ts-nocheck
/* A regra de prioridade. Pura: entra o estado da tela, sai a nota e os motivos de cada item. Não conhece a página nem o mapa.
   É este arquivo que vai para o assistente. Priorizar nunca é excluir: todo item que entra sai.

   Decide por camadas, em ordem, e não por soma: a camada de cima sempre ganha, e a de baixo só desempata. Nenhuma combinação de
   motivos fracos passa um forte.

   estado = {
     janelas: 0,                              quantas janelas estão abertas, uma por cima da outra
     ponteiro: { item, nome } | null,         onde a pessoa está: um lugar só. nome: 'Mouse', ou 'Seta' depois que o mouse virou a seta
     nome: 'e3' | null,                       o item que a pessoa disse pelo nome (o mapa não usa: não tem fala)
     assunto: 'e3' | null,                    de que se fala: a linha (etapa, tarefa, documento) ou o item
     pergunta: 'e3' | null,                   sobre o que o assistente acabou de perguntar e espera resposta
     itens: [{ id, linha, aVista, tarefaAberta, janela, solto, lista, secaoAberta }]
   }
   linha: etapa, tarefa ou documento a que o item pertence. janela: 0 é a página; 1, a primeira janela aberta; 2, a que está por cima dela.
   solto: recado ou balão, que nenhuma janela cobre. lista: está num menu, numa lista ou num campo aberto.
   secaoAberta: está num pedaço da página que a pessoa abriu e que não cobre o resto, como a observação expandida. */

const ehDele = (item, alvo) => !!alvo && (item.id === alvo || item.linha === alvo);
const naTela = (i, s) => i.solto || i.janela >= s.janelas; // o que está atrás de uma janela não conta como visto nem como apontado

/** A ordem, da camada mais forte para a mais fraca. valor: de 0 (não vale) a 3. Mudar a ordem é mudar as linhas de lugar. */
export const CAMADAS = [
  { id: 'nome', faixa: 'maxima', valor: (i, s) => ehDele(i, s.nome) ? 1 : 0, texto: () => 'Dito pelo nome' },
  { id: 'janela', faixa: 'maxima', valor: (i) => Math.min(3, i.janela), texto: (v, s) => s.janelas > 1 && v === s.janelas ? 'Janela de cima' : 'Janela aberta' },
  { id: 'pergunta', faixa: 'maxima', valor: (i, s) => ehDele(i, s.pergunta) ? 1 : 0, texto: () => 'Resposta à pergunta' },
  { id: 'lista', faixa: 'maxima', valor: (i) => i.lista ? 1 : 0, texto: () => 'Lista ou campo aberto' },
  { id: 'ponteiro', faixa: 'maxima', valor: (i, s) => !naTela(i, s) || !s.ponteiro ? 0 : i.id === s.ponteiro.item ? 2 : i.linha && i.linha === s.linhaDoPonteiro ? 1 : 0, texto: (v, s) => v === 2 ? `${s.ponteiro.nome} em cima` : `Mesma linha ${s.ponteiro.nome === 'Seta' ? 'da seta' : 'do mouse'}` },
  { id: 'tarefas', faixa: 'alta', valor: (i, s) => (i.tarefaAberta || i.secaoAberta) && i.aVista && naTela(i, s) ? 1 : 0, texto: (v, s, i) => i.secaoAberta ? 'Observação aberta' : 'Tarefas abertas' },
  { id: 'assunto', faixa: 'alta', valor: (i, s) => ehDele(i, s.assunto) ? 1 : 0, texto: () => 'Assunto da conversa' },
  { id: 'vista', faixa: 'media', valor: (i, s) => i.aVista && naTela(i, s) ? 1 : 0, texto: () => 'À vista' }
];
export const FAIXAS = [{ id: 'maxima', nome: 'Máxima' }, { id: 'alta', nome: 'Alta' }, { id: 'media', nome: 'Média' }, { id: 'baixa', nome: 'Baixa' }];
const faixa = (id) => FAIXAS.find((f) => f.id === id);
/* A faixa é a da camada mais forte que vale. Na mesma linha do ponteiro, ou assunto fora da tela, desce uma. */
function faixaDe(valores, item, estado) {
  const k = CAMADAS.findIndex((_, i) => valores[i]); if (k < 0) return faixa('baixa'); const c = CAMADAS[k];
  if (c.id === 'ponteiro' && valores[k] === 1) return faixa('alta'); if (c.id === 'assunto' && !(item.aVista && naTela(item, estado))) return faixa('media'); return faixa(c.faixa);
}
/** priorizar(estado) → Map(id → { nota, faixa, motivos: ['Mouse em cima', 'À vista'] }). A nota só serve para comparar: um algarismo por camada. */
export function priorizar(estado) {
  const s = { ...estado, linhaDoPonteiro: estado.itens.find((i) => i.id === estado.ponteiro?.item)?.linha };
  return new Map(estado.itens.map((i) => {
    const v = CAMADAS.map((c) => c.valor(i, s)), motivos = CAMADAS.map((c, k) => v[k] && c.texto(v[k], s, i)).filter(Boolean);
    if (!naTela(i, s)) motivos.push('Atrás da janela'); else if (!i.aVista) motivos.push('Fora da tela');
    return [i.id, { nota: v.reduce((n, x) => n * 4 + x, 0), faixa: faixaDe(v, i, s), motivos }];
  }));
}
