/** Colunas, gatilhos e esquema do editor sobre `EditorState`, sem tela. */
import { getSchema } from '@tiptap/core';
import { history, undo } from '@tiptap/pm/history';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { doc, p, tabela, texto } from '../dadosDeTeste';
import type { DocObservacao } from '../tipos';
import { ehRotulo, juntar, ladoVazio, ondeCortar, separar, temColunas } from './colunas';
import { extensoes } from './extensoes';
import { gatilhoEm } from './mencao';

const schema = getSchema(
	extensoes({
		itens: () => [],
		expandida: () => false,
		mencao: { aoClicar: () => {}, desenhos: new Set() },
		sugestao: {}
	})
);

function estadoCom(json: DocObservacao, cursor = 1): EditorState {
	const no = schema.nodeFromJSON(json);
	no.check();
	return EditorState.create({
		doc: no,
		selection: TextSelection.create(no, cursor),
		plugins: [history()]
	});
}

const lados = (estado: EditorState): string[][] => {
	const par = estado.doc.child(0);
	return Array.from({ length: par.childCount }, (_, i) => {
		const blocos: string[] = [];
		par.child(i).forEach((bloco) => blocos.push(bloco.textContent));
		return blocos;
	});
};

describe('separar e juntar', () => {
	const original = doc(p('um'), p('dois'), p('três'));

	it('ida e volta devolve o mesmo texto, com o cursor no lugar', () => {
		const estado = estadoCom(original, 7); // dentro de "dois"
		const dividido = estado.apply(separar(estado.tr, 1));
		expect(lados(dividido)).toEqual([['um'], ['dois', 'três']]);
		expect(dividido.selection.$from.parent.textContent).toBe('dois');
		const unido = dividido.apply(juntar(dividido.tr));
		expect(unido.doc.eq(estado.doc)).toBe(true);
		expect(unido.selection.from).toBe(7);
	});

	it('tudo de um lado deixa a outra coluna vazia, e ela some ao juntar', () => {
		const estado = estadoCom(original);
		const esquerda = estado.apply(separar(estado.tr, 3));
		expect(ladoVazio(esquerda.doc)).toBe('direita');
		const direita = estado.apply(separar(estado.tr, 3, true));
		expect(ladoVazio(direita.doc)).toBe('esquerda');
		expect(juntar(direita.tr).doc.eq(estado.doc)).toBe(true);
	});

	it('divisão automática não entra no Desfazer, que segue valendo para o texto', () => {
		let estado = estadoCom(original, 3);
		estado = estado.apply(estado.tr.insertText('!'));
		estado = estado.apply(separar(estado.tr, 1).setMeta('addToHistory', false));
		undo(estado, (tr) => (estado = estado.apply(tr)));
		expect(temColunas(estado.doc)).toBe(true);
		expect(lados(estado)).toEqual([['um'], ['dois', 'três']]);
	});
});

describe('ondeCortar', () => {
	const bloco = (alto: number, extra = {}) => ({ alto, vazio: false, rotulo: false, ...extra });

	it('até cinco linhas não divide', () => {
		expect(ondeCortar(Array(5).fill(bloco(20)), 20)).toBe(5);
	});
	it('equilibra as alturas', () => {
		expect(ondeCortar(Array(8).fill(bloco(20)), 20)).toBe(4);
	});
	it('prefere a linha em branco perto do meio, e ela fica na esquerda', () => {
		const blocos = [bloco(60), bloco(20), bloco(20, { vazio: true }), bloco(20), bloco(80)];
		expect(ondeCortar(blocos, 20)).toBe(3);
	});
	it('não deixa um título sozinho no pé da esquerda', () => {
		const blocos = [bloco(20), bloco(20), bloco(20), bloco(20, { rotulo: true }), bloco(60)];
		expect(ondeCortar(blocos, 20)).toBe(3);
	});
});

it('ehRotulo: título, linha toda em negrito e linha terminada em dois-pontos', () => {
	const no = (json: Parameters<typeof doc>[0]) => schema.nodeFromJSON(json);
	expect(ehRotulo(no(p(texto('Falta fazer', { type: 'bold' }))))).toBe(true);
	expect(ehRotulo(no(p('Pendências: ')))).toBe(true);
	expect(ehRotulo(no(p('texto comum')))).toBe(false);
	expect(ehRotulo(no(p()))).toBe(false);
});

describe('gatilhoEm', () => {
	it.each([
		['@', '@'],
		['ver @prot tel', '@prot tel'],
		['email@exemplo', null],
		['ver SEI', 'SEI'],
		['ver SEI 4300', 'SEI 4300'],
		['no SEI-430001/00', 'SEI-430001/00'],
		['o sei', null],
		['o sei 43', 'sei 43'],
		['em 4300', '4300'],
		['em 430', null],
		['PASSEI', null]
	])('computador: %s → %s', (antes, esperado) => {
		expect(gatilhoEm(antes)).toBe(esperado);
	});
	it('no celular "sei" minúsculo basta', () => {
		expect(gatilhoEm('o sei', true)).toBe('sei');
		expect(gatilhoEm('o Sei', true)).toBe('Sei');
		expect(gatilhoEm('passei', true)).toBeNull();
	});
});

it('o esquema é o do contrato: colunas e tabela só na raiz e título de um nível', () => {
	const colunas = { type: 'colunas', content: [{ type: 'coluna', content: [p('a')] }] };
	expect(() => schema.nodeFromJSON(doc(colunas)).check()).not.toThrow();
	expect(() => schema.nodeFromJSON(doc(p('a'), colunas)).check()).toThrow();
	const t = tabela(['a', 'b']);
	expect(() => schema.nodeFromJSON(doc(t, p('a'))).check()).not.toThrow();
	const numItem = { type: 'bulletList', content: [{ type: 'listItem', content: [p('a'), t] }] };
	expect(() => schema.nodeFromJSON(doc(numItem)).check()).toThrow();
	expect(Object.keys(schema.nodes).sort()).toEqual(
		'bulletList coluna colunas doc hardBreak heading listItem mencao orderedList paragraph table tableCell tableHeader tableRow taskItem taskList text'.split(' ')
	);
	expect(Object.keys(schema.marks).sort()).toEqual(['bold', 'corTexto', 'italic', 'marcaTexto']);
	expect(Object.keys(schema.nodes.orderedList.spec.attrs ?? {})).toEqual(['start']);
});
