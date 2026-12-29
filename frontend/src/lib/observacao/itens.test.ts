import { describe, expect, it } from 'vitest';
import type { ProjectDetailData } from '$lib/types/projectDetail';
import { DADOS } from './dadosDeTeste';
import { acharItem, buscarItens, buscarSei, etapaDaMencao, itensDeMencao } from './itens';
import type { TipoDeMencao } from './tipos';

const itens = itensDeMencao(DADOS);
const doTipo = (tipo: TipoDeMencao) =>
	itens.filter((i) => i.tipo === tipo).map((i) => [i.id, i.nome, i.detalhe]);

describe('itensDeMencao', () => {
	it('traz os sete grupos com o identificador do contrato', () => {
		expect(doTipo('sei')).toEqual([
			['SEI-430001/000123/2026', 'SEI-430001/000123/2026', undefined],
			['SEI-120001/000789/2026', 'SEI-120001/000789/2026', undefined]
		]);
		expect(doTipo('documento')).toEqual([['7', 'ata-exemplo.docx', undefined]]);
		expect(doTipo('etapa')).toEqual([
			['31', 'Levantamento de requisitos', '999.1'],
			['12', 'Protótipo das telas', '999.2'],
			['40', 'Entrega', '999.3']
		]);
		expect(doTipo('tarefa')).toEqual([
			['101', 'Desenhar a tela inicial', '999.2'],
			['102', 'Desenhar o cadastro', '999.2'],
			['103', 'Tarefa solta', undefined]
		]);
		expect(doTipo('data')).toEqual([
			['inicio', '01/10/2026', 'Início do projeto'],
			['fim', '30/04/2027', 'Fim do projeto'],
			['inicio-31', '01/10/2026', 'Início de Levantamento de requisitos'],
			['fim-12', '18/12/2026', 'Fim de Protótipo das telas']
		]);
	});

	it('link vazio não entra; o personalizado é achado pela URL', () => {
		expect(doTipo('link')).toEqual([
			['documentacao', 'Documentação', 'https://docs.example.com/projeto'],
			['url:https://painel.example.com', 'Painel', 'https://painel.example.com']
		]);
	});

	it('responsável repetido entra uma vez, e o texto legado também entra', () => {
		expect(doTipo('area')).toEqual([
			['area', 'ÁREA EXEMPLO', 'Área Responsável'],
			['orgao', 'Órgão Exemplo', 'Órgão'],
			['area:5', 'EQUIPE A', 'Responsável'],
			['nome:Outras áreas', 'Outras áreas', 'Responsável'],
			['nome:EQUIPE LEGADA', 'EQUIPE LEGADA', 'Responsável']
		]);
	});

	it('servidor antigo, sem as chaves novas: listas vazias', () => {
		const antigo = { ...DADOS, documentos: undefined, tarefas_para_mencao: undefined };
		const tipos = new Set(itensDeMencao(antigo).map((i) => i.tipo));
		expect(tipos.has('documento') || tipos.has('tarefa')).toBe(false);
	});
});

describe('acharItem', () => {
	it('SEI não diferencia maiúsculas', () => {
		expect(acharItem(itens, { tipo: 'sei', id: 'sei-430001/000123/2026' })?.nome).toBe(
			'SEI-430001/000123/2026'
		);
	});

	it('resolve tarefa arquivada', () => {
		expect(acharItem(itens, { tipo: 'tarefa', id: '102' })?.nome).toBe('Desenhar o cadastro');
	});

	it('trocar a URL do link personalizado desfaz o vínculo; trocar o nome, não', () => {
		const com = (label: string, url: string): ProjectDetailData => ({
			...DADOS,
			project: { ...DADOS.project, custom_links: [{ label, url }] }
		});
		const ref = { tipo: 'link', id: 'url:https://painel.example.com' } as const;
		expect(
			acharItem(itensDeMencao(com('Novo nome', 'https://painel.example.com')), ref)?.nome
		).toBe('Novo nome');
		expect(
			acharItem(itensDeMencao(com('Painel', 'https://outro.example.com')), ref)
		).toBeUndefined();
	});
});

describe('buscarItens', () => {
	const nomes = (busca: string) => buscarItens(itens, busca).map((i) => `${i.tipo}:${i.id}`);

	it('ignora acento e procura também no detalhe', () => {
		expect(nomes('prototipo')).toEqual(['etapa:12', 'data:fim-12']);
	});
	it('acha pelo nome do grupo', () => {
		expect(nomes('documentos')).toEqual(['documento:7']);
	});
	it('números acham o SEI sem olhar barras', () => {
		expect(nomes('sei 0001000789')).toEqual(['sei:SEI-120001/000789/2026']);
	});
	it('não oferece tarefa arquivada', () => {
		expect(nomes('desenhar')).toEqual(['tarefa:101']);
	});
	it('"@" seguido de espaço não é busca', () => {
		expect(nomes(' ata')).toEqual([]);
	});
	it('vazio lista tudo o que não é oculto', () => {
		expect(nomes('')).toHaveLength(itens.length - 1);
	});
});

it('buscarSei compara pelo começo do número', () => {
	expect(buscarSei(itens, 'SEI-4300').map((i) => i.id)).toEqual(['SEI-430001/000123/2026']);
	expect(buscarSei(itens, 'SEI')).toHaveLength(2);
	expect(buscarSei(itens, '0123')).toEqual([]);
});

it.each([
	[{ tipo: 'etapa', id: '12' }, 12],
	[{ tipo: 'etapa', id: '99' }, null],
	[{ tipo: 'data', id: 'inicio-31' }, 31],
	[{ tipo: 'data', id: 'inicio' }, null],
	[{ tipo: 'area', id: 'area:5' }, 31],
	[{ tipo: 'area', id: 'nome:Outras áreas' }, 12],
	[{ tipo: 'area', id: 'orgao' }, null],
	[{ tipo: 'tarefa', id: '101' }, null]
] as const)('etapaDaMencao(%o) → %s', (ref, esperado) => {
	expect(etapaDaMencao(DADOS, ref)).toBe(esperado);
});
