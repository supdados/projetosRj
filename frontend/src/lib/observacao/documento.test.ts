import { describe, expect, it } from 'vitest';
import { caixinha, DADOS, doc, mencao, p, texto } from './dadosDeTeste';
import {
	documentoVazio,
	emTrechos,
	marcarCaixinha,
	mesmoDocumento,
	nomeDaMencao,
	primeiraPalavra,
	textoDoItem
} from './documento';
import { itensDeMencao } from './itens';

describe('documentoVazio', () => {
	const colunas = (...lados: ReturnType<typeof p>[][]) =>
		doc({ type: 'colunas', content: lados.map((content) => ({ type: 'coluna', content })) });

	it('nada, linhas em branco e colunas vazias', () => {
		expect(documentoVazio(null)).toBe(true);
		expect(documentoVazio(doc(p(), p()))).toBe(true);
		expect(documentoVazio(colunas([p()], [p()]))).toBe(true);
	});
	it('uma lista vazia já é conteúdo', () => {
		expect(documentoVazio(doc({ type: 'taskList', content: [caixinha(false, p())] }))).toBe(false);
		expect(documentoVazio(colunas([p()], [p('oi')]))).toBe(false);
	});
});

describe('marcarCaixinha', () => {
	const original = doc(p('antes'), {
		type: 'taskList',
		content: [
			caixinha(false, p('a'), { type: 'taskList', content: [caixinha(false, p('a.1'))] }),
			caixinha(true, p('b'))
		]
	});

	it('conta na ordem do texto, a de fora antes da de dentro, sem mudar o original', () => {
		const copia = JSON.stringify(original);
		const marcada = marcarCaixinha(original, 1, true);
		const lista = marcada.content![1].content!;
		expect(lista[0].attrs).toEqual({ checked: false });
		expect(lista[0].content![1].content![0].attrs).toEqual({ checked: true });
		expect(marcarCaixinha(original, 2, false).content![1].content![1].attrs).toEqual({
			checked: false
		});
		expect(JSON.stringify(original)).toBe(copia);
	});
});

it('mesmoDocumento ignora o que o servidor descarta', () => {
	const daTela = doc({
		type: 'orderedList',
		attrs: { start: 1, type: null },
		content: [{ type: 'listItem', content: [p('a')] }]
	});
	const doServidor = doc({
		type: 'orderedList',
		content: [{ type: 'listItem', content: [p('a')] }]
	});
	expect(mesmoDocumento(daTela, doServidor)).toBe(true);
	expect(mesmoDocumento(doc(p('a')), doc(p('b')))).toBe(false);
	expect(mesmoDocumento(null, doc(p()))).toBe(true);
});

it('emTrechos junta vizinhos com a mesma marca de fora', () => {
	const amarelo = { type: 'marcaTexto', attrs: { cor: 'amarelo' } } as const;
	const nos = [
		texto('a', amarelo),
		texto('b', amarelo, { type: 'bold' }),
		texto('c'),
		texto('d', { ...amarelo, attrs: { cor: 'rosa' } })
	];
	expect(emTrechos(nos).map((t) => [t.marca?.attrs?.cor, t.nos.length])).toEqual([
		['amarelo', 2],
		[undefined, 1],
		['rosa', 1]
	]);
});

it('menção mostra o nome atual ou, sem o item, o último conhecido', () => {
	const itens = itensDeMencao(DADOS);
	expect(nomeDaMencao(mencao('etapa', '12', 'Nome antigo'), itens)).toBe('Protótipo das telas');
	expect(nomeDaMencao(mencao('etapa', '99', 'Etapa apagada'), itens)).toBe('Etapa apagada');
	expect(primeiraPalavra('Protótipo das telas')).toEqual(['Protótipo', ' das telas']);
	expect(textoDoItem(caixinha(false, p('Rever ', mencao('etapa', '12', 'x'))), itens)).toBe(
		'Rever Protótipo das telas'
	);
	expect(textoDoItem(caixinha(false, p()), itens)).toBe('Item sem texto');
});
