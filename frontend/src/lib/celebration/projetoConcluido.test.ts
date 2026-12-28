import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { soltarConfeteDoProjeto } from './projetoConcluido';

/** Janela e documento mínimos: só o que o confete toca. */
function montarTela(movimentoReduzido: boolean) {
	const canvasNaTela = vi.fn();
	vi.stubGlobal('window', {
		innerWidth: 393,
		innerHeight: 852,
		setTimeout: globalThis.setTimeout,
		matchMedia: () => ({ matches: movimentoReduzido }),
		addEventListener: vi.fn()
	});
	vi.stubGlobal('document', {
		documentElement: { clientWidth: 393, clientHeight: 852 },
		createElement: () => ({ setAttribute: vi.fn(), getContext: () => null, style: {} }),
		body: { appendChild: canvasNaTela }
	});
	const AudioContext = vi.fn();
	vi.stubGlobal('AudioContext', AudioContext);
	return { canvasNaTela, AudioContext };
}

describe('soltarConfeteDoProjeto', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	// Primeiro o reduzido: o confete guarda o canvas depois de criado.
	it('com "movimento reduzido" não acontece nada', () => {
		const { canvasNaTela } = montarTela(true);
		soltarConfeteDoProjeto();
		vi.runAllTimers();
		expect(canvasNaTela).not.toHaveBeenCalled();
	});

	it('solta o confete, sem som', () => {
		const { canvasNaTela, AudioContext } = montarTela(false);
		soltarConfeteDoProjeto();
		vi.runAllTimers();
		expect(canvasNaTela).toHaveBeenCalledOnce();
		expect(AudioContext).not.toHaveBeenCalled();
	});
});
