import { describe, expect, it } from 'vitest';
import type { ProjectDetail, ProjectDetailData } from '$lib/types/projectDetail';
import {
	MAXIMO_EM_MEIA_COLUNA,
	camposDaFicha,
	linksDoProjeto,
	trilhaDaEegd,
	type CampoDaFicha
} from './fichaDoProjeto';

const EEGD = {
	objetivo_descricao: '5- Utilizar dados para decisoes publicas',
	resultado_esperado_descricao: 'Produtos de dados e analises desenvolvidos',
	indicadores_descricoes: ['% de orgaos com governanca de dados']
};
const SEM_EEGD = { objetivo_descricao: null, resultado_esperado_descricao: null, indicadores_descricoes: [] };

/** Projeto falso: o Painel DEGASE só com o que a ficha lê; cada teste muda o seu campo. */
function projetoFalso(campos: Partial<ProjectDetail> = {}): ProjectDetail {
	return {
		status: 'Vigente',
		prioridade: 'media',
		delivery_type: 'Sistema',
		orgao: 'DEGASE',
		special_project: null,
		sei_processes: ['SEI-430001/000873/2024'],
		sei_process: 'SEI-430001/000873/2024',
		github_link: null,
		documentation_link: null,
		product_link: null,
		custom_links: [],
		...EEGD,
		...campos
	} as ProjectDetail;
}

function ficha(campos: Partial<ProjectDetail> = {}, inicio: string | null = '2023-04-17'): CampoDaFicha[] {
	const derived = {
		data_inicio_projeto: inicio,
		data_fim_projeto: inicio && '2026-12-12'
	} as ProjectDetailData['derived'];
	return camposDaFicha({ project: projetoFalso(campos), derived });
}

/** "Status | Prioridade" por linha da grade, para ler o desenho no teste. */
function linhas(campos: readonly CampoDaFicha[]): string[] {
	const saida: string[] = [];
	for (const { rotulo, posicao } of campos) {
		if (posicao === 'direita') saida[saida.length - 1] += ` | ${rotulo}`;
		else saida.push(rotulo);
	}
	return saida;
}

const valorDe = (campos: readonly CampoDaFicha[], rotulo: string) => campos.find((c) => c.rotulo === rotulo);

describe('trilhaDaEegd', () => {
	it('completa: objetivo com o número, resultado e indicadores', () => {
		expect(trilhaDaEegd(projetoFalso())).toEqual([
			{ rotulo: 'Objetivo 05', textos: ['Utilizar dados para decisoes publicas'] },
			{ rotulo: 'Resultado esperado', textos: ['Produtos de dados e analises desenvolvidos'] },
			{ rotulo: 'Indicadores', textos: ['% de orgaos com governanca de dados'] }
		]);
	});

	it('incompleta: só o que há', () => {
		const soObjetivo = { ...SEM_EEGD, objetivo_descricao: '11- Desenvolver cidadania digital no RJ' };
		expect(trilhaDaEegd(soObjetivo).map((p) => p.rotulo)).toEqual(['Objetivo 11']);
		expect(trilhaDaEegd({ ...EEGD, indicadores_descricoes: [] }).map((p) => p.rotulo)).toEqual([
			'Objetivo 05',
			'Resultado esperado'
		]);
	});

	it('quatro indicadores, cada um com o seu texto', () => {
		const quatro = ['A', 'B', 'C', 'D'];
		expect(trilhaDaEegd({ ...EEGD, indicadores_descricoes: quatro })[2].textos).toEqual(quatro);
	});

	it('objetivo sem número gravado fica só "Objetivo"', () => {
		expect(trilhaDaEegd({ ...EEGD, objetivo_descricao: 'Utilizar dados' })[0]).toEqual({
			rotulo: 'Objetivo',
			textos: ['Utilizar dados']
		});
	});

	it('sem EEGD (ou só espaços) não há trilha', () => {
		expect(trilhaDaEegd(SEM_EEGD)).toEqual([]);
		expect(trilhaDaEegd({ ...SEM_EEGD, objetivo_descricao: ' ', indicadores_descricoes: [''] })).toEqual([]);
	});
});

describe('camposDaFicha', () => {
	it('com EEGD e órgão: a grade da proposta', () => {
		const campos = ficha();
		expect(linhas(campos)).toEqual(['Status | Prioridade', 'Tipo de entrega | Órgão', 'Processo SEI', 'Período']);
		expect(campos.map((c) => c.valor)).toEqual([
			'Vigente',
			'Média',
			'Sistema',
			'DEGASE',
			'SEI-430001/000873/2024',
			'abr 2023 a dez 2026'
		]);
		expect(campos.some((c) => c.vazio)).toBe(false);
	});

	it.each([
		['sem órgão', { orgao: '  ' }, ['Status | Prioridade', 'Tipo de entrega']],
		['sem EEGD', SEM_EEGD, ['Status | Prioridade', 'Tipo de entrega | Órgão', 'EEGD']],
		['sem EEGD nem órgão', { ...SEM_EEGD, orgao: null }, ['Status | Prioridade', 'Tipo de entrega | EEGD']],
		['especial', { special_project: 'TCE' }, ['Status | Prioridade', 'Tipo de entrega | Órgão', 'Projeto especial']],
		[
			'especial sem EEGD',
			{ ...SEM_EEGD, special_project: 'ABEP' },
			['Status | Prioridade', 'Tipo de entrega | Órgão', 'Projeto especial | EEGD']
		]
	])('%s: sem meia linha vazia', (_nome, campos, curtas) => {
		expect(linhas(ficha(campos as Partial<ProjectDetail>))).toEqual([...curtas, 'Processo SEI', 'Período']);
	});

	it('órgão comprido ou em várias linhas vai para a largura toda', () => {
		const limite = 'x'.repeat(MAXIMO_EM_MEIA_COLUNA);
		expect(valorDe(ficha({ orgao: limite }), 'Órgão')?.posicao).toBe('direita');
		for (const orgao of [`${limite}x`, 'Alerj\nDetran']) {
			const campos = ficha({ orgao });
			expect(linhas(campos)).toEqual(['Status | Prioridade', 'Tipo de entrega', 'Órgão', 'Processo SEI', 'Período']);
			expect(valorDe(campos, 'Órgão')?.valor).toBe(orgao);
		}
	});

	it('EEGD só entra na grade quando falta por inteiro', () => {
		expect(valorDe(ficha(SEM_EEGD), 'EEGD')).toMatchObject({ valor: 'Não definido', vazio: true });
		expect(valorDe(ficha({ ...SEM_EEGD, objetivo_descricao: '1- X' }), 'EEGD')).toBeUndefined();
	});

	it('os campos fixos vazios dizem "Não informado"; a prioridade, "Sem prioridade"', () => {
		const campos = ficha({ prioridade: null, delivery_type: null, sei_processes: [], sei_process: null }, null);
		for (const rotulo of ['Tipo de entrega', 'Processo SEI', 'Período']) {
			expect(valorDe(campos, rotulo), rotulo).toMatchObject({ valor: 'Não informado', vazio: true });
		}
		expect(valorDe(campos, 'Prioridade')).toMatchObject({ valor: 'Sem prioridade', vazio: true });
	});

	it('vários processos SEI: o primeiro e "+N"; sem a lista, o campo antigo', () => {
		expect(valorDe(ficha({ sei_processes: ['SEI-1', 'SEI-2', 'SEI-3'] }), 'Processo SEI')?.valor).toBe('SEI-1 +2');
		expect(valorDe(ficha({ sei_processes: undefined, sei_process: 'SEI-9' }), 'Processo SEI')?.valor).toBe('SEI-9');
	});
});

describe('lugar das menções da Observação', () => {
	it('SEI (todos na mesma célula), órgão e as duas datas', () => {
		const campos = ficha({ sei_processes: ['SEI-1/2', 'SEI-3/4'] });
		expect(valorDe(campos, 'Processo SEI')?.mencao).toBe('sei:sei-1%2F2 sei:sei-3%2F4');
		expect(valorDe(campos, 'Órgão')?.mencao).toBe('area:orgao');
		expect(valorDe(campos, 'Período')?.mencao).toBe('data:inicio data:fim');
	});

	it('cada link com o identificador da menção', () => {
		const projeto = projetoFalso({
			github_link: 'https://github.com/x',
			product_link: 'https://p.example.com',
			custom_links: [{ label: 'Painel', url: 'https://bi.example.com' }]
		});
		expect(linksDoProjeto(projeto).map((link) => link.mencao)).toEqual([
			'link:github',
			'link:produto',
			`link:${encodeURIComponent('url:https://bi.example.com')}`
		]);
	});
});

describe('linksDoProjeto', () => {
	it('sem links, nada', () => {
		expect(linksDoProjeto(projetoFalso())).toEqual([]);
		expect(linksDoProjeto(projetoFalso({ github_link: ' ', custom_links: undefined }))).toEqual([]);
	});

	it('rótulos e ordem do desktop, com o site no lugar do endereço', () => {
		const projeto = projetoFalso({
			product_link: 'https://www.atendesei.rj.gov.br/painel?x=1',
			github_link: 'github.com/supdados',
			documentation_link: 'https://docs.google.com/document/d/1',
			custom_links: [
				{ label: 'Painel', url: 'https://bi.rj.gov.br' },
				{ label: ' ', url: 'https://rj.gov.br' }
			]
		});
		expect(linksDoProjeto(projeto).map(({ rotulo, texto }) => [rotulo, texto])).toEqual([
			['Github', 'github.com'],
			['Documentação', 'docs.google.com'],
			['Produto', 'atendesei.rj.gov.br'],
			['Painel', 'bi.rj.gov.br'],
			['Sem nome', 'rj.gov.br']
		]);
		expect(linksDoProjeto(projeto)[0].href).toBe('https://github.com/supdados');
	});

	it.each([
		['PORTARIA PRODERJ/PRE Nº 1.427 DE 08 DE ABRIL DE 2026'],
		['Indicador: Não se aplica.'],
		['javascript:alert(1)'],
		['data:text/html,x'],
		['1.427'],
		['https://']
	])('"%s" não é endereço: texto, sem link', (gravado) => {
		expect(linksDoProjeto(projetoFalso({ documentation_link: gravado }))).toEqual([
			{ rotulo: 'Documentação', texto: gravado, href: null, mencao: 'link:documentacao' }
		]);
	});

	it('dois endereços no mesmo campo viram dois links', () => {
		const links = linksDoProjeto(
			projetoFalso({ documentation_link: 'https://drive.google.com/a- , https://docs.google.com/b' })
		);
		expect(links.map((link) => link.href)).toEqual(['https://drive.google.com/a-', 'https://docs.google.com/b']);
	});
});
