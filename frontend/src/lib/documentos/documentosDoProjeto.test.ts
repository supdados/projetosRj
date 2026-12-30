import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
	const igual = <T>(valor: T): T => valor;
	(globalThis as Record<string, unknown>).$state = Object.assign(igual, { raw: igual });
});
vi.mock('$lib/api/projetoConteudo', () => ({
	buscarDocumentos: vi.fn(),
	enviarDocumento: vi.fn(),
	enviarMiniatura: vi.fn(),
	excluirDocumento: vi.fn(),
	restaurarDocumento: vi.fn(),
	guardarDocumentosNoCache: vi.fn()
}));

import { ApiClientError } from '$lib/api/client';
import {
	buscarDocumentos,
	enviarDocumento,
	enviarMiniatura,
	excluirDocumento,
	restaurarDocumento
} from '$lib/api/projetoConteudo';
import { documentoDeTeste } from '$lib/observacao/dadosDeTeste';
import { LIMITE_DO_ARQUIVO } from './arquivos';
import { DocumentosDoProjeto } from './documentosDoProjeto.svelte';
import type { DocumentoDoProjeto } from './tipos';

const antigo = documentoDeTeste({ id: 1, nome: 'antigo.pdf', enviado_em: '2026-12-01T10:00:00Z' });
const avisar = vi.fn();
const aoMudar = vi.fn();
let documentos: DocumentosDoProjeto;

const arquivo = (nome: string, size = 10): File => ({ name: nome, size }) as File;
const nomes = (lista: readonly DocumentoDoProjeto[]) => lista.map((d) => d.nome);

beforeEach(() => {
	vi.clearAllMocks();
	let id = 10;
	vi.mocked(enviarDocumento).mockImplementation(async (_projeto, { name }) => {
		if (name === 'ruim.exe') throw new ApiClientError('validation', 'Tipo não permitido.', 422);
		id += 1;
		const documento = documentoDeTeste({ id, nome: name, enviado_em: '2026-12-29T18:00:00Z' });
		return { documento, documentos: [documento] };
	});
	documentos = new DocumentosDoProjeto({ projetoId: 9, avisar, aoMudar });
	documentos.receber([antigo]);
});

it('envia em sequência; o recusado e o grande demais não param os outros', async () => {
	const envio = documentos.enviar([
		arquivo('a.pdf'),
		arquivo('ruim.exe'),
		arquivo('grande.pdf', LIMITE_DO_ARQUIVO + 1048576),
		arquivo('b.pdf')
	]);
	expect(documentos.lista.map((d) => [d.nome, d.enviando ?? false, d.id < 0])).toEqual([
		['b.pdf', true, true],
		['ruim.exe', true, true],
		['a.pdf', true, true],
		['antigo.pdf', false, false]
	]);
	documentos.receber([]); // resposta que chega no meio do envio
	await envio;
	expect(nomes(documentos.lista)).toEqual(['b.pdf', 'a.pdf', 'antigo.pdf']);
	expect(documentos.lista.some((d) => d.enviando)).toBe(false);
	expect(avisar.mock.calls.map(([texto]) => texto)).toEqual([
		'O arquivo tem 11,0 MB; o limite é 10 MB.',
		'Tipo não permitido.'
	]);
	expect(nomes(aoMudar.mock.lastCall![0])).toEqual(['b.pdf', 'a.pdf', 'antigo.pdf']);
});

it('excluir some na hora e o Desfazer devolve ao mesmo lugar', async () => {
	const novo = documentoDeTeste({ id: 2, nome: 'novo.pdf' });
	documentos.receber([novo, antigo]);
	vi.mocked(restaurarDocumento).mockResolvedValue({ documento: antigo, documentos: [] });
	const exclusao = documentos.excluir(antigo);
	expect(nomes(documentos.lista)).toEqual(['novo.pdf']);
	await exclusao;
	documentos.receber([novo, antigo]); // detalhe pedido antes da exclusão
	expect(nomes(documentos.lista)).toEqual(['novo.pdf']);
	const [texto, desfazer] = avisar.mock.lastCall!;
	expect(texto).toBe('Documento excluído');
	desfazer();
	await vi.waitFor(() => expect(nomes(documentos.lista)).toEqual(['novo.pdf', 'antigo.pdf']));
	expect(nomes(aoMudar.mock.lastCall![0])).toEqual(['novo.pdf', 'antigo.pdf']);
});

it('exclusão recusada devolve o documento com a mensagem do servidor', async () => {
	vi.mocked(excluirDocumento).mockRejectedValueOnce(
		new ApiClientError('forbidden', 'Somente quem enviou…', 403)
	);
	await documentos.excluir(antigo);
	expect(nomes(documentos.lista)).toEqual(['antigo.pdf']);
	expect(avisar).toHaveBeenCalledWith('Somente quem enviou…');
});

it('sem rede, a mensagem é a da tela, não a do navegador', async () => {
	vi.mocked(enviarDocumento).mockRejectedValueOnce(new TypeError('Failed to fetch'));
	await documentos.enviar([arquivo('a.pdf')]);
	expect(avisar).toHaveBeenCalledWith('Não foi possível enviar o documento.');
	expect(nomes(documentos.lista)).toEqual(['antigo.pdf']);
});

it('404 ao excluir tira da lista e diz só o que se sabe', async () => {
	vi.mocked(excluirDocumento).mockRejectedValueOnce(new ApiClientError('not_found', 'Não existe', 404));
	await documentos.excluir(antigo);
	expect(documentos.lista).toEqual([]);
	expect(nomes(aoMudar.mock.lastCall![0])).toEqual([]);
	expect(avisar).toHaveBeenCalledWith('Este documento não está mais disponível.');
	documentos.receber([antigo]); // detalhe pedido antes
	expect(documentos.lista).toEqual([]);
});

it('conferir só tira o que saiu mesmo da lista do servidor', async () => {
	const semArquivo = documentoDeTeste({ id: 2 });
	documentos.receber([antigo, semArquivo]);
	vi.mocked(buscarDocumentos).mockRejectedValueOnce(new TypeError('sem rede'));
	await documentos.conferir([1, 2]);
	expect(documentos.lista).toHaveLength(2);
	vi.mocked(buscarDocumentos).mockResolvedValueOnce([semArquivo]);
	await documentos.conferir([1, 2]);
	expect(documentos.lista.map((d) => d.id)).toEqual([2]);
	expect(nomes(aoMudar.mock.lastCall![0])).toEqual([semArquivo.nome]);
});

describe('no computador, com guardarFalhas', () => {
	const gerarMiniatura = vi.fn(async () => new Blob(['mini']));
	const aoExcluir = vi.fn();
	const aoFalhar = vi.fn();
	beforeEach(() => {
		const op = { projetoId: 9, avisar, aoMudar, guardarFalhas: true, gerarMiniatura, aoExcluir, aoFalhar };
		documentos = new DocumentosDoProjeto(op);
		documentos.receber([antigo]);
	});

	it('a falha fica na lista: sem rede dá para repetir, recusado só descartar', async () => {
		vi.mocked(enviarDocumento).mockRejectedValueOnce(new TypeError('Failed to fetch'));
		await documentos.enviar([
			arquivo('a.pdf'),
			arquivo('ruim.exe'),
			arquivo('grande.pdf', LIMITE_DO_ARQUIVO + 1)
		]);
		expect(documentos.lista.slice(0, 3).map((d) => [d.nome, d.falha?.texto, d.falha?.podeRepetir])).toEqual([
			['grande.pdf', 'Acima de 10 MB', false],
			['ruim.exe', 'Arquivo recusado', false],
			['a.pdf', 'Sem conexão', true]
		]);
		expect(avisar).not.toHaveBeenCalled();

		const ditas = (): string[] => aoFalhar.mock.calls.map(([d]) => d.nome);
		expect(ditas()).toEqual(['grande.pdf', 'a.pdf', 'ruim.exe']);

		documentos.receber([antigo]); // o detalhe relido não apaga as falhas
		const [grande, ruim, a] = documentos.lista;
		documentos.descartar(grande.id);
		documentos.descartar(ruim.id);
		await documentos.tentarDeNovo(a.id);
		expect(ditas()).toHaveLength(3); // as antigas não são ditas de novo
		expect(documentos.lista.map((d) => [d.nome, d.id > 0, d.falha])).toEqual([
			['a.pdf', true, undefined],
			['antigo.pdf', true, undefined]
		]);
		expect(documentos.lista[0].chave).toBe(a.id);
		expect(aoMudar.mock.lastCall![0][0]).not.toHaveProperty('chave');
	});

	it('o andamento do envio aparece no item', async () => {
		const vistos: (number | undefined)[] = [];
		vi.mocked(enviarDocumento).mockImplementationOnce(async (_projeto, _arquivo, miniatura, aoProgredir) => {
			expect(miniatura?.size).toBe(4);
			aoProgredir?.(0.5);
			vistos.push(documentos.lista[0].progresso);
			return { documento: documentoDeTeste({ id: 50 }), documentos: [] };
		});
		await documentos.enviar([arquivo('a.pdf')]);
		expect(vistos).toEqual([0.5]);
	});

	it('quem exclui recebe o desfazer, no lugar do aviso', async () => {
		await documentos.excluir(antigo);
		expect(aoExcluir).toHaveBeenCalledWith(antigo, expect.any(Function));
		expect(avisar).not.toHaveBeenCalled();
	});

	it('põe a miniatura que falta só em documento que a pessoa pode excluir', async () => {
		const deOutraPessoa = documentoDeTeste({ id: 2, pode_excluir: false });
		const com = documentoDeTeste({ id: 3, url_miniatura: '/m' });
		documentos.receber([antigo, deOutraPessoa, com]);
		vi.mocked(enviarMiniatura).mockResolvedValue({
			documento: { ...antigo, url_miniatura: '/nova', medidas_da_miniatura: [300, 424] },
			documentos: []
		});
		for (const d of [deOutraPessoa, com, antigo]) await documentos.porMiniaturaQueFalta(d);
		expect(vi.mocked(enviarMiniatura).mock.calls.map(([id]) => id)).toEqual([1]);
		expect(documentos.lista.find((d) => d.id === 1)?.url_miniatura).toBe('/nova');
	});
});
