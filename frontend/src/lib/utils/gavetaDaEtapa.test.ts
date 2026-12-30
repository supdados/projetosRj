import { describe, expect, it } from 'vitest';
import {
	contagemDeTarefas,
	etapasVizinhas,
	numerosDasTarefas,
	periodoDaEtapa
} from './gavetaDaEtapa';

describe('número da tarefa', () => {
	it('segue a criação, e não a posição na lista', () => {
		const lista = [{ id: 30 }, { id: 7 }, { id: 112 }];
		const numeros = numerosDasTarefas('1200.12', lista);
		expect([...numeros]).toEqual([
			[7, '1200.12.1'],
			[30, '1200.12.2'],
			[112, '1200.12.3']
		]);
		expect(numerosDasTarefas('1200.12', [lista[2], lista[0], lista[1]])).toEqual(numeros);
	});
});

describe('topo da gaveta', () => {
	it('escreve o período com o que houver', () => {
		expect(periodoDaEtapa('2026-10-05', '2026-11-27')).toBe('05/10/2026 a 27/11/2026');
		expect(periodoDaEtapa('2026-10-05', null)).toBe('Início 05/10/2026');
		expect(periodoDaEtapa(null, '2026-11-27')).toBe('Fim 27/11/2026');
		expect(periodoDaEtapa(null, null)).toBe('Etapa sem datas definidas');
	});

	it('conta as concluídas por extenso', () => {
		expect(contagemDeTarefas(2, 5)).toBe('2 de 5 tarefas concluídas');
		expect(contagemDeTarefas(0, 1)).toBe('0 de 1 tarefa concluída');
		expect(contagemDeTarefas(0, 0)).toBe('Nenhuma tarefa');
	});
});

describe('etapa anterior e próxima', () => {
	const etapas = [
		{ id: 1, done: true },
		{ id: 2 },
		{ id: 3, is_google_meeting: true },
		{ id: 4 },
		{ id: 5, done: true }
	];

	it('segue a ordem da tabela e pula o que a pílula não abre', () => {
		expect(etapasVizinhas(etapas, 2)).toEqual({ anterior: null, proxima: 4 });
		expect(etapasVizinhas(etapas, 4)).toEqual({ anterior: 2, proxima: null });
	});

	it('etapa que saiu da tabela não tem vizinhas', () => {
		expect(etapasVizinhas(etapas, 99)).toEqual({ anterior: null, proxima: null });
	});
});
