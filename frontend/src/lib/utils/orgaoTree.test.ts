import { describe, expect, it } from 'vitest';
import {
	RETICENCIAS_DO_CAMINHO,
	caminhoCurtoDaArea,
	textoDoCaminhoCurto,
	type OrgaoTreeOptionLike
} from './orgaoTree';

/** Opção plana como a folha "Área" recebe (só os campos que o caminho usa). */
function area(
	value: number,
	sigla: string | null,
	paiId: number | null,
	nome?: string
): OrgaoTreeOptionLike {
	return { value, sigla, nome: nome ?? `Nome de ${sigla}`, pai_id: paiId };
}

// GOVRJ › SETD › GABSEC › SUBEDD › SUPDADOS (raiz absoluta = GOVRJ, pai_id nulo).
const GOVRJ = area(1, 'GOVRJ', null);
const SETD = area(2, 'SETD', 1);
const GABSEC = area(3, 'GABSEC', 2);
const SUBEDD = area(4, 'SUBEDD', 3);
const SUPDADOS = area(5, 'SUPDADOS', 4);

describe('caminhoCurtoDaArea', () => {
	it('omite a raiz absoluta (GOVRJ)', () => {
		expect(caminhoCurtoDaArea([GOVRJ, SETD])).toEqual(['SETD']);
	});

	it('área de 1º nível (filha direta da raiz) fica sem caminho', () => {
		expect(caminhoCurtoDaArea([GOVRJ])).toEqual([]);
	});

	it('a própria raiz (sem ancestrais) fica sem caminho', () => {
		expect(caminhoCurtoDaArea([])).toEqual([]);
	});

	it('2 níveis abaixo da raiz aparecem inteiros, sem reticências', () => {
		expect(caminhoCurtoDaArea([GOVRJ, SETD, GABSEC])).toEqual(['SETD', 'GABSEC']);
	});

	it('mais de 2 níveis: "…" e só os 2 ancestrais mais próximos', () => {
		expect(caminhoCurtoDaArea([GOVRJ, SETD, GABSEC, SUBEDD])).toEqual([
			RETICENCIAS_DO_CAMINHO,
			'GABSEC',
			'SUBEDD'
		]);
		expect(caminhoCurtoDaArea([GOVRJ, SETD, GABSEC, SUBEDD, SUPDADOS])).toEqual([
			'…',
			'SUBEDD',
			'SUPDADOS'
		]);
	});

	it('raiz de escopo parcial (vínculo com pai_id) é ancestral comum e entra', () => {
		// Não-admin: a árvore começa em SETD (pai_id = GOVRJ, que não veio).
		expect(caminhoCurtoDaArea([SETD])).toEqual(['SETD']);
		expect(caminhoCurtoDaArea([SETD, GABSEC, SUBEDD])).toEqual(['…', 'GABSEC', 'SUBEDD']);
	});

	it('respeita um `max` diferente', () => {
		expect(caminhoCurtoDaArea([GOVRJ, SETD, GABSEC, SUBEDD], 1)).toEqual(['…', 'SUBEDD']);
		expect(caminhoCurtoDaArea([GOVRJ, SETD, GABSEC, SUBEDD], 3)).toEqual([
			'SETD',
			'GABSEC',
			'SUBEDD'
		]);
	});

	it('ancestral sem sigla usa o nome', () => {
		const semSigla = area(6, null, 1, 'Assessoria Especial');
		expect(caminhoCurtoDaArea([GOVRJ, semSigla])).toEqual(['Assessoria Especial']);
	});
});

describe('textoDoCaminhoCurto', () => {
	it('prefixa "em " e une com " › "', () => {
		expect(textoDoCaminhoCurto(['…', 'GABSEC', 'SUBEDD'])).toBe('em … › GABSEC › SUBEDD');
		expect(textoDoCaminhoCurto(['SETD', 'GABSEC'])).toBe('em SETD › GABSEC');
		expect(textoDoCaminhoCurto(['SETD'])).toBe('em SETD');
	});

	it('sem segmentos devolve null (a 3ª linha some)', () => {
		expect(textoDoCaminhoCurto([])).toBeNull();
	});
});
