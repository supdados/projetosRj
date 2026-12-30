/** Tabela da Observação sobre `EditorState`, sem tela. */
import { getSchema } from '@tiptap/core';
import type { Fragment } from '@tiptap/pm/model';
import { history, undo } from '@tiptap/pm/history';
import { EditorState, TextSelection, type Command } from '@tiptap/pm/state';
import { CellSelection, tableEditing } from '@tiptap/pm/tables';
import { describe, expect, it } from 'vitest';
import { doc, mencao, p, tabela, texto } from '../dadosDeTeste';
import {
	GRADE,
	LINHAS_MAX,
	nomeDoTamanho,
	podeNaTabela,
	tamanhoNoPonto,
	tamanhoPelaSeta,
	vizinhaNoMenu
} from '../tabela';
import type { DocObservacao, NoObservacao } from '../tipos';
import {
	apagarSeInteira,
	descer,
	incluirLinhaNoFim,
	inserirTabela,
	mudarTabela,
	normalizarTabelas,
	tabelasCabem,
	tamanhoDaTabela
} from './acoesDaTabela';
import { emLinhas, soCelulas } from './colarNaCelula';
import { juntar, ondeCortar, separar } from './colunas';
import { extensoes } from './extensoes';

const schema = getSchema(
	extensoes({
		itens: () => [],
		expandida: () => true,
		mencao: { aoClicar: () => {}, desenhos: new Set() },
		sugestao: {}
	})
);

/** O cursor vai para o começo do texto dado. */
function estadoCom(json: DocObservacao, noTexto = ''): EditorState {
	const no = schema.nodeFromJSON(json);
	no.check();
	let cursor = 1;
	no.descendants((filho, pos) => {
		if (noTexto && filho.text === noTexto) cursor = pos;
	});
	return EditorState.create({
		doc: no,
		selection: TextSelection.create(no, cursor),
		plugins: [history(), tableEditing()]
	});
}

function fazer(estado: EditorState, comando: Command): EditorState {
	let depois = estado;
	comando(estado, (tr) => (depois = estado.apply(tr)));
	const acerto = normalizarTabelas(depois);
	if (acerto) depois = depois.apply(acerto);
	depois.doc.check();
	return depois;
}

const T = { tableHeader: '#', tableCell: '' } as Record<string, string>;
/** Um bloco por linha; `#` marca célula de título. */
function desenho(estado: EditorState): string[] {
	const linhas: string[] = [];
	estado.doc.descendants((no) => {
		if (no.type.name === 'tableRow') {
			linhas.push(no.children.map((c) => T[c.type.name] + c.textContent).join('|'));
			return false;
		}
		if (no.isTextblock) linhas.push(`p:${no.textContent}`);
		return true;
	});
	return linhas;
}

const DUAS = tabela(['A', 'B'], ['c', 'd']);

describe('inserir', () => {
	it('troca a linha em branco por 3 × 3, com títulos, e deixa onde escrever depois', () => {
		const estado = fazer(estadoCom(doc(p())), inserirTabela({ linhas: 3, colunas: 3 }));
		expect(desenho(estado)).toEqual(['#|#|#', '||', '||', 'p:']);
		expect(tamanhoDaTabela(estado)).toEqual({ linhas: 3, colunas: 3 });
		expect(estado.selection.from).toBe(4); // a primeira célula
	});

	it('no tamanho escolhido', () => {
		const criar = (linhas: number, colunas: number): string[] =>
			desenho(fazer(estadoCom(doc(p())), inserirTabela({ linhas, colunas })));
		expect(criar(4, 2)).toEqual(['#|#', '|', '|', '|', 'p:']);
		expect(criar(1, 1)).toEqual(['#', 'p:']);
	});

	it('dentro de uma lista, entra depois da lista inteira', () => {
		const item = (t: string): NoObservacao => ({ type: 'listItem', content: [p(t)] });
		const lista = { type: 'bulletList', content: [item('um'), item('dois')] };
		const estado = fazer(estadoCom(doc(lista, p('fim')), 'um'), inserirTabela({ linhas: 3, colunas: 3 }));
		expect(desenho(estado)).toEqual(['p:um', 'p:dois', '#|#|#', '||', '||', 'p:fim']);
	});

	it('com duas colunas, fica na coluna do cursor', () => {
		const coluna = (t: string): NoObservacao => ({ type: 'coluna', content: [p(t)] });
		const duas = doc({ type: 'colunas', content: [coluna('esquerda'), coluna('direita')] });
		const estado = fazer(estadoCom(duas, 'direita'), inserirTabela({ linhas: 3, colunas: 3 }));
		expect(estado.doc.child(0).child(0).childCount).toBe(1);
		expect(estado.doc.child(0).child(1).childCount).toBe(3);
	});

	it('numa tabela não insere outra', () => {
		expect(inserirTabela({ linhas: 3, colunas: 3 })(estadoCom(doc(DUAS), 'c'))).toBe(false);
	});
});

describe('incluir e apagar', () => {
	const em = (acao: Parameters<typeof mudarTabela>[0], onde: string, base = DUAS): string[] =>
		desenho(fazer(estadoCom(doc(base, p('fim')), onde), mudarTabela(acao))).slice(0, -1);

	it.each([
		['linhaAcima', 'd', ['#A|#B', '|', 'c|d']],
		['linhaAcima', 'A', ['#|#', 'A|B', 'c|d']],
		['linhaAbaixo', 'A', ['#A|#B', '|', 'c|d']],
		['linhaAbaixo', 'd', ['#A|#B', 'c|d', '|']],
		['colunaEsquerda', 'B', ['#A|#|#B', 'c||d']],
		['colunaDireita', 'd', ['#A|#B|#', 'c|d|']],
		['apagarLinha', 'c', ['#A|#B']],
		['apagarLinha', 'A', ['c|d']],
		['apagarColuna', 'c', ['#B', 'd']],
		['apagarTabela', 'c', []]
	] as const)('%s em "%s"', (acao, onde, esperado) => {
		expect(em(acao, onde)).toEqual(esperado);
	});

	it('apagar a última linha ou coluna apaga a tabela', () => {
		expect(em('apagarLinha', 'A', tabela(['A', 'B']))).toEqual([]);
		expect(em('apagarColuna', 'A', tabela(['A'], ['b']))).toEqual([]);
	});

	it('sozinha no texto, apagar deixa uma linha em branco', () => {
		const estado = fazer(estadoCom(doc(DUAS), 'c'), mudarTabela('apagarTabela'));
		expect(desenho(estado)).toEqual(['p:']);
	});

	it('Desfazer traz a tabela de volta', () => {
		const antes = estadoCom(doc(DUAS, p('fim')), 'c');
		let depois = fazer(antes, mudarTabela('apagarTabela'));
		undo(depois, (tr) => (depois = depois.apply(tr)));
		expect(depois.doc.eq(antes.doc)).toBe(true);
	});

	it('Tab no fim inclui uma linha e vai para ela', () => {
		const estado = fazer(estadoCom(doc(DUAS, p('fim')), 'd'), incluirLinhaNoFim);
		expect(desenho(estado)).toEqual(['#A|#B', 'c|d', '|', 'p:fim']);
		expect(estado.selection.$from.index(1)).toBe(2);
		expect(estado.selection.$from.index(2)).toBe(0);
	});

	it('com todas as células selecionadas, apagar leva a tabela', () => {
		const estado = estadoCom(doc(DUAS, p('fim')), 'c');
		const selecionar = (ate: number): EditorState =>
			estado.apply(estado.tr.setSelection(CellSelection.create(estado.doc, 2, ate)));
		const celulas: number[] = [];
		estado.doc.descendants((no, pos) => void (no.type.spec.tableRole?.match('cell') && celulas.push(pos)));
		expect(desenho(fazer(selecionar(celulas[3]), apagarSeInteira))).toEqual(['p:fim']);
		expect(apagarSeInteira(selecionar(celulas[1]))).toBe(false);
	});

	it('os limites são os do servidor', () => {
		const cheia = tabela(...Array.from({ length: LINHAS_MAX }, () => ['x']));
		expect(tabelasCabem(schema.nodeFromJSON(doc(cheia)))).toBe(true);
		cheia.content?.push(...(tabela(['y']).content ?? []));
		expect(tabelasCabem(schema.nodeFromJSON(doc(cheia)))).toBe(false);
		expect(podeNaTabela({ linhas: LINHAS_MAX, colunas: 1 }, 'linhaAcima')).toBe(false);
		expect(podeNaTabela({ linhas: LINHAS_MAX, colunas: 1 }, 'colunaDireita')).toBe(true);
	});
});

describe('Enter', () => {
	const onde = ({ selection: { $from } }: EditorState): string =>
		$from.depth === 1 ? 'fora' : `${$from.index(1)},${$from.index(2)}`;
	const enter = (json: DocObservacao, noTexto: string): [string[], string] => {
		const estado = fazer(estadoCom(json, noTexto), descer);
		return [desenho(estado), onde(estado)];
	};

	it('vai para a célula de baixo, na mesma coluna', () => {
		expect(enter(doc(DUAS, p('fim')), 'B')).toEqual([['#A|#B', 'c|d', 'p:fim'], '1,1']);
	});
	it('na última linha, cria outra e vai para ela', () => {
		expect(enter(doc(DUAS, p('fim')), 'd')).toEqual([['#A|#B', 'c|d', '|', 'p:fim'], '2,1']);
	});
	it('só com os títulos, cria uma linha comum', () => {
		expect(enter(doc(tabela(['A', 'B']), p('fim')), 'A')).toEqual([['#A|#B', '|', 'p:fim'], '1,0']);
	});
	it('fora da tabela não é com ele', () => {
		expect(descer(estadoCom(doc(DUAS, p('fim')), 'fim'))).toBe(false);
	});

	/** Cursor na primeira célula da última linha. */
	const naUltima = (...linhas: string[][]): EditorState => {
		const estado = estadoCom(doc(tabela(...linhas), p('fim')));
		const ultima = 1 + estado.doc.child(0).content.size - estado.doc.child(0).lastChild!.nodeSize;
		return estado.apply(estado.tr.setSelection(TextSelection.create(estado.doc, ultima + 3)));
	};

	it('última linha vazia some, o cursor sai, e um Desfazer a traz de volta', () => {
		const antes = naUltima(['A', 'B'], ['c', 'd'], ['', '']);
		let depois = fazer(antes, descer);
		expect([desenho(depois), onde(depois)]).toEqual([['#A|#B', 'c|d', 'p:fim'], 'fora']);
		undo(depois, (tr) => (depois = depois.apply(tr)));
		expect(depois.doc.eq(antes.doc)).toBe(true);
	});
	it('vazia, mas única além dos títulos: só sai', () => {
		for (const linhas of [[['A'], ['']], [['']]]) {
			const antes = naUltima(...linhas);
			const depois = fazer(antes, descer);
			expect(depois.doc.eq(antes.doc)).toBe(true);
			expect(onde(depois)).toBe('fora');
		}
	});
	it('linha só com menção não está vazia', () => {
		const comMencao = tabela(['A'], ['']);
		comMencao.content![1].content![0].content = [p(mencao('etapa', '1', 'E'))];
		const estado = estadoCom(doc(comMencao, p('fim')));
		let na = estado;
		estado.doc.descendants((no, pos) => {
			if (no.type.name === 'mencao') na = estado.apply(estado.tr.setSelection(TextSelection.create(estado.doc, pos)));
		});
		expect(fazer(na, descer).doc.child(0).childCount).toBe(3);
	});
	it('no limite de linhas não cria nem sai', () => {
		const cheia = naUltima(...Array.from({ length: LINHAS_MAX }, () => ['x']));
		expect(fazer(cheia, descer)).toBe(cheia);
	});
	it('coluna que acaba na tabela ganha uma linha para onde sair', () => {
		const lado = (...nos: NoObservacao[]): NoObservacao => ({ type: 'coluna', content: nos });
		const t = tabela(['A'], ['b'], ['']);
		const json = doc({ type: 'colunas', content: [lado(t), lado(p('direita'))] });
		const base = estadoCom(json, 'b');
		const na = fazer(base, descer);
		expect(desenho(fazer(na, descer))).toEqual(['#A', 'b', 'p:', 'p:direita']);
	});
});

describe('grade do tamanho', () => {
	const area = { left: 100, top: 50, width: 197, height: 157 }; // 10 × 8 de 17, com 3 de vão
	const em = (x: number, y: number) => tamanhoNoPonto({ x, y }, area, GRADE, { vao: 3, folga: 6 });

	it('vai do canto até a casa do ponto', () => {
		expect(em(101, 51)).toEqual({ colunas: 1, linhas: 1 });
		expect(em(100 + 2 * 20 + 8, 50 + 3 * 20 + 8)).toEqual({ colunas: 3, linhas: 4 });
		expect(em(296, 206)).toEqual({ colunas: 10, linhas: 8 });
	});
	it('na borda vale a última casa; além da folga, nada', () => {
		expect(em(302, 45)).toEqual({ colunas: 10, linhas: 1 });
		expect(em(304, 60)).toBeNull();
		expect(em(120, 220)).toBeNull();
	});
	it('setas mudam uma casa e param na borda', () => {
		const tres = { colunas: 3, linhas: 3 };
		expect(tamanhoPelaSeta(tres, 'ArrowRight', GRADE)).toEqual({ colunas: 4, linhas: 3 });
		expect(tamanhoPelaSeta(tres, 'ArrowUp', GRADE)).toEqual({ colunas: 3, linhas: 2 });
		expect(tamanhoPelaSeta({ colunas: 10, linhas: 1 }, 'ArrowRight', GRADE)).toEqual({ colunas: 10, linhas: 1 });
		expect(tamanhoPelaSeta({ colunas: 1, linhas: 1 }, 'ArrowUp', GRADE)).toEqual({ colunas: 1, linhas: 1 });
		expect(tamanhoPelaSeta(tres, 'a', GRADE)).toBeNull();
	});
	it('o nome diz o que é coluna e o que é linha', () => {
		expect(nomeDoTamanho({ colunas: 3, linhas: 4 })).toBe('3 colunas × 4 linhas');
		expect(nomeDoTamanho({ colunas: 1, linhas: 1 }, 'e')).toBe('1 coluna e 1 linha');
	});
});

it('setas andam pelo menu: de lado na fileira, para cima e para baixo na mesma posição', () => {
	expect(vizinhaNoMenu(null, 'ArrowDown')).toBe('linhaAcima');
	expect(vizinhaNoMenu('linhaAbaixo', 'ArrowDown')).toBe('colunaDireita');
	expect(vizinhaNoMenu('apagarColuna', 'ArrowUp')).toBe('apagarLinha');
	expect(vizinhaNoMenu('apagarColuna', 'ArrowDown')).toBe('apagarTabela');
	expect(vizinhaNoMenu('apagarTabela', 'ArrowUp')).toBe('colunaEsquerda');
	expect(vizinhaNoMenu('apagarLinha', 'ArrowRight')).toBe('apagarLinha');
	expect(vizinhaNoMenu('linhaAcima', 'ArrowUp')).toBe('linhaAcima');
	expect(vizinhaNoMenu('linhaAcima', 'x')).toBeNull();
});

describe('duas colunas', () => {
	it('a tabela vai inteira para um lado, e juntar devolve o mesmo texto', () => {
		const estado = estadoCom(doc(p('antes'), DUAS, p('depois')));
		for (const n of [1, 2]) {
			const dividido = estado.apply(separar(estado.tr, n));
			dividido.doc.check();
			expect(normalizarTabelas(dividido)).toBeNull();
			expect(dividido.apply(juntar(dividido.tr)).doc.eq(estado.doc)).toBe(true);
		}
	});

	it('conta como um bloco só na hora de cortar', () => {
		const bloco = (alto: number, extra = {}) => ({ alto, vazio: false, rotulo: false, ...extra });
		const blocos = [bloco(20), bloco(20, { rotulo: true }), bloco(200), bloco(20), bloco(180)];
		expect(ondeCortar(blocos, 20)).toBe(3);
	});
});

describe('colar', () => {
	const pedaco = (...nos: NoObservacao[]): Fragment => schema.nodeFromJSON(doc(...nos)).content;

	it('o Word manda uma linha em branco junto: continua sendo só a tabela', () => {
		expect(soCelulas(pedaco(DUAS, p()))?.content.childCount).toBe(1);
		expect(soCelulas(pedaco(DUAS))?.content.childCount).toBe(1);
		expect(soCelulas(pedaco(DUAS, p('texto')))).toBeNull();
		expect(soCelulas(pedaco(p('a'), p('b')))).toBeNull();
	});

	it('texto de vários blocos entra na célula com quebras', () => {
		const json = doc(p('um'), DUAS, p(texto('dois', { type: 'bold' }), mencao('etapa', '1', 'E')));
		const linhas = emLinhas(pedaco(...(json.content ?? [])), schema);
		expect(linhas.content.map((no) => (no.isText ? no.text : no.type.name))).toEqual([
			'um', 'hardBreak', 'A | B', 'hardBreak', 'c | d', 'hardBreak', 'dois', 'mencao'
		]);
	});
});
