import { describe, expect, it } from 'vitest';
import type { OrgaoTreeNode } from '$lib/types/orgaoScope';
import {
	ROTULO_TODAS_AS_AREAS,
	ancestraisDoOrgao,
	folhaDeAreaTemBusca,
	opcoesDaArvore,
	rotuloDaArea
} from './orgaoEscopo';

/** Nó da árvore aninhada com os campos que o endpoint manda. */
function no(id: number, sigla: string, paiId: number | null, children: OrgaoTreeNode[] = []): OrgaoTreeNode {
	return {
		id,
		sigla,
		nome: `Nome de ${sigla}`,
		tipo: 'UA',
		pai_id: paiId,
		is_user_orgao: false,
		is_inactive: false,
		children
	};
}

const ARVORE: OrgaoTreeNode[] = [
	no(10, 'SUBEDD', 5, [no(11, 'SUPDADOS', 10, [no(12, 'COODADOS', 11)]), no(13, 'SUPEST', 10)]),
	no(61, 'GERII', 60)
];

describe('opcoesDaArvore', () => {
	it('acha em pré-ordem, preservando pai_id', () => {
		const opcoes = opcoesDaArvore(ARVORE);
		expect(opcoes.map((o) => [o.value, o.pai_id])).toEqual([
			[10, 5],
			[11, 10],
			[12, 11],
			[13, 10],
			[61, 60]
		]);
		expect(opcoes[0]).toMatchObject({ label: 'SUBEDD', sigla: 'SUBEDD', nome: 'Nome de SUBEDD' });
	});

	it('árvore vazia dá lista vazia', () => {
		expect(opcoesDaArvore([])).toEqual([]);
	});
});

describe('ancestraisDoOrgao', () => {
	const opcoes = opcoesDaArvore(ARVORE);

	it('sobe até a raiz visível (o pai fora da lista para)', () => {
		expect(ancestraisDoOrgao(12, opcoes)).toEqual([11, 10]);
	});

	it('raiz e id desconhecido não têm ancestrais', () => {
		expect(ancestraisDoOrgao(10, opcoes)).toEqual([]);
		expect(ancestraisDoOrgao(999, opcoes)).toEqual([]);
	});

	it('ciclo no dado não trava', () => {
		const ciclo = [
			{ value: 1, label: 'A', sigla: 'A', nome: null, pai_id: 2 },
			{ value: 2, label: 'B', sigla: 'B', nome: null, pai_id: 1 }
		];
		expect(ancestraisDoOrgao(1, ciclo)).toEqual([2]);
	});
});

describe('rotuloDaArea', () => {
	const opcoes = opcoesDaArvore(ARVORE);

	it('sem escopo é "Todas as áreas"', () => {
		expect(rotuloDaArea({ selectedId: null, selectedSigla: null }, opcoes)).toBe(ROTULO_TODAS_AS_AREAS);
	});

	it('usa a sigla guardada e, sem ela, a da árvore', () => {
		expect(rotuloDaArea({ selectedId: 61, selectedSigla: 'GERII' }, [])).toBe('GERII');
		expect(rotuloDaArea({ selectedId: 11, selectedSigla: null }, opcoes)).toBe('SUPDADOS');
	});

	it('id que a árvore não conhece cai em "Todas as áreas"', () => {
		expect(rotuloDaArea({ selectedId: 999, selectedSigla: null }, opcoes)).toBe(ROTULO_TODAS_AS_AREAS);
	});
});

describe('folhaDeAreaTemBusca', () => {
	it('lista curta não tem busca; longa ou admin tem', () => {
		expect(folhaDeAreaTemBusca(3, false)).toBe(false);
		expect(folhaDeAreaTemBusca(9, false)).toBe(true);
		expect(folhaDeAreaTemBusca(1, true)).toBe(true);
	});
});
