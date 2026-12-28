/** Importar modelo e Novo projeto: quando o botão do desktop aparece e o que saiu do celular. */
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const fonteDe = (caminho: string): string => readFileSync(new URL(caminho, import.meta.url), 'utf8');

describe('detalhe no desktop: "Importar Modelo"', () => {
	const fonte = fonteDe('../../routes/(app)/projetos/[id]/+page.svelte');

	/** Os `{#if}` abertos no ponto do botão, avaliados para um projeto. */
	function aparece(projeto: { canEdit: boolean; isFinalizado: boolean }): boolean {
		const botao = fonte.indexOf('onclick={openImport}');
		expect(botao).toBeGreaterThan(0);
		const abertos: string[] = [];
		for (const [, abre] of fonte.slice(0, botao).matchAll(/\{#if ([^\n]*)\}\n|\{\/if\}/g)) {
			if (abre === undefined) abertos.pop();
			else abertos.push(abre);
		}
		const condicoes = abertos.filter((condicao) => /canEdit|isFinalizado/.test(condicao));
		return condicoes.every((condicao) => runInNewContext(condicao, { CALENDAR_ENABLED: false, ...projeto }));
	}

	it('some no projeto Finalizado e continua para quem edita', () => {
		expect(aparece({ canEdit: true, isFinalizado: false })).toBe(true);
		expect(aparece({ canEdit: true, isFinalizado: true })).toBe(false);
		expect(aparece({ canEdit: false, isFinalizado: false })).toBe(false);
	});
});

describe('Novo projeto e Importar modelo no celular', () => {
	it.each([
		['novo-projeto-mobile/SecaoEtapasMobile', 'As datas são calculadas em dias úteis'],
		['novo-projeto-mobile/PassoPrioridadeArea', 'Definida pelo seu perfil'],
		['novo-projeto-mobile/SecaoObjetivosMobile', 'selecione um ou mais'],
		['projeto-mobile/ImportarModeloFolha', 'NOTA_DAS_DATAS_ESTIMADAS']
	])('%s não tem mais o texto de ajuda', (componente, texto) => {
		expect(fonteDe(`../components/${componente}.svelte`)).not.toContain(texto);
	});
});
