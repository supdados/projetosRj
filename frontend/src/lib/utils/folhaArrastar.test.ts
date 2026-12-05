import { describe, expect, it } from 'vitest';
import { deslocamentoDaFolha, deveFecharAoSoltar } from './folhaArrastar';

describe('deslocamentoDaFolha', () => {
	it('desce com o dedo e não sobe acima da base', () => {
		expect(deslocamentoDaFolha(40)).toBe(40);
		expect(deslocamentoDaFolha(-30)).toBe(0);
	});
});

describe('deveFecharAoSoltar', () => {
	it('fecha ao passar do limite, mesmo devagar', () => {
		expect(deveFecharAoSoltar(100, 0.1, 600)).toBe(true);
	});

	it('em folha baixa o limite é 30% da altura', () => {
		expect(deveFecharAoSoltar(70, 0.1, 200)).toBe(true);
		expect(deveFecharAoSoltar(50, 0.1, 200)).toBe(false);
	});

	it('peteleco para baixo fecha com pouco arrasto', () => {
		expect(deveFecharAoSoltar(24, 0.9, 600)).toBe(true);
	});

	it('toque trêmulo ou arrasto curto devolve a folha', () => {
		expect(deveFecharAoSoltar(8, 2, 600)).toBe(false);
		expect(deveFecharAoSoltar(40, 0.2, 600)).toBe(false);
		expect(deveFecharAoSoltar(0, 0, 600)).toBe(false);
	});
});
