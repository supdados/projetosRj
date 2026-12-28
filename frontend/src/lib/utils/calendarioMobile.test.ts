import { describe, expect, it } from 'vitest';
import {
	dataNoChip,
	diaDesativado,
	hojeIsoLocal,
	marcaDoDia,
	mesDaData,
	mesVizinho,
	nomeAcessivelDoDia,
	nomeDoMes,
	semanasDoMes
} from './calendarioMobile';

describe('semanasDoMes', () => {
	it('dezembro de 2026 começa na terça e tem 5 semanas', () => {
		const semanas = semanasDoMes({ ano: 2026, mes: 11 });
		expect(semanas).toHaveLength(5);
		expect(semanas[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
		expect(semanas[4]).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null]);
	});

	it('fevereiro bissexto tem 29 dias', () => {
		const dias = semanasDoMes({ ano: 2028, mes: 1 }).flat().filter(Boolean);
		expect(dias.at(-1)).toBe('2028-02-29');
	});
});

describe('meses', () => {
	it('nome, mês da data e vizinhos virando o ano', () => {
		expect(nomeDoMes({ ano: 2026, mes: 11 })).toBe('Dezembro 2026');
		expect(mesDaData('2026-12-07')).toEqual({ ano: 2026, mes: 11 });
		expect(mesVizinho({ ano: 2026, mes: 11 }, 1)).toEqual({ ano: 2027, mes: 0 });
		expect(mesVizinho({ ano: 2026, mes: 0 }, -1)).toEqual({ ano: 2025, mes: 11 });
	});
});

describe('diaDesativado', () => {
	it('escolhendo o fim, os dias antes do início saem', () => {
		expect(diaDesativado('2026-12-06', 'fim', '2026-12-07', null)).toBe(true);
		expect(diaDesativado('2026-12-07', 'fim', '2026-12-07', null)).toBe(false);
	});

	it('escolhendo o início, os dias depois do fim saem', () => {
		expect(diaDesativado('2026-12-19', 'inicio', '2026-12-07', '2026-12-18')).toBe(true);
		expect(diaDesativado('2026-12-19', 'inicio', '2026-12-07', null)).toBe(false);
	});

	it('com o fim andando junto, dá para adiar o início para além do prazo', () => {
		expect(diaDesativado('2026-12-19', 'inicio', '2026-12-07', '2026-12-18', true)).toBe(false);
		expect(diaDesativado('2026-12-06', 'fim', '2026-12-07', '2026-12-18', true)).toBe(true);
	});
});

describe('marcaDoDia', () => {
	it('anel no início, cheio no fim, faixa entre', () => {
		expect(marcaDoDia('2026-12-07', '2026-12-07', '2026-12-18')).toBe('inicio');
		expect(marcaDoDia('2026-12-18', '2026-12-07', '2026-12-18')).toBe('fim');
		expect(marcaDoDia('2026-12-10', '2026-12-07', '2026-12-18')).toBe('entre');
		expect(marcaDoDia('2026-12-20', '2026-12-07', '2026-12-18')).toBeNull();
		expect(marcaDoDia('2026-12-07', '2026-12-07', '2026-12-07')).toBe('unico');
		expect(marcaDoDia('2026-12-07', '2026-12-07', null)).toBe('inicio');
	});
});

describe('textos', () => {
	it('chip, hoje local e nome acessível', () => {
		expect(dataNoChip('2026-12-04')).toBe('04/12/2026');
		expect(hojeIsoLocal(new Date(2026, 11, 4, 23, 30))).toBe('2026-12-04');
		expect(nomeAcessivelDoDia('2026-12-07')).toBe('7 de dezembro de 2026');
	});
});
