// @ts-nocheck
/* O mapa de ações visto pela página: o que cada função exige, o que assume, onde é proibida e que botão aperta. */
import MAPA from '../mapa/acoes.json';
export { MAPA };
export const palavras = Object.fromEntries(Object.entries(MAPA.palavras).map(([k, v]) => [k, new Set(v.split(' '))]));
export const aviso = (k, nome = '') => MAPA.avisos[k].replace('{nome}', nome);
/** simples('É... Desce aí!') → 'e desce ai' */
export const simples = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

const da = (funcao) => MAPA.acoes.filter((a) => a.funcao === funcao);
const camposDe = new Map(Object.keys(MAPA.funcoes).map((f) => { const c = {}; da(f).forEach((a) => Object.entries(a.campos || {}).forEach(([k, v]) => { c[k] ??= v; })); return [f, c]; }));
const vazio = (v) => v === undefined || v === null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.some((x) => String(x).trim()));
/** Campos obrigatórios que a pessoa não disse e que não se deduzem. faltando('etapa_criar', { nome: 'X' }) → ['responsaveis', 'inicio', 'fim'] */
export const faltando = (funcao, args) => Object.entries(camposDe.get(funcao) || {}).filter(([k, c]) => (c.obrigatorio || (c.obrigatorio_sem && (vazio(args[c.obrigatorio_sem]) || args[c.obrigatorio_sem] === false))) && !c.assume && !Object.entries(c.menos_se || {}).some(([x, l]) => l.includes(args[x])) && vazio(args[k])).map(([k]) => k);
export const perguntaDe = (funcao, campo, muitos) => { const c = camposDe.get(funcao)[campo] || {}; return c.pergunta || (muitos && MAPA.perguntas[campo + '+']) || MAPA.perguntas[c.pergunta_chave || campo]; };
export const artigoDe = (funcao) => MAPA.funcoes[funcao].artigo || '';
export const imediata = (funcao) => !!MAPA.funcoes[funcao].imediata;
/** A função inteira é proibida com o projeto finalizado? */
export const proibidaNoFinalizado = (funcao) => { const l = da(funcao); return l.length > 0 && l.every((a) => a.proibida?.includes('finalizado')); };
export const botao = (nome) => MAPA.acoes.find((a) => a.acionar === nome);
export const acaoDe = (id) => MAPA.acoes.find((a) => a.id === id);
export const campoComOpcoes = (nome) => MAPA.acoes.filter((a) => a.opcoes_de === nome);
/** Valor fora da lista nunca é gravado. 'alta' vira 'Alta'; 'altíssima' sai e volta em `erros`. */
export function conferirValores(funcao, args) {
  const a = { ...args }, erros = [];
  const donos = camposDe.get(funcao); if (/_atualizar$/.test(funcao)) for (const k of Object.keys(a)) if (donos && !['corrige', 'tarefas', 'so_inicio'].includes(k) && !(k in donos)) { delete a[k]; erros.push(funcao === 'etapa_atualizar' && ['prioridade', 'tipo'].includes(k) ? `Etapa não tem ${k}: é do projeto (projeto_atualizar) ou de uma tarefa (tarefa_atualizar).` : funcao === 'tarefa_atualizar' && ['inicio', 'fim'].includes(k) ? 'Tarefa não tem data: a data é da etapa (etapa_atualizar).' : `${funcao} não tem ${k}.`); }
  for (const [k, c] of Object.entries(donos || {})) {
    const opcoes = c.enum || MAPA.tipos[c.tipo]?.enum; if (!opcoes || a[k] === undefined || a[k] === null) continue; if (a[k] === '') { delete a[k]; continue; }
    const certo = opcoes.find((o) => simples(o) === simples(String(a[k]))); if (certo) a[k] = certo; else if (String(a[k]) in MAPA.funcoes) delete a[k]; /* a IA pôs o nome da função no lugar do valor */ else { erros.push(`“${a[k]}” não é uma opção de ${k.replace(/_/g, ' ')}. As opções são ${opcoes.join(', ')}.`); delete a[k]; }
  }
  return { args: a, erros };
}
