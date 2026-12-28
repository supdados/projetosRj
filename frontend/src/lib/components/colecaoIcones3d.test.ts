/**
 * Quem desenha o ícone da coleção em 3D e quem fica no traço plano (resposta 101,
 * 28/12/2026). Pelo texto dos arquivos: o Vitest daqui não compila Svelte.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const lerFonte = (caminho: string): string => readFileSync(new URL(caminho, import.meta.url), 'utf8');
/** Trechos `<Nome … />` do arquivo. */
const usosDe = (fonte: string, nome: string): string[] => fonte.match(new RegExp(`<${nome}\\s[\\s\\S]*?/>`, 'g')) ?? [];

const PAGINA = '../../routes/(app)/colecoes/[id]/+page.svelte';

describe('ícones das coleções no computador', () => {
	it.each([
		'./ColecaoAparencia.svelte',
		'./ColecaoCapaEditavel.svelte',
		'./ColecaoCardFantasma.svelte',
		'./ColecaoAdicionarProjetosModal.svelte',
		PAGINA
	])('%s só usa o ícone 3D', (caminho) => {
		const fonte = lerFonte(caminho);
		expect(usosDe(fonte, 'ColecaoIcone3d').length).toBeGreaterThan(0);
		expect(usosDe(fonte, 'ColecaoIconeSvg')).toEqual([]);
	});

	it.each(['./ColecaoAparencia.svelte', PAGINA])('a escolha em %s oferece os 25', (caminho) => {
		expect(lerFonte(caminho)).toContain('{#each COLECAO_ICONE_3D_OPTIONS as opcao');
	});

	it.each(['./ColecaoCapa.svelte', './ColecaoIconTile.svelte'])('%s: 3D no computador, plano no celular', (caminho) => {
		const ramos = [...lerFonte(caminho).matchAll(/\{#if \$telaMobile\}([\s\S]*?)\{:else\}([\s\S]*?)\{\/if\}/g)];
		expect(ramos.length).toBeGreaterThan(0);
		for (const [, celular, computador] of ramos) {
			expect(usosDe(celular, 'ColecaoIconeSvg')).toHaveLength(1);
			expect(usosDe(computador, 'ColecaoIcone3d')).toHaveLength(1);
		}
	});

	it('toda marca-d’água (acima de 64 px) reaproveita a imagem pequena', () => {
		const arquivos = ['./ColecaoCapa.svelte', './ColecaoCapaEditavel.svelte', './ColecaoCardFantasma.svelte'];
		for (const caminho of [...arquivos, './ColecaoAdicionarProjetosModal.svelte', PAGINA]) {
			const apagadas = usosDe(lerFonte(caminho), 'ColecaoIcone3d').filter((uso) => uso.includes('opacity-['));
			expect(apagadas, caminho).toHaveLength(1);
			expect(apagadas[0], caminho).toContain('marcaDagua');
		}
	});

	it('o símbolo de área e a estrela do atalho Favoritos continuam planos', () => {
		for (const caminho of ['./ColecaoAreasPill.svelte', './ColecaoQuemEnxerga.svelte']) {
			expect(lerFonte(caminho)).toContain('<ColecaoIconeSvg icone="orgao"');
		}
		expect(lerFonte('./inicio/InicioAtalhos.svelte')).toContain('<ColecaoIconeSvg icone="estrela"');
	});
});
