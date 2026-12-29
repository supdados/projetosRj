/**
 * Contraste dos textos claros do celular (dúvida 31 de 28/12/2026): os dois
 * cinzas claros da régua (neutral-400 e neutral-500, e os papéis que apontam
 * para eles) reprovam em 4,5:1. No celular, texto claro usa
 * `--texto-suave-mobile`; os dois ficam só em seta, ícone e item desativado.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const COMPONENTES = fileURLToPath(new URL('..', import.meta.url));
const APP_CSS = readFileSync(new URL('../../../app.css', import.meta.url), 'utf8');

/** Regras `color:` com cinza claro que NÃO são texto: setas, lupas, ícones. */
const SO_ICONE: Record<string, readonly string[]> = {
	'busca-mobile/BuscaResultadosMobile.svelte': ['.trecho :global(svg)'],
	'inicio/InicioAtalhos.svelte': ['.seta'],
	'inicio/InicioFolhaArea.svelte': ['.chevron'],
	'inicio/InicioFolhaConta.svelte': ['.chave'],
	'inicio/InicioPalco.svelte': ['.seta'],
	'mobile/CampoBuscaMobile.svelte': ['.lupa', '.limpar'],
	'mobile/CartaoVazio.svelte': ['.icone'],
	'mobile/IconeSituacao.svelte': ['.tom-neutro'],
	'mobile/LinhaLista.svelte': ['.chevron'],
	'mobile/TopoDoDetalheMobile.svelte': ['.pasta', '.chevron'],
	'novidades-admin-mobile/NovidadesAdminMobile.svelte': ['.icone'],
	'novo-projeto-mobile/LinhaDoCadastro.svelte': ['.chevron'],
	'novo-projeto-mobile/PassoPrioridadeArea.svelte': ['.cadeado'],
	'orgaos-mobile/OrgaosArvoreMobile.svelte': ['.chevron'],
	'orgaos-mobile/OrgaosMobile.svelte': ['.icone > :global(span)'],
	'pendentes-mobile/PendentesProjetoMobile.svelte': ['.seta'],
	'projeto-mobile/CompartilharAcessos.svelte': ['.chevron, .seta'],
	'projeto-mobile/CompartilharConvite.svelte': ['.seta'],
	'projeto-mobile/RelacionadosFolha.svelte': ['.chevron'],
	'projetos-mobile/ProjetosMobile.svelte': ['.lupa', '.limpar-busca'],
	'tarefa-mobile/TarefaFolhaSituacao.svelte': ['.cadeado'],
	'tarefas-mobile/TarefasPaginaLista.svelte': ['.cab-seta'],
	'usuarios-mobile/FolhaAreas.svelte': ['.chevron', '.caixa.herdada'],
	'usuarios-mobile/LinhaCampo.svelte': ['.simbolo'],
	'usuarios-mobile/LinhaUsuario.svelte': ['.chevron']
};
/** A ação da folha de página nasce apagada; `.pronto` a acende. */
const APAGADO_ATE_PODER = { 'mobile/FolhaPagina.svelte': ['.confirmar'] } as Record<string, string[]>;

const COR_CLARA =
	/(?:^|[\s;])color:\s*var\(--ds-color-(?:neutral-(?:400|500)|text-(?:muted|faint))\)/;
const CLASSE_CLARA = /\btext-(?:neutral-(?:400|500)|text-(?:muted|faint))\b/;

/** Componentes do celular: `mobile/`, `inicio/`, `*-mobile/` e o login em folha. */
function arquivosDoCelular(): string[] {
	return readdirSync(COMPONENTES, { recursive: true, encoding: 'utf8' }).filter((caminho) =>
		/^(?:mobile|inicio|[a-z-]+-mobile)\/.+\.svelte$|^login\/LoginMobile\w*\.svelte$/.test(caminho)
	);
}

/** Seletores das regras do `<style>` que pintam texto com um dos cinzas claros. */
function regrasClaras(fonte: string): string[] {
	const css = fonte.slice(fonte.lastIndexOf('<style')).replace(/\/\*[\s\S]*?\*\//g, '');
	return [...css.matchAll(/([^{};>]*(?:>[^{};>]*)?)\{([^{}]*)\}/g)]
		.filter(([, , corpo]) => COR_CLARA.test(corpo))
		.map(([, seletor]) => seletor.replace(/<style[^>]*>|^>/, '').trim().replace(/\s+/g, ' '));
}

function luminancia(hex: string): number {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe('texto claro do celular', () => {
	it('nenhum texto usa neutral-400 ou neutral-500: só seta, ícone e item desativado', () => {
		const fora: string[] = [];
		for (const arquivo of arquivosDoCelular()) {
			const fonte = readFileSync(COMPONENTES + arquivo, 'utf8');
			const liberados = [...(SO_ICONE[arquivo] ?? []), ...(APAGADO_ATE_PODER[arquivo] ?? [])];
			for (const seletor of regrasClaras(fonte)) {
				if (/:disabled|\.desativada/.test(seletor) || liberados.includes(seletor)) continue;
				fora.push(`${arquivo}: ${seletor}`);
			}
			if (CLASSE_CLARA.test(fonte)) fora.push(`${arquivo}: classe do Tailwind`);
		}
		expect(fora, 'use var(--texto-suave-mobile)').toEqual([]);
	});

	it('o teste enxerga uma regra clara e a lista de ícones não tem sobra', () => {
		expect(regrasClaras('<style>\n.id {\n\tcolor: var(--ds-color-neutral-500);\n}</style>')).toEqual([
			'.id'
		]);
		for (const [arquivo, seletores] of Object.entries({ ...SO_ICONE, ...APAGADO_ATE_PODER })) {
			const regras = regrasClaras(readFileSync(COMPONENTES + arquivo, 'utf8'));
			expect(regras, arquivo).toEqual(expect.arrayContaining([...seletores]));
		}
	});

	it('o placeholder do login em folha também usa a cor do celular', () => {
		const login = readFileSync(COMPONENTES + 'login/LocalLoginForm.svelte', 'utf8');
		const folha = login.slice(login.indexOf('folha: {'));
		expect(folha).toContain('placeholder:text-[color:var(--texto-suave-mobile)]');
	});

	it('a cor passa em 4,5:1 sobre o campo, a superfície mais escura do celular', () => {
		const mistura = /--texto-suave-mobile: color-mix\(in oklab, var\(--ds-color-neutral-500\) (\d+)%, var\(--ds-color-neutral-600\)\)/;
		expect(Number(APP_CSS.match(mistura)?.[1])).toBeLessThanOrEqual(30);
		// #61676e = a mistura a 30%, e #e4e7ea = --campo-mobile, medidos no Chrome.
		const contraste = (luminancia('#e4e7ea') + 0.05) / (luminancia('#61676e') + 0.05);
		expect(contraste).toBeGreaterThanOrEqual(4.5);
	});
});
