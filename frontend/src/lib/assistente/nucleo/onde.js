// @ts-nocheck
/* O estado da página para a regra de prioridade (prioridade.js), e os dois usos dele: ordenar candidatos e dizer à IA onde a pessoa está. */
import { atual, documentosDe, etapaDaTarefa, etapasDe, tab } from './loja.js';
import { CAMADAS, priorizar } from './prioridade.js';
import { todasTarefas } from './procurar.js';
import { docAberto } from './documentos.js';
import { aVista, campoDoMenu, tarefasAbertas } from './tela.js';
import { NOMES_DAS_CAMADAS, camadas as abertas } from '../portas/camadas';
import * as conversa from './conversa.js';
import * as lugar from './lugar.js';
import { contar } from './olheiro.js';

const nomeDe = (id) => tab.etapas[id]?.nome || tab.tarefas[id]?.titulo || tab.documentos[id]?.nome || id;
/** O item que a fala diz pelo nome, quando um só casa melhor: "testes com usuários" → e5. null com empate ou sem nome. */
export function ditoPeloNome(fala) {
  if (!fala) return null; const l = [...etapasDe(), ...todasTarefas(), ...documentosDe()].map(({ id }) => ({ id, n: lugar.palavrasDitas(fala, nomeDe(id)) })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  return l.length && l[0].n > (l[1]?.n || 0) ? l[0].id : null;
}
/** O que está aberto agora: o documento, a observação expandida, o menu e as janelas, de baixo para cima. */
export function aberto() {
  const l = abertas(); return { doc: docAberto()?.id || null, observacao: l.some((c) => c.nome === 'observacao'), menu: campoDoMenu(), janelas: l.filter((c) => c.janela).map((c) => c.nome) };
}
/* Em que janela o item está: a gaveta mostra a etapa e as tarefas dela; a prévia e a janela, os documentos. 0 é a página. */
function nivel(a, id, mae) {
  const onde = id === a.doc ? 'documento' : id[0] === 'd' ? 'previa' : tarefasAbertas.has(mae || id) ? 'tarefas' : ''; return a.janelas.lastIndexOf(onde) + 1;
}
/** O estado que prioridade.js espera, lido da página. fora: falas que não contam (as que o pedido completa, e ele mesmo). */
export function estadoDaTela(fala = '', fora) {
  const a = aberto(), p = lugar.ponteiro(), assunto = conversa.daConversa(fora), janelas = a.janelas.length, /* a observação expandida é uma seção aberta: não cobre o resto da página */ dono = a.menu?.dono;
  const item = (id, mae) => ({ id, linha: id, aVista: aVista(id), tarefaAberta: tarefasAbertas.has(mae || id), janela: nivel(a, id, mae), solto: false, lista: id === dono });
  const itens = [...etapasDe().flatMap((e) => [item(e.id), ...e.tarefas.map((t) => item(t, e.id))]), ...documentosDe().map((d) => item(d.id))]; if (a.doc) { const i = itens.find((x) => x.id === a.doc); if (i) i.aVista = true; }
  return { janelas, ponteiro: p?.id ? { item: p.id, nome: p.por } : null, nome: ditoPeloNome(fala), assunto: assunto.length === 1 ? assunto[0] : null, pergunta: conversa.perguntado(), itens };
}
/** Ordena candidatos pelo lugar: ordenar(['e4', 'e5'], { fala: 'conclui os testes' })
    → { ordem: ['e5', 'e4'], primeiro: 'e5', folga: true, por: 'ponteiro', motivos: { e5: ['Mouse em cima', 'À vista'], e4: ['Fora da tela'] } }.
    folga: o primeiro ganha do segundo em alguma camada. false: empate, a pergunta é da pessoa. Todos os que entram saem.
    por: a camada que decidiu (id de CAMADAS). 'vista' é a mais fraca. */
export function ordenar(ids, { fala = '', estado = estadoDaTela(fala) } = {}) {
  const notas = priorizar(estado), nota = (id) => notas.get(id)?.nota ?? 0, ordem = [...new Set(ids)].sort((a, b) => nota(b) - nota(a)), motivos = Object.fromEntries(ordem.map((id) => [id, notas.get(id)?.motivos || []]));
  if (ordem.length < 2) return { ordem, primeiro: ordem[0] || null, folga: ordem.length === 1, por: null, motivos };
  const camadas = (id) => { const i = estado.itens.find((x) => x.id === id), s = { ...estado, linhaDoPonteiro: estado.ponteiro?.item }; return CAMADAS.map((c) => i ? c.valor(i, s) : 0); }, [x, y] = ordem.map(camadas), k = x.findIndex((v, i) => v !== y[i]);
  return { ordem, primeiro: ordem[0], folga: k >= 0, por: k < 0 ? null : CAMADAS[k].id, motivos };
}
/** O item que o lugar decide entre estes, ou null no empate, quando a pergunta é da pessoa. A seta que parou no primeiro de vários citados não escolheu nenhum.
    caro: concluir não se decide só por estar à vista. */
export function lugarDecide(ids, { fala = '', caro = false } = {}) { const l = [...new Set(ids)], r = ordenar(l, { fala }), p = lugar.ponteiro(); return !r.folga || caro && r.por === 'vista' || l.length > 1 && r.por === 'ponteiro' && p?.por === 'Seta' && conversa.daConversa().length > 1 ? null : r.primeiro; }
/** Entre itens de nome parecido: o que o lugar aponta, ou todos quando ele não decide. meio(lista): o que a conversa sabe entra antes de "à vista", o motivo mais fraco. */
export function desempatar(itens, fala, meio = (l) => l) {
  if (itens.length < 2) return itens; const r = ordenar(itens.map((x) => x.id), { fala }), so = () => itens.filter((x) => x.id === r.primeiro), fica = (l) => { contar('desempate', { ...r, ficaram: l.map((x) => x.id) }); return l; }; if (r.folga && r.por !== 'vista') return fica(so());
  const l = meio(itens); return fica(l.length === 1 ? l : r.folga ? so() : l);
}

/* ---- Para a IA ---- */
const CAMPO = { inicio: 'data de início', fim: 'data de fim', responsaveis: 'responsável', comentario: 'comentário', titulo: 'título', descricao: 'descrição', area: 'Área Responsável', orgao: 'órgão', observacao: 'Observação', tipo: 'tipo', especial: 'projeto especial' }, campoDe = (c) => CAMPO[c] || c, MAXIMO = 5;
/** O bloco que abre a TELA: poucos itens, do mais forte ao mais fraco, com o motivo de cada um. */
export function bloco(fala, fora) {
  const s = estadoDaTela(fala, fora), notas = priorizar(s), a = aberto(), p = lugar.ponteiro(), campo = p?.ref.split('.')[1]; contar('bloco', { estado: s, notas });
  const forte = (i) => { const m = notas.get(i.id).motivos.filter((x) => !/^(?:À vista|Fora da tela|Atrás da janela)$/.test(x)); return i.id[0] === 't' && String(m) === 'Tarefas abertas' ? [] : m; }; // as tarefas de uma lista aberta já estão ditas na etapa
  const l = s.itens.map((i) => ({ id: i.id, m: forte(i), nota: notas.get(i.id).nota, longe: !i.aVista })).filter((x) => x.m.length).sort((x, y) => y.nota - x.nota).slice(0, MAXIMO), vistas = s.itens.filter((i) => i.id[0] === 'e' && i.aVista && !s.janelas).map((i) => i.id);
  const linhas = l.map((x) => `- ${x.id} ${JSON.stringify(nomeDe(x.id))}: ${x.m.map((t) => /em cima$/.test(t) && campo ? `${t} (${campoDe(campo)})` : t).join(', ').toLowerCase()}${x.longe ? ', fora da tela' : ''}`);
  if (p && !p.id) linhas.push(`- ${campoDe(p.ref)} do projeto: ${p.por.toLowerCase()} em cima`);
  const outras = a.janelas.filter((n) => !['documento', 'tarefas'].includes(n)).map((n) => NOMES_DAS_CAMADAS[n]);
  const abertos = [a.doc && `DOCUMENTO ABERTO ${a.doc}`, ...outras, a.observacao && 'observação expandida', a.menu && `menu ${campoDe(a.menu.campo)}`, tarefasAbertas.size && `tarefas de ${[...tarefasAbertas].join(', ')}`].filter(Boolean);
  return `ONDE A PESSOA ESTÁ (nome dito no PEDIDO vale mais, mesmo fora da tela; o lugar decide entre parecidos)\n${linhas.length ? `${linhas.join('\n')}\n` : ''}Aberto: ${abertos.join(' · ') || 'nada'} · Etapas à vista: ${vistas.join(', ') || 'nenhuma'}`;
}
