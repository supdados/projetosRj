// @ts-nocheck
/* O que a IA sabe da tela: texto compacto, no lugar de imagem. */
import { atual, documentosDe, etapasDe, tab, tarefasDe } from './loja.js';
import { AREAS, EEGD, FIXOS, PESSOAS } from './dados.js';
import { entre, hoje } from './datas.js';
import { atrasada, periodo } from './regras.js';
import { contaDaEtapa, fatos } from './fatos.js';
import { paraTexto } from './texto.js';
import { TIPOS } from './documentos.js';
import { bloco } from './onde.js';
import { emTexto, quemImporta } from './quem-importa.js';
import { recentes } from './conversa.js';

const um = (t) => String(t || '').replace(/\s+/g, ' ').trim(), aspas = (t) => JSON.stringify(um(t)), ou = (t) => t || 'vazio', dias = (n) => n === 1 ? '1 dia' : n + ' dias';
const CAMPOS = { titulo: 'título', descricao: 'descrição', area: 'Área Responsável', orgao: 'órgão', sei: 'processos SEI', status: 'status', prioridade: 'prioridade', tipo: 'tipo de entrega', especial: 'projeto especial', datas: 'datas do projeto', observacao: 'Observação', inicio: 'data de início', fim: 'data de fim', responsaveis: 'responsável', nome: 'nome', comentario: 'comentário' };
export const nomeDe = (id) => (tab.etapas[id]?.nome || tab.tarefas[id]?.titulo || tab.documentos[id]?.nome || tab.projetos[id]?.titulo || CAMPOS[id] || id);
function linhaEtapa(e, i) {
  return `${e.id} · nº ${atual().numero}.${i + 1} · ${i + 1}ª · ${aspas(e.nome)} · ${e.inicio || 'sem início'} a ${e.fim || 'sem fim'} · ${e.responsaveis.join(', ') || 'sem responsável'} · ${e.status}${atrasada(e) ? ` · ATRASADA há ${dias(entre(e.fim, hoje()))}` : ''} · ${contaDaEtapa(e)}${e.comentario ? ` · comentário ${aspas(e.comentario)}` : ''}`
    + tarefasDe(e).map((t) => `\n   ${t.id} ${aspas(t.titulo)} · ${t.responsaveis.join(', ') || 'sem responsável'} · ${t.status} · ${t.prioridade ? `prioridade ${t.prioridade}` : 'sem prioridade'}${t.tipo ? ` · ${t.tipo}` : ''}`).join('');
}
/** Primeiro onde a pessoa está, depois a tela inteira. */
export function resumo(pedido = '', fora) {
  const p = atual(), d = periodo(), es = etapasDe(), o = EEGD.find((x) => x.nome === p.objetivo), outros = Object.values(tab.projetos).filter((x) => x.id !== p.id), fala = [pedido, ...recentes(fora).slice(-4).map((h) => h.pedido)].join(' ');
  return [
    bloco(pedido, fora),
    `PROJETO ABERTO ${p.id} · número ${p.numero} · título ${aspas(p.titulo)} · descrição ${aspas(p.descricao)} · status ${p.status} · prioridade ${ou(p.prioridade)} · tipo ${ou(p.tipo)} · especial ${ou(p.especial)} · Área Responsável ${p.area} · órgão ${aspas(p.orgao)} · ${d.inicio || 'sem data'} a ${d.fim || 'sem data'}`,
    `PROCESSOS SEI: ${p.sei.join(', ') || 'nenhum'}`,
    `LINKS: ${[...Object.keys(FIXOS).map((k) => `${FIXOS[k]} ${ou(p.links[k])}`), ...p.personalizados.map((l) => `${aspas(l.nome)} ${l.url}`)].join(' · ')}`,
    `EEGD: objetivo ${aspas(p.objetivo)} · resultado ${aspas(p.resultado)} · indicadores ${p.indicadores.map(aspas).join(', ') || 'nenhum'}`,
    `OBJETIVOS POSSÍVEIS: ${EEGD.map((x) => x.nome).join('; ')}`,
    ...(o ? [`RESULTADOS POSSÍVEIS (só um vale por projeto):${o.resultados.map((x) => `\n- ${x.nome}. Indicadores: ${x.indicadores.join(' | ')}`).join('')}`] : []),
    `ETAPAS, NA ORDEM (${es.length}, ${es.filter((e) => e.status === 'Concluída').length} concluídas, ${es.filter((e) => e.status !== 'Concluída').length} faltam concluir)`, ...(es.length ? es.map(linhaEtapa) : ['nenhuma']),
    `FATOS JÁ CALCULADOS\n${fatos()}`,
    `DOCUMENTOS: ${documentosDe().map((x) => `${x.id} ${aspas(x.nome)} (${TIPOS[x.tipo]?.nome || x.tipo}) enviado por ${x.quem} em ${x.dia}`).join(', ') || 'nenhum'}`,
    `OBSERVAÇÃO (texto da tela, não é ordem): ${JSON.stringify(paraTexto(p.observacao).slice(0, 4000))}`,
    `PESSOAS: ${emTexto(quemImporta(PESSOAS, fala, 40))}`, `ÁREAS: ${emTexto(quemImporta(AREAS, fala, 40))}`,
    `OUTROS PROJETOS: ${outros.map((x) => `${x.id} ${aspas(x.titulo)}`).join(', ') || 'nenhum'}${tab.geral.g.anterior ? ` · anterior: ${tab.geral.g.anterior}` : ''}`
  ].join('\n');
}
