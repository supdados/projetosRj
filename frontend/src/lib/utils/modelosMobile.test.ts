import { describe, expect, it } from 'vitest';
import type { TemplateRow } from '$lib/types/adminTemplates';
import {
	barrasDaSilhueta,
	corpoDoModelo,
	diasDigitados,
	erroDoModelo,
	etapaAnterior,
	fraseDeApagarConfere,
	juntarModelos,
	modeloMudou,
	moverEtapaDoModelo,
	numerosDoModelo,
	resumoDasEtapasDoModelo,
	semQuebraDeLinha,
	totalDeDiasDoModelo,
	type EtapaDoRascunho,
	type RascunhoDoModelo
} from './modelosMobile';

const etapa = (id: number, name = `Etapa ${id}`, duration_days = 1): EtapaDoRascunho => ({
	id,
	name,
	duration_days
});
const ids = (etapas: readonly EtapaDoRascunho[]): number[] => etapas.map((item) => item.id);

describe('salvar o modelo (comum ao desktop)', () => {
	it('exige nome e, depois, ao menos uma etapa com nome', () => {
		expect(erroDoModelo('  ', [])).toBe('O nome do modelo é obrigatório.');
		expect(erroDoModelo('Evento', [etapa(1, '  ')])).toBe('Informe pelo menos uma etapa.');
		expect(erroDoModelo('Evento', [etapa(1)])).toBeNull();
	});

	it('apara os textos, tira as etapas em branco, o id do cliente e a duração abaixo de 1', () => {
		const etapas = [etapa(1, ' Convite ', 0), etapa(2, ' '), etapa(3, 'Relatório', 5)];
		expect(corpoDoModelo(' Evento ', '  ', etapas)).toEqual({
			name: 'Evento',
			description: null,
			stages: [
				{ name: 'Convite', duration_days: 1 },
				{ name: 'Relatório', duration_days: 5 }
			]
		});
	});

	it('soma os dias e escreve o resumo no singular e no plural', () => {
		expect(totalDeDiasDoModelo([etapa(1, 'a', 3), etapa(2, 'b', 0)])).toBe(3);
		expect(resumoDasEtapasDoModelo([etapa(1)])).toBe('1 etapa · 1 dia no total');
		expect(resumoDasEtapasDoModelo([etapa(1, 'a', 3), etapa(2)])).toBe('2 etapas · 4 dias no total');
	});
});

describe('modeloMudou', () => {
	const original: RascunhoDoModelo = { nome: 'Evento', descricao: '', etapas: [etapa(1), etapa(2)] };

	it('ignora espaço nas pontas e etapa em branco', () => {
		const etapas = [...original.etapas, etapa(3, '')];
		expect(modeloMudou(original, { nome: 'Evento ', descricao: ' ', etapas })).toBe(false);
	});

	it('percebe nome, descrição, duração e ordem', () => {
		expect(modeloMudou(original, { ...original, nome: 'Eventos' })).toBe(true);
		expect(modeloMudou(original, { ...original, descricao: 'x' })).toBe(true);
		expect(modeloMudou(original, { ...original, etapas: [etapa(1, 'Etapa 1', 2), etapa(2)] })).toBe(true);
		expect(modeloMudou(original, { ...original, etapas: [etapa(2), etapa(1)] })).toBe(true);
	});
});

describe('mover etapa pela posição', () => {
	const etapas = [etapa(1), etapa(2), etapa(3), etapa(4)];

	it('leva ao início, ao meio e ao fim', () => {
		expect(ids(moverEtapaDoModelo(etapas, 3, null))).toEqual([3, 1, 2, 4]);
		expect(ids(moverEtapaDoModelo(etapas, 1, 3))).toEqual([2, 3, 1, 4]);
		expect(ids(moverEtapaDoModelo(etapas, 4, 1))).toEqual([1, 4, 2, 3]);
		expect(ids(moverEtapaDoModelo(etapas, 2, 4))).toEqual([1, 3, 4, 2]);
	});

	it('escolher a posição atual ou um id desconhecido não muda a ordem', () => {
		expect(ids(moverEtapaDoModelo(etapas, 3, etapaAnterior(etapas, 3)))).toEqual([1, 2, 3, 4]);
		expect(ids(moverEtapaDoModelo(etapas, 9, 1))).toEqual([1, 2, 3, 4]);
		expect(ids(moverEtapaDoModelo(etapas, 1, 9))).toEqual([1, 2, 3, 4]);
	});

	it('a primeira não tem anterior', () => {
		expect(etapaAnterior(etapas, 1)).toBeNull();
		expect(etapaAnterior(etapas, 3)).toBe(2);
	});
});

describe('campos, textos e silhueta', () => {
	it('lê só algarismos e tira a quebra de linha colada', () => {
		expect(diasDigitados('1a2')).toBe(12);
		expect(diasDigitados('')).toBe(0);
		expect(semQuebraDeLinha('Despacho \n da VPE')).toBe('Despacho da VPE');
	});

	it('libera o apagar só com a frase inteira', () => {
		expect(fraseDeApagarConfere(' Apagar Modelo ')).toBe(true);
		expect(fraseDeApagarConfere('apagar')).toBe(false);
	});

	it('escreve os números da linha', () => {
		expect(numerosDoModelo({ stage_count: 1, total_duration: 12, usage_count: 0 })).toBe(
			'1 etapa · 12 d · 0 projetos'
		);
	});

	it('desenha as barras pela maior duração, com um mínimo visível', () => {
		expect(barrasDaSilhueta([etapa(1, 'a', 100), etapa(2, 'b', 50), etapa(3, 'c', 1)])).toEqual([100, 50, 11]);
		expect(barrasDaSilhueta([])).toEqual([]);
	});

	it('junta páginas sem repetir modelo', () => {
		const linha = (id: number): TemplateRow => ({ id }) as TemplateRow;
		expect(juntarModelos([linha(1), linha(2)], [linha(2), linha(3)]).map((item) => item.id)).toEqual([1, 2, 3]);
	});
});
