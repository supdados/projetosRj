import { describe, expect, it } from 'vitest';
import {
	alternarArea,
	areaMarcada,
	areasComAsMarcadasPrimeiro,
	mesmasAreas,
	siglasDasAreas
} from './areasDaEtapaMobile';
import type { EtapaResponsavelArea } from '$lib/types/projectDetail';

const SUPIM: EtapaResponsavelArea = { area_id: 28, label: 'SUPIM' };
const SES: EtapaResponsavelArea = { area_id: 12, label: 'SES' };
const OUTRAS: EtapaResponsavelArea = { area_id: null, label: 'Outras áreas' };

describe('alternarArea', () => {
	it('marca no fim, na ordem do toque', () => {
		expect(alternarArea([SUPIM], SES)).toEqual([SUPIM, SES]);
	});

	it('desmarca a que já estava', () => {
		expect(alternarArea([SUPIM, SES], SUPIM)).toEqual([SES]);
	});

	it('"Outras áreas" entra e sai como qualquer outra', () => {
		expect(alternarArea([SUPIM], OUTRAS)).toEqual([SUPIM, OUTRAS]);
		expect(alternarArea([OUTRAS], { area_id: null, label: 'Outras áreas' })).toEqual([]);
	});
});

describe('areaMarcada', () => {
	it('compara pelo id da área, como o desktop', () => {
		expect(areaMarcada([SUPIM], { area_id: 28 })).toBe(true);
		expect(areaMarcada([SUPIM], { area_id: null })).toBe(false);
	});
});

describe('mesmasAreas', () => {
	it('compara como conjunto (ordem não importa)', () => {
		expect(mesmasAreas([SUPIM, OUTRAS], [OUTRAS, SUPIM])).toBe(true);
		expect(mesmasAreas([SUPIM], [SUPIM, SES])).toBe(false);
	});
});

describe('siglasDasAreas', () => {
	it('as siglas separadas por vírgula; nada sem área', () => {
		expect(siglasDasAreas([SUPIM, SES])).toBe('SUPIM, SES');
		expect(siglasDasAreas([])).toBe('');
	});
});

describe('areasComAsMarcadasPrimeiro', () => {
	const lista = [
		{ id: 3, sigla: 'ASSESP' },
		{ id: 12, sigla: 'SES' },
		{ id: 28, sigla: 'SUPIM' }
	];

	it('as marcadas ao abrir sobem, o resto segue na ordem', () => {
		expect(areasComAsMarcadasPrimeiro(lista, [SUPIM]).map((a) => a.id)).toEqual([28, 3, 12]);
	});

	it('sem marcadas (ou só "Outras áreas"), a lista fica como está', () => {
		expect(areasComAsMarcadasPrimeiro(lista, [OUTRAS]).map((a) => a.id)).toEqual([3, 12, 28]);
	});
});
