import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	mostraClipeDeAnexo,
	podeAnexar,
	podeLigarEtapa,
	podeMudarSituacao
} from './permissaoDaTarefa';

/** As cinco pessoas da mesma tarefa, com as permissões que o servidor manda. */
const AUTOR = { can_edit: true, can_edit_project: true };
const ADMIN = { can_edit: true, can_edit_project: true };
const OUTRO_EDITOR = { can_edit: false, can_edit_project: true };
const LEITOR = { can_edit: false, can_edit_project: false };
const AUTOR_QUE_VIROU_LEITOR = { can_edit: true, can_edit_project: false };

function fonteDoComponente(caminho: string): string {
	return readFileSync(new URL(`../components/${caminho}`, import.meta.url), 'utf8');
}

describe('podeMudarSituacao e podeAnexar', () => {
	it('valem para qualquer editor do projeto', () => {
		for (const pessoa of [AUTOR, ADMIN, OUTRO_EDITOR]) {
			expect(podeMudarSituacao(pessoa)).toBe(true);
			expect(podeAnexar(pessoa)).toBe(true);
		}
	});

	it('não valem para quem só lê, nem para o autor que virou leitor', () => {
		for (const pessoa of [LEITOR, AUTOR_QUE_VIROU_LEITOR]) {
			expect(podeMudarSituacao(pessoa)).toBe(false);
			expect(podeAnexar(pessoa)).toBe(false);
		}
	});

	it('sem a permissão (detalhe carregando) ninguém pode', () => {
		expect(podeMudarSituacao(undefined)).toBe(false);
		expect(podeAnexar({})).toBe(false);
	});
});

describe('mostraClipeDeAnexo', () => {
	it('some da linha sem anexos para quem só lê', () => {
		expect(mostraClipeDeAnexo(LEITOR, 0)).toBe(false);
		expect(mostraClipeDeAnexo(OUTRO_EDITOR, 0)).toBe(true);
	});

	it('com anexos, quem só lê ainda os abre', () => {
		expect(mostraClipeDeAnexo(LEITOR, 2)).toBe(true);
	});
});

describe('podeLigarEtapa', () => {
	const SEM_ETAPA = { etapa: null, project: { id: 114 } };

	it('só o autor ou um administrador que edite o projeto', () => {
		expect(podeLigarEtapa({ ...SEM_ETAPA, permissions: AUTOR })).toBe(true);
		expect(podeLigarEtapa({ ...SEM_ETAPA, permissions: ADMIN })).toBe(true);
		expect(podeLigarEtapa({ ...SEM_ETAPA, permissions: OUTRO_EDITOR })).toBe(false);
		expect(podeLigarEtapa({ ...SEM_ETAPA, permissions: LEITOR })).toBe(false);
		expect(podeLigarEtapa({ ...SEM_ETAPA, permissions: AUTOR_QUE_VIROU_LEITOR })).toBe(false);
	});

	it('com etapa, ou sem projeto, ninguém liga', () => {
		expect(podeLigarEtapa({ ...SEM_ETAPA, etapa: { id: 9 }, permissions: AUTOR })).toBe(false);
		expect(podeLigarEtapa({ etapa: null, project: null, permissions: AUTOR })).toBe(false);
	});
});

describe('desktop: enviar e excluir anexo são permissões separadas', () => {
	it('no painel do drawer, o envio segue `canAttach` e a exclusão, `canDelete`', () => {
		const painel = fonteDoComponente('AttachmentsPanel.svelte');
		expect(painel).toContain('canDelete = $derived($store.detail?.permissions.can_edit ?? false)');
		expect(painel).toContain('canAttach = $derived(podeAnexar($store.detail?.permissions))');
		expect(painel).toMatch(/\{#if canDelete\}\s*<button[^{]*onclick=\{\(\) => void remove\(anexo\)\}/);
		expect(painel).toMatch(/\{#if canAttach\}\s*<div[^>]*>\s*<label/);
	});

	it('o clipe do comentário só existe para quem anexa', () => {
		expect(fonteDoComponente('InlineCommentsTree.svelte')).toMatch(
			/\{#if canAttach\}\s*<button\s+type="button"\s+onclick=\{pickAttachment\}/
		);
	});
});

describe('celular: o detalhe da tarefa usa as permissões', () => {
	it('sem poder mudar a situação, a pílula fica parada e o rodapé some', () => {
		const tela = fonteDoComponente('projeto-mobile/TarefaMobile.svelte');
		expect(tela).toContain('onSituacao={mudaSituacao ? abrirSituacao : undefined}');
		expect(tela).toMatch(/detalhe && mudaSituacao\s*\? proximoPassoDaTarefa/);
	});

	it('a célula "Etapa" só abre para quem pode ligar', () => {
		const grade = fonteDoComponente('tarefa-mobile/TarefaCartaoDetalhes.svelte');
		expect(grade).toContain("onEscolher={toque('etapa', podeLigarEtapa(detalhe))}");
	});
});
