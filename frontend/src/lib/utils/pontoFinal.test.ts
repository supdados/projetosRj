import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { semPontoFinal, textosDoToast } from './pontoFinal';

describe('semPontoFinal', () => {
	it('tira só o ponto do fim da frase', () => {
		expect(semPontoFinal('Projeto reaberto: status Vigente.')).toBe('Projeto reaberto: status Vigente');
		expect(semPontoFinal('Etapa adicionada')).toBe('Etapa adicionada');
		expect(semPontoFinal('Falhou. Tente de novo.')).toBe('Falhou. Tente de novo');
	});

	it('reticências e outros sinais ficam', () => {
		expect(semPontoFinal('Concluindo...')).toBe('Concluindo...');
		expect(semPontoFinal('Pronto!')).toBe('Pronto!');
	});
});

describe('textosDoToast', () => {
	const vinculado = { message: 'Projeto vinculado.', description: 'Já está na lista.' };

	it('no celular, nem o título, nem a descrição, nem a frase lida terminam com ponto', () => {
		expect(textosDoToast(vinculado, true)).toEqual({
			message: 'Projeto vinculado',
			description: 'Já está na lista',
			completo: 'Projeto vinculado. Já está na lista'
		});
	});

	it('no computador os textos não mudam', () => {
		expect(textosDoToast(vinculado, false)).toEqual({
			...vinculado,
			completo: 'Projeto vinculado. Já está na lista.'
		});
	});

	it('o cartão do toast mostra estes textos, conforme a largura da tela', () => {
		const fonte = readFileSync(new URL('../components/FlashToasts.svelte', import.meta.url), 'utf8');
		expect(fonte).toContain('{@const textos = textosDoToast(item, $telaMobile)}');
		expect(fonte).not.toMatch(/>\{item\.(message|description)\}</);
	});
});
