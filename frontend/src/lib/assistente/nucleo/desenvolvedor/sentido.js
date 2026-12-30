// @ts-nocheck
/* O que cada palavra faria agora. É o único ponto que decide isso no painel.
   As leituras são as do assistente, na ordem dele: a pergunta aberta, o verbo conforme a tela (verbo.js) e a frase pronta. Quando nenhuma decide, a fala
   vai para a IA ('ia'), e o que aparece é só o item que está na frente, pelas regras de palavras.js. */
import { peloVerbo, planejarAgora, temPergunta } from '../maestro.js';
import { temAberto } from '../andar.js';
import { vago } from '../apoio.js';
import * as conversa from '../conversa.js';
import { CARAS, CURTO, entender, PALAVRAS } from './palavras.js';
export { CARAS, CURTO, PALAVRAS };
const ABERTO = ['tela.fechar', 'observacao.encolher', 'tarefas.esconder'], aberto = (itens) => { for (const a of ABERTO) { const item = itens.find((i) => i.acoes.includes(a) && (a !== 'tela.fechar' || i.emCima)); if (item) return [a, item]; } return []; };
/** sentidoDe(PALAVRAS[0], itens, notas, { sobre, acaoDaChamada }) → { palavra, como: 'faz' | 'confirma' | 'pergunta' | 'diz' | 'ia' | 'nada', acao, nome, item, motivo, empate, texto }.
    sobre: o item em que o ponteiro está. nome: só quando o do mapa não diz o que vai acontecer. */
export function sentidoDe(regra, itens, notas, { sobre, acaoDaChamada }) {
  const { palavra } = regra, daqui = entender(regra, itens, notas); if (palavra === 'Fecha' && temPergunta() && (daqui.acao === 'assistente.nao' || !temAberto())) return daqui.acao === 'assistente.nao' ? daqui : { palavra, como: 'nada', texto: regra.nada }; // a pergunta aberta vem antes de tudo
  if (temPergunta() && /^assistente\./.test(daqui.acao || '')) return daqui; let v = peloVerbo(palavra); if (v?.dizer) return { palavra, como: 'diz', texto: v.dizer, item: itens.find((i) => i.id === sobre) || null };
  if (!v) { const x = planejarAgora(palavra)?.plano[0]; v = x && { funcao: x.funcao, args: x.args || {} }; }
  if (!v) { const q = !temPergunta() && !conversa.foco().length && vago(palavra); return q ? { palavra, como: 'diz', texto: `${q.verbo} o quê?` } : { ...daqui, como: 'ia' }; }
  const a = acaoDaChamada({ nome: v.funcao, args: v.args }) || v.acao || {}, alvo = [v.args.etapas, v.args.etapa, v.args.tarefas, v.args.tarefa, v.args.documento].flat().find(Boolean), dele = itens.filter((i) => !alvo || i.linha === alvo); if (!dele.length) return daqui; // a seta ficou num item que não existe mais
  if (!alvo && a.id === 'etapa.concluir') return { palavra, como: 'pergunta', empate: itens.filter((i) => i.acoes.includes(a.id) && !i.pronta).map((item) => ({ item })) }; // qual delas, quem pergunta é a tela
  if (a.id === 'tela.fechar') { const [acao, item] = aberto(itens); return item ? { palavra, como: 'faz', acao, item, motivo: notas.get(item.id).motivos[0] } : { palavra, como: 'nada', texto: regra.nada }; }
  const vazia = palavra === 'Apaga' && !/\.(?:excluir|apagar|tirar)$/.test(a.id), item = (vazia && dele.find((i) => i.id === sobre)) || dele.find((i) => i.acoes.includes(a.id)) || dele[0] || null; if (palavra === 'Conclui' && item?.pronta) return { palavra, como: 'nada', texto: 'Já concluída' };
  return { palavra, como: CARAS.has(a.id) ? 'confirma' : 'faz', acao: a.id, ...(vazia && { nome: 'Esvaziar o campo' }), item, motivo: item ? notas.get(item.id).motivos[0] : '' };
}
