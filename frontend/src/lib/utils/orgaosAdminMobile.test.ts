import { describe, expect, it } from 'vitest';
import type { OrgaoNode, SiorgSyncInfo } from '$lib/types/adminOrgaos';
import {
	contagemDeUnidades,
	etiquetasDaUnidade,
	resultadosDaBusca,
	unidadesDaArvore,
	valorDaUltimaSync
} from './orgaosAdminMobile';

function no(id: number, sigla: string, paiId: number | null, extra: Partial<OrgaoNode> = {}): OrgaoNode {
	return {
		id,
		sigla,
		nome: `Nome de ${sigla}`,
		tipo: 'UA',
		tipo_id: 1,
		pai_id: paiId,
		ordem: null,
		ativo: true,
		codigo_externo: String(id),
		filhos: [],
		...extra
	};
}

// GOVRJ › SETD › GABSEC › CHEGAB e GOVRJ › PRODERJ › PRESI › CHEGAB (sigla repetida de verdade).
const GABSEC = no(3, 'GABSEC', 2, { filhos: [no(4, 'CHEGAB', 3)] });
const PRESI = no(6, 'PRESI', 5, { nome: 'Presidência', filhos: [no(7, 'CHEGAB', 6)] });
const ARVORE = [
	no(1, 'GOVRJ', null, {
		filhos: [no(2, 'SETD', 1, { filhos: [GABSEC] }), no(5, 'PRODERJ', 1, { filhos: [PRESI] })]
	})
];

describe('etiquetasDaUnidade', () => {
	it('não escreve o tipo UA', () => {
		expect(etiquetasDaUnidade(no(1, 'X', null))).toEqual([]);
	});

	it('junta tipo, não oficial e inativa', () => {
		const unidade = no(1, 'X', null, { tipo: 'UC', codigo_externo: null, ativo: false });
		expect(etiquetasDaUnidade(unidade)).toEqual(['UC', 'não oficial', 'inativa']);
	});
});

describe('resultadosDaBusca', () => {
	const unidades = unidadesDaArvore(ARVORE);

	it('achata em pré-ordem', () => {
		expect(unidades.map((unidade) => unidade.value)).toEqual([1, 2, 3, 4, 5, 6, 7]);
	});

	it('distingue siglas repetidas pelo caminho curto', () => {
		expect(resultadosDaBusca(unidades, 'chegab').map((r) => r.caminho)).toEqual([
			'em SETD › GABSEC',
			'em PRODERJ › PRESI'
		]);
	});

	it('acha pelo nome, com ou sem acento, e o 1º nível não tem caminho', () => {
		expect(resultadosDaBusca(unidades, 'presidencia').map((r) => r.unidade.value)).toEqual([6]);
		expect(resultadosDaBusca(unidades, 'setd')[0].caminho).toBeNull();
		expect(resultadosDaBusca(unidades, 'zzz')).toEqual([]);
	});
});

describe('textos', () => {
	it('conta as unidades', () => {
		expect(contagemDeUnidades(100, null)).toBe('100 unidades');
		expect(contagemDeUnidades(1, null)).toBe('1 unidade');
		expect(contagemDeUnidades(100, 2)).toBe('2 de 100 unidades');
	});

	it('descreve a última sincronização', () => {
		const sync = { status: 'sucesso', iniciado_em: null, finalizado_em: null } as SiorgSyncInfo;
		expect(valorDaUltimaSync(sync)).toBe('Sucesso em —');
		expect(valorDaUltimaSync({ ...sync, disparado_por_nome: 'Ana' })).toBe('Sucesso em — por Ana');
	});
});
