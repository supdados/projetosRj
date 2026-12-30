import { describe, expect, it } from 'vitest';
import { andamentoDoCartao } from './colecaoCapa';
import { COR_DA_PARTE, COR_NO_CRONOGRAMA } from './coresDasEtapas';

describe('cores das etapas nas Coleções', () => {
	it('cada situação tem a mesma cor na barra e no cronograma, com concluída em verde', () => {
		expect(COR_DA_PARTE.concluidas).toBe(COR_NO_CRONOGRAMA.concluida);
		expect(COR_DA_PARTE.concluidas).toContain('bg-success-600');
		expect(COR_DA_PARTE.atrasadas).toBe(COR_NO_CRONOGRAMA.vencida);
		expect(COR_DA_PARTE.resto).toBe(COR_NO_CRONOGRAMA.prevista);
	});

	it('as quatro situações do cronograma são distinguíveis', () => {
		expect(new Set(Object.values(COR_NO_CRONOGRAMA)).size).toBe(4);
	});

	it('toda parte que a barra desenha tem cor', () => {
		const { partes } = andamentoDoCartao({
			etapas_total: 12,
			etapas_concluidas: 5,
			etapas_em_andamento: 0,
			etapas_atrasadas: 6
		});
		expect(partes.map((parte) => parte.valor)).toEqual([5, 6, 1]);
		expect(partes.every((parte) => Boolean(COR_DA_PARTE[parte.faixa]))).toBe(true);
	});
});
