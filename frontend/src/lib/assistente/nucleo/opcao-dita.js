// @ts-nocheck
/* A opção dita com o menu do app aberto vira a ação do campo. */
import { AREAS, ESPECIAIS, PESSOAS, PRIORIDADES, STATUS, STATUS_ETAPA, STATUS_TAREFA, TIPOS_ENTREGA, TIPOS_TAREFA } from './dados.js';

const DO_PROJETO = { status: ['status', () => STATUS], prioridade: ['prioridade', () => PRIORIDADES], tipo: ['tipo_entrega', () => TIPOS_ENTREGA], especial: ['projeto_especial', () => ESPECIAIS], area: ['area', () => AREAS] };
const DO_ITEM = { e: ['etapa', { status: STATUS_ETAPA, responsaveis: AREAS }], t: ['tarefa', { status: STATUS_TAREFA, prioridade: PRIORIDADES, tipo: TIPOS_TAREFA, responsaveis: PESSOAS }] };
/** pelaOpcao({ campo: 'prioridade', dono: 't3' }, 'Alta') → { nome: 'tarefa_atualizar', args: { tarefa: 't3', prioridade: 'Alta' } }; null: só o clique resolve. */
export function pelaOpcao(menu, nome) {
  if (!menu || !nome) return null; const { campo, dono } = menu;
  if (!dono) { const [k, valores] = DO_PROJETO[campo] || []; return k && valores().includes(nome) ? { nome: 'projeto_atualizar', args: { [k]: nome } } : null; }
  const [tipo, campos] = DO_ITEM[dono[0]] || []; if (!campos?.[campo]?.includes(nome)) return null; // homônimo ou "Sem prioridade": a lista da tela sabe qual é
  return { nome: `${tipo}_atualizar`, args: { [tipo]: dono, ...(campo === 'responsaveis' ? { responsaveis: [nome], responsaveis_modo: 'acrescentar' } : { [campo]: nome }) } };
}
