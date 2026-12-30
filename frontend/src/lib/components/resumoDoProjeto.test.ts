import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const tela = readFileSync(
	fileURLToPath(new URL('./ProjectHeader.svelte', import.meta.url)),
	'utf8'
);
const regra = (seletor: string): string =>
	tela.match(new RegExp(`\\n\\t${seletor.replaceAll('.', '\\.')} {([^}]*)}`))?.[1] ?? '';

/**
 * No Safari, a transição direta de `opacity` ou `transform` do card-resumo ficava presa no primeiro
 * quadro e ele surgia de uma vez, uns 240 ms depois. O movimento só se mede na tela; aqui fica
 * guardada a regra.
 */
describe('entrada do card-resumo do projeto', () => {
	it('anda por números registrados, não por opacity e transform', () => {
		const transicao = regra('.project-compact-header').match(/transition:([^;]*);/)?.[1];
		expect(transicao).toMatch(/--resumo-opacidade .*,\s*--resumo-chegada /);
		expect(transicao).not.toMatch(/(^|[\s,])(opacity|transform|all)\s/);
	});

	it.each(['--resumo-opacidade', '--resumo-chegada'])('%s é um número que vai de 0 a 1', (nome) => {
		const registro = tela.match(new RegExp(`@property ${nome} {([^}]*)}`))?.[1];
		expect(registro).toMatch(/syntax: '<number>';/);
		expect(registro).toMatch(/initial-value: 0;/);
		expect(regra('.project-compact-header.is-visible')).toContain(`${nome}: 1;`);
	});
});
