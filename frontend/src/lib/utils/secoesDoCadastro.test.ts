import { describe, expect, it } from 'vitest';
import {
	corpoDosLinks,
	corpoDosObjetivos,
	linksCompletos,
	pendenciaDaSecao,
	secaoMudou,
	type RetratoDasSecoes
} from './secoesDoCadastro';

const VAZIO: RetratoDasSecoes = {
	objetivos: { objetivoId: '', resultadoId: '', indicadoresMarcados: [] },
	detalhes: { orgao: '', tipoDeEntrega: '', projetoEspecial: '', processosSei: [], observacao: '' },
	links: { github: '', documentacao: '', produto: '', personalizados: [] }
};

describe('secaoMudou', () => {
	it('seção intocada não tem o que gravar', () => {
		for (const secao of [0, 1, 2, 3]) expect(secaoMudou(VAZIO, structuredClone(VAZIO), secao)).toBe(false);
	});

	it('acusa a mudança só na seção em que ela está', () => {
		const atual = { ...VAZIO, detalhes: { ...VAZIO.detalhes, processosSei: ['SEI-380001'] } };
		expect(secaoMudou(VAZIO, atual, 1)).toBe(true);
		expect(secaoMudou(VAZIO, atual, 0)).toBe(false);
		expect(secaoMudou(VAZIO, atual, 2)).toBe(false);
	});

	it('apagar o que estava gravado também é mudança', () => {
		const gravado = { ...VAZIO, detalhes: { ...VAZIO.detalhes, orgao: 'SETD' } };
		expect(secaoMudou(gravado, VAZIO, 1)).toBe(true);
	});

	it('espaço sobrando e link em branco não contam', () => {
		const atual: RetratoDasSecoes = {
			...VAZIO,
			detalhes: { ...VAZIO.detalhes, observacao: '  ' },
			links: { ...VAZIO.links, personalizados: [{ label: '', url: ' ' }] }
		};
		expect(secaoMudou(VAZIO, atual, 1)).toBe(false);
		expect(secaoMudou(VAZIO, atual, 2)).toBe(false);
	});
});

describe('corpos das seções', () => {
	it('objetivo vazio vai como null, para limpar a cascata', () => {
		expect(corpoDosObjetivos(VAZIO.objetivos)).toEqual({
			objetivo_id: null,
			resultado_esperado_id: null,
			indicadores_ids: [],
			abep_indicator: ''
		});
	});

	it('só vão os links personalizados completos, sem espaços', () => {
		const personalizados = [
			{ label: ' Painel ', url: ' https://a.rj ' },
			{ label: 'Sem endereço', url: '' }
		];
		expect(linksCompletos(personalizados)).toHaveLength(1);
		expect(corpoDosLinks({ ...VAZIO.links, personalizados }).custom_links).toEqual([
			{ label: 'Painel', url: 'https://a.rj' }
		]);
	});
});

describe('pendenciaDaSecao', () => {
	it('número SEI com menos de 6 dígitos fica pendente; completo ou vazio, não', () => {
		expect(pendenciaDaSecao(1, '38000', [])?.aviso).toBe('O número do processo SEI está incompleto.');
		expect(pendenciaDaSecao(1, '380001', [])).toBeNull();
		expect(pendenciaDaSecao(1, '', [])).toBeNull();
	});

	it('link com só o nome ou só o endereço fica pendente', () => {
		expect(pendenciaDaSecao(2, '', [{ label: 'Painel', url: '' }])).not.toBeNull();
		expect(pendenciaDaSecao(2, '', [{ label: '', url: 'https://a.rj' }])).not.toBeNull();
		expect(pendenciaDaSecao(2, '', [{ label: '', url: '' }])).toBeNull();
	});

	it('só olha a seção aberta', () => {
		expect(pendenciaDaSecao(0, '38000', [{ label: 'Painel', url: '' }])).toBeNull();
	});
});
