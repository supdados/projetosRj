import { describe, expect, it } from 'vitest';
import {
	avisoDaImportacao,
	etapasDaPrevia,
	textoDaDuracao,
	textoDoTotalDaPrevia,
	totalDeDiasDaPrevia
} from './previaImportarModelo';

const MODELO = [
	{ name: 'Levantamento', order: 1, duration: 5 },
	{ name: 'Desenvolvimento', order: 2, duration: 1 },
	{ name: 'Homologação', order: 3, duration: 0 }
];

describe('etapasDaPrevia', () => {
	it('encadeia as etapas em dias úteis a partir da data de início', () => {
		// 11/12/2026 é sexta: 5 dias úteis vão até a quinta seguinte.
		expect(etapasDaPrevia(MODELO, '2026-12-11')).toEqual([
			{ order: 1, name: 'Levantamento', duration: 5, startLabel: '11/12/2026', endLabel: '17/12/2026' },
			{ order: 2, name: 'Desenvolvimento', duration: 1, startLabel: '18/12/2026', endLabel: '18/12/2026' },
			{ order: 3, name: 'Homologação', duration: 1, startLabel: '21/12/2026', endLabel: '21/12/2026' }
		]);
	});

	it('numera a partir de 1 mesmo o modelo gravado a partir de 0', () => {
		const doZero = MODELO.map((etapa) => ({ ...etapa, order: etapa.order - 1 }));
		expect(etapasDaPrevia(doZero, '2026-12-11').map((linha) => linha.order)).toEqual([1, 2, 3]);
	});

	it('início no fim de semana passa para a segunda', () => {
		expect(etapasDaPrevia([MODELO[0]], '2026-12-12')[0].startLabel).toBe('14/12/2026');
	});

	it('sem data válida ou sem etapas, lista vazia', () => {
		expect(etapasDaPrevia(MODELO, '')).toEqual([]);
		expect(etapasDaPrevia(MODELO, 'amanhã')).toEqual([]);
		expect(etapasDaPrevia([], '2026-12-11')).toEqual([]);
	});
});

describe('textos da prévia', () => {
	const linhas = etapasDaPrevia(MODELO, '2026-12-11');

	it('total com o plural do desktop', () => {
		expect(totalDeDiasDaPrevia(linhas)).toBe(7);
		expect(textoDoTotalDaPrevia(linhas)).toBe('Total: 3 etapas · 7 dias');
		expect(textoDoTotalDaPrevia(linhas.slice(1, 2))).toBe('Total: 1 etapa · 1 dia');
	});

	it('duração de cada linha', () => {
		expect(textoDaDuracao(1)).toBe('1 dia');
		expect(textoDaDuracao(5)).toBe('5 dias');
	});

	it('aviso de sucesso com a contagem do servidor', () => {
		expect(avisoDaImportacao(1)).toBe('1 etapa importada do modelo.');
		expect(avisoDaImportacao(9)).toBe('9 etapas importadas do modelo.');
	});
});
