/**
 * Executa os handlers reais das telas do "⋯" do projeto no celular, sem DOM e com
 * respostas controladas.
 */
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';

const fonteDe = (caminho: string): string => readFileSync(new URL(caminho, import.meta.url), 'utf8');

/** As funções pedidas do `<script>` do componente, rodando sobre `contexto`. */
function handlers<T extends object>(fonte: string, nomes: string[], contexto: T): T & Record<string, unknown> {
	const script = fonte.slice(fonte.indexOf('>') + 1, fonte.indexOf('</script>'));
	const arquivo = ts.createSourceFile('componente.ts', script, ts.ScriptTarget.Latest, true);
	const funcoes = arquivo.statements.filter(
		(no) => ts.isFunctionDeclaration(no) && no.name && nomes.includes(no.name.text)
	);
	expect(funcoes).toHaveLength(nomes.length);
	const { outputText } = ts.transpileModule(funcoes.map((no) => no.getText(arquivo)).join('\n'), {
		compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None }
	});
	runInNewContext(outputText, contexto);
	return contexto as T & Record<string, unknown>;
}

const chamar = (tela: Record<string, unknown>, nome: string, ...args: unknown[]): Promise<unknown> =>
	Promise.resolve((tela[nome] as (...args: unknown[]) => unknown)(...args));

describe('ProjetoAcoesMobile', () => {
	const fonte = fonteDe('../components/projeto-mobile/ProjetoAcoesMobile.svelte');

	function montar() {
		return handlers(fonte, ['concluir', 'excluir', 'salvarEdicao'], {
			projetoId: 7,
			titulo: 'Portal de Transparência',
			base: '',
			concluindo: false,
			excluindo: false,
			salvando: false,
			pergunta: 'excluir' as string | null,
			folha: 'editar' as string | null,
			erroDaEdicao: null as string | null,
			AVISO_PROJETO_ATUALIZADO: 'Projeto atualizado',
			FALHA_AO_ATUALIZAR_PROJETO: 'Erro',
			OBSERVACAO_POR_SALVAR: 'Observação por salvar',
			gravarObservacao: vi.fn(async () => true),
			concludeProject: vi.fn(async () => ({})),
			deleteProject: vi.fn(async () => ({})),
			updateProjectInlineParcial: vi.fn(),
			soltarConfeteDoProjeto: vi.fn(),
			avisoMobile: { mostrar: vi.fn() },
			flash: { show: vi.fn(), danger: vi.fn(), warning: vi.fn() },
			goto: vi.fn(async () => undefined),
			onFechar: vi.fn(),
			onRecarregar: vi.fn(async () => undefined),
			semSessao: () => false,
			mensagemDoErro: (erro: Error) => erro.message,
			tomDaRecusaDeConcluir: () => 'warning'
		});
	}

	it('concluir solta o confete junto do aviso', async () => {
		const tela = montar();
		await chamar(tela, 'concluir');
		expect(tela.avisoMobile.mostrar).toHaveBeenCalledWith({ texto: 'Objetivo concluído' });
		expect(tela.soltarConfeteDoProjeto).toHaveBeenCalledOnce();
	});

	it('concluir grava antes o que falta da observação e, se não der, não conclui', async () => {
		const tela = montar();
		await chamar(tela, 'concluir');
		const [gravou] = tela.gravarObservacao.mock.invocationCallOrder;
		expect(gravou).toBeLessThan(tela.concludeProject.mock.invocationCallOrder[0]);

		tela.gravarObservacao.mockResolvedValueOnce(false);
		await chamar(tela, 'concluir');
		expect(tela.concludeProject).toHaveBeenCalledOnce();
		expect(tela.flash.warning).toHaveBeenCalledWith('Observação por salvar');
		expect(tela.concluindo).toBe(false);
	});

	it('conclusão recusada não tem confete', async () => {
		const tela = montar();
		tela.concludeProject.mockRejectedValueOnce(new Error('Etapa pendente'));
		await chamar(tela, 'concluir');
		expect(tela.soltarConfeteDoProjeto).not.toHaveBeenCalled();
	});

	it('o aviso de exclusão leva o nome, com "excluído" na parte que não é cortada', async () => {
		const tela = montar();
		await chamar(tela, 'excluir');
		expect(tela.avisoMobile.mostrar).toHaveBeenCalledWith({ texto: 'Portal de Transparência', fim: 'excluído' });
	});

	it('campo recusado: a folha continua aberta e recebe a resposta, sem aviso de sucesso', async () => {
		const tela = montar();
		const resposta = { project: {}, changed: [], recusados: [{ campo: 'github_link', mensagem: 'x', indice: null }] };
		tela.updateProjectInlineParcial.mockResolvedValueOnce(resposta);
		expect(await chamar(tela, 'salvarEdicao', { titulo: 'Novo' })).toBe(resposta);
		expect(tela.folha).toBe('editar');
		expect(tela.salvando).toBe(false);
		expect(tela.avisoMobile.mostrar).not.toHaveBeenCalled();
		expect(tela.onRecarregar).toHaveBeenCalledOnce();
	});

	it('tudo certo: fecha com "Projeto atualizado"', async () => {
		const tela = montar();
		tela.updateProjectInlineParcial.mockResolvedValueOnce({ project: {}, changed: [], recusados: [] });
		expect(await chamar(tela, 'salvarEdicao', { titulo: 'Novo' })).toBeNull();
		expect(tela.folha).toBeNull();
		expect(tela.avisoMobile.mostrar).toHaveBeenCalledWith({ texto: 'Projeto atualizado' });
	});
});

describe('EditarProjetoFolha: "Cancelar"', () => {
	const fonte = fonteDe('../components/projeto-mobile/EditarProjetoFolha.svelte');

	function montar(mudou: boolean) {
		return handlers(fonte, ['cancelar', 'descartar'], {
			enviando: false,
			digitosSei: '',
			original: {},
			atual: {},
			perguntando: false,
			temAlgoNaoSalvo: () => mudou,
			flushSync: (funcao: () => void) => funcao(),
			onCancelar: vi.fn()
		});
	}

	it('sem mudança fecha na hora', async () => {
		const tela = montar(false);
		await chamar(tela, 'cancelar');
		expect(tela.onCancelar).toHaveBeenCalledOnce();
		expect(tela.perguntando).toBe(false);
	});

	it('com algo não salvo pergunta; "Descartar" fecha', async () => {
		const tela = montar(true);
		await chamar(tela, 'cancelar');
		expect(tela.perguntando).toBe(true);
		expect(tela.onCancelar).not.toHaveBeenCalled();
		await chamar(tela, 'descartar');
		expect(tela.onCancelar).toHaveBeenCalledOnce();
	});

	it('processo SEI digitado e não adicionado também conta', async () => {
		const tela = montar(false);
		tela.digitosSei = '380001';
		await chamar(tela, 'cancelar');
		expect(tela.perguntando).toBe(true);
	});

	it('a folha usa a pergunta, com o texto aprovado', () => {
		expect(fonte).toContain('onCancelar={cancelar}');
		expect(fonte).toContain('titulo="Descartar alterações?"');
	});
});
