/**
 * Estado da cascata Objetivo → Resultado esperado → Indicadores (até 4) da
 * seção "Objetivos e indicadores da Estratégia Estadual de Governo Digital"
 * no celular (`NovoProjetoMobile`), com as mesmas regras do modal do desktop:
 *
 * - trocar o objetivo zera resultado e indicadores; trocar o resultado zera
 *   os indicadores;
 * - cache quente (`espiar*`) preenche na hora, sem "Carregando";
 * - tokens de geração: só a resposta da ÚLTIMA escolha vale (A → B → A não
 *   deixa a resposta velha vencer);
 * - erro ≠ vazio (a mensagem na tela muda).
 *
 * As fontes são injetadas (no app, `api/eegdCatalogCache`), para testar sem
 * rede. O estado vem de fora: no componente é um `$state(...)` (proxy reativo
 * do Svelte, então cada atribuição aqui redesenha a tela); no teste, um objeto
 * comum.
 *
 * Exemplo:
 *   let estado = $state(estadoInicialDaCascata());
 *   const cascata = new CascataEegd(fontesDoCatalogo, estado);
 *   await cascata.escolherObjetivo('5');
 *   await cascata.escolherResultado('8');
 *   cascata.alternarIndicador(13); // true
 */

import type { IndicadorCatalogo, ResultadoCatalogo } from '$lib/api/projects';
import { MAX_INDICADORES } from '$lib/utils/cadastroProjeto';

export interface FontesDaCascata {
	espiarResultados: (objetivoId: string) => ResultadoCatalogo[] | null;
	carregarResultados: (objetivoId: string) => Promise<ResultadoCatalogo[]>;
	espiarIndicadores: (resultadoId: string) => IndicadorCatalogo[] | null;
	carregarIndicadores: (resultadoId: string) => Promise<IndicadorCatalogo[]>;
}

export interface EstadoDaCascata {
	objetivoId: string;
	resultados: ResultadoCatalogo[];
	resultadoId: string;
	carregandoResultados: boolean;
	erroResultados: boolean;
	indicadores: IndicadorCatalogo[];
	carregandoIndicadores: boolean;
	erroIndicadores: boolean;
	indicadoresMarcados: number[];
}

export function estadoInicialDaCascata(): EstadoDaCascata {
	return {
		objetivoId: '',
		resultados: [],
		resultadoId: '',
		carregandoResultados: false,
		erroResultados: false,
		indicadores: [],
		carregandoIndicadores: false,
		erroIndicadores: false,
		indicadoresMarcados: []
	};
}

export class CascataEegd {
	readonly estado: EstadoDaCascata;
	#fontes: FontesDaCascata;
	#geracaoResultados = 0;
	#geracaoIndicadores = 0;

	constructor(fontes: FontesDaCascata, estado: EstadoDaCascata) {
		this.#fontes = fontes;
		this.estado = estado;
	}

	/** Zera tudo e invalida respostas em voo (nova abertura do cadastro). */
	limpar(): void {
		this.#geracaoResultados++;
		this.#geracaoIndicadores++;
		this.estado.objetivoId = '';
		this.#zerarResultados();
		this.#zerarIndicadores();
	}

	/** Escolhe (ou limpa, com '') o objetivo e carrega os resultados dele. */
	async escolherObjetivo(id: string): Promise<void> {
		const geracao = ++this.#geracaoResultados;
		this.#geracaoIndicadores++;
		this.estado.objetivoId = id;
		this.#zerarResultados();
		this.#zerarIndicadores();
		if (!id) return;
		const cacheado = this.#fontes.espiarResultados(id);
		if (cacheado) {
			this.estado.resultados = cacheado;
			return;
		}
		this.estado.carregandoResultados = true;
		try {
			const lista = await this.#fontes.carregarResultados(id);
			if (geracao === this.#geracaoResultados) this.estado.resultados = lista;
		} catch {
			if (geracao === this.#geracaoResultados) this.estado.erroResultados = true;
		} finally {
			if (geracao === this.#geracaoResultados) this.estado.carregandoResultados = false;
		}
	}

	/** Escolhe (ou limpa, com '') o resultado esperado e carrega os indicadores. */
	async escolherResultado(id: string): Promise<void> {
		const geracao = ++this.#geracaoIndicadores;
		this.estado.resultadoId = id;
		this.#zerarIndicadores();
		if (!id) return;
		const cacheado = this.#fontes.espiarIndicadores(id);
		if (cacheado) {
			this.estado.indicadores = cacheado;
			return;
		}
		this.estado.carregandoIndicadores = true;
		try {
			const lista = await this.#fontes.carregarIndicadores(id);
			if (geracao === this.#geracaoIndicadores) this.estado.indicadores = lista;
		} catch {
			if (geracao === this.#geracaoIndicadores) this.estado.erroIndicadores = true;
		} finally {
			if (geracao === this.#geracaoIndicadores) this.estado.carregandoIndicadores = false;
		}
	}

	/**
	 * Volta à seleção gravada de um projeto que já existe ("Editar projeto" no
	 * celular): objetivo e resultado com as listas carregadas e os indicadores
	 * marcados. Sem objetivo, zera tudo.
	 *
	 * Exemplo: `await cascata.restaurar('5', '8', [13, 14])`
	 */
	async restaurar(objetivoId: string, resultadoId: string, marcados: readonly number[]): Promise<void> {
		const pedidos = [this.escolherObjetivo(objetivoId)];
		const comResultado = objetivoId !== '' && resultadoId !== '';
		if (comResultado) pedidos.push(this.escolherResultado(resultadoId));
		// Depois das escolhas: elas zeram os marcados antes de carregar as listas.
		this.estado.indicadoresMarcados = comResultado ? [...marcados] : [];
		await Promise.all(pedidos);
	}

	/**
	 * Marca/desmarca um indicador. Devolve `false` (sem marcar) quando já há
	 * `MAX_INDICADORES` marcados — a tela avisa o limite.
	 */
	alternarIndicador(id: number): boolean {
		if (this.estado.indicadoresMarcados.includes(id)) {
			this.estado.indicadoresMarcados = this.estado.indicadoresMarcados.filter((marcado) => marcado !== id);
			return true;
		}
		if (this.estado.indicadoresMarcados.length >= MAX_INDICADORES) return false;
		this.estado.indicadoresMarcados = [...this.estado.indicadoresMarcados, id];
		return true;
	}

	#zerarResultados(): void {
		this.estado.resultados = [];
		this.estado.resultadoId = '';
		this.estado.carregandoResultados = false;
		this.estado.erroResultados = false;
	}

	#zerarIndicadores(): void {
		this.estado.indicadores = [];
		this.estado.indicadoresMarcados = [];
		this.estado.carregandoIndicadores = false;
		this.estado.erroIndicadores = false;
	}
}
