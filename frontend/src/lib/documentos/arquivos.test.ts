import { describe, expect, it } from 'vitest';
import { documentoDeTeste } from '$lib/observacao/dadosDeTeste';
import { arte, artePequena, rotulo } from './artes';
import {
	legendaDoDocumento,
	nomeEmDuasLinhas,
	tamanhoLegivel,
	textoDaResposta,
	tipoDe
} from './arquivos';

it.each([
	['ata.docx', 'DOCX'],
	['planilha.numbers', 'NUM…'],
	['Ata 12.10', '–'],
	['.env', '–'],
	['sem extensao', '–']
])('rotulo(%s) → %s', (nome, esperado) => {
	expect(rotulo(nome)).toBe(esperado);
});

it('tipoDe olha só a extensão, sem diferenciar maiúsculas', () => {
	expect(['a.PDF', 'b.txt', 'c.xlsx', 'd.webp', 'e.numbers', 'f.bin', 'g'].map(tipoDe)).toEqual([
		'pdf',
		'texto',
		'planilha',
		'imagem',
		'planilha',
		'outro',
		'outro'
	]);
});

it.each([
	['text/plain; charset=windows-1252', new Uint8Array([0x61, 0xe7, 0xe3, 0x6f])],
	['text/plain; charset=utf-8', new TextEncoder().encode('ação')]
])('textoDaResposta lê na codificação declarada: %s', async (tipo, bytes) => {
	const resposta = new Response(bytes, { headers: { 'content-type': tipo } });
	expect(await textoDaResposta(resposta)).toBe('ação');
});

it('nomeEmDuasLinhas corta no meio e mantém a extensão', () => {
	expect(nomeEmDuasLinhas('ata.docx')).toEqual(['ata.docx']);
	expect(nomeEmDuasLinhas('cronograma-de-entregas.xlsx')).toEqual(['cronograma-', '…regas.xlsx']);
	expect(nomeEmDuasLinhas('relatorioanualcompleto.pdf')).toEqual(['relatorioanu', '…mpleto.pdf']);
});

it('tamanhoLegivel', () => {
	expect([900, 18234, 2411725].map(tamanhoLegivel)).toEqual(['900 B', '18 KB', '2,3 MB']);
});

it('legendaDoDocumento: "Você" para os meus, o nome para os dos outros', () => {
	const pdf = { nome: 'a.pdf', enviado_em: '2026-12-29T15:00:00Z' };
	expect(legendaDoDocumento(documentoDeTeste(pdf))).toBe('PDF · 18 KB · Você, 29/12');
	expect(legendaDoDocumento(documentoDeTeste({ ...pdf, enviado_por_mim: false }))).toBe(
		'PDF · 18 KB · Ana Exemplo, 29/12'
	);
});

describe('artes', () => {
	it('do nome só entra a etiqueta; o endereço da miniatura vai escapado', () => {
		const html = arte({ nome: '<img onerror=x>.png', tipo: 'imagem', mini: '/a"><script>' });
		expect(html).toContain('>PNG</text>');
		expect(html).toContain('href="/a&quot;>&lt;script>"');
		expect(html).not.toContain('onerror');
	});
	it('a pequena não tem etiqueta', () => {
		expect(artePequena({ tipo: 'pdf' })).not.toContain('<text');
	});
});
