import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	ancoraDoFimAjustado,
	avisoDaEdicao,
	etapaAnteriorNoFluxo,
	fimComInicioNovo,
	gravarEdicaoDaEtapa,
	mudancasDaEtapa,
	rascunhoDaEtapa,
	type ApiDaEdicaoDaEtapa,
	type RascunhoDaEtapa
} from './edicaoEtapaMobile';
import type { EtapaInlineField, EtapaResponsavelArea } from '$lib/types/projectDetail';

const SUPIM: EtapaResponsavelArea = { area_id: 7, label: 'SUPIM' };
const SES: EtapaResponsavelArea = { area_id: 12, label: 'SES' };

const BASE: RascunhoDaEtapa = {
	nome: 'Homologação',
	inicio: '2026-12-01',
	fim: '2026-12-05',
	areas: [SUPIM],
	depoisDe: 8
};

const ALVO = { projetoId: 114, etapaId: 9, idsDoFluxo: [8, 9, 10] };

/**
 * API falsa nomeada: guarda as chamadas e imita o servidor (o início empurra
 * o fim `diasDoServidor` dias; `falharEm` recusa um campo).
 */
class ApiDaEdicaoFalsa implements ApiDaEdicaoDaEtapa {
	chamadas: string[] = [];
	inicio: string | null;
	fim: string | null;

	constructor(
		base: RascunhoDaEtapa,
		private readonly fimEmpurrado: string | null = null,
		private readonly falharEm: EtapaInlineField | null = null
	) {
		this.inicio = base.inicio;
		this.fim = base.fim;
	}

	async atualizarCampo(etapaId: number, campo: EtapaInlineField, valor: string) {
		if (campo === this.falharEm) throw new Error(`Recusou ${campo}`);
		this.chamadas.push(`${campo}=${valor}`);
		if (campo === 'data_inicio') this.inicio = valor;
		if (campo === 'data_inicio' && this.fimEmpurrado) this.fim = this.fimEmpurrado;
		if (campo === 'data_fim') this.fim = valor;
		const dias = campo === 'data_inicio' && this.fimEmpurrado ? 2 : undefined;
		return {
			field_update: { success: true, newValue: valor, displayValue: valor, daysDiff: dias },
			etapa: { data_inicio: this.inicio, data_fim: this.fim }
		};
	}

	async gravarAreas(etapaId: number, areas: EtapaResponsavelArea[]) {
		this.chamadas.push(`areas=${areas.map((a) => a.label).join(',')}`);
	}

	async reordenar(projetoId: number, ids: number[]) {
		this.chamadas.push(`ordem=${ids.join(',')}`);
	}
}

describe('etapaAnteriorNoFluxo', () => {
	it('a etapa de antes; a primeira não tem', () => {
		expect(etapaAnteriorNoFluxo([8, 9, 10], 9)).toBe(8);
		expect(etapaAnteriorNoFluxo([8, 9, 10], 8)).toBeNull();
	});
});

describe('rascunhoDaEtapa', () => {
	it('preenche o formulário com a etapa como está', () => {
		const etapa = {
			id: 9,
			descricao: 'Homologação',
			data_inicio: '2026-12-01',
			data_fim: '2026-12-05',
			responsaveis: [SUPIM]
		};
		expect(rascunhoDaEtapa(etapa, [8, 9, 10])).toEqual(BASE);
	});

	it('sem nome vira campo vazio', () => {
		const etapa = { id: 8, descricao: null, data_inicio: null, data_fim: null, responsaveis: [] };
		expect(rascunhoDaEtapa(etapa, [8, 9]).nome).toBe('');
	});
});

describe('mudancasDaEtapa', () => {
	it('nada mudou', () => {
		expect(mudancasDaEtapa(BASE, { ...BASE, nome: ' Homologação ' })).toEqual([]);
	});

	it('lista só os campos mudados', () => {
		expect(mudancasDaEtapa(BASE, { ...BASE, fim: '2026-12-09', depoisDe: null })).toEqual([
			'fim',
			'depoisDe'
		]);
	});

	it('área vazia não conta (o backend exige uma)', () => {
		expect(mudancasDaEtapa(BASE, { ...BASE, areas: [] })).toEqual([]);
	});
});

describe('gravarEdicaoDaEtapa', () => {
	it('grava só o nome, pelo update-field do desktop', async () => {
		const api = new ApiDaEdicaoFalsa(BASE);
		const dias = await gravarEdicaoDaEtapa(api, ALVO, BASE, { ...BASE, nome: ' Testes ' }, () => {});
		expect(api.chamadas).toEqual(['descricao=Testes']);
		expect(dias).toBe(0);
	});

	it('mudar só o início: o fim da tela já é o que o servidor grava, sem regravar', async () => {
		const api = new ApiDaEdicaoFalsa(BASE, '2026-12-08');
		const inicio = '2026-12-03';
		const rascunho = { ...BASE, inicio, fim: fimComInicioNovo(BASE, inicio) };
		const dias = await gravarEdicaoDaEtapa(api, ALVO, BASE, rascunho, () => {});
		expect(api.chamadas).toEqual(['data_inicio=2026-12-03']);
		expect(dias).toBe(2);
	});

	it('fim ajustado à mão depois do início: vai em seguida, por cima do empurrado', async () => {
		const api = new ApiDaEdicaoFalsa(BASE, '2026-12-08');
		const rascunho = { ...BASE, inicio: '2026-12-03', fim: '2026-12-05' };
		await gravarEdicaoDaEtapa(api, ALVO, BASE, rascunho, () => {});
		expect(api.chamadas).toEqual(['data_inicio=2026-12-03', 'data_fim=2026-12-05']);
	});

	it('sem início gravado, o fim vai antes (o início novo passa do fim antigo)', async () => {
		const base = { ...BASE, inicio: null };
		const api = new ApiDaEdicaoFalsa(base);
		const rascunho = { ...base, inicio: '2026-12-10', fim: '2026-12-15' };
		await gravarEdicaoDaEtapa(api, ALVO, base, rascunho, () => {});
		expect(api.chamadas).toEqual(['data_fim=2026-12-15', 'data_inicio=2026-12-10']);
	});

	it('áreas e posição pelos endpoints próprios', async () => {
		const api = new ApiDaEdicaoFalsa(BASE);
		const rascunho = { ...BASE, areas: [SES], depoisDe: 10 };
		await gravarEdicaoDaEtapa(api, ALVO, BASE, rascunho, () => {});
		expect(api.chamadas).toEqual(['areas=SES', 'ordem=8,10,9']);
	});

	it('falha no meio: a base guarda o que passou e a falha sobe', async () => {
		const api = new ApiDaEdicaoFalsa(BASE, null, 'data_fim');
		const salvas: RascunhoDaEtapa[] = [];
		const rascunho = { ...BASE, nome: 'Testes', fim: '2026-12-09' };
		await expect(
			gravarEdicaoDaEtapa(api, ALVO, BASE, rascunho, (salvo) => salvas.push(salvo))
		).rejects.toThrow('Recusou data_fim');
		expect(salvas.at(-1)).toEqual({ ...BASE, nome: 'Testes' });
	});
});

/** Os mesmos casos que `tests/routes/test_etapa_fim_acompanha_inicio.py` confere no servidor. */
interface CasoDoFim {
	caso: string;
	inicio: string | null;
	fim: string | null;
	novo_inicio: string;
	fim_gravado: string | null;
}
const CASOS: CasoDoFim[] = JSON.parse(
	readFileSync(
		new URL('../../../../tests/fixtures/etapa_fim_acompanha_inicio.json', import.meta.url),
		'utf8'
	)
);

describe('fimComInicioNovo', () => {
	it.each(CASOS)('$caso: o mesmo fim que o servidor grava', (caso) => {
		expect(fimComInicioNovo(caso, caso.novo_inicio)).toBe(caso.fim_gravado);
	});

	it('voltar ao início de antes devolve o fim de antes, sem ajustar o fim de semana', () => {
		expect(fimComInicioNovo(BASE, '2026-12-01')).toBe('2026-12-05');
	});
});

describe('ancoraDoFimAjustado', () => {
	it('fim ajustado à mão: a nova duração anda com o início', () => {
		const ancora = ancoraDoFimAjustado(BASE, '2026-12-08', '2026-12-09');
		expect(fimComInicioNovo(ancora, '2026-12-10')).toBe('2026-12-11');
	});

	it('início em fim de semana entra como a segunda-feira que o servidor grava', () => {
		expect(ancoraDoFimAjustado(BASE, '2026-12-12', '2026-12-16')).toEqual({
			inicio: '2026-12-14',
			fim: '2026-12-16'
		});
	});

	it('início que não mudou fica como está gravado, mesmo num sábado', () => {
		const base = { inicio: '2026-12-05', fim: '2026-12-10' };
		expect(ancoraDoFimAjustado(base, '2026-12-05', '2026-12-11').inicio).toBe('2026-12-05');
	});
});

describe('avisoDaEdicao', () => {
	it('sem o início andar, sai logo "Etapa atualizada"', () => {
		expect(avisoDaEdicao(0, 'pendente')).toBe('Etapa atualizada');
	});

	it('com a pergunta da cascata, um aviso só, depois da resposta', () => {
		expect(avisoDaEdicao(5, 'pendente')).toBeNull();
		expect(avisoDaEdicao(5, 'manter')).toBe('Etapa atualizada');
		expect(avisoDaEdicao(-2, 'atualizar')).toBe('Datas subsequentes atualizadas.');
	});
});
