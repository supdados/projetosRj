import { describe, expect, it } from 'vitest';
import { rolagemParaMostrar } from './mostrarCartao';

const pagina = {
	topo: 306,
	fim: 855,
	area: 49,
	janela: 871,
	fimDoResumo: 158,
	fimDoCabecalho: 235,
	rolado: 0,
	aRolar: 900
};

/** A mesma página, já rolada. */
const rolada = (px: number, m = pagina) => ({
	...m,
	topo: m.topo - px,
	fim: m.fim - px,
	fimDoCabecalho: m.fimDoCabecalho - px,
	rolado: px,
	aRolar: m.aRolar - px
});

describe('mostrar o cartão inteiro ao expandir', () => {
	it('não rola quando ele já está à vista', () => {
		expect(rolagemParaMostrar(pagina)).toBe(0);
		expect(rolagemParaMostrar(rolada(100))).toBe(0);
	});

	it('desce só o que falta para a barra do pé aparecer', () => {
		expect(rolagemParaMostrar({ ...pagina, fim: 926 })).toBe(55);
	});

	it('sobe só o que falta para o alto aparecer, sem o resumo por cima', () => {
		expect(rolagemParaMostrar(rolada(400))).toBe(-215);
	});

	it('com o cabeçalho longe do cartão, para logo abaixo do resumo', () => {
		expect(rolagemParaMostrar(rolada(400, { ...pagina, fimDoCabecalho: 100 }))).toBe(-252);
	});

	it('cartão alto: para antes de o resumo do projeto surgir e cobrir o alto', () => {
		const alto = { ...pagina, fim: 1050 };
		expect(rolagemParaMostrar(alto)).toBe(179);
		expect(rolagemParaMostrar(rolada(400, alto))).toBe(-215);
	});

	it('não cabe na janela, ou a página não rola o bastante', () => {
		expect(rolagemParaMostrar({ ...pagina, fim: 1100 })).toBeNull();
		expect(rolagemParaMostrar({ ...pagina, fim: 926, aRolar: 20 })).toBeNull();
	});
});
