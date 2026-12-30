/**
 * Porta das regras: o que o servidor aceitaria, conferido antes no espelho. A verdade é a API: cada recusa aqui tem a
 * rota dela, e o que escapar volta como erro da gravação. Mensagem de recusa é o texto que a pessoa lê.
 */
import { MOTIVO_DATAS_AUSENTES, MOTIVO_RESPONSAVEL_AUSENTE, motivoTarefasPendentes } from '$lib/utils/etapaPrecondicoes';
import { br, deslocar, entre, hoje, util } from '../nucleo/datas.js';
import { aviso } from '../nucleo/mapa.js';
import { ponteAtual } from '../ponte/atual';
import { aoContrario, mudarInicio, type Periodo } from '../ponte/diasUteis';
import type { EtapaEspelhada, LinkPersonalizado, ProjetoEspelhado, TarefaEspelhada } from '../ponte/tabelas';
import type { SituacaoDaEtapa } from '../ponte/tipos';
import { AREAS, PESSOAS, etapaVazia, tarefaVazia } from './dados';
import { atual, criar, etapasDe, idReal, por, tab, tarefasDe, tirar } from './loja';

export class Recusa extends Error {}
/** Recusa que a IA pode consertar sozinha (chamou com o dado errado). Regra do sistema, pessoa que não existe e exclusão nunca são. */
export class Corrigivel extends Recusa {}

const recusar = (motivo: string): never => {
	throw new Recusa(motivo);
};

/* Os textos do servidor: services/etapas_mutation.py, services/project_completion.py, routes/tasks/permissions.py. */
const SO_LEITURA = 'Você não tem permissão para editar este projeto.';
const SO_GESTOR = 'Você não tem permissão para concluir este projeto.';
const SO_VIGENTE = 'Apenas projetos com status "Vigente" podem ser concluídos.';
const FALTA_CONCLUIR = 'Todas as etapas devem estar iniciadas e concluídas para finalizar o projeto.';
const SO_AUTOR_FINALIZA = 'Apenas o criador da tarefa pode movê-la para Finalizada.';
const SO_AUTOR_EDITA = 'Somente o autor da tarefa ou um administrador pode editar descrição, prioridade e responsável.';
const SO_AUTOR_EXCLUI = 'Somente o autor da tarefa ou um administrador pode excluí-la.';
const REUNIAO = 'Reunião do Google só muda pelo calendário.';
const SEM_AREA = 'Selecione pelo menos uma área responsável para a etapa.';
const AREA_DE_FORA = 'Você não tem permissão para mover o projeto para este órgão.';

/* ---- Projeto ---- */
export const finalizado = (): boolean => atual().status === 'Finalizado';
export function exigirAberto(): void {
	if (!ponteAtual()?.pode.editar) recusar(SO_LEITURA);
	if (finalizado()) recusar(aviso('finalizado'));
}
export const abertas = (e: EtapaEspelhada): TarefaEspelhada[] => tarefasDe(e).filter((t) => t.status !== 'Finalizada');
export const atrasada = (e: EtapaEspelhada): boolean => e.status !== 'Concluída' && !!e.fim && e.fim < hoje();
export const todasConcluidas = (): boolean =>
	atual().etapas.length > 0 && etapasDe().every((e) => e.status === 'Concluída' || e.reuniao);
export function periodo(p = atual()): { inicio?: string; fim?: string; dias: number | null } {
	const datas = (k: 'inicio' | 'fim'): string[] => etapasDe(p).flatMap((e) => e[k] ?? []).sort();
	const inicio = datas('inicio')[0];
	const fim = datas('fim').at(-1);
	return { inicio, fim, dias: inicio && fim ? entre(inicio, fim) : null };
}

/** Só estas áreas podem ter um projeto "Inventário" (catalogs/inventario.py): o servidor apaga o especial nas outras. */
const COM_INVENTARIO = ['dirgn', 'dirpe', 'egpe', 'gerdg', 'proder', 'vpd', 'vpe', 'vpt'];

function mudarArea(campos: Partial<ProjetoEspelhado>): Partial<ProjetoEspelhado> {
	const { area } = campos;
	if (area === undefined || area === atual().area) return campos;
	if (!ponteAtual()?.pode.areasDoProjeto.some((a) => a.sigla === area)) recusar(AREA_DE_FORA);
	const perde = atual().especial === 'Inventário' && !COM_INVENTARIO.includes(area.toLowerCase());
	return perde && campos.especial === undefined ? { ...campos, especial: null } : campos;
}

function exigirConcluivel(): void {
	if (!ponteAtual()?.pode.concluir) recusar(SO_GESTOR);
	if (atual().status !== 'Vigente') recusar(SO_VIGENTE);
	if (!todasConcluidas()) recusar(FALTA_CONCLUIR);
}

export function mudarProjeto(campos: Partial<ProjetoEspelhado>): void {
	exigirAberto();
	if (campos.titulo !== undefined && !campos.titulo.trim()) recusar('O projeto precisa de um nome.');
	if (campos.status === 'Finalizado') exigirConcluivel();
	por('projetos', atual().id, mudarArea(campos));
}
export function reabrir(): void {
	if (!ponteAtual()?.pode.editar) recusar(SO_LEITURA);
	por('projetos', atual().id, { status: 'Vigente' });
}

/* ---- Etapas ---- */
function exigirComum(e: EtapaEspelhada): void {
	exigirAberto();
	if (e.reuniao) recusar(REUNIAO);
}
export function exigirEditavel(e: EtapaEspelhada): void {
	exigirComum(e);
	if (e.status === 'Concluída') recusar(aviso('etapa_concluida', e.nome));
}
/** Responsável de etapa é área; o app não aceita pessoa nem etapa sem nenhuma. */
function exigirAreas(nomes: string[]): void {
	const pessoa = nomes.find((n) => PESSOAS.includes(n) && !AREAS.includes(n));
	if (pessoa) recusar(`Etapa só tem área responsável. ${pessoa} pode ficar nas tarefas.`);
	if (!nomes.length) recusar('A etapa precisa de ao menos uma área responsável.');
}
/** O servidor leva fim de semana para a segunda; o espelho já mostra o dia que fica gravado. */
function comDatas(e: Periodo, campos: Partial<EtapaEspelhada>): Partial<EtapaEspelhada> {
	const certas = { ...campos };
	if (certas.inicio) certas.inicio = util(certas.inicio);
	if (certas.fim) certas.fim = util(certas.fim);
	if (aoContrario({ inicio: e.inicio, fim: e.fim, ...certas })) throw new Corrigivel('O fim ficaria antes do início.');
	return certas;
}
export function mudarEtapa(id: string, campos: Partial<EtapaEspelhada>): void {
	const e = tab.etapas[id];
	exigirEditavel(e);
	if (campos.responsaveis) exigirAreas(campos.responsaveis);
	if (campos.nome !== undefined && !campos.nome.trim()) recusar('A etapa precisa de um nome.');
	por('etapas', id, comDatas(e, campos));
}
/** Só o início mudou: o fim acompanha, com os mesmos dias úteis, como no servidor. */
export function datasNovas(
	e: Periodo,
	{ inicio, fim, so_inicio }: { inicio?: string | null; fim?: string | null; so_inicio?: boolean }
): Periodo {
	const acompanha = !!inicio && fim === undefined && !so_inicio;
	const novo: Periodo = acompanha
		? mudarInicio(e, inicio)
		: { inicio: inicio === undefined ? e.inicio : inicio && util(inicio), fim: fim === undefined ? e.fim : fim && util(fim) };
	if (!aoContrario(novo)) return novo;
	if (inicio && fim) throw new Corrigivel('O fim ficaria antes do início.');
	if (inicio) throw new Corrigivel(`O início ficaria depois do fim, que é ${br(novo.fim)}.`);
	throw new Corrigivel(`O fim ficaria antes do início, que é ${br(novo.inicio)}.`);
}
export const deslocada = (e: Periodo, n: number, unidade?: string): Periodo => ({
	inicio: e.inicio && util(deslocar(e.inicio, n, unidade)),
	fim: e.fim && util(deslocar(e.fim, n, unidade))
});
export function motivoParaNaoConcluir(e: EtapaEspelhada): string | null {
	if (!e.inicio || !e.fim) return MOTIVO_DATAS_AUSENTES;
	if (!e.responsaveis.length) return MOTIVO_RESPONSAVEL_AUSENTE;
	const n = abertas(e).length;
	return n ? motivoTarefasPendentes(n) : null;
}
export function statusEtapa(id: string, status: SituacaoDaEtapa): void {
	const e = tab.etapas[id];
	exigirComum(e);
	const motivo = status === 'Concluída' && motivoParaNaoConcluir(e);
	if (motivo) recusar(motivo);
	por('etapas', id, { status });
}
export function novaEtapa(campos: Partial<EtapaEspelhada>, antesDe?: string): string {
	exigirAberto();
	if (aoContrario({ inicio: campos.inicio ?? null, fim: campos.fim ?? null })) recusar('O fim ficaria antes do início.');
	const p = atual();
	/* O app não cria etapa sem área. Quem não disse qual fica com a do projeto; "sem área" não existe. */
	const responsaveis = campos.responsaveis?.length ? campos.responsaveis : AREAS.filter((a) => a === p.area);
	if (!responsaveis.length) recusar(SEM_AREA);
	exigirAreas(responsaveis);
	const id = criar('etapas', { ...etapaVazia, ...campos, responsaveis });
	const lista = [...p.etapas];
	const i = antesDe ? lista.indexOf(idReal(antesDe)) : -1;
	lista.splice(i < 0 ? lista.length : i, 0, id);
	por('projetos', p.id, { etapas: comReunioesNoLugar(p.etapas, lista) });
	return id;
}
/** Reunião não sai da posição em que está (`_renumber_etapas_pinning_meetings`): as outras é que andam em volta. */
export function comReunioesNoLugar(antes: string[], depois: string[]): string[] {
	const fixas = new Map(antes.flatMap((id, i) => (tab.etapas[id]?.reuniao ? [[i, id] as const] : [])));
	const livres = depois.filter((id) => !tab.etapas[id]?.reuniao);
	return depois.map((_, i) => fixas.get(i) ?? livres.shift()!);
}
/** As tarefas não são excluídas: ficam sem etapa, fora desta tela. */
export function excluirEtapa(id: string): void {
	const e = tab.etapas[id];
	exigirComum(e);
	const p = atual();
	por('projetos', p.id, { etapas: p.etapas.filter((x) => x !== e.id) });
	tirar('etapas', e.id);
}
export function moverEtapa(id: string, posicao: number): void {
	const e = tab.etapas[id];
	exigirAberto();
	if (e.reuniao) recusar(REUNIAO);
	const p = atual();
	const lista = p.etapas.filter((x) => x !== e.id);
	lista.splice(posicao, 0, e.id);
	por('projetos', p.id, { etapas: comReunioesNoLugar(p.etapas, lista) });
}

/* ---- Tarefas ---- */
function exigirPessoas(nomes: string[]): void {
	const area = nomes.find((n) => AREAS.includes(n) && !PESSOAS.includes(n));
	if (area) recusar(`Tarefa só tem pessoa responsável. ${area} pode ficar na etapa.`);
}
export function novaTarefa(etapa: string, campos: Partial<TarefaEspelhada>): string {
	exigirAberto();
	const e = tab.etapas[etapa];
	if (e.status === 'Concluída') recusar(`“${e.nome}” está concluída. Reabra a etapa para criar tarefas.`);
	exigirPessoas(campos.responsaveis ?? []);
	const id = criar('tarefas', { ...tarefaVazia, ...campos });
	por('etapas', e.id, { tarefas: [...e.tarefas, id] });
	return id;
}
const SO_DO_AUTOR = ['titulo', 'prioridade', 'responsaveis'] as const;
export function mudarTarefa(id: string, campos: Partial<TarefaEspelhada>): void {
	exigirAberto();
	const t = tab.tarefas[id];
	if (campos.titulo !== undefined && !campos.titulo.trim()) recusar('A tarefa precisa de um nome.');
	if (campos.responsaveis) exigirPessoas(campos.responsaveis);
	if (!t.minha) {
		if (campos.status === 'Finalizada' && t.status !== 'Finalizada') recusar(SO_AUTOR_FINALIZA);
		if (SO_DO_AUTOR.some((k) => campos[k] !== undefined)) recusar(SO_AUTOR_EDITA);
	}
	por('tarefas', id, campos);
}
export function moverTarefa(id: string, de: string, para: string): void {
	exigirAberto();
	const real = idReal(id);
	por('etapas', de, { tarefas: tab.etapas[de].tarefas.filter((x) => x !== real) });
	por('etapas', para, { tarefas: [...tab.etapas[para].tarefas, real] });
}
export function excluirTarefa(id: string): void {
	exigirAberto();
	const t = tab.tarefas[id];
	if (!t.minha) recusar(SO_AUTOR_EXCLUI);
	const e = etapasDe().find((x) => x.tarefas.includes(t.id));
	if (e) por('etapas', e.id, { tarefas: e.tarefas.filter((x) => x !== t.id) });
	tirar('tarefas', t.id);
}

/* ---- Outros projetos: ainda fora do assistente ---- */
export const novoProjeto = (_campos: Partial<ProjetoEspelhado>): string =>
	recusar('Ainda não sei criar projeto por aqui.');
export const abrirProjeto = (_id: string): void => recusar('Ainda não sei abrir outro projeto por aqui.');

/* ---- Texto falado → valor gravável ---- */
/** "430001 000120 2026" → "SEI-430001/000120/2026" */
export function numeroSei(t: string): string {
	const d = String(t).replace(/^\s*sei\s*[-:]?\s*/i, '').trim();
	const n = d.replace(/\D/g, '');
	if (n.length === 16) return `SEI-${n.slice(0, 6)}/${n.slice(6, 12)}/${n.slice(12)}`;
	if (/^\d+\/\d+\/\d{4}$/.test(d)) return 'SEI-' + d;
	return recusar(`O número SEI “${d}” está incompleto. O formato é 430001/000120/2026.`);
}
/** "github.com/x" → "https://github.com/x", como o servidor guarda (services/link_validation.py). */
export function endereco(t: string): string {
	const dito = String(t).trim().replace(/\s+/g, '');
	const url = /^https?:\/\//i.test(dito) ? dito.replace(/^https?/i, (p) => p.toLowerCase()) : `https://${dito}`;
	const h = URL.canParse(url) ? new URL(url) : null;
	const outroProtocolo = /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(dito) && !/^https?:/i.test(dito);
	if (!h || !h.hostname.includes('.') || h.username || outroProtocolo || url.length > 500) {
		return recusar(`“${t}” não é um endereço válido.`);
	}
	return url;
}

export type { LinkPersonalizado };
