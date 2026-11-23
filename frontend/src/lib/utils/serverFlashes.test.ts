/**
 * Testes da leitura dos flashes do servidor gravados na meta do shell: a leitura
 * é tolerante (placeholder, vazio, JSON inválido, não-array viram `[]`), as
 * categorias do Flask são normalizadas e só as 5 mais recentes chegam aos toasts.
 */
import { describe, expect, it } from 'vitest';

import type { FlashCategory } from '$lib/stores/flash';
import {
	MAX_SERVER_FLASHES,
	SERVER_FLASHES_PLACEHOLDER,
	deliverServerFlashes,
	hasBlockingServerFlash,
	normalizeServerFlashCategory,
	parseServerFlashes,
	readServerFlashes
} from './serverFlashes';

/** Documento mínimo: devolve a meta `server-flashes` com o conteúdo dado. */
class FakeMetaDocument {
	readonly seletoresPedidos: string[] = [];

	constructor(private readonly content: string | null | undefined) {}

	querySelector(selector: string): { getAttribute(name: string): string | null } | null {
		this.seletoresPedidos.push(selector);
		if (this.content === undefined) return null;
		const content = this.content;
		return { getAttribute: (name: string) => (name === 'content' ? content : null) };
	}
}

/** Alvo de entrega que só registra as chamadas a `show`, na ordem. */
class FakeFlashTarget {
	readonly chamadas: { message: string; category: FlashCategory | undefined }[] = [];

	show = (message: string, category?: FlashCategory): number => {
		this.chamadas.push({ message, category });
		return this.chamadas.length;
	};
}

describe('normalizeServerFlashCategory', () => {
	it('mantém as quatro categorias do store', () => {
		for (const categoria of ['success', 'info', 'warning', 'danger'] as const) {
			expect(normalizeServerFlashCategory(categoria)).toBe(categoria);
		}
	});

	it('traduz os aliases do Flask', () => {
		expect(normalizeServerFlashCategory('error')).toBe('danger');
		expect(normalizeServerFlashCategory('message')).toBe('info');
	});

	it('categoria desconhecida ou não-string vira info', () => {
		expect(normalizeServerFlashCategory('primary')).toBe('info');
		expect(normalizeServerFlashCategory('DANGER')).toBe('info');
		expect(normalizeServerFlashCategory(undefined)).toBe('info');
		expect(normalizeServerFlashCategory(3)).toBe('info');
	});
});

describe('parseServerFlashes', () => {
	it('lê o JSON válido na ordem do servidor', () => {
		const raw = JSON.stringify([
			{ category: 'info', message: 'Você foi desconectado.' },
			{ category: 'danger', message: 'Credenciais inválidas. Tente novamente.' }
		]);
		expect(parseServerFlashes(raw)).toEqual([
			{ category: 'info', message: 'Você foi desconectado.' },
			{ category: 'danger', message: 'Credenciais inválidas. Tente novamente.' }
		]);
	});

	it('placeholder literal, vazio, null e undefined viram lista vazia', () => {
		expect(parseServerFlashes(SERVER_FLASHES_PLACEHOLDER)).toEqual([]);
		expect(parseServerFlashes('')).toEqual([]);
		expect(parseServerFlashes('   ')).toEqual([]);
		expect(parseServerFlashes(null)).toEqual([]);
		expect(parseServerFlashes(undefined)).toEqual([]);
	});

	it('JSON inválido ou que não é array vira lista vazia', () => {
		expect(parseServerFlashes('[{"category":')).toEqual([]);
		expect(parseServerFlashes('{"category":"info","message":"x"}')).toEqual([]);
		expect(parseServerFlashes('"texto"')).toEqual([]);
		expect(parseServerFlashes('null')).toEqual([]);
	});

	it('descarta itens sem mensagem string não vazia', () => {
		const raw = JSON.stringify([
			null,
			'solto',
			42,
			{ category: 'danger' },
			{ category: 'danger', message: '' },
			{ category: 'danger', message: '   ' },
			{ category: 'danger', message: 7 },
			{ category: 'warning', message: 'Sessão expirada. Faça login novamente.' }
		]);
		expect(parseServerFlashes(raw)).toEqual([
			{ category: 'warning', message: 'Sessão expirada. Faça login novamente.' }
		]);
	});

	it('normaliza aliases e categoria ausente', () => {
		const raw = JSON.stringify([
			{ category: 'error', message: 'a' },
			{ category: 'message', message: 'b' },
			{ category: 'inventada', message: 'c' },
			{ message: 'd' }
		]);
		expect(parseServerFlashes(raw).map((item) => item.category)).toEqual([
			'danger',
			'info',
			'info',
			'info'
		]);
	});

	it('mantém só as 5 mais recentes, em ordem cronológica', () => {
		const raw = JSON.stringify(
			Array.from({ length: 7 }, (_, i) => ({ category: 'info', message: `aviso ${i + 1}` }))
		);
		const avisos = parseServerFlashes(raw);
		expect(avisos).toHaveLength(MAX_SERVER_FLASHES);
		expect(avisos.map((item) => item.message)).toEqual([
			'aviso 3',
			'aviso 4',
			'aviso 5',
			'aviso 6',
			'aviso 7'
		]);
	});

	it('preserva acentos do texto decodificado', () => {
		const raw = '[{"category":"warning","message":"Usuário e senha são obrigatórios."}]';
		expect(parseServerFlashes(raw)[0].message).toBe('Usuário e senha são obrigatórios.');
	});
});

describe('readServerFlashes', () => {
	it('lê a meta pelo name do shell', () => {
		const documento = new FakeMetaDocument('[{"category":"success","message":"Pronto."}]');
		expect(readServerFlashes(documento)).toEqual([{ category: 'success', message: 'Pronto.' }]);
		expect(documento.seletoresPedidos).toEqual(['meta[name="server-flashes"]']);
	});

	it('meta ausente ou sem content vira lista vazia', () => {
		expect(readServerFlashes(new FakeMetaDocument(undefined))).toEqual([]);
		expect(readServerFlashes(new FakeMetaDocument(null))).toEqual([]);
	});

	it('placeholder do vite dev vira lista vazia', () => {
		expect(readServerFlashes(new FakeMetaDocument(SERVER_FLASHES_PLACEHOLDER))).toEqual([]);
	});

	it('sem DOM e sem fonte explícita devolve lista vazia', () => {
		expect(readServerFlashes()).toEqual([]);
	});

	it('não destrói a meta: duas leituras devolvem o mesmo', () => {
		const documento = new FakeMetaDocument('[{"category":"info","message":"x"}]');
		expect(readServerFlashes(documento)).toEqual(readServerFlashes(documento));
	});
});

describe('hasBlockingServerFlash', () => {
	it('é verdadeiro com warning ou danger', () => {
		expect(hasBlockingServerFlash([{ category: 'warning', message: 'a' }])).toBe(true);
		expect(
			hasBlockingServerFlash([
				{ category: 'info', message: 'a' },
				{ category: 'danger', message: 'b' }
			])
		).toBe(true);
	});

	it('é falso só com success/info ou lista vazia', () => {
		expect(hasBlockingServerFlash([])).toBe(false);
		expect(
			hasBlockingServerFlash([
				{ category: 'success', message: 'a' },
				{ category: 'info', message: 'b' }
			])
		).toBe(false);
	});
});

describe('deliverServerFlashes', () => {
	it('chama show na ordem recebida, com a categoria de cada aviso', () => {
		const alvo = new FakeFlashTarget();
		deliverServerFlashes(alvo, [
			{ category: 'info', message: 'Você foi desconectado.' },
			{ category: 'danger', message: 'Falha no gov.br.' }
		]);
		expect(alvo.chamadas).toEqual([
			{ message: 'Você foi desconectado.', category: 'info' },
			{ message: 'Falha no gov.br.', category: 'danger' }
		]);
	});

	it('lista vazia não chama show', () => {
		const alvo = new FakeFlashTarget();
		deliverServerFlashes(alvo, []);
		expect(alvo.chamadas).toEqual([]);
	});
});
