import { describe, expect, it } from 'vitest';
import { corEmHexadecimal, hexDeCanais } from './corResolvida';

describe('hexDeCanais', () => {
	it('monta #rrggbb com dois dígitos por canal', () => {
		expect(hexDeCanais(239, 241, 243)).toBe('#eff1f3');
		expect(hexDeCanais(0, 0, 0)).toBe('#000000');
		expect(hexDeCanais(255, 255, 255)).toBe('#ffffff');
	});

	it('arredonda e limita cada canal a 0–255', () => {
		expect(hexDeCanais(256, -1, 15.6)).toBe('#ff0010');
	});
});

describe('corEmHexadecimal', () => {
	it('devolve null fora do navegador (sem document)', () => {
		expect(corEmHexadecimal('#eff1f3')).toBeNull();
	});
});
