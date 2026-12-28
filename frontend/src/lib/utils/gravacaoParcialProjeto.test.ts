import { describe, expect, it } from 'vitest';
import type { CampoRecusado, ProjectDetail } from '$lib/types/projectDetail';
import {
	mudancasDoProjeto,
	rascunhoDoProjeto,
	temAlgoNaoSalvo,
	type RascunhoDoProjeto
} from './edicaoProjetoMobile';
import { depoisDaGravacaoParcial, errosDaEdicao, recusasDaGravacao } from './gravacaoParcialProjeto';

const PROJETO = {
	id: 114,
	titulo: 'Conselho',
	status: 'Vigente',
	prioridade: 'media',
	orgao: null,
	orgao_id: 7,
	short_description: null,
	special_project: null,
	delivery_type: 'Sistema',
	observacao: null,
	sei_processes: [],
	github_link: null,
	documentation_link: null,
	product_link: null,
	custom_links: [{ label: 'BI', url: 'https://bi.rj.gov.br' }],
	objetivo_id: 5,
	resultado_esperado_id: 8,
	indicadores_ids: [13]
} as unknown as ProjectDetail;

const original = (): RascunhoDoProjeto => rascunhoDoProjeto(PROJETO);
const recusa = (campo: string, indice: number | null = null): CampoRecusado => ({
	campo,
	mensagem: `Recusa de ${campo}`,
	indice
});

/** Uma ida ao servidor: envia `enviado`, recusa `recusados`, grava `gravado`. */
function salvar(
	enviado: RascunhoDoProjeto,
	recusados: CampoRecusado[],
	gravado: Partial<ProjectDetail>,
	agora: RascunhoDoProjeto = enviado
) {
	const corpo = mudancasDoProjeto(original(), enviado);
	const volta = depoisDaGravacaoParcial({ gravado: { ...PROJETO, ...gravado }, enviado, agora, recusados });
	const recusas = recusasDaGravacao(corpo, recusados);
	const erros = (rascunho = volta.rascunho) =>
		errosDaEdicao(recusas, mudancasDoProjeto(volta.original, rascunho), rascunho.personalizados);
	return { ...volta, erros };
}

describe('depois de uma gravação parcial', () => {
	it('o próximo "Salvar" manda só o que foi recusado', () => {
		const enviado = { ...original(), titulo: 'Novo', documentacao: 'docs.rj.gov.br', github: 'ftp://x' };
		const volta = salvar(enviado, [recusa('github_link')], {
			titulo: 'Novo',
			documentation_link: 'https://docs.rj.gov.br'
		});
		expect(volta.rascunho.documentacao).toBe('https://docs.rj.gov.br');
		expect(mudancasDoProjeto(volta.original, volta.rascunho)).toEqual({ github_link: 'ftp://x' });
		const corrigido = { ...volta.rascunho, github: 'https://github.com/rj' };
		expect(mudancasDoProjeto(volta.original, corrigido)).toEqual({ github_link: 'https://github.com/rj' });
	});

	it('"Cancelar" só pergunta pelo que falta salvar', () => {
		const volta = salvar({ ...original(), titulo: 'Novo', github: 'ftp://x' }, [recusa('github_link')], {
			titulo: 'Novo'
		});
		expect(temAlgoNaoSalvo(volta.original, volta.rascunho)).toBe(true);
		expect(temAlgoNaoSalvo(volta.original, { ...volta.rascunho, github: '' })).toBe(false);
	});

	it('guarda o que a pessoa digitou enquanto salvava', () => {
		const enviado = { ...original(), titulo: 'Novo', github: 'ftp://x' };
		const volta = salvar(enviado, [recusa('github_link')], { titulo: 'Novo' }, { ...enviado, observacao: 'No meio' });
		expect(volta.rascunho.observacao).toBe('No meio');
		expect(volta.rascunho.titulo).toBe('Novo');
	});

	it('link sem nome não some da folha aberta, e segue fora do que é gravado', () => {
		const semNome = { label: '', url: 'https://sem-nome' };
		const personalizados = [...original().personalizados, semNome];
		const volta = salvar({ ...original(), personalizados, github: 'ftp://x' }, [recusa('github_link')], {});
		expect(volta.rascunho.personalizados).toContainEqual(semNome);
		expect(mudancasDoProjeto(volta.original, volta.rascunho)).toEqual({ github_link: 'ftp://x' });
	});

	it('EEGD recusada continua inteira no que falta salvar', () => {
		const enviado = { ...original(), objetivoId: 3, resultadoId: 8, indicadoresIds: [], observacao: 'Nova' };
		const volta = salvar(enviado, [recusa('eegd')], { observacao: 'Nova' });
		expect(mudancasDoProjeto(volta.original, volta.rascunho)).toEqual({
			objetivo_id: 3,
			resultado_esperado_id: 8,
			indicadores_ids: []
		});
		expect(volta.erros().campos).toEqual({ eegd: 'Recusa de eegd' });
	});
});

describe('errosDaEdicao', () => {
	it('mostra a mensagem no campo e a tira quando o valor muda', () => {
		const volta = salvar({ ...original(), github: 'ftp://x' }, [recusa('github_link')], {});
		expect(volta.erros().campos.github_link).toBe('Recusa de github_link');
		expect(volta.erros({ ...volta.rascunho, github: 'https://x' }).campos).toEqual({});
	});

	it('marca o link personalizado certo, mesmo com um sem nome antes e outro mudado', () => {
		const [bi] = original().personalizados;
		const ruim = { label: 'Arquivos', url: 'ftp://x' };
		const enviado = { ...original(), personalizados: [{ label: '', url: 'https://sem-nome' }, bi, ruim] };
		const volta = salvar(enviado, [recusa('custom_links', 1)], {});
		expect(volta.erros().personalizados).toEqual([null, null, 'Recusa de custom_links']);
		const outroMudado = [{ label: '', url: '' }, { ...bi, label: 'Painel' }, ruim];
		expect(volta.erros({ ...volta.rascunho, personalizados: outroMudado }).personalizados[2]).toBe(
			'Recusa de custom_links'
		);
	});

	it('campo sem lugar próprio na folha aparece no topo', () => {
		const volta = salvar({ ...original(), titulo: 'Novo' }, [recusa('titulo')], {});
		expect(volta.erros()).toMatchObject({ campos: {}, topo: 'Recusa de titulo' });
	});
});
