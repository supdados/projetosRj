/** O som nunca sai do computador para ser reconhecido: a voz do navegador não entra nem como reserva. */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const tiny = vi.hoisted(() => ({ serve: true, abre: true, ouvintes: [] as { onerror: ((e: object) => void) | null }[] }));
vi.mock('./nucleo/tiny.js', () => ({
	serve: () => tiny.serve,
	guardado: async () => true,
	criarMotor: () => ({
		pronto: tiny.abre ? Promise.resolve() : Promise.reject(new Error('404')),
		vivo: () => tiny.abre,
		estado: () => null,
		fechar: () => undefined
	}),
	criarReconhecedor: () =>
		class {
			onerror: ((e: object) => void) | null = null;
			start(): void {
				tiny.ouvintes.push(this);
				if (!tiny.abre) this.onerror?.({ error: 'motor' });
			}
			abort(): void {}
		}
}));

const DO_NAVEGADOR = ['SpeechRecognition', 'webkitSpeechRecognition', 'SpeechRecognitionPhrase'];
const chamada = vi.fn();
class DoNavegador {
	static available = chamada;
	static install = chamada;
	constructor() {
		chamada();
	}
}

interface Escuta {
	(): void;
	aquecer(): Promise<void>;
}
async function abrir(): Promise<{ voz: Escuta; avisos: string[]; ligada: boolean[] }> {
	const { criarVoz } = await import('./nucleo/voz.js');
	(await import('./ciclo')).comecar();
	const avisos: string[] = [];
	const ligada: boolean[] = [];
	const opcoes = {
		aoPedir: () => undefined,
		aoMudar: (sim: boolean) => ligada.push(sim),
		aoFalhar: (texto: string) => avisos.push(texto)
	};
	return { voz: (criarVoz as unknown as (o: object) => Escuta)(opcoes), avisos, ligada };
}
const assentar = (): Promise<void> => new Promise((ok) => setTimeout(ok, 30));

beforeEach(() => {
	Object.assign(tiny, { serve: true, abre: true, ouvintes: [] });
	chamada.mockClear();
	vi.resetModules();
	vi.stubGlobal('window', Object.assign(new EventTarget(), { setTimeout, clearTimeout, setInterval, clearInterval }));
	for (const nome of DO_NAVEGADOR) {
		vi.stubGlobal(nome, DoNavegador);
		Object.assign(window, { [nome]: DoNavegador });
	}
});
afterEach(() => vi.unstubAllGlobals());

describe('sem o TinyASR, a escuta para e avisa', () => {
	const AVISO = /A voz não está disponível agora\. Escreva com .+K/;

	it('navegador que não o suporta', async () => {
		tiny.serve = false;
		const { voz, avisos, ligada } = await abrir();
		voz();
		await assentar();
		expect(avisos).toEqual([expect.stringMatching(AVISO)]);
		expect(ligada).toEqual([]);
		expect(chamada).not.toHaveBeenCalled();
	});

	it('não carregou; ligar de novo tenta outra vez', async () => {
		tiny.abre = false;
		const { voz, avisos, ligada } = await abrir();
		voz();
		await assentar();
		expect(avisos).toEqual([expect.stringMatching(AVISO)]);
		expect(ligada).toEqual([true, false]);
		tiny.abre = true;
		voz();
		await assentar();
		expect(ligada).toEqual([true, false, true]);
		expect(avisos).toHaveLength(1);
		voz();
		expect(chamada).not.toHaveBeenCalled();
	});

	it('caiu no meio da escuta', async () => {
		const { voz, avisos, ligada } = await abrir();
		voz();
		await assentar();
		tiny.ouvintes[0].onerror?.({ error: 'motor' });
		await assentar();
		expect(avisos).toEqual([expect.stringMatching(AVISO)]);
		expect(ligada).toEqual([true, false]);
		expect(chamada).not.toHaveBeenCalled();
	});
});

it('nenhum arquivo do assistente cita a voz do navegador', () => {
	const pasta = fileURLToPath(new URL('.', import.meta.url));
	const semComentario = (t: string): string => t.replace(/\/\*[^]*?\*\/|(?<!:)\/\/[^\n]*/g, '');
	const culpados = readdirSync(pasta, { recursive: true, encoding: 'utf8' })
		.filter((nome) => /\.(?:js|ts|svelte)$/.test(nome) && !nome.includes('.test.'))
		.filter((nome) => /SpeechRecognition/.test(semComentario(readFileSync(pasta + nome, 'utf8'))));
	expect(culpados).toEqual([]);
});
