import { describe, expect, it } from 'vitest';
import { documentoDeTeste } from '$lib/observacao/dadosDeTeste';
import { caixaDoPapel, lugarDoCartao, paraMostrar } from './lugarDaMiniatura';

const JANELA = { width: 1400, height: 800 };
const citacaoEm = (left: number, top: number) => ({ left, top, width: 200, height: 20 });

describe('lugarDoCartao', () => {
	const cartao = { width: 260, height: 340 };

	it('fica acima e centrado quando cabe', () => {
		expect(lugarDoCartao(citacaoEm(600, 500), cartao, JANELA)).toEqual({
			left: 570,
			top: 154,
			acima: true
		});
	});

	it('perto do alto, vai para baixo', () => {
		expect(lugarDoCartao(citacaoEm(600, 200), cartao, JANELA)).toMatchObject({
			top: 226,
			acima: false
		});
	});

	it('não passa das bordas dos lados', () => {
		expect(lugarDoCartao(citacaoEm(0, 500), cartao, JANELA).left).toBe(8);
		expect(lugarDoCartao(citacaoEm(1300, 500), cartao, JANELA).left).toBe(1132);
	});
});

describe('caixaDoPapel', () => {
	it('com miniatura é grande; só com a arte, pequena', () => {
		const citacao = citacaoEm(600, 500);
		expect(caixaDoPapel(true, citacao, JANELA, 18)).toEqual({ width: 240, height: 320 });
		expect(caixaDoPapel(false, citacao, JANELA, 18)).toEqual({ width: 120, height: 170 });
	});

	it('em janela baixa encolhe até caber no lado maior, sem tapar a citação', () => {
		const janela = { width: 1400, height: 420 };
		const citacao = citacaoEm(600, 200);
		const papel = caixaDoPapel(true, citacao, janela, 18);
		const { top, acima } = lugarDoCartao(citacao, { width: 258, height: papel.height + 18 }, janela);
		expect(acima).toBe(false);
		expect(top).toBeGreaterThanOrEqual(220);
		expect(top + papel.height + 18).toBeLessThanOrEqual(420);
	});
});

describe('paraMostrar', () => {
	const documento = documentoDeTeste({ url_miniatura: '/api/documentos/7/miniatura' });

	it('mantém a miniatura que abre', () => {
		expect(paraMostrar(documento, new Set())).toBe(documento);
	});

	it('troca pela arte a miniatura que não abriu', () => {
		const quebradas = new Set(['/api/documentos/7/miniatura']);
		expect(paraMostrar(documento, quebradas).url_miniatura).toBeNull();
	});
});
