/** O texto da Observação mexido pelo assistente: o que não foi pedido fica, e o editor aceita o resultado. */
import { getSchema } from '@tiptap/core';
import { describe, expect, it } from 'vitest';
import { caixinha, doc, mencao, p, tabela, texto } from '$lib/observacao/dadosDeTeste';
import { extensoes } from '$lib/observacao/editor/extensoes';
import type { DocObservacao, NoObservacao } from '$lib/observacao/tipos';
import { mexerNaTabela, tabelasDe, type PedidoNaTabela } from './tabelaDaObservacao';
import * as T from './textoDaObservacao';

const schema = getSchema(
	extensoes({
		itens: () => [],
		expandida: () => false,
		mencao: { aoClicar: () => {}, desenhos: new Set() },
		sugestao: {}
	})
);
/** O esquema recusa marca fora de ordem, item solto e célula sem parágrafo. */
function aceito(d: DocObservacao): DocObservacao {
	schema.nodeFromJSON(d).check();
	return d;
}

const itens = (...nos: NoObservacao[]): NoObservacao => ({
	type: 'bulletList',
	content: nos.map((no) => ({ type: 'listItem', content: [no] }))
});
const linhas = (d: DocObservacao): string[] => T.blocosDeTexto(d).map(({ no }) => T.textoDe(no));
const colunas = (...lados: NoObservacao[][]): DocObservacao =>
	doc({ type: 'colunas', content: lados.map((content) => ({ type: 'coluna', content })) });

describe('achar um trecho', () => {
	it('ignora acento, maiúscula e os sinais do texto simples', () => {
		const d = doc(p('Reunião na sexta'), itens(p('Levar o crachá')));
		expect(T.acharTrecho(d, '- levar o CRACHA')?.bloco.no.content?.[0].text).toBe('Levar o crachá');
		expect(T.acharTrecho(d, 'reuniao')).toMatchObject({ de: 0, ate: 7 });
		expect(T.acharTrecho(d, 'domingo')).toBeNull();
	});

	it('atravessa uma menção, que entra inteira', () => {
		const d = doc(p('Depende de ', mencao('etapa', '12', 'Protótipo'), ' pronto'));
		const achado = T.acharTrecho(d, 'de @[Protótipo] pronto');
		T.marcarTrecho(achado!, T.comMarca({ type: 'bold' }));
		expect(aceito(d).content?.[0].content).toEqual([
			texto('Depende '),
			texto('de ', { type: 'bold' }),
			{ ...mencao('etapa', '12', 'Protótipo'), marks: [{ type: 'bold' }] },
			texto(' pronto', { type: 'bold' })
		]);
	});

	it('acha a linha parecida quando a cópia não é exata', () => {
		const d = doc(p('Entregar o relatório final na sexta'), p('Outra coisa'));
		expect(T.acharParecido(T.blocosDeTexto(d), 'entregar relatório final sexta-feira')?.no).toBe(d.content?.[0]);
		expect(T.acharParecido(T.blocosDeTexto(d), 'comprar cabos')).toBeNull();
	});
});

describe('mudar um trecho', () => {
	it('troca só ele, com a aparência que tinha', () => {
		const vermelho = { type: 'corTexto' as const, attrs: { cor: 'vermelho' } };
		const d = doc(p('Prazo: ', texto('sexta', vermelho), ' às 10h'), tabela(['A'], ['b']));
		T.porNoLugar(T.acharTrecho(d, 'sexta')!, [texto('segunda')]);
		expect(aceito(d).content?.[0].content?.[1]).toEqual(texto('segunda', vermelho));
		expect(tabelasDe(d)).toHaveLength(1);
	});

	it('tirar a linha toda tira também o item e a lista', () => {
		const d = doc(p('Antes'), itens(p('Só este')));
		T.porNoLugar(T.acharTrecho(d, 'só este')!, []);
		expect(aceito(d)).toEqual(doc(p('Antes')));
	});

	it('guarda as marcas na ordem do esquema', () => {
		const d = doc(p('Atenção'));
		for (const marca of [{ type: 'marcaTexto', attrs: { cor: 'amarelo' } }, { type: 'italic' }, { type: 'bold' }, { type: 'corTexto', attrs: { cor: 'azul' } }] as const) {
			T.marcarTrecho(T.acharTrecho(d, 'atenção')!, T.comMarca(marca));
		}
		expect(aceito(d).content?.[0].content?.[0].marks).toHaveLength(4);
	});

	it('nome de menção escrito de novo continua menção', () => {
		const m = mencao('documento', '7', 'ata.pdf');
		expect(T.religar([texto('Ver '), m], [texto('Assinar ata.pdf hoje')])).toEqual([texto('Assinar '), m, texto(' hoje')]);
	});
});

describe('blocos', () => {
	it('linhas viram uma lista só, e a lista troca de tipo inteira', () => {
		const d = doc(p('Um'), p(), p('Dois'), p('Fora'));
		T.emLista(T.blocosDeTexto(d).slice(0, 3), 'lista');
		expect(aceito(d).content?.map(({ type }) => type)).toEqual(['bulletList', 'paragraph']);
		T.emLista(T.blocosDeTexto(d).slice(0, 1), 'caixinhas');
		expect(aceito(d).content?.[0]).toEqual({ type: 'taskList', content: [caixinha(false, p('Um')), caixinha(false, p('Dois'))] });
	});

	it('título no meio de uma lista parte a lista', () => {
		const d = doc(itens(p('Um'), p('Dois'), p('Três')));
		T.comoLinha(T.acharTrecho(d, 'dois')!.bloco, true);
		expect(aceito(d).content?.map(({ type }) => type)).toEqual(['bulletList', 'heading', 'bulletList']);
		expect(linhas(d)).toEqual(['Um', 'Dois', 'Três']);
	});

	it('marca a caixinha pelo nome', () => {
		const d = doc({ type: 'taskList', content: [caixinha(false, p('Pedir o crachá')), caixinha(true, p('Reservar a sala'))] });
		expect(T.marcarCaixinha(d, 'crachá', true)).toBe(true);
		expect(T.marcarCaixinha(d, 'reservar sala', false)).toBe(true);
		expect(aceito(d).content?.[0].content?.map((c) => c.attrs?.checked)).toEqual([true, false]);
		expect(T.marcarCaixinha(d, 'almoço', true)).toBe(false);
	});
});

describe('pôr no fim', () => {
	it('continua a lista que está lá', () => {
		const d = doc(itens(p('Um')));
		T.acrescentarNoFim(d, [itens(p('Dois')), p('Fim')]);
		expect(aceito(d)).toEqual(doc(itens(p('Um'), p('Dois')), p('Fim')));
	});

	it('com duas colunas, escreve na última que tem texto', () => {
		const d = colunas([p('Esquerda')], [p()]);
		T.acrescentarNoFim(d, [p('Mais')]);
		expect(aceito(d)).toEqual(colunas([p('Esquerda'), p('Mais')], [p()]));
	});

	it('depois de tabela sobra onde escrever; sem nada, é vazio', () => {
		expect(T.terminar(doc(tabela(['A'], ['b'])))).toEqual(doc(tabela(['A'], ['b']), p()));
		expect(T.terminar(doc(p()))).toBeNull();
	});
});

describe('tabela', () => {
	const base = (): DocObservacao => doc(tabela(['Item', 'Prazo'], ['Ata', ''], ['Contrato', '']), p());
	const mexer = (pedido: PedidoNaTabela, d = base()): string[][] => {
		mexerNaTabela(d, pedido);
		aceito(d);
		return (tabelasDe(d).at(-1)?.content ?? []).map((l) => (l.content ?? []).map((c) => T.textoDe(c.content![0])));
	};

	it('cria com o tamanho pedido, a primeira linha de títulos', () => {
		const d = doc(p('Antes'));
		expect(mexer({ acao: 'criar', linhas: 2, colunas: 4 }, d)).toEqual([['', '', '', ''], ['', '', '', '']]);
		expect(tabelasDe(d)[0].content?.[0].content?.[0].type).toBe('tableHeader');
	});

	it('escreve na célula achada pelo nome ou pelo número', () => {
		expect(mexer({ acao: 'escrever', linha: 'contrato', coluna: 'prazo', conteudo: [texto('dia 10')] })[2]).toEqual(['Contrato', 'dia 10']);
		expect(mexer({ acao: 'escrever', linha: '2', coluna: 2, conteudo: [texto('hoje')] })[1]).toEqual(['Ata', 'hoje']);
	});

	it('sem dizer a linha, usa a primeira em branco, ou cria uma', () => {
		expect(mexer({ acao: 'escrever', coluna: 'item', conteudo: [texto('Termo')] })).toHaveLength(4);
		expect(mexer({ acao: 'escrever', coluna: 'prazo', conteudo: [texto('já')] })[1][1]).toBe('já');
	});

	it('inclui e apaga linha e coluna', () => {
		expect(mexer({ acao: 'linha_abaixo', linha: 'Ata' }).map((l) => l[0])).toEqual(['Item', 'Ata', '', 'Contrato']);
		expect(mexer({ acao: 'linha_acima', linha: 1 })).toHaveLength(4);
		expect(mexer({ acao: 'coluna_direita' })[0]).toEqual(['Item', 'Prazo', '']);
		expect(mexer({ acao: 'apagar_linha', linha: 'ata' })).toEqual([['Item', 'Prazo'], ['Contrato', '']]);
		expect(mexer({ acao: 'apagar_coluna', coluna: 'Item' })[0]).toEqual(['Prazo']);
		expect(mexer({ acao: 'apagar_tabela' })).toEqual([]);
	});

	it('recusa o que não cabe e o que não achou', () => {
		expect(() => mexer({ acao: 'criar', linhas: 2, colunas: 21 })).toThrow('até 200 linhas e 20 colunas');
		expect(() => mexer({ acao: 'apagar_linha' })).toThrow('Em qual linha da tabela?');
		expect(() => mexer({ acao: 'apagar_coluna', coluna: 'cor' })).toThrow('Não encontrei a coluna “cor”');
	});
});
