import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as R from '../portas/regras';
import { atual, tab } from '../portas/loja';
import { planoDeDatas } from './diasUteis';
import { etapaFalsa, PonteFalsa } from './ponteFalsa';
import { juntarTexto } from './texto';
import type { DocObservacao } from '$lib/observacao/tipos';

let p: PonteFalsa;
beforeEach(() => {
	p = new PonteFalsa([etapaFalsa(11), etapaFalsa(12, { is_google_meeting: true }), etapaFalsa(13)]).ligar();
});
afterEach(() => p.sair());

describe('regras do app', () => {
	it.each<[string, () => unknown]>([
		['Você não tem permissão para editar', () => { p.dados.permissions.can_edit = false; R.mudarProjeto({ titulo: 'X' }); }],
		['Etapa só tem área responsável', () => R.mudarEtapa('e11', { responsaveis: ['Bruno Lima'] })],
		['ao menos uma área', () => R.mudarEtapa('e11', { responsaveis: [] })],
		['Tarefa só tem pessoa responsável', () => R.novaTarefa('e11', { titulo: 'X', responsaveis: ['SUPIM'] })],
		['Reunião do Google', () => R.mudarEtapa('e12', { nome: 'X' })],
		['Reunião do Google', () => R.excluirEtapa('e12')],
		['Todas as etapas devem estar', () => R.mudarProjeto({ status: 'Finalizado' })],
		['mover o projeto para este órgão', () => R.mudarProjeto({ area: 'ASSCOM - SUPIM' })],
		['criar projeto', () => R.novoProjeto({ titulo: 'X' })]
	])('recusa: %s', (motivo, f) => {
		expect(f).toThrow(motivo);
	});
	it('conclusão pede datas, área e tarefas prontas, com o texto do app', () => {
		p.mudarEtapa(11, { data_fim: null });
		p.fila.remontar();
		expect(() => R.statusEtapa('e11', 'Concluída')).toThrow('Defina as datas de início e de término');
	});
	it('etapa sem área dita nasce com a do projeto', () => {
		const id = R.novaEtapa({ nome: 'X' });
		expect(tab.etapas[id].responsaveis).toEqual(['SUBDGD']);
	});
	it('a reunião não sai do lugar quando as outras andam', () => {
		R.moverEtapa('e13', 0);
		expect(atual().etapas).toEqual(['e13', 'e12', 'e11']);
	});
	it('o fim anda os mesmos dias úteis, como no servidor', () => {
		expect(R.datasNovas({ inicio: '2027-01-04', fim: '2027-01-08' }, { inicio: '2027-01-07' })).toEqual({ inicio: '2027-01-07', fim: '2027-01-13' });
		expect(R.datasNovas({ inicio: '2027-01-04', fim: '2027-01-08' }, { inicio: '2027-01-09' })).toEqual({ inicio: '2027-01-11', fim: '2027-01-15' });
	});
	it('endereço guarda o protocolo, como no servidor', () => {
		expect(R.endereco('git.example.com/x')).toBe('https://git.example.com/x');
		expect(R.endereco('http://a.example.com')).toBe('http://a.example.com');
		expect(() => R.endereco('javascript:alert(1)')).toThrow();
	});
});

describe('plano de datas', () => {
	const de = { inicio: '2027-01-04', fim: '2027-01-08' };
	it('não passa por um intervalo ao contrário', () => {
		expect(planoDeDatas({ inicio: null, fim: '2027-01-08' }, { inicio: '2027-02-01', fim: '2027-02-05' })).toEqual([
			{ campo: 'data_fim', valor: '2027-02-05' },
			{ campo: 'data_inicio', valor: '2027-02-01' }
		]);
	});
	it('nada muda, nenhuma chamada; fim de semana não tem plano', () => {
		expect(planoDeDatas(de, de)).toEqual([]);
		expect(planoDeDatas(de, { ...de, inicio: '2027-01-03' })).toBeNull();
	});
});

describe('texto da observação', () => {
	const doc = (...linhas: string[]): DocObservacao => ({
		type: 'doc',
		content: linhas.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] }))
	});
	it('acrescenta no fim do que a pessoa digitou depois', () => {
		expect(juntarTexto(doc('a', 'dela'), doc('a'), doc('a', 'dele'))).toEqual(doc('a', 'dela', 'dele'));
	});
	it('não reescreve um texto que mudou', () => {
		expect(() => juntarTexto(doc('dela'), doc('a'), doc('b'))).toThrow('mudou enquanto');
	});
});
