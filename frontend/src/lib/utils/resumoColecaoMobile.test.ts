import { describe, expect, it } from 'vitest';
import {
	abaLembradaDaColecao,
	detalheDaEtapaDoResumo,
	etapasAtrasadasDaColecao,
	faixasDoAndamento,
	lembrarAbaDaColecao,
	percentualConcluido,
	proximosPrazosDaColecao
} from './resumoColecaoMobile';
import type { CollectionCronogramaData } from '$lib/types/collections';

const andamento = (total: number, concluidas: number, andamentoN = 0, atrasadas = 0) => ({
	etapas_total: total,
	etapas_concluidas: concluidas,
	etapas_em_andamento: andamentoN,
	etapas_atrasadas: atrasadas
});

const cronograma: CollectionCronogramaData = {
	projetos: [
		{
			id: 3,
			nome: 'Painel DEGASE',
			orgao_sigla: 'SUPDADOS',
			sem_data: 0,
			etapas: [
				{ id: 30, nome: 'Homologação', data_inicio: '2026-08-01', data_fim: '2026-08-19', barra: 'vencida' },
				{ id: 31, nome: 'Entrega', data_inicio: '2026-12-01', data_fim: '2026-12-20', barra: 'execucao' },
				{ id: 32, nome: 'Levantamento', data_inicio: '2026-01-01', data_fim: '2026-02-01', barra: 'concluida' }
			]
		},
		{
			id: 10,
			nome: 'Dados Abertos',
			orgao_sigla: 'SUPEST',
			sem_data: 0,
			etapas: [
				{ id: 100, nome: 'Catálogo', data_inicio: '2026-07-01', data_fim: '2026-07-10', barra: 'vencida' },
				{ id: 101, nome: 'Publicação', data_inicio: '2027-01-05', data_fim: '2026-12-15', barra: 'prevista' }
			]
		}
	]
};

describe('faixasDoAndamento', () => {
	it('as 4 faixas na ordem da barra, zeradas inclusive', () => {
		expect(faixasDoAndamento(andamento(69, 62, 0, 6)).map((f) => `${f.rotulo}=${f.valor}`)).toEqual([
			'Concluídas=62',
			'Vigentes=0',
			'Atrasadas=6',
			'Não iniciadas=1'
		]);
	});
});

describe('percentualConcluido', () => {
	it('arredonda, sem dizer 100% com etapa aberta', () => {
		expect(percentualConcluido(andamento(69, 62))).toBe(90);
		expect(percentualConcluido(andamento(200, 199))).toBe(99);
		expect(percentualConcluido(andamento(4, 4))).toBe(100);
	});

	it('sem etapas, nada', () => {
		expect(percentualConcluido(andamento(0, 0))).toBeNull();
	});
});

describe('listas do cronograma', () => {
	it('atrasadas: só vencidas, a mais antiga primeiro', () => {
		expect(etapasAtrasadasDaColecao(cronograma).map((e) => e.id)).toEqual([100, 30]);
	});

	it('próximos prazos: em andamento e previstas, o prazo mais perto primeiro', () => {
		const proximas = proximosPrazosDaColecao(cronograma);
		expect(proximas.map((e) => e.id)).toEqual([101, 31]);
		expect(proximas.map((e) => e.situacao)).toEqual(['nao_iniciada', 'em_andamento']);
	});

	it('detalhe com o projeto e o prazo', () => {
		const [maisAntiga] = etapasAtrasadasDaColecao(cronograma);
		expect(detalheDaEtapaDoResumo(maisAntiga, '2026-12-06')).toBe('Dados Abertos · venceu há 149 dias');
		expect(detalheDaEtapaDoResumo({ ...maisAntiga, dataFim: '2026-12-05' }, '2026-12-06')).toBe(
			'Dados Abertos · venceu há 1 dia'
		);
		const [proxima] = proximosPrazosDaColecao(cronograma);
		expect(detalheDaEtapaDoResumo(proxima, '2026-12-06')).toBe('Dados Abertos · até 15/12');
		expect(detalheDaEtapaDoResumo({ ...proxima, dataFim: null }, '2026-12-06')).toBe('Dados Abertos');
	});
});

describe('código da etapa', () => {
	const comPosicoes = (posicoes: Readonly<Record<number, number | null>>): CollectionCronogramaData => ({
		projetos: cronograma.projetos.map((projeto) => ({
			...projeto,
			etapas: projeto.etapas.map((etapa) => ({ ...etapa, posicao: posicoes[etapa.id] }))
		}))
	});

	it('"projeto.posição" com a posição do servidor, não o lugar na lista', () => {
		const dados = comPosicoes({ 30: 19, 31: 21, 100: 4, 101: 7 });
		expect(etapasAtrasadasDaColecao(dados).map((e) => e.codigo)).toEqual(['10.4', '3.19']);
		expect(proximosPrazosDaColecao(dados).map((e) => e.codigo)).toEqual(['10.7', '3.21']);
	});

	it('servidor antigo, sem a posição: etapa sem código', () => {
		expect(etapasAtrasadasDaColecao(cronograma).map((e) => e.codigo)).toEqual([null, null]);
		expect(etapasAtrasadasDaColecao(comPosicoes({ 30: null, 100: null })).map((e) => e.codigo)).toEqual([
			null,
			null
		]);
	});
});

describe('aba lembrada', () => {
	it('abre no Resumo e lembra a aba por coleção', () => {
		expect(abaLembradaDaColecao(7)).toBe('resumo');
		lembrarAbaDaColecao(7, 'projetos');
		expect(abaLembradaDaColecao(7)).toBe('projetos');
		expect(abaLembradaDaColecao(8)).toBe('resumo');
	});
});
