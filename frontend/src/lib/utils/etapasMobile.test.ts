import { describe, expect, it } from 'vitest';
import {
	agruparEtapas,
	chamadaDoFluxo,
	codigosDasEtapas,
	larguraDosCodigos,
	contagemDoProgresso,
	dataCurta,
	diasEntre,
	fluxoDaEtapa,
	legendaDoPrazo,
	ordemComNovaEtapa,
	periodoDoProjeto,
	posicaoDaEtapa,
	proximaEtapa,
	proximoPasso,
	siglasDosResponsaveis,
	textoDoAtraso,
	type EtapaDoFluxo
} from './etapasMobile';

const HOJE = '2026-12-04';

/** Etapa falsa nomeada: só o que o teste muda vem nos campos. */
function etapaFalsa(id: number, campos: Partial<EtapaDoFluxo> = {}): EtapaDoFluxo {
	return {
		id,
		descricao: `Etapa ${id}`,
		data_inicio: null,
		data_fim: null,
		iniciada: false,
		done: false,
		is_google_meeting: false,
		responsavel: null,
		responsaveis: [],
		...campos
	};
}

// Projeto 114 ("Sistema Conselho de Usuários") no estado de 04/12/2026.
const PROJETO_114: EtapaDoFluxo[] = [
	etapaFalsa(1214, { done: true, iniciada: true, data_inicio: '2025-05-02', data_fim: '2025-10-31' }),
	etapaFalsa(6528, { data_inicio: '2026-08-17', data_fim: '2026-08-19' }),
	etapaFalsa(6530, { data_inicio: '2026-11-09', data_fim: '2026-11-30' }),
	etapaFalsa(6531, { data_inicio: '2026-12-01', data_fim: '2026-12-15' }),
	etapaFalsa(9001, { is_google_meeting: true, data_fim: '2026-01-01' })
];

describe('agruparEtapas', () => {
	it('separa Vencidas, A fazer e Concluídas sem as reuniões', () => {
		const grupos = agruparEtapas(PROJETO_114, HOJE);
		expect(grupos.map((g) => [g.grupo, g.etapas.map((e) => e.id)])).toEqual([
			['vencidas', [6528, 6530]],
			['a_fazer', [6531]],
			['concluidas', [1214]]
		]);
	});

	it('em andamento é a etapa iniciada (não a de início já passado)', () => {
		const grupos = agruparEtapas([etapaFalsa(1, { iniciada: true, data_fim: '2026-12-15' })], HOJE);
		expect(grupos).toEqual([{ grupo: 'em_andamento', rotulo: 'Em andamento', etapas: [expect.objectContaining({ id: 1 })] }]);
	});

	it('lista vazia não tem grupos', () => {
		expect(agruparEtapas([], HOJE)).toEqual([]);
	});
});

describe('contagemDoProgresso e proximaEtapa', () => {
	it('conta concluídas, total e vencidas só do fluxo', () => {
		expect(contagemDoProgresso(PROJETO_114, HOJE)).toEqual({ concluidas: 1, total: 4, vencidas: 2 });
	});

	it('próxima etapa é a primeira por concluir dentro do prazo', () => {
		expect(proximaEtapa(PROJETO_114, HOJE)?.id).toBe(6531);
	});

	it('sem etapa no prazo não há próxima', () => {
		expect(proximaEtapa(PROJETO_114.slice(0, 3), HOJE)).toBeNull();
	});
});

describe('posicaoDaEtapa', () => {
	it('numera só as etapas de fluxo', () => {
		expect(posicaoDaEtapa(PROJETO_114, 6530)).toEqual({ numero: 3, total: 4 });
		expect(posicaoDaEtapa(PROJETO_114, 9001)).toBeNull();
	});
});

describe('siglasDosResponsaveis', () => {
	it('junta as siglas da N:N e cai no texto legado sem ela', () => {
		const duas = etapaFalsa(1, { responsaveis: [{ area_id: 28, label: 'SUPIM' }, { area_id: null, label: 'EDS' }] });
		expect(siglasDosResponsaveis(duas)).toBe('SUPIM, EDS');
		expect(siglasDosResponsaveis(etapaFalsa(2, { responsavel: ' CGE ' }))).toBe('CGE');
		expect(siglasDosResponsaveis(etapaFalsa(3))).toBe('');
	});
});

describe('legendaDoPrazo', () => {
	it('vencida: "Venceu em" em vermelho', () => {
		expect(legendaDoPrazo(PROJETO_114[1], HOJE)).toEqual({ texto: 'Venceu em 19/08', perigo: true });
	});

	it('em andamento: "Até" o fim', () => {
		const iniciada = etapaFalsa(1, { iniciada: true, data_inicio: '2026-12-01', data_fim: '2026-12-15' });
		expect(legendaDoPrazo(iniciada, HOJE)).toEqual({ texto: 'Até 15/12', perigo: false });
	});

	it('a fazer e concluída: período; outro ano leva o ano', () => {
		const nova = etapaFalsa(1, { data_inicio: '2026-12-07', data_fim: '2026-12-18' });
		expect(legendaDoPrazo(nova, HOJE)).toEqual({ texto: '07/12 a 18/12', perigo: false });
		expect(legendaDoPrazo(PROJETO_114[0], HOJE)?.texto).toBe('02/05/2025 a 31/10/2025');
	});

	it('datas parciais ou ausentes', () => {
		expect(legendaDoPrazo(etapaFalsa(1, { data_fim: '2026-12-18' }), HOJE)?.texto).toBe('Até 18/12');
		expect(legendaDoPrazo(etapaFalsa(2, { data_inicio: '2026-12-07' }), HOJE)?.texto).toBe('Início 07/12');
		expect(legendaDoPrazo(etapaFalsa(3), HOJE)).toBeNull();
	});
});

describe('datas e atraso', () => {
	it('dataCurta tira o ano só no ano corrente', () => {
		expect(dataCurta('2026-08-19', HOJE)).toBe('19/08');
		expect(dataCurta('2027-01-05', HOJE)).toBe('05/01/2027');
	});

	it('diasEntre e texto do atraso', () => {
		expect(diasEntre('2026-11-30', HOJE)).toBe(4);
		expect(diasEntre('2026-02-28', '2026-03-01')).toBe(1);
		expect(textoDoAtraso('2026-11-30', HOJE)).toBe('Venceu há 4 dias.');
		expect(textoDoAtraso('2026-12-03', HOJE)).toBe('Venceu há 1 dia.');
	});
});

describe('fluxo da etapa', () => {
	it('lê iniciada/done', () => {
		expect(fluxoDaEtapa({ iniciada: false, done: false })).toBe('nao_iniciada');
		expect(fluxoDaEtapa({ iniciada: true, done: false })).toBe('em_andamento');
		expect(fluxoDaEtapa({ iniciada: true, done: true })).toBe('concluida');
	});

	it('próximo passo: Iniciar, depois Concluir, depois nada', () => {
		expect(proximoPasso({ iniciada: false, done: false })).toEqual({ rotulo: 'Iniciar etapa', alvo: 'em_andamento' });
		expect(proximoPasso({ iniciada: true, done: false })).toEqual({ rotulo: 'Concluir etapa', alvo: 'concluida' });
		expect(proximoPasso({ iniciada: true, done: true })).toBeNull();
	});

	it('escolhe o endpoint de cada troca', () => {
		expect(chamadaDoFluxo('nao_iniciada', 'em_andamento')).toBe('toggle-iniciada');
		expect(chamadaDoFluxo('em_andamento', 'concluida')).toBe('toggle');
		expect(chamadaDoFluxo('concluida', 'em_andamento')).toBe('toggle');
		expect(chamadaDoFluxo('concluida', 'nao_iniciada')).toBe('toggle-iniciada');
		expect(chamadaDoFluxo('em_andamento', 'nao_iniciada')).toBe('toggle-iniciada');
		// O backend recusa e a tela mostra a mensagem dele.
		expect(chamadaDoFluxo('nao_iniciada', 'concluida')).toBe('toggle');
		expect(chamadaDoFluxo('em_andamento', 'em_andamento')).toBeNull();
	});
});

describe('periodoDoProjeto', () => {
	it('mês abreviado e ano', () => {
		expect(periodoDoProjeto('2025-05-02', '2026-12-15')).toBe('mai 2025 a dez 2026');
		expect(periodoDoProjeto('2025-05-02', null)).toBe('mai 2025');
		expect(periodoDoProjeto(null, null)).toBe('');
	});
});

describe('ordemComNovaEtapa', () => {
	it('põe a nova depois da escolhida, no início ou no fim', () => {
		expect(ordemComNovaEtapa([1, 2, 3, 9], 9, 1)).toEqual([1, 9, 2, 3]);
		expect(ordemComNovaEtapa([1, 2, 3, 9], 9, null)).toEqual([9, 1, 2, 3]);
		expect(ordemComNovaEtapa([1, 2, 3], 9, 3)).toEqual([1, 2, 3, 9]);
	});

	it('id desconhecido cai no fim', () => {
		expect(ordemComNovaEtapa([1, 2], 9, 77)).toEqual([1, 2, 9]);
	});
});

describe('codigosDasEtapas', () => {
	it('numera como o desktop: projeto.posição, contando todas as etapas', () => {
		const codigos = codigosDasEtapas(114, [{ id: 9 }, { id: 4 }, { id: 30 }]);
		expect(codigos.get(9)).toBe('114.1');
		expect(codigos.get(30)).toBe('114.3');
	});
});

describe('larguraDosCodigos', () => {
	it('usa o código mais comprido; sem códigos, nada', () => {
		expect(larguraDosCodigos(['114.9', '114.10', undefined])).toBe('6ch');
		expect(larguraDosCodigos([null, undefined])).toBeNull();
	});
});
