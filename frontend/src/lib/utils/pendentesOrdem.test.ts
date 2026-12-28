import { describe, expect, it } from 'vitest';
import {
	ORDENS_DE_PENDENTES,
	ROTULOS_DAS_ORDENS_DE_PENDENTES,
	ordemDePendentesValida
} from './pendentesOrdem';

describe('ordens de pendentes', () => {
	it('lista as quatro na sequência do menu, com rótulo', () => {
		expect(ORDENS_DE_PENDENTES.map((ordem) => ROTULOS_DAS_ORDENS_DE_PENDENTES[ordem])).toEqual([
			'ID do projeto',
			'Mais atrasados',
			'Etapas vencidas',
			'Prioridade'
		]);
	});

	it('aceita as conhecidas e cai na padrão no resto', () => {
		expect(ordemDePendentesValida('vencidas')).toBe('vencidas');
		expect(ordemDePendentesValida('titulo')).toBe('atraso');
		expect(ordemDePendentesValida(undefined)).toBe('atraso');
	});
});
