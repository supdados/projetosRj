import { describe, expect, it } from 'vitest';
import { buscaDaVista, lerVista, origemDoVoltar } from './projetoMobileVista';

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

describe('origemDoVoltar', () => {
	const url = (caminho: string) => new URL(`https://app.local${caminho}`);

	it('volta para a página do app de onde veio', () => {
		expect(origemDoVoltar(url('/colecoes/7'), 114)).toBe('/colecoes/7');
		expect(origemDoVoltar(url('/tarefas?status=x'), 114)).toBe('/tarefas?status=x');
	});

	it('sem origem, ou vindo da lista de Projetos ou do próprio projeto, usa o padrão', () => {
		expect(origemDoVoltar(null, 114)).toBeNull();
		expect(origemDoVoltar(url('/projetos'), 114)).toBeNull();
		expect(origemDoVoltar(url('/projetos/114?aba=etapas'), 114)).toBeNull();
	});

	it('outro projeto é origem válida e o base entra na comparação', () => {
		expect(origemDoVoltar(url('/projetos/99'), 114)).toBe('/projetos/99');
		expect(origemDoVoltar(url('/app/projetos'), 114, '/app')).toBeNull();
	});
});
