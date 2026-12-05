import { describe, expect, it } from 'vitest';
import {
	desenhoDaSituacao,
	etapaVencida,
	hojeIsoUtc,
	situacaoDaEtapa,
	type EtapaParaSituacao
} from './situacaoMobile';

const HOJE = '2026-12-04';

function etapa(campos: Partial<EtapaParaSituacao>): EtapaParaSituacao {
	return { done: false, iniciada: false, data_fim: null, ...campos };
}

describe('hojeIsoUtc', () => {
	it('usa a data UTC, como o critério de atraso do backend', () => {
		expect(hojeIsoUtc(new Date('2026-12-04T23:30:00-03:00'))).toBe('2026-12-05');
	});
});

describe('etapaVencida', () => {
	it('vence com data_fim antes de hoje', () => {
		expect(etapaVencida(etapa({ data_fim: '2026-11-30' }), HOJE)).toBe(true);
	});

	it('data_fim igual a hoje não é atraso', () => {
		expect(etapaVencida(etapa({ data_fim: HOJE }), HOJE)).toBe(false);
	});

	it('concluída, reunião ou sem data nunca vencem', () => {
		expect(etapaVencida(etapa({ data_fim: '2026-01-01', done: true }), HOJE)).toBe(false);
		expect(etapaVencida(etapa({ data_fim: '2026-01-01', is_google_meeting: true }), HOJE)).toBe(false);
		expect(etapaVencida(etapa({}), HOJE)).toBe(false);
	});
});

describe('situacaoDaEtapa', () => {
	it('concluída vence todas as outras regras', () => {
		expect(situacaoDaEtapa(etapa({ done: true, data_fim: '2026-01-01' }), HOJE)).toBe('concluida');
	});

	it('vencida antes de em andamento', () => {
		expect(situacaoDaEtapa(etapa({ iniciada: true, data_fim: '2026-11-30' }), HOJE)).toBe('vencida');
	});

	it('em andamento só quando iniciada (campo `iniciada`)', () => {
		expect(situacaoDaEtapa(etapa({ iniciada: true }), HOJE)).toBe('em_andamento');
		expect(situacaoDaEtapa(etapa({ iniciada: true, data_fim: HOJE }), HOJE)).toBe('em_andamento');
	});

	it('regressão: início já passado sem `iniciada` continua não iniciada', () => {
		const comInicioPassado = { ...etapa({ data_fim: '2026-12-15' }), data_inicio: '2026-12-01' };
		expect(situacaoDaEtapa(comInicioPassado, HOJE)).toBe('nao_iniciada');
	});

	it('não iniciada sem `iniciada` e sem prazo vencido', () => {
		expect(situacaoDaEtapa(etapa({ data_fim: '2026-12-18' }), HOJE)).toBe('nao_iniciada');
		expect(situacaoDaEtapa(etapa({}), HOJE)).toBe('nao_iniciada');
	});
});

describe('desenhoDaSituacao', () => {
	it('desenha os 5 status de tarefa', () => {
		expect(desenhoDaSituacao('tarefa', 'nao_iniciada')).toEqual({ forma: 'anel', tom: 'neutro' });
		expect(desenhoDaSituacao('tarefa', 'em_andamento')).toEqual({ forma: 'meio', tom: 'primario' });
		expect(desenhoDaSituacao('tarefa', 'para_validacao')).toEqual({
			forma: 'tres_quartos',
			tom: 'atencao'
		});
		expect(desenhoDaSituacao('tarefa', 'para_ajustes')).toEqual({ forma: 'tracejado', tom: 'perigo' });
		expect(desenhoDaSituacao('tarefa', 'finalizada')).toEqual({ forma: 'check', tom: 'sucesso' });
	});

	it('status de tarefa desconhecido cai em não iniciada', () => {
		expect(desenhoDaSituacao('tarefa', 'legado')).toEqual({ forma: 'anel', tom: 'neutro' });
	});

	it('etapa vencida é anel vermelho com fundo de perigo', () => {
		expect(desenhoDaSituacao('etapa', 'vencida')).toEqual({
			forma: 'anel',
			tom: 'perigo',
			fundoDePerigo: true
		});
		expect(desenhoDaSituacao('etapa', 'em_andamento')).toEqual({ forma: 'anel', tom: 'primario' });
		expect(desenhoDaSituacao('etapa', 'concluida')).toEqual({ forma: 'check', tom: 'sucesso' });
	});
});
