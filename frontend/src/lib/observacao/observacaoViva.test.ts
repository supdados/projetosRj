import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// O vitest do projeto roda sem o plugin do Svelte: as runas viram valores comuns.
vi.hoisted(() => {
	const igual = <T>(valor: T): T => valor;
	(globalThis as Record<string, unknown>).$state = Object.assign(igual, { raw: igual });
});

import { ApiClientError } from '$lib/api/client';
import { doc, p } from './dadosDeTeste';
import { ObservacaoViva } from './observacaoViva.svelte';
import type { GuardaDoRascunho, Rascunho } from './rascunho';
import type { DocObservacao, ObservacaoSalva } from './tipos';

const conflito = () => new ApiClientError('conflito', 'Outra pessoa alterou.', 409);

/** Servidor falso com a mesma regra de versão do real. */
class ServidorFalso {
	doc: DocObservacao | null = doc(p('do servidor'));
	versao = 3;
	pedidos: { doc: DocObservacao | null; versao: number }[] = [];
	falha: Error | null = null;
	/** Quando definido, a próxima resposta espera por ele. */
	espera: Promise<void> | null = null;

	salvar = async (
		_id: number,
		novo: DocObservacao | null,
		versao: number
	): Promise<ObservacaoSalva> => {
		this.pedidos.push({ doc: novo, versao });
		await this.espera;
		if (this.falha) throw this.falha;
		if (versao !== this.versao) throw conflito();
		this.doc = novo;
		this.versao += 1;
		return { observacao: '', observacao_doc: novo, observacao_versao: this.versao };
	};
	buscarAtual = async () => ({ doc: this.doc, versao: this.versao, observacao: '' });
}

class RascunhoNaMemoria implements GuardaDoRascunho {
	valor: Rascunho | null = null;
	ler = () => this.valor;
	guardar = (rascunho: Rascunho) => void (this.valor = rascunho);
	apagar = () => void (this.valor = null);
}

let servidor: ServidorFalso;
let rascunho: RascunhoNaMemoria;
const aoSalvar = vi.fn();

function abrir(): ObservacaoViva {
	const viva = new ObservacaoViva({
		projetoId: 9,
		aoSalvar,
		salvar: servidor.salvar,
		buscarAtual: servidor.buscarAtual,
		rascunho
	});
	viva.receber({ observacao_doc: servidor.doc, observacao_versao: servidor.versao });
	return viva;
}

beforeEach(() => {
	vi.useFakeTimers();
	aoSalvar.mockReset();
	servidor = new ServidorFalso();
	rascunho = new RascunhoNaMemoria();
});
afterEach(() => vi.useRealTimers());

describe('gravação automática', () => {
	it('abrir e receber não gravam nada', async () => {
		const viva = abrir();
		await vi.advanceTimersByTimeAsync(5000);
		expect(servidor.pedidos).toEqual([]);
		expect([viva.fase, viva.temPendencia, viva.revisao]).toEqual(['parada', false, 0]);
	});

	it('junta as edições seguidas e usa a versão nova na próxima', async () => {
		const viva = abrir();
		viva.mudar(doc(p('a')));
		viva.mudar(doc(p('ab')));
		expect(viva.fase).toBe('pendente');
		await vi.advanceTimersByTimeAsync(800);
		expect(viva.fase).toBe('parada');
		viva.mudar(null); // apagar tudo também é uma edição
		await vi.advanceTimersByTimeAsync(800);
		expect(servidor.pedidos).toEqual([
			{ doc: doc(p('ab')), versao: 3 },
			{ doc: null, versao: 4 }
		]);
		expect(viva.versao).toBe(5);
		expect(aoSalvar).toHaveBeenCalledTimes(2);
	});

	it('edição durante a gravação vai em seguida, já com a versão nova', async () => {
		const viva = abrir();
		let soltar = () => {};
		servidor.espera = new Promise((ok) => (soltar = ok));
		viva.mudar(doc(p('a')));
		await vi.advanceTimersByTimeAsync(800);
		viva.mudar(doc(p('ab')));
		servidor.espera = null;
		soltar();
		expect(await viva.salvarAgora()).toBe(true);
		expect(servidor.pedidos.map((x) => x.versao)).toEqual([3, 4]);
		expect(servidor.doc).toEqual(doc(p('ab')));
	});

	it('receber ignora resposta velha e não passa por cima do que está sendo escrito', async () => {
		const viva = abrir();
		viva.receber({ observacao_doc: doc(p('velho')), observacao_versao: 2 });
		expect(viva.doc).toEqual(doc(p('do servidor')));
		viva.mudar(doc(p('meu')));
		viva.receber({ observacao_doc: doc(p('de fora')), observacao_versao: 9 });
		expect(viva.doc).toEqual(doc(p('meu')));
		expect(viva.revisao).toBe(0);
	});

	it('sem pendência, versão maior troca o texto e avisa pela revisão', () => {
		const viva = abrir();
		viva.receber({ observacao_doc: doc(p('de fora')), observacao_versao: 4 });
		expect([viva.doc, viva.revisao, viva.trocaDesfazivel]).toEqual([doc(p('de fora')), 1, false]);
	});
});

describe('erro', () => {
	it('mantém o texto, mostra a mensagem, guarda a cópia local e grava na nova tentativa', async () => {
		const viva = abrir();
		servidor.falha = new ApiClientError('validation', 'Reduza o texto para salvar.', 422);
		viva.mudar(doc(p('meu')));
		expect(await viva.salvarAgora()).toBe(false);
		expect([viva.fase, viva.mensagem]).toEqual(['erro', 'Reduza o texto para salvar.']);
		expect(rascunho.valor).toEqual({ doc: doc(p('meu')), versao: 3 });
		viva.mudar(doc(p('meu texto')));
		expect(viva.fase).toBe('erro'); // o aviso não pisca a cada tecla
		expect(rascunho.valor?.doc).toEqual(doc(p('meu texto')));
		servidor.falha = null;
		expect(await viva.tentarDeNovo()).toBe(true);
		expect([viva.fase, viva.mensagem, rascunho.valor]).toEqual(['parada', null, null]);
		expect(servidor.doc).toEqual(doc(p('meu texto')));
	});

	it('sessão expirada e rede fora têm mensagem própria', async () => {
		const viva = abrir();
		servidor.falha = new ApiClientError('unauthenticated', 'Sessão expirada.', 401);
		viva.mudar(doc(p('a')));
		await viva.salvarAgora();
		expect(viva.mensagem).toMatch(/^Sua sessão expirou/);
		servidor.falha = new TypeError('Failed to fetch');
		await viva.tentarDeNovo();
		expect(viva.mensagem).toBe('Verifique a sua conexão.');
	});
});

describe('conflito', () => {
	async function emConflito(): Promise<ObservacaoViva> {
		const viva = abrir();
		servidor.doc = doc(p('da outra'));
		servidor.versao = 8;
		viva.mudar(doc(p('meu')));
		await vi.advanceTimersByTimeAsync(800);
		return viva;
	}

	it('para de gravar, mantém o texto e a pessoa continua escrevendo', async () => {
		const viva = await emConflito();
		expect([viva.fase, viva.doc]).toEqual(['conflito', doc(p('meu'))]);
		viva.mudar(doc(p('meu mais')));
		await vi.advanceTimersByTimeAsync(5000);
		expect(servidor.pedidos).toHaveLength(1);
		expect(viva.temPendencia).toBe(true);
		expect(rascunho.valor?.doc).toEqual(doc(p('meu mais')));
	});

	it('"Manter a minha" grava o último texto por cima', async () => {
		const viva = await emConflito();
		viva.mudar(doc(p('meu mais')));
		expect(await viva.manterMinha()).toBe(true);
		expect(servidor.doc).toEqual(doc(p('meu mais')));
		expect([viva.fase, viva.versao, rascunho.valor]).toEqual(['parada', 9, null]);
	});

	it('"Usar a dela" troca o texto, de um jeito que o Desfazer devolve', async () => {
		const viva = await emConflito();
		viva.usarNova();
		expect([viva.doc, viva.versao, viva.fase]).toEqual([doc(p('da outra')), 8, 'parada']);
		expect([viva.revisao, viva.trocaDesfazivel, viva.temPendencia]).toEqual([1, true, false]);
		viva.mudar(doc(p('meu'))); // o Desfazer do editor chega como edição
		expect(await viva.salvarAgora()).toBe(true);
		expect(servidor.doc).toEqual(doc(p('meu')));
	});

	it('se os dois textos são iguais, resolve sozinho', async () => {
		const viva = abrir();
		servidor.doc = doc(p('meu'));
		servidor.versao = 4;
		viva.mudar(doc(p('meu')));
		await vi.advanceTimersByTimeAsync(800);
		expect([viva.fase, viva.versao, viva.revisao]).toEqual(['parada', 4, 0]);
	});
});

describe('texto que ficou de uma visita anterior', () => {
	it('mesma versão: volta para a tela e é gravado', async () => {
		rascunho.valor = { doc: doc(p('ficou')), versao: 3 };
		const viva = abrir();
		expect([viva.doc, viva.revisao]).toEqual([doc(p('ficou')), 1]);
		await vi.advanceTimersByTimeAsync(800);
		expect([servidor.doc, rascunho.valor]).toEqual([doc(p('ficou')), null]);
	});

	it('o servidor andou: a pessoa escolhe, nada é sobrescrito', async () => {
		rascunho.valor = { doc: doc(p('ficou')), versao: 2 };
		const viva = abrir();
		await vi.advanceTimersByTimeAsync(5000);
		expect([viva.fase, viva.doc, servidor.pedidos]).toEqual(['conflito', doc(p('ficou')), []]);
	});

	it('já tinha sido gravado, ou a pessoa não pode mais editar: nada muda', () => {
		rascunho.valor = { doc: doc(p('do servidor')), versao: 2 };
		expect(abrir().fase).toBe('parada');
		expect(rascunho.valor).toBeNull();
		rascunho.valor = { doc: doc(p('ficou')), versao: 3 };
		const viva = new ObservacaoViva({ projetoId: 9, aoSalvar, rascunho, salvar: servidor.salvar });
		viva.receber({ observacao_doc: servidor.doc, observacao_versao: 3, status: 'Finalizado' });
		expect(viva.doc).toEqual(doc(p('do servidor')));
		expect(rascunho.valor).not.toBeNull();
	});
});

it('destruir manda o que falta', async () => {
	const viva = abrir();
	viva.mudar(doc(p('último')));
	viva.destruir();
	await vi.advanceTimersByTimeAsync(0);
	expect(servidor.doc).toEqual(doc(p('último')));
	expect(rascunho.valor).toBeNull();
});
