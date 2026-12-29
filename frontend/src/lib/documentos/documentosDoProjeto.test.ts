import { beforeEach, expect, it, vi } from 'vitest';

vi.hoisted(() => {
	const igual = <T>(valor: T): T => valor;
	(globalThis as Record<string, unknown>).$state = Object.assign(igual, { raw: igual });
});
vi.mock('$lib/api/projetoConteudo', () => ({
	enviarDocumento: vi.fn(),
	excluirDocumento: vi.fn(),
	restaurarDocumento: vi.fn(),
	guardarDocumentosNoCache: vi.fn()
}));

import { ApiClientError } from '$lib/api/client';
import { enviarDocumento, excluirDocumento, restaurarDocumento } from '$lib/api/projetoConteudo';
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
