import { describe, expect, it } from 'vitest';
import { crescerComTexto } from './crescerComTexto';

/** Campo falso: a altura do conteúdo é `scrollHeight`; guarda os ouvintes. */
class CampoDeTextoFalso {
	style = { height: '' };
	scrollHeight = 44;
	ouvintes = new Map<string, () => void>();

	addEventListener(tipo: string, ouvinte: () => void): void {
		this.ouvintes.set(tipo, ouvinte);
	}

	removeEventListener(tipo: string): void {
		this.ouvintes.delete(tipo);
	}
}

const montar = (campo: CampoDeTextoFalso) =>
	crescerComTexto(campo as unknown as HTMLTextAreaElement, 'texto');

describe('crescerComTexto', () => {
	it('nasce com a altura do conteúdo', () => {
		const campo = new CampoDeTextoFalso();
		montar(campo);
		expect(campo.style.height).toBe('44px');
	});

	it('acompanha a digitação e a troca de valor por fora', () => {
		const campo = new CampoDeTextoFalso();
		const acao = montar(campo);
		campo.scrollHeight = 88;
		campo.ouvintes.get('input')?.();
		expect(campo.style.height).toBe('88px');
		campo.scrollHeight = 22;
		acao.update();
		expect(campo.style.height).toBe('22px');
	});

	it('solta o ouvinte ao desmontar', () => {
		const campo = new CampoDeTextoFalso();
		montar(campo).destroy();
		expect(campo.ouvintes.size).toBe(0);
	});
});
