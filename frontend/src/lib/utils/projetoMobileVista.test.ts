import { describe, expect, it } from 'vitest';
import {
	buscaDaVista,
	lembrarOrigemDoVoltar,
	lerVista,
	origemDoVoltar,
	origemLembradaDoVoltar,
	telaSemDados
} from './projetoMobileVista';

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

describe('telaSemDados', () => {
	const vistaDe = (busca: string) => lerVista(new URLSearchParams(busca));

	it.each(['', 'aba=etapas', 'aba=tarefas'])('carregando em "%s": os blocos do projeto', (busca) => {
		expect(telaSemDados(vistaDe(busca), 'loading')).toBe('projeto');
	});

	it.each(['aba=etapas&etapa=9', 'aba=tarefas&tarefa=7', 'etapa=9&tarefa=7'])(
		'carregando direto em "%s": só o topo, sem o formato do projeto',
		(busca) => {
			expect(telaSemDados(vistaDe(busca), 'loading')).toBe('topo');
		}
	);

	it('com falha, a mensagem em qualquer destino', () => {
		expect(telaSemDados(vistaDe(''), 'error')).toBe('falha');
		expect(telaSemDados(vistaDe('tarefa=7'), 'error')).toBe('falha');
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

describe('origemDoVoltar a partir de uma subpágina do projeto', () => {
	const url = (caminho: string) => new URL(`https://app.local${caminho}`);

	// Regressão: voltar do Histórico montava o detalhe de novo e gravava o
	// Histórico como origem; o "voltar" do detalhe levava ao Histórico (laço).
	it('vindo do Histórico do mesmo projeto, mantém a origem anterior', () => {
		expect(origemDoVoltar(url('/projetos/114/historico'), 114, '', '/colecoes/7')).toBe('/colecoes/7');
		expect(origemDoVoltar(url('/projetos/114/historico'), 114, '', '/busca?q=sso')).toBe('/busca?q=sso');
	});

	it('sem origem anterior, cai no padrão (a lista), nunca no Histórico', () => {
		expect(origemDoVoltar(url('/projetos/114/historico'), 114)).toBeNull();
		expect(origemDoVoltar(url('/app/projetos/114/historico'), 114, '/app')).toBeNull();
	});

	it('abas do próprio projeto também mantêm a origem anterior', () => {
		expect(origemDoVoltar(url('/projetos/114?aba=etapas'), 114, '', '/tarefas')).toBe('/tarefas');
	});

	it('subpágina de OUTRO projeto continua sendo origem', () => {
		expect(origemDoVoltar(url('/projetos/99/historico'), 114, '', '/colecoes/7')).toBe('/projetos/99/historico');
		expect(origemDoVoltar(url('/projetos/1140'), 114, '', '/colecoes/7')).toBe('/projetos/1140');
	});
});

describe('origem lembrada por projeto', () => {
	it('guarda e devolve a origem de cada projeto, sem misturar', () => {
		lembrarOrigemDoVoltar(9001, '/colecoes/7');
		lembrarOrigemDoVoltar(9002, null);
		expect(origemLembradaDoVoltar(9001)).toBe('/colecoes/7');
		expect(origemLembradaDoVoltar(9002)).toBeNull();
		expect(origemLembradaDoVoltar(9003)).toBeNull();
	});
});
