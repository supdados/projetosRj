import { describe, expect, it } from 'vitest';
import type { ColecaoResumo, ProjetoColecaoRow } from '$lib/types/collections';
import {
	NOME_MAX_COLECAO,
	acoesDaColecao,
	alternarNaSelecao,
	atrasoDaLinha,
	avisoDeAdicionados,
	confirmacaoDeApagar,
	detalheDaColecao,
	fraseDoConvite,
	legendaDoAndamento,
	nomeDeColecaoValido,
	podeAdicionarProjetos,
	procedenciaDaColecao,
	projetoDoCartao,
	separarColecoes,
	visibilidadeDoSeletor
} from './colecoesMobile';

/** Coleção mínima: só o que as regras olham muda entre os casos. */
function colecaoDeTeste(parcial: Partial<ColecaoResumo> & { id: number }): ColecaoResumo {
	return {
		nome: `Coleção ${parcial.id}`,
		descricao: null,
		icone: 'camadas',
		cor: 'primary',
		tipo: 'custom',
		projetos: 0,
		etapas_total: 0,
		etapas_concluidas: 0,
		etapas_em_andamento: 0,
		etapas_atrasadas: 0,
		progresso_pct: 0,
		areas: [],
		created_at: '2026-11-01T10:00:00Z',
		updated_at: null,
		papel: 'dono',
		compartilhada: false,
		owner: null,
		...parcial
	};
}

function linhaDeTeste(parcial: Partial<ProjetoColecaoRow> = {}): ProjetoColecaoRow {
	return {
		id: 7,
		nome: 'Padronização de Formulários',
		orgao_sigla: 'SUPIM',
		etapas_concluidas: 2,
		etapas_total: 20,
		tarefas_concluidas: 0,
		tarefas_total: 0,
		progresso_pct: 10,
		data_inicio: null,
		data_fim: null,
		status: 'Vigente',
		atrasado: true,
		adicionado_por: null,
		pode_remover: true,
		...parcial
	};
}

describe('separarColecoes', () => {
	it('separa minhas de compartilhadas, Favoritos primeiro e depois as mais novas', () => {
		const favoritos = colecaoDeTeste({ id: 1, tipo: 'favoritos', created_at: '2026-01-01T00:00:00Z' });
		const antiga = colecaoDeTeste({ id: 2, created_at: '2026-02-01T00:00:00Z' });
		const nova = colecaoDeTeste({ id: 3, created_at: '2026-10-01T00:00:00Z' });
		const piaf = colecaoDeTeste({ id: 4, papel: 'viewer' });
		const { minhas, compartilhadas } = separarColecoes([antiga, piaf, nova, favoritos]);
		expect(minhas.map((c) => c.id)).toEqual([1, 3, 2]);
		expect(compartilhadas.map((c) => c.id)).toEqual([4]);
	});

	it('desempata a mesma data de criação pelo id maior', () => {
		const a = colecaoDeTeste({ id: 5 });
		const b = colecaoDeTeste({ id: 9 });
		expect(separarColecoes([a, b]).minhas.map((c) => c.id)).toEqual([9, 5]);
	});

	it('editor também é "compartilhada comigo"', () => {
		const editor = colecaoDeTeste({ id: 2, papel: 'editor' });
		expect(separarColecoes([editor]).compartilhadas).toHaveLength(1);
	});
});

describe('detalheDaColecao', () => {
	it('mostra projetos e etapas atrasadas', () => {
		expect(detalheDaColecao({ projetos: 9, etapas_atrasadas: 40 })).toEqual({
			projetos: '9 projetos',
			atrasadas: '40 etapas atrasadas'
		});
	});

	it('concorda no singular', () => {
		expect(detalheDaColecao({ projetos: 1, etapas_atrasadas: 1 })).toEqual({
			projetos: '1 projeto',
			atrasadas: '1 etapa atrasada'
		});
	});

	it('sem atraso, só os projetos', () => {
		expect(detalheDaColecao({ projetos: 3, etapas_atrasadas: 0 }).atrasadas).toBeNull();
	});
});

describe('procedenciaDaColecao', () => {
	it('é nula para a minha coleção', () => {
		expect(procedenciaDaColecao({ papel: 'dono', owner: null })).toBeNull();
	});

	it('diz quem compartilhou e o papel em minúsculas', () => {
		const owner = { id: 3, nome: 'Flora Chang' };
		expect(procedenciaDaColecao({ papel: 'viewer', owner })).toBe(
			'Compartilhada por Flora Chang · leitor'
		);
		expect(procedenciaDaColecao({ papel: 'editor', owner })).toBe(
			'Compartilhada por Flora Chang · editor'
		);
	});

	it('sem dono conhecido (drift), não inventa nome', () => {
		expect(procedenciaDaColecao({ papel: 'viewer', owner: null })).toBe(
			'Compartilhada com você · leitor'
		);
	});
});

describe('fraseDoConvite', () => {
	it('editor convida "para editar"; leitor "para ver"', () => {
		const owner = { id: 1, nome: 'Beatriz Gomes' };
		expect(fraseDoConvite({ owner, papel: 'editor' })).toBe('Beatriz Gomes convidou você para editar');
		expect(fraseDoConvite({ owner, papel: 'viewer' })).toBe('Beatriz Gomes convidou você para ver');
	});

	it('sem dono, "Alguém"', () => {
		expect(fraseDoConvite({ owner: null, papel: 'viewer' })).toBe('Alguém convidou você para ver');
	});
});

describe('legendaDoAndamento', () => {
	it('conta concluídas sobre o total e as atrasadas em vermelho', () => {
		expect(
			legendaDoAndamento({ etapas_total: 110, etapas_concluidas: 55, etapas_atrasadas: 40 })
		).toEqual({ etapas: '55 de 110 etapas concluídas', prazo: '40 atrasadas', atrasado: true });
	});

	it('sem atraso diz "No prazo"', () => {
		expect(
			legendaDoAndamento({ etapas_total: 10, etapas_concluidas: 10, etapas_atrasadas: 0 })
		).toEqual({ etapas: '10 de 10 etapas concluídas', prazo: 'No prazo', atrasado: false });
	});

	it('singular e concluídas nunca passam do total', () => {
		expect(
			legendaDoAndamento({ etapas_total: 1, etapas_concluidas: 3, etapas_atrasadas: 1 })
		).toEqual({ etapas: '1 de 1 etapa concluída', prazo: '1 atrasada', atrasado: true });
	});
});

describe('projetoDoCartao e atrasoDaLinha', () => {
	it('leva a linha da coleção ao formato do cartão de Projetos', () => {
		expect(projetoDoCartao(linhaDeTeste())).toEqual({
			id: 7,
			titulo: 'Padronização de Formulários',
			etapas_concluidas: 2,
			total_workflow_etapas: 20,
			orgao: null,
			orgao_sigla: 'SUPIM'
		});
	});

	it('só projeto vigente tem prazo', () => {
		expect(atrasoDaLinha(linhaDeTeste({ atrasado: true }))).toBe(true);
		expect(atrasoDaLinha(linhaDeTeste({ atrasado: false }))).toBe(false);
		expect(atrasoDaLinha(linhaDeTeste({ status: 'Finalizado', atrasado: false }))).toBeNull();
	});
});

describe('acoesDaColecao e permissões', () => {
	it('dono adiciona, edita e apaga', () => {
		expect(acoesDaColecao({ papel: 'dono', tipo: 'custom' })).toEqual(['adicionar', 'editar', 'apagar']);
	});

	it('Favoritos só adiciona (não renomeia nem apaga)', () => {
		expect(acoesDaColecao({ papel: 'dono', tipo: 'favoritos' })).toEqual(['adicionar']);
	});

	it('editor adiciona e sai; leitor só sai', () => {
		expect(acoesDaColecao({ papel: 'editor', tipo: 'custom' })).toEqual(['adicionar', 'sair']);
		expect(acoesDaColecao({ papel: 'viewer', tipo: 'custom' })).toEqual(['sair']);
	});

	it('leitor não adiciona projetos', () => {
		expect(podeAdicionarProjetos({ papel: 'viewer' })).toBe(false);
		expect(podeAdicionarProjetos({ papel: 'editor' })).toBe(true);
		expect(podeAdicionarProjetos({ papel: 'dono' })).toBe(true);
	});

	it('o seletor lista o que o backend aceita do papel', () => {
		expect(visibilidadeDoSeletor({ papel: 'dono', tipo: 'favoritos' })).toBeUndefined();
		expect(visibilidadeDoSeletor({ papel: 'dono', tipo: 'custom' })).toBe('propria');
		expect(visibilidadeDoSeletor({ papel: 'editor', tipo: 'custom' })).toBe('area');
	});
});

describe('pequenas regras dos formulários', () => {
	it('alterna o projeto na seleção mantendo a ordem', () => {
		expect(alternarNaSelecao([1, 2], 3)).toEqual([1, 2, 3]);
		expect(alternarNaSelecao([1, 2, 3], 2)).toEqual([1, 3]);
	});

	it('nome precisa de texto e cabe no teto do backend', () => {
		expect(nomeDeColecaoValido('   ')).toBe(false);
		expect(nomeDeColecaoValido(' Dados Abertos ')).toBe(true);
		expect(nomeDeColecaoValido('x'.repeat(NOME_MAX_COLECAO))).toBe(true);
		expect(nomeDeColecaoValido('x'.repeat(NOME_MAX_COLECAO + 1))).toBe(false);
	});

	it('aviso de projetos adicionados concorda', () => {
		expect(avisoDeAdicionados(1)).toBe('1 projeto adicionado');
		expect(avisoDeAdicionados(3)).toBe('3 projetos adicionados');
	});

	it('confirmação de apagar diz que os projetos ficam', () => {
		const texto = confirmacaoDeApagar('Dados Abertos');
		expect(texto.title).toBe('Apagar a coleção "Dados Abertos"?');
		expect(texto.description).toContain('Os projetos continuam intactos');
		expect(texto.confirmLabel).toBe('Apagar coleção');
	});
});
