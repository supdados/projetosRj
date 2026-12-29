import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	alcanceDaNovidade,
	avisoDeMostradaDeNovo,
	contagemDeNovidades,
	mensagemDeMostrarDeNovo,
	percentualDeVistas
} from './novidadesAdmin';

describe('alcance', () => {
	it('escreve vistas, total e concluídas', () => {
		expect(alcanceDaNovidade({ vistas: 1, concluidas: 1 }, 68)).toBe(
			'1 de 68 pessoas viram · 1 até o fim'
		);
		expect(alcanceDaNovidade({ vistas: 1, concluidas: 0 }, 1)).toBe('1 de 1 pessoa viu · 0 até o fim');
	});

	it('limita a barra a 100 e não divide por zero', () => {
		expect(percentualDeVistas({ vistas: 34 }, 68)).toBe(50);
		expect(percentualDeVistas({ vistas: 70 }, 68)).toBe(100);
		expect(percentualDeVistas({ vistas: 3 }, 0)).toBe(0);
	});
});

describe('plurais', () => {
	it('novidades', () => {
		expect(contagemDeNovidades(1)).toBe('1 novidade');
		expect(contagemDeNovidades(0)).toBe('0 novidades');
	});

	it('pergunta e aviso de "Mostrar de novo"', () => {
		expect(mensagemDeMostrarDeNovo(1)).toContain('para 1 pessoa que já viu');
		expect(mensagemDeMostrarDeNovo(2)).toContain('para as 2 pessoas que já viram');
		expect(avisoDeMostradaDeNovo('Coleções', 1)).toBe(
			'"Coleções" vai aparecer de novo para 1 pessoa.'
		);
		expect(avisoDeMostradaDeNovo('Coleções', 2)).toContain('2 pessoas.');
	});
});

/** Sem DOM nos testes: a página não pode voltar a escrever o plural por conta própria. */
it('o desktop usa as mesmas frases ao mostrar de novo', () => {
	const pagina = readFileSync(
		new URL('../../routes/(app)/admin/novidades/+page.svelte', import.meta.url),
		'utf8'
	);
	expect(pagina).toContain('description: mensagemDeMostrarDeNovo(item.vistas)');
	expect(pagina).toContain('avisarSucesso(avisoDeMostradaDeNovo(item.titulo, removidas))');
});
