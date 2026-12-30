/** O que a junção com as falas novas pede às portas, e os limites para listas de centenas de nomes. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocObservacao } from '$lib/observacao/tipos';

vi.hoisted(() => {
	const alvo = Object.assign(new EventTarget(), { setTimeout, clearTimeout, setInterval, clearInterval });
	vi.stubGlobal('window', alvo);
	vi.stubGlobal('CSS', { escape: String });
	vi.stubGlobal('document', { documentElement: { dataset: {} }, body: { dataset: {} }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener: () => undefined });
});

/* O lugar do ponteiro precisa da seta desenhada; aqui não há ninguém apontando. */
vi.mock('./nucleo/lugar.js', () => ({ ponteiro: () => null, clicavel: () => null, mexeuAgora: () => false }));
vi.mock('./portas/documentos', async (original) => ({ ...(await original<object>()), docAberto: () => null }));

import { atual } from './portas/loja';
import { acrescentar, trocarTrecho } from './portas/observacao';
import { documentoFalso, etapaFalsa, PonteFalsa } from './ponte/ponteFalsa';
import { lerClique } from './nucleo/clicar.js';
import { soRola } from './nucleo/hora.js';
import { esperadas } from './nucleo/nomes.js';
import { pelaOpcao } from './nucleo/opcao-dita.js';
import { ouviCerto } from './nucleo/ouvi-certo.js';
import { quemImporta } from './nucleo/quem-importa.js';
import { trazDado } from './nucleo/recem.js';
import { ler } from './nucleo/respostas.js';
import { paraBlocos, paraTexto } from './nucleo/texto.js';

const blocos = (t: string): NonNullable<DocObservacao['content']> => paraBlocos(t, { vazias: true }) as never;
const texto = (): string => paraTexto(atual().observacao);
let p: PonteFalsa;
beforeEach(() => {
	p = new PonteFalsa().ligar();
	acrescentar(blocos('Levar a ata\nOutra linha\nLevar a ata'));
});
afterEach(() => p.sair());

describe('ditar na observação', () => {
	it('linha em branco dita fica no texto, uma por vez', () => {
		acrescentar([{ type: 'paragraph' }, ...blocos('Fim\n\n\nMesmo')]);
		expect(texto()).toMatch(/Levar a ata\n\nFim\n\nMesmo$/);
	});
	it('"nova linha" é preenchida, sem sobrar branco', () => {
		acrescentar([{ type: 'paragraph' }]);
		acrescentar(blocos('Comprar café'), { naVazia: true });
		expect(texto()).toMatch(/Levar a ata\nComprar café$/);
	});
	it('o conserto vale no que se acabou de ditar, e não no igual lá de cima', () => {
		expect(trocarTrecho('Levar a ata', blocos('Levar o termo'), true)).toBe(true);
		expect(texto()).toMatch(/Levar a ata\nOutra linha\nLevar o termo$/);
	});
});

describe('centenas de nomes', () => {
	const todos = [...Array.from({ length: 300 }, (_, i) => `Pessoa ${i}`), 'Zilda Ramos', 'Bruno Lima'];
	it('à IA vão quem está no projeto e quem foi dito, até o teto', () => {
		p.mudarEtapa(etapaFalsa(11).id, {});
		const { nomes, faltam } = quemImporta(todos, 'passa pra Zilda', 40) as { nomes: string[]; faltam: number };
		expect(nomes).toHaveLength(40);
		expect(nomes).toContain('Zilda Ramos');
		expect(faltam).toBe(262);
	});
	it('a voz espera os itens do projeto antes dos nomes', () => {
		const palavras = (esperadas({ gente: todos, itens: ['Homologação', 'Preparar o roteiro'] } as never) as [string, number][]).map(([t]) => t);
		expect(palavras).toHaveLength(200);
		expect(palavras).toEqual(expect.arrayContaining(['Homologação', 'Preparar o roteiro', 'adia']));
	});
});

describe('opção dita com o menu aberto', () => {
	it('vira a ação do campo, para o Desfazer alcançar', () => {
		expect(pelaOpcao({ campo: 'prioridade', dono: 't3' }, 'Alta')).toEqual({ nome: 'tarefa_atualizar', args: { tarefa: 't3', prioridade: 'Alta' } });
		expect(pelaOpcao({ campo: 'responsaveis', dono: 't3' }, 'Bruno Lima')?.args).toMatchObject({ responsaveis: ['Bruno Lima'], responsaveis_modo: 'acrescentar' });
		expect(pelaOpcao({ campo: 'prioridade', dono: null }, 'Média')).toEqual({ nome: 'projeto_atualizar', args: { prioridade: 'Média' } });
	});
	it('o que a ação não conhece fica com o clique', () => {
		expect(pelaOpcao({ campo: 'prioridade', dono: 't3' }, 'Sem prioridade')).toBeNull();
		expect(pelaOpcao({ campo: 'objetivo', dono: null }, 'Qualquer')).toBeNull();
		expect(pelaOpcao(null, 'Alta')).toBeNull();
	});
});

describe('segunda rodada: documentos, rolar e respostas diretas', () => {
	const alvo = (fala: string): unknown => (lerClique(fala) as { args?: { documento?: string; entre?: string[] } } | null)?.args;
	const documento = (id: number, nome: string): ReturnType<typeof documentoFalso> => ({ ...documentoFalso(id), nome });
	beforeEach(() => {
		p.dados = { ...p.dados, documentos: [documento(7, 'Imagem 30-12-2026 às 11.39.png'), documento(8, 'certidao.pdf')] };
		p.fila.remontar();
	});

	it('abre documento pelo nome, pelo tipo e com rodeio', () => {
		expect(alvo('clica ali na imagem para eu ver qual que é')).toEqual({ documento: 'd7' });
		expect(alvo('abre a certidão')).toEqual({ documento: 'd8' });
		expect(alvo('deixa eu ver o pdf')).toEqual({ documento: 'd8' });
	});
	it('dois que servem viram pergunta', () => {
		p.dados = { ...p.dados, documentos: [documento(7, 'foto.png'), documento(9, 'planta.png')] };
		p.fila.remontar();
		expect(alvo('abre a imagem')).toEqual({ documento: '', entre: ['d7', 'd9'] });
	});
	it('outro verbo, plural e conversa não abrem', () => {
		for (const fala of ['apaga a certidão', 'baixa o pdf', 'abre os documentos', 'a certidão ficou pronta ontem', 'essa imagem ficou bonita', 'abre a observação', 'qual é o pdf?']) {
			expect(lerClique(fala), fala).toBeNull();
		}
	});
	it('acerta o que o reconhecedor troca ao subir, e só ao subir', () => {
		expect(ouviCerto('sobe vai lá fazendo cima')).toBe('sobe vai lá pra cima');
		expect(ouviCerto('não, muito lá Francês')).toBe('não, muito lá pra cima');
		expect(ouviCerto('o professor é francês')).toBe('o professor é francês');
	});
	it('fala inteira de rolar; "não desce" não é', () => {
		expect(['sobe muito', 'lá em cima', 'não, muito, lá pra cima', 'desce tudo'].map((f) => soRola(f))).toEqual([true, true, true, true]);
		expect(['não desce', 'desce a etapa'].map((f) => soRola(f))).toEqual([false, false]);
	});
	it('lê as datas com ordinal e vários dados numa fala', () => {
		expect(ler('1o de janeiro até 1o de fevereiro')).toMatchObject({ inicio: expect.stringMatching(/-01-01$/), fim: expect.stringMatching(/-02-01$/), sobra: [] });
		expect(trazDado('na verdade o tipo é dúvida', { foco: ['t1'] })).toBe(true);
		expect(trazDado('a prioridade é de quem vem da direita', { foco: ['t1'] })).toBe(false);
	});
});
