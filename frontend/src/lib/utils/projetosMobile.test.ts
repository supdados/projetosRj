import { describe, expect, it } from 'vitest';
import type { Project } from '$lib/types/entities';
import {
	buscaDaUrl,
	chaveDaConsulta,
	consultaDaLista,
	contarFiltrosAtivos,
	folhaTemFiltro,
	juntarProjetos,
	lerFiltrosDaUrl,
	prioridadesDaFolha,
	rotuloDaPilulaArea,
	rotuloDaPilulaPrioridade,
	rotuloDaPilulaSituacao,
	siglaDaAreaDoCartao,
	siglaDaAreaEscolhida,
	situacaoValida,
	textoDeProjetos,
	textoDoBotaoMostrar,
	trocarPrimeiraPagina,
	type ConsultaDosProjetos,
	type FiltrosDaFolha,
	partesDoCartao
} from './projetosMobile';

const SEM_FILTRO: FiltrosDaFolha = { situacao: '', prioridade: '', area: null };

function consulta(parcial: Partial<ConsultaDosProjetos> = {}): ConsultaDosProjetos {
	return { busca: '', folha: SEM_FILTRO, deFora: {}, ...parcial };
}

function projeto(id: number): Project {
	return { id, titulo: `P${id}` } as Project;
}

describe('lerFiltrosDaUrl', () => {
	it('lê o link do Início com atraso', () => {
		expect(lerFiltrosDaUrl(new URLSearchParams('atraso=atrasado'))).toEqual({
			busca: '',
			situacao: 'atrasado',
			prioridade: '',
			orgao: null,
			deFora: {}
		});
	});

	it('lê os nomes do desktop e guarda o que o celular não mostra', () => {
		const url = new URLSearchParams(
			'search=painel&orgao=61&apenas_orgao=1&status=Finalizado&prioridade=alta&delivery_type=Sistema&colecao=12&objetivo=3'
		);
		expect(lerFiltrosDaUrl(url)).toEqual({
			busca: 'painel',
			situacao: '',
			prioridade: 'alta',
			orgao: 61,
			deFora: {
				status: 'Finalizado',
				apenas_orgao: true,
				delivery_type: 'Sistema',
				objetivo: '3',
				colecao: 12
			}
		});
	});

	it('aceita `q` como busca e status vazio como "todos os status"', () => {
		const lido = lerFiltrosDaUrl(new URLSearchParams('q=sei&status='));
		expect(lido.busca).toBe('sei');
		expect(lido.deFora.status).toBe('');
	});

	it('ignora valores inválidos', () => {
		const lido = lerFiltrosDaUrl(new URLSearchParams('atraso=talvez&orgao=abc&colecao=-2'));
		expect(lido.situacao).toBe('');
		expect(lido.orgao).toBeNull();
		expect(lido.deFora.colecao).toBeUndefined();
	});
});

describe('situacaoValida', () => {
	it('só aceita os valores da API', () => {
		expect(situacaoValida('no_prazo')).toBe('no_prazo');
		expect(situacaoValida('atrasado')).toBe('atrasado');
		expect(situacaoValida('Atrasado')).toBe('');
		expect(situacaoValida(null)).toBe('');
	});
});

describe('consultaDaLista', () => {
	it('sem filtros pede a página e o tamanho padrão', () => {
		expect(consultaDaLista(consulta(), 1)).toEqual({ page: 1, per_page: 40 });
	});

	it('monta os filtros da folha, a busca e os de fora', () => {
		const query = consultaDaLista(
			consulta({
				busca: '  sei ',
				folha: { situacao: 'no_prazo', prioridade: 'urgente', area: 61 },
				deFora: { status: 'Vigente', apenas_orgao: true }
			}),
			3
		);
		expect(query).toEqual({
			status: 'Vigente',
			apenas_orgao: true,
			orgao: 61,
			atraso: 'no_prazo',
			prioridade: 'urgente',
			q: 'sei',
			page: 3,
			per_page: 40
		});
	});

	it('contagem usa 1 por página; sem área não manda apenas_orgao', () => {
		const query = consultaDaLista(consulta({ deFora: { apenas_orgao: true } }), 1, 1);
		expect(query).toEqual({ page: 1, per_page: 1 });
	});
});

describe('chaveDaConsulta', () => {
	it('muda com o filtro e não com a página', () => {
		const a = chaveDaConsulta(consulta());
		const b = chaveDaConsulta(consulta({ folha: { ...SEM_FILTRO, situacao: 'atrasado' } }));
		expect(a).not.toBe(b);
		expect(chaveDaConsulta(consulta())).toBe(a);
	});
});

describe('buscaDaUrl', () => {
	it('sem filtros fica vazia', () => {
		expect(buscaDaUrl(consulta(), null)).toBe('');
	});

	it('usa os nomes do desktop; a área só vai se veio da URL', () => {
		const filtrada = consulta({
			busca: 'radar',
			folha: { situacao: 'no_prazo', prioridade: 'alta', area: 61 },
			deFora: { status: '' }
		});
		expect(buscaDaUrl(filtrada, null)).toBe('?search=radar&status=&prioridade=alta&atraso=no_prazo');
		expect(buscaDaUrl(filtrada, 61)).toBe(
			'?search=radar&orgao=61&status=&prioridade=alta&atraso=no_prazo'
		);
	});
});

describe('contarFiltrosAtivos / folhaTemFiltro', () => {
	it('conta área, situação e prioridade', () => {
		expect(contarFiltrosAtivos(SEM_FILTRO)).toBe(0);
		expect(contarFiltrosAtivos({ ...SEM_FILTRO, area: 61 })).toBe(1);
		expect(contarFiltrosAtivos({ situacao: 'no_prazo', prioridade: '', area: 61 })).toBe(2);
		expect(contarFiltrosAtivos({ situacao: 'atrasado', prioridade: 'alta', area: 61 })).toBe(3);
		expect(folhaTemFiltro(SEM_FILTRO)).toBe(false);
		expect(folhaTemFiltro({ ...SEM_FILTRO, prioridade: 'baixa' })).toBe(true);
	});
});

describe('rótulos das pílulas', () => {
	it('mostram o nome do filtro ou o valor escolhido', () => {
		expect(rotuloDaPilulaSituacao('')).toBe('Situação');
		expect(rotuloDaPilulaSituacao('no_prazo')).toBe('No prazo');
		expect(rotuloDaPilulaSituacao('atrasado')).toBe('Com atraso');
		expect(rotuloDaPilulaPrioridade('')).toBe('Prioridade');
		expect(rotuloDaPilulaPrioridade('media')).toBe('Média');
	});
});

describe('prioridadesDaFolha', () => {
	it('ordena como o desenho (Urgente, Alta, Média, Baixa) com os valores da API', () => {
		expect(prioridadesDaFolha(['alta', 'baixa', 'media', 'urgente'])).toEqual([
			{ valor: 'urgente', rotulo: 'Urgente' },
			{ valor: 'alta', rotulo: 'Alta' },
			{ valor: 'media', rotulo: 'Média' },
			{ valor: 'baixa', rotulo: 'Baixa' }
		]);
	});

	it('sem a lista da API usa as 4; valor desconhecido vai para o fim', () => {
		expect(prioridadesDaFolha(null).map((p) => p.valor)).toEqual(['urgente', 'alta', 'media', 'baixa']);
		expect(prioridadesDaFolha(['nova', 'baixa']).map((p) => p.valor)).toEqual(['baixa', 'nova']);
	});
});

describe('textos', () => {
	it('contagem no singular, plural e com milhar', () => {
		expect(textoDeProjetos(1)).toBe('1 projeto');
		expect(textoDeProjetos(777)).toBe('777 projetos');
		expect(textoDeProjetos(1542)).toBe('1.542 projetos');
	});

	it('botão da folha', () => {
		expect(textoDoBotaoMostrar(528)).toBe('Mostrar 528 projetos');
		expect(textoDoBotaoMostrar(0)).toBe('Mostrar 0 projetos');
		expect(textoDoBotaoMostrar(null)).toBe('Mostrar projetos');
	});
});

describe('siglaDaAreaDoCartao', () => {
	it('mostra a sigla da área, como a coluna "Área responsável" do desktop', () => {
		expect(siglaDaAreaDoCartao({ orgao: 'Prefeitura de Resende', orgao_sigla: 'GERII' })).toBe(
			'GERII'
		);
	});

	it('sem sigla, cai no órgão legado; sem os dois, fica vazia', () => {
		expect(siglaDaAreaDoCartao({ orgao: 'Poder Executivo', orgao_sigla: '  ' })).toBe(
			'Poder Executivo'
		);
		expect(siglaDaAreaDoCartao({ orgao: null, orgao_sigla: null })).toBe('');
	});
});

describe('juntarProjetos', () => {
	it('acrescenta sem repetir', () => {
		const junto = juntarProjetos([projeto(1), projeto(2)], [projeto(2), projeto(3)]);
		expect(junto.map((p) => p.id)).toEqual([1, 2, 3]);
	});
});

describe('trocarPrimeiraPagina', () => {
	const atuais = [projeto(1), projeto(2), projeto(3), projeto(4)];

	it('mesma ordem: troca a 1ª página e mantém o resto', () => {
		const nova = [{ ...projeto(1), titulo: 'novo' }, projeto(2)];
		const junto = trocarPrimeiraPagina(atuais, nova, false);
		expect(junto?.map((p) => p.id)).toEqual([1, 2, 3, 4]);
		expect(junto?.[0].titulo).toBe('novo');
	});

	it('ordem mudou: recomeça', () => {
		expect(trocarPrimeiraPagina(atuais, [projeto(1), projeto(5)], false)).toBeNull();
		expect(trocarPrimeiraPagina(atuais, [], false)).toBeNull();
	});

	it('lista de uma página só: vale a nova inteira', () => {
		expect(trocarPrimeiraPagina(atuais, [projeto(1)], true)?.map((p) => p.id)).toEqual([1]);
	});
});

describe('rotuloDaPilulaArea', () => {
	const opcoes = [{ value: 61, label: 'GERII', sigla: 'GERII', nome: 'Gerência', pai_id: null }];

	it('sem área, o nome do filtro; com área, a sigla', () => {
		expect(rotuloDaPilulaArea(null, null, opcoes)).toBe('Área');
		expect(rotuloDaPilulaArea(61, null, opcoes)).toBe('GERII');
		expect(rotuloDaPilulaArea(61, 'GER', opcoes)).toBe('GER');
		expect(rotuloDaPilulaArea(99, null, opcoes)).toBe('Área');
	});
});

describe('siglaDaAreaEscolhida', () => {
	const opcoes = [{ value: 61, label: 'GERII', sigla: 'GERII', nome: 'Gerência', pai_id: null }];

	it('sigla guardada, achada na árvore, ou null', () => {
		expect(siglaDaAreaEscolhida(null, 'GER', opcoes)).toBeNull();
		expect(siglaDaAreaEscolhida(61, 'GER', opcoes)).toBe('GER');
		expect(siglaDaAreaEscolhida(61, null, opcoes)).toBe('GERII');
		expect(siglaDaAreaEscolhida(99, null, opcoes)).toBeNull();
	});
});

describe('partesDoCartao', () => {
	const projeto = { status: 'Vigente', total_workflow_etapas: 22, etapas_concluidas: 18, etapas_vencidas: 4 };
	const rotulos = (p: Parameters<typeof partesDoCartao>[0]) => partesDoCartao(p).map((parte) => parte.rotulo);

	it('atraso, concluídas e a fazer, nesta ordem e somando o total; faixa zerada some', () => {
		expect(rotulos(projeto)).toEqual(['4 com atraso', '18 concluídas']);
		expect(rotulos({ ...projeto, etapas_concluidas: 1 })).toEqual(['4 com atraso', '1 concluída', '17 a fazer']);
	});

	it('projeto que não está vigente não tem atraso: a etapa vencida fica em "a fazer"', () => {
		expect(rotulos({ ...projeto, status: 'Finalizado' })).toEqual(['18 concluídas', '4 a fazer']);
	});

	it('sem etapas não há partes; lista antiga sem o campo não quebra', () => {
		expect(partesDoCartao({ ...projeto, total_workflow_etapas: 0, etapas_concluidas: 0, etapas_vencidas: 0 })).toEqual([]);
		expect(rotulos({ ...projeto, etapas_vencidas: undefined })).toEqual(['18 concluídas', '4 a fazer']);
	});
});
