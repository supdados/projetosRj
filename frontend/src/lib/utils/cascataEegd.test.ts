import { describe, expect, it } from 'vitest';
import { CascataEegd, estadoInicialDaCascata, type FontesDaCascata } from './cascataEegd';
import type { IndicadorCatalogo, ResultadoCatalogo } from '$lib/api/projects';

/** Fonte falsa: respostas por id, cache opcional e pedidos pendurados à mão. */
class FonteFalsaDoCatalogo implements FontesDaCascata {
	cacheDeResultados = new Map<string, ResultadoCatalogo[]>();
	pendentes = new Map<string, (lista: ResultadoCatalogo[]) => void>();
	falharIndicadores = false;

	espiarResultados = (id: string): ResultadoCatalogo[] | null => this.cacheDeResultados.get(id) ?? null;

	carregarResultados = (id: string): Promise<ResultadoCatalogo[]> =>
		new Promise((resolver) => this.pendentes.set(id, resolver));

	espiarIndicadores = (): IndicadorCatalogo[] | null => null;

	carregarIndicadores = async (id: string): Promise<IndicadorCatalogo[]> => {
		if (this.falharIndicadores) throw new Error(`falha no resultado ${id}`);
		return [1, 2, 3, 4, 5].map((n) => ({ id: n, descricao: `Indicador ${n}` }));
	};
}

const resultado = (id: number): ResultadoCatalogo => ({ id, descricao: `Resultado ${id}` });

describe('CascataEegd', () => {
	it('usa o cache quente sem mostrar carregando', async () => {
		const fonte = new FonteFalsaDoCatalogo();
		fonte.cacheDeResultados.set('5', [resultado(8)]);
		const cascata = new CascataEegd(fonte, estadoInicialDaCascata());
		await cascata.escolherObjetivo('5');
		expect(cascata.estado.resultados).toEqual([resultado(8)]);
		expect(cascata.estado.carregandoResultados).toBe(false);
	});

	it('só a resposta da última escolha vale (A → B → A)', async () => {
		const fonte = new FonteFalsaDoCatalogo();
		const cascata = new CascataEegd(fonte, estadoInicialDaCascata());
		const primeiraA = cascata.escolherObjetivo('A');
		const resolverPrimeiraA = fonte.pendentes.get('A')!;
		void cascata.escolherObjetivo('B');
		const segundaA = cascata.escolherObjetivo('A');
		fonte.pendentes.get('A')!([resultado(2)]);
		await segundaA;
		resolverPrimeiraA([resultado(1)]);
		await primeiraA;
		expect(cascata.estado.resultados).toEqual([resultado(2)]);
		expect(cascata.estado.carregandoResultados).toBe(false);
	});

	it('trocar o objetivo zera resultado e indicadores', async () => {
		const fonte = new FonteFalsaDoCatalogo();
		fonte.cacheDeResultados.set('1', [resultado(8)]);
		const cascata = new CascataEegd(fonte, estadoInicialDaCascata());
		await cascata.escolherObjetivo('1');
		await cascata.escolherResultado('8');
		cascata.alternarIndicador(1);
		fonte.cacheDeResultados.set('2', [resultado(9)]);
		await cascata.escolherObjetivo('2');
		expect(cascata.estado.resultadoId).toBe('');
		expect(cascata.estado.indicadores).toEqual([]);
		expect(cascata.estado.indicadoresMarcados).toEqual([]);
	});

	it('marca até 4 indicadores e recusa o 5º', async () => {
		const cascata = new CascataEegd(new FonteFalsaDoCatalogo(), estadoInicialDaCascata());
		await cascata.escolherResultado('8');
		expect([1, 2, 3, 4].map((id) => cascata.alternarIndicador(id))).toEqual([true, true, true, true]);
		expect(cascata.alternarIndicador(5)).toBe(false);
		expect(cascata.estado.indicadoresMarcados).toEqual([1, 2, 3, 4]);
		expect(cascata.alternarIndicador(2)).toBe(true);
		expect(cascata.estado.indicadoresMarcados).toEqual([1, 3, 4]);
	});

	it('erro ao carregar indicadores fica marcado como erro, não como vazio', async () => {
		const fonte = new FonteFalsaDoCatalogo();
		fonte.falharIndicadores = true;
		const cascata = new CascataEegd(fonte, estadoInicialDaCascata());
		await cascata.escolherResultado('8');
		expect(cascata.estado.erroIndicadores).toBe(true);
		expect(cascata.estado.carregandoIndicadores).toBe(false);
	});

	it('restaurar volta à seleção gravada com as listas carregadas e os marcados', async () => {
		const fonte = new FonteFalsaDoCatalogo();
		fonte.cacheDeResultados.set('5', [resultado(8)]);
		const cascata = new CascataEegd(fonte, estadoInicialDaCascata());
		await cascata.restaurar('5', '8', [2, 3]);
		expect(cascata.estado.objetivoId).toBe('5');
		expect(cascata.estado.resultados).toEqual([resultado(8)]);
		expect(cascata.estado.resultadoId).toBe('8');
		expect(cascata.estado.indicadores.map((i) => i.id)).toEqual([1, 2, 3, 4, 5]);
		expect(cascata.estado.indicadoresMarcados).toEqual([2, 3]);
	});

	it('restaurar sem objetivo zera tudo (nem marcados soltos)', async () => {
		const cascata = new CascataEegd(new FonteFalsaDoCatalogo(), estadoInicialDaCascata());
		await cascata.restaurar('', '8', [1]);
		expect(cascata.estado.objetivoId).toBe('');
		expect(cascata.estado.resultadoId).toBe('');
		expect(cascata.estado.indicadoresMarcados).toEqual([]);
	});

	it('limpar invalida o que está em voo', async () => {
		const fonte = new FonteFalsaDoCatalogo();
		const cascata = new CascataEegd(fonte, estadoInicialDaCascata());
		const pedido = cascata.escolherObjetivo('A');
		cascata.limpar();
		fonte.pendentes.get('A')!([resultado(1)]);
		await pedido;
		expect(cascata.estado.objetivoId).toBe('');
		expect(cascata.estado.resultados).toEqual([]);
	});
});
