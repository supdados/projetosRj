import { describe, expect, it } from 'vitest';
import type { ProjectDetail } from '$lib/types/projectDetail';
import {
	areasDoProjeto,
	linksParaGravar,
	mudancasDoProjeto,
	opcoesDeStatus,
	podeSalvarProjeto,
	rascunhoDoProjeto,
	rotuloDaOpcao,
	siglaDaArea,
	temAlgoNaoSalvo,
	type RascunhoDoProjeto
} from './edicaoProjetoMobile';

/** Projeto do detalhe com os campos que a edição lê; o resto vem do padrão. */
function projetoDeTeste(mudancas: Partial<ProjectDetail> = {}): ProjectDetail {
	return {
		id: 114,
		titulo: 'Sistema Conselho de Usuários',
		status: 'Vigente',
		prioridade: 'media',
		orgao: 'Secretaria de Fazenda',
		orgao_id: 7,
		orgao_sigla: 'SEFAZ',
		short_description: 'Portal do conselho',
		special_project: null,
		delivery_type: 'Sistema',
		data_inicio_projeto: null,
		data_fim_projeto: null,
		total_workflow_etapas: 0,
		etapas_concluidas: 0,
		todas_etapas_concluidas: false,
		observacao: null,
		sei_processes: ['SEI-150001/000123/2026'],
		sei_process: 'SEI-150001/000123/2026',
		abep_indicator: null,
		github_link: 'https://github.com/rj/conselho',
		documentation_link: null,
		product_link: null,
		custom_links: [{ label: 'Painel de BI', url: 'https://bi.rj.gov.br' }],
		objetivo_id: 5,
		resultado_esperado_id: 8,
		indicadores_ids: [13, 14],
		objetivo_descricao: '5- Utilizar dados',
		resultado_esperado_descricao: 'Resultado 8',
		indicadores_descricoes: ['Indicador 13', 'Indicador 14'],
		...mudancas
	} as ProjectDetail;
}

const original = (): RascunhoDoProjeto => rascunhoDoProjeto(projetoDeTeste());

describe('rascunhoDoProjeto', () => {
	it('traz os valores do detalhe nos formatos dos controles (vazio = "")', () => {
		const rascunho = original();
		expect(rascunho.prioridade).toBe('media');
		expect(rascunho.projetoEspecial).toBe('');
		expect(rascunho.descricao).toBe('Portal do conselho');
		expect(rascunho.processosSei).toEqual(['SEI-150001/000123/2026']);
		expect(rascunho.personalizados).toEqual([
			{ label: 'Painel de BI', url: 'https://bi.rj.gov.br', nomeAnterior: 'Painel de BI' }
		]);
	});

	it('usa o escalar sei_process quando a lista não vem (compat de 1 release)', () => {
		const semLista = projetoDeTeste({ sei_processes: undefined, sei_process: 'SEI-1/2/3' });
		expect(rascunhoDoProjeto(semLista).processosSei).toEqual(['SEI-1/2/3']);
	});
});

describe('mudancasDoProjeto', () => {
	it('nunca manda a observação: texto puro apagaria a formatação dela', () => {
		const comTexto = rascunhoDoProjeto(projetoDeTeste({ observacao: 'Texto formatado' }));
		expect(comTexto).not.toHaveProperty('observacao');
		const tudoMudado = { ...comTexto, titulo: 'Novo', descricao: 'Nova', github: '', prioridade: '' };
		expect(mudancasDoProjeto(comTexto, tudoMudado)).not.toHaveProperty('observacao');
	});

	it('sem mudança, corpo vazio', () => {
		expect(mudancasDoProjeto(original(), original())).toEqual({});
	});

	it('manda só o campo que mudou', () => {
		expect(mudancasDoProjeto(original(), { ...original(), prioridade: 'alta' })).toEqual({ prioridade: 'alta' });
	});

	it('apara o texto e grava vazio como null, como o saveProjectField do desktop', () => {
		const corpo = mudancasDoProjeto(original(), { ...original(), descricao: '   ', orgao: '  SEFAZ-RJ ' });
		expect(corpo).toEqual({ short_description: null, orgao: 'SEFAZ-RJ' });
	});

	it('escolha zerada ("Sem tipo") vira null', () => {
		expect(mudancasDoProjeto(original(), { ...original(), tipoDeEntrega: '' })).toEqual({ delivery_type: null });
	});

	it('título vazio não entra no corpo (o desktop cancela a edição)', () => {
		expect(mudancasDoProjeto(original(), { ...original(), titulo: '  ' })).toEqual({});
	});

	it('mudar um nível da EEGD manda a cascata inteira', () => {
		const corpo = mudancasDoProjeto(original(), { ...original(), objetivoId: 3, resultadoId: null, indicadoresIds: [] });
		expect(corpo).toEqual({ objetivo_id: 3, resultado_esperado_id: null, indicadores_ids: [] });
	});

	it('área só entra quando muda para outra área', () => {
		expect(mudancasDoProjeto(original(), { ...original(), areaId: 9 })).toEqual({ orgao_id: 9 });
		expect(mudancasDoProjeto(original(), { ...original(), areaId: null })).toEqual({});
	});

	it('processos SEI vão como lista completa (substituição)', () => {
		const lista = ['SEI-150001/000123/2026', 'SEI-000001/000002/2025'];
		expect(mudancasDoProjeto(original(), { ...original(), processosSei: lista })).toEqual({ sei_processes: lista });
	});

	it('link personalizado sem endereço sai da lista', () => {
		const rascunho = { ...original(), personalizados: [{ label: 'Painel de BI', url: ' ', nomeAnterior: 'Painel de BI' }] };
		expect(mudancasDoProjeto(original(), rascunho)).toEqual({ custom_links: [] });
	});
});

describe('linksParaGravar', () => {
	it('nome apagado mantém o nome gravado; link novo sem nome não entra', () => {
		expect(
			linksParaGravar([
				{ label: '', url: 'https://bi', nomeAnterior: 'BI' },
				{ label: '', url: 'https://novo' },
				{ label: ' Painel ', url: ' https://p ' }
			])
		).toEqual([
			{ label: 'BI', url: 'https://bi' },
			{ label: 'Painel', url: 'https://p' }
		]);
	});
});

describe('podeSalvarProjeto', () => {
	it('acende com título e alguma mudança', () => {
		expect(podeSalvarProjeto(original(), { ...original(), descricao: 'Nova' })).toBe(true);
	});

	it('apaga sem mudança ou com o título vazio', () => {
		expect(podeSalvarProjeto(original(), original())).toBe(false);
		expect(podeSalvarProjeto(original(), { ...original(), titulo: '', descricao: 'Nova' })).toBe(false);
	});
});

describe('temAlgoNaoSalvo (o "Cancelar" pergunta antes de descartar)', () => {
	const com = (mudancas: Partial<RascunhoDoProjeto>): boolean =>
		temAlgoNaoSalvo(original(), { ...original(), ...mudancas });
	const gravado = original().personalizados[0];

	it('não pergunta sem mudança de verdade', () => {
		expect(com({})).toBe(false);
		expect(com({ descricao: ' Portal do conselho ' })).toBe(false);
		expect(com({ indicadoresIds: [14, 13] })).toBe(false);
		expect(com({ personalizados: [gravado, { label: '', url: ' ' }] })).toBe(false);
	});

	it('pergunta com qualquer campo mudado', () => {
		expect(com({ prioridade: 'alta' })).toBe(true);
		expect(com({ indicadoresIds: [13] })).toBe(true);
	});

	it('pergunta também pelo que o "Salvar" não gravaria', () => {
		expect(com({ titulo: '' })).toBe(true);
		expect(com({ personalizados: [gravado, { label: '', url: 'https://novo' }] })).toBe(true);
		expect(com({ personalizados: [gravado, { label: 'Novo', url: '' }] })).toBe(true);
	});
});

describe('opcoesDeStatus', () => {
	it('tira "Finalizado": só o Concluir finaliza', () => {
		const opcoes = [
			{ value: 'Vigente', label: 'Vigente' },
			{ value: 'Suspenso', label: 'Suspenso' },
			{ value: 'Finalizado', label: 'Finalizado' }
		];
		expect(opcoesDeStatus(opcoes).map((o) => o.value)).toEqual(['Vigente', 'Suspenso']);
	});
});

describe('rotuloDaOpcao', () => {
	const prioridades = [
		{ value: 'alta', label: 'Alta' },
		{ value: 'media', label: 'Média' }
	];

	it('rótulo da lista, texto vazio do desktop ou o próprio valor', () => {
		expect(rotuloDaOpcao(prioridades, 'media', 'Sem prioridade')).toBe('Média');
		expect(rotuloDaOpcao(prioridades, '', 'Sem prioridade')).toBe('Sem prioridade');
		expect(rotuloDaOpcao(prioridades, 'legado', 'Sem prioridade')).toBe('legado');
	});
});

describe('áreas', () => {
	const areas = areasDoProjeto([
		{ id: 1, sigla: 'GOVRJ', nome: 'Governo', pai_id: null },
		{ id: 7, sigla: 'SEFAZ', nome: 'Fazenda', pai_id: 1 }
	]);

	it('mapeia como o orgaoOptions do desktop', () => {
		expect(areas[1]).toEqual({ value: 7, label: 'SEFAZ', sigla: 'SEFAZ', nome: 'Fazenda', pai_id: 1 });
	});

	it('sigla da lista; fora do escopo, a gravada', () => {
		expect(siglaDaArea(areas, 7, 'X')).toBe('SEFAZ');
		expect(siglaDaArea(areas, 99, 'PRODERJ')).toBe('PRODERJ');
		expect(siglaDaArea(areas, null, 'PRODERJ')).toBe('');
	});
});
