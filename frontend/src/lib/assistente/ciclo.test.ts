import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';

/** O mínimo da janela para contar o que fica ligado. */
class JanelaFalsa extends EventTarget {
	setTimeout = globalThis.setTimeout.bind(globalThis);
	clearTimeout = globalThis.clearTimeout.bind(globalThis);
	setInterval = globalThis.setInterval.bind(globalThis);
	clearInterval = globalThis.clearInterval.bind(globalThis);
	requestAnimationFrame = (f: FrameRequestCallback): number => Number(globalThis.setTimeout(() => f(0), 16));
	cancelAnimationFrame = (id: number): void => globalThis.clearTimeout(id);
}

let ciclo: typeof import('./ciclo');
beforeAll(async () => {
	vi.stubGlobal('window', new JanelaFalsa());
	ciclo = await import('./ciclo');
});

const esperar = (ms: number): Promise<void> => new Promise((ok) => globalThis.setTimeout(ok, ms));

describe('ciclo', () => {
	it('liga os ouvintes fixos a cada entrada e solta tudo na saída', async () => {
		const alvo = new EventTarget();
		const fixo = vi.fn();
		const destaVez = vi.fn();
		const voltar = vi.fn();
		const agendado = vi.fn();
		ciclo.noAlvo(alvo, 'x', fixo);
		ciclo.aoSair(voltar);
		alvo.dispatchEvent(new Event('x'));
		expect(fixo).not.toHaveBeenCalled();

		ciclo.comecar();
		ciclo.noAlvo(alvo, 'x', destaVez);
		ciclo.setTimeout(agendado, 5);
		ciclo.setInterval(agendado, 5);
		alvo.dispatchEvent(new Event('x'));
		expect(ciclo.pendentes()).toBe(2);
		await ciclo.acabar();
		alvo.dispatchEvent(new Event('x'));
		await esperar(20);
		expect([fixo, destaVez, voltar, agendado].map((f) => f.mock.calls.length)).toEqual([1, 1, 1, 0]);
		expect(ciclo.pendentes()).toBe(0);

		ciclo.comecar();
		alvo.dispatchEvent(new Event('x'));
		expect([fixo, destaVez].map((f) => f.mock.calls.length)).toEqual([2, 1]);
		await ciclo.acabar();
	});

	it('fora da tela não agenda nem escuta nada', async () => {
		const tarde = vi.fn();
		const alvo = new EventTarget();
		expect(ciclo.setTimeout(tarde, 0)).toBe(0);
		ciclo.noAlvo(alvo, 'x', tarde);
		alvo.dispatchEvent(new Event('x'));
		await esperar(5);
		expect(tarde).not.toHaveBeenCalled();
	});

	it('um erro ao sair não impede o resto de sair', async () => {
		const depois = vi.fn();
		const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		ciclo.comecar();
		ciclo.nestaVez(depois);
		ciclo.nestaVez(() => {
			throw new Error('defeito');
		});
		await ciclo.acabar();
		expect(depois).toHaveBeenCalledOnce();
		erro.mockRestore();
	});
});

/* O estado do cérebro mora em módulos. Se uma nova versão dele chegar sem passar por no-app/ciclo.mjs, a troca de projeto herdaria
   o estado do anterior, sem erro nenhum: este teste é o aviso. */
describe('nucleo', () => {
	const pasta = fileURLToPath(new URL('./nucleo/', import.meta.url));
	const modulos = readdirSync(pasta, { recursive: true, encoding: 'utf8' }).filter((n) => n.endsWith('.js'));

	it.each(modulos)('%s não escuta nem agenda por fora do ciclo', (nome) => {
		const texto = readFileSync(pasta + nome, 'utf8');
		const importa = /import \{([^}]*)\} from '(?:\.\.\/)+ciclo'/.exec(texto)?.[1] ?? '';
		for (const global of ['addEventListener', 'setTimeout', 'setInterval', 'requestAnimationFrame'])
			if (new RegExp(`(?<![.\\w])${global}\\(`).test(texto)) expect(importa).toContain(global);
		expect(texto).not.toMatch(/(?:document|documentElement|window|raiz|body)\.addEventListener\(/);
	});

	it.each(modulos)('%s devolve o estado ao começo', (nome) => {
		const texto = readFileSync(pasta + nome, 'utf8');
		const muda = /^(?:export )?let \w+ = (?!\()/m.test(texto);
		if (muda) expect(texto).toMatch(/aoSair\(\(\) => \{/);
	});
});
