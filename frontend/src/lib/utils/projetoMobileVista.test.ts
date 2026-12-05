import { describe, expect, it } from 'vitest';
import { buscaDaVista, lerVista } from './projetoMobileVista';

describe('lerVista', () => {
	it('lê aba, etapa e tarefa', () => {
		expect(lerVista(new URLSearchParams('aba=etapas&etapa=6530&tarefa=538'))).toEqual({
			aba: 'etapas',
			etapaId: 6530,
			tarefaId: 538
		});
	});

	it('valores estranhos caem no padrão', () => {
		expect(lerVista(new URLSearchParams('aba=xyz&etapa=abc&tarefa=0'))).toEqual({
			aba: 'resumo',
			etapaId: null,
			tarefaId: null
		});
	});
});

describe('buscaDaVista', () => {
	it('troca só o pedido e mantém os outros parâmetros', () => {
		const atual = new URLSearchParams('aba=etapas&historico=1');
		expect(buscaDaVista(atual, { etapaId: 6530 })).toBe('?aba=etapas&historico=1&etapa=6530');
	});

	it('Resumo e null saem da URL', () => {
		const atual = new URLSearchParams('aba=etapas&etapa=6530');
		expect(buscaDaVista(atual, { aba: 'resumo', etapaId: null })).toBe('');
	});
});
