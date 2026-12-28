import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { EtapaDoFluxo } from './etapasMobile';
import {
	MAXIMO_DE_TIJOLOS,
	OBJETO_NEUTRO,
	objetoDoProjeto,
	pecasDoProgresso,
	prazoNoResumo,
	secaoDoResumo
} from './resumoProjetoMobile';

const HOJE = '2026-12-28';

/** Etapa falsa nomeada: só o que o teste muda vem nos campos. */
function etapaFalsa(id: number, campos: Partial<EtapaDoFluxo> = {}): EtapaDoFluxo {
	return {
		id,
		descricao: `Etapa ${id}`,
		data_inicio: null,
		data_fim: null,
		iniciada: false,
		done: false,
		is_google_meeting: false,
		responsavel: null,
		responsaveis: [],
		...campos
	};
}

const concluida = (id: number) => etapaFalsa(id, { done: true, iniciada: true, data_fim: '2026-01-10' });
const vencida = (id: number, fim = '2026-07-21') => etapaFalsa(id, { data_fim: fim });
const emAndamento = (id: number, fim = '2027-01-10') => etapaFalsa(id, { iniciada: true, data_fim: fim });
const reuniao = (id: number) => etapaFalsa(id, { is_google_meeting: true, data_fim: '2026-01-01' });

describe('objetoDoProjeto', () => {
	it.each([
		['Sistema', 'servico_digital'],
		['Painel', 'dados'],
		['Fluxo Processual', 'tramitacao'],
		['Norma', 'processos'],
		['Instrumento de parceria', 'integracao']
	])('%s usa o objeto %s', (tipo, icone) => {
		expect(objetoDoProjeto(tipo)).toBe(`/static/img/colecoes/grande/${icone}-primary.webp`);
	});

	it('não depende de caixa nem de espaço em volta', () => {
		expect(objetoDoProjeto(' FLUXO PROCESSUAL ')).toBe(objetoDoProjeto('Fluxo Processual'));
	});

	it.each([['Outro'], [''], [null], [undefined], ['Tipo novo'], ['constructor']])(
		'%s cai na pasta',
		(tipo) => {
			expect(objetoDoProjeto(tipo)).toBe(OBJETO_NEUTRO);
		}
	);

	it('toda imagem existe em static/', () => {
		const tipos = ['Sistema', 'Painel', 'Fluxo Processual', 'Norma', 'Instrumento de parceria', null];
		for (const tipo of tipos) expect(existsSync(`..${objetoDoProjeto(tipo)}`), String(tipo)).toBe(true);
	});
});

describe('pecasDoProgresso', () => {
	it('um tijolo por etapa, na ordem do projeto e sem as reuniões', () => {
		const etapas = [concluida(1), vencida(2), reuniao(3), concluida(4), emAndamento(5)];
		expect(pecasDoProgresso(etapas, HOJE)).toEqual([
			{ tom: 'concluida', peso: 1 },
			{ tom: 'vencida', peso: 1 },
			{ tom: 'concluida', peso: 1 },
			{ tom: 'aberta', peso: 1 }
		]);
	});

	it('30 etapas ainda são tijolos; 31 viram a barra contínua', () => {
		const trinta = Array.from({ length: MAXIMO_DE_TIJOLOS }, (_, i) => (i % 2 ? vencida(i) : concluida(i)));
		expect(pecasDoProgresso(trinta, HOJE)).toHaveLength(30);
		expect(pecasDoProgresso([...trinta, emAndamento(99)], HOJE)).toEqual([
			{ tom: 'concluida', peso: 15 },
			{ tom: 'vencida', peso: 15 },
			{ tom: 'aberta', peso: 1 }
		]);
	});

	it('a barra contínua não tem faixa vazia', () => {
		const todas = Array.from({ length: 40 }, (_, i) => concluida(i));
		expect(pecasDoProgresso(todas, HOJE)).toEqual([{ tom: 'concluida', peso: 40 }]);
	});
});

describe('secaoDoResumo', () => {
	it('vencidas primeiro, da mais antiga para a mais nova, no empate a ordem do projeto', () => {
		const etapas = [concluida(1), vencida(19), vencida(20, '2026-07-24'), vencida(21), emAndamento(5)];
		const secao = secaoDoResumo(etapas, HOJE);
		expect(secao?.rotulo).toBe('Vencidas');
		expect(secao?.etapas.map((e) => e.id)).toEqual([19, 21, 20]);
	});

	it('sem vencidas mostra as em andamento, e sem elas as a fazer', () => {
		const semPrazo = etapaFalsa(7);
		const aFazer = etapaFalsa(8, { data_fim: '2027-02-01' });
		expect(secaoDoResumo([semPrazo, aFazer, emAndamento(5)], HOJE)?.grupo).toBe('em_andamento');
		const secao = secaoDoResumo([semPrazo, aFazer], HOJE);
		expect(secao?.rotulo).toBe('A fazer');
		expect(secao?.etapas.map((e) => e.id)).toEqual([8, 7]);
	});

	it('some com tudo concluído, sem etapas ou só com reunião', () => {
		expect(secaoDoResumo([concluida(1), concluida(2)], HOJE)).toBeNull();
		expect(secaoDoResumo([], HOJE)).toBeNull();
		expect(secaoDoResumo([reuniao(1)], HOJE)).toBeNull();
	});
});

describe('prazoNoResumo', () => {
	it('vencida conta os dias; a do prazo usa a legenda da aba Etapas', () => {
		expect(prazoNoResumo(vencida(1), HOJE)).toEqual({ texto: 'Venceu há 160 dias', perigo: true });
		expect(prazoNoResumo(emAndamento(2, '2026-12-30'), HOJE)).toEqual({ texto: 'Até 30/12', perigo: false });
		expect(prazoNoResumo(etapaFalsa(3), HOJE)).toBeNull();
	});
});
