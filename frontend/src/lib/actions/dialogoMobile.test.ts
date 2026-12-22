/**
 * Regressão (22/12/2026): a página ficava sem rolar, em todas as telas, até
 * reabrir o app, quando uma folha abria com a outra ainda saindo.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conferirTravaDaRolagem, dialogoMobile } from './dialogoMobile';

const estilo = { overflow: '' };
const folha = (): HTMLElement => ({ isConnected: true }) as unknown as HTMLElement;
const abrir = (node = folha()) => dialogoMobile(node, { aoEsc: () => {} });

beforeEach(() => {
	estilo.overflow = '';
	vi.stubGlobal('document', { documentElement: { style: estilo }, querySelectorAll: () => [] });
	vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {} });
});
afterEach(() => vi.unstubAllGlobals());

describe('trava da rolagem', () => {
	it('a segunda folha abre com a primeira saindo: segue presa e solta no fim', () => {
		const acoes = abrir();
		const editar = abrir();
		acoes.destroy();
		expect(estilo.overflow).toBe('hidden');
		editar.destroy();
		expect(estilo.overflow).toBe('');
	});

	it('empilhadas (pergunta por cima da folha): só solta com a última', () => {
		const deBaixo = abrir();
		const deCima = abrir();
		deCima.destroy();
		expect(estilo.overflow).toBe('hidden');
		deBaixo.destroy();
		expect(estilo.overflow).toBe('');
	});

	it('proteção: folha que sumiu sem avisar não deixa a página presa', () => {
		const node = folha();
		abrir(node);
		conferirTravaDaRolagem();
		expect(estilo.overflow).toBe('hidden');
		(node as { isConnected: boolean }).isConnected = false;
		conferirTravaDaRolagem();
		expect(estilo.overflow).toBe('');
	});

	it('proteção: trava deixada por outro código sai no toque seguinte', () => {
		estilo.overflow = 'hidden';
		conferirTravaDaRolagem();
		expect(estilo.overflow).toBe('');
	});
});
