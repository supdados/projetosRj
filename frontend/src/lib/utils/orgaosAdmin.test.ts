import { describe, expect, it } from 'vitest';
import { SiorgApiError } from '$lib/api/adminOrgaos';
import type { OrgaoNode } from '$lib/types/adminOrgaos';
import {
	abertosAindaNaArvore,
	contagensDaSync,
	dataHoraDaSync,
	idsAbertosAoCarregar,
	idsDaArvore,
	mensagemDoErroDeSync
} from './orgaosAdmin';

function no(id: number, filhos: OrgaoNode[] = []): OrgaoNode {
	return {
		id,
		sigla: `S${id}`,
		nome: `Nome ${id}`,
		tipo: 'UA',
		tipo_id: 1,
		pai_id: null,
		ordem: null,
		ativo: true,
		codigo_externo: String(id),
		filhos
	};
}

// 1 › 2 › 3 › 4, com 5 ao lado do 2.
const ARVORE = [no(1, [no(2, [no(3, [no(4)])]), no(5)])];

describe('nós abertos', () => {
	it('abre só os níveis 0 e 1 ao carregar', () => {
		expect([...idsAbertosAoCarregar(ARVORE)]).toEqual([1, 2, 5]);
	});

	it('lista todos os nós para "Expandir tudo"', () => {
		expect([...idsDaArvore(ARVORE)]).toEqual([1, 2, 3, 4, 5]);
	});

	it('esquece os abertos que sumiram da árvore', () => {
		expect([...abertosAindaNaArvore(ARVORE, new Set([1, 3, 99]))]).toEqual([1, 3]);
	});
});

describe('mensagemDoErroDeSync', () => {
	it.each([
		[409, 'Já existe uma sincronização em andamento: motivo'],
		[502, 'SIORG indisponível no momento: motivo'],
		[503, 'Integração SIORG não configurada: motivo'],
		[500, 'motivo']
	])('HTTP %i', (status, frase) => {
		expect(mensagemDoErroDeSync(new SiorgApiError('motivo', status))).toBe(frase);
	});

	it('sem Error, usa a frase padrão', () => {
		expect(mensagemDoErroDeSync('x')).toBe('Não foi possível sincronizar com o SIORG.');
	});
});

describe('textos da sincronização', () => {
	it('conta com singular e plural', () => {
		expect(contagensDaSync({ criadas: 1, atualizadas: 2, desativadas: 0 })).toBe(
			'1 criada, 2 atualizadas, 0 desativadas'
		);
	});

	it('data ausente vira travessão e data inválida volta como veio', () => {
		expect(dataHoraDaSync(null)).toBe('—');
		expect(dataHoraDaSync('ontem')).toBe('ontem');
		expect(dataHoraDaSync('2026-12-11T10:32:00')).toContain('11/12/2026');
	});
});
