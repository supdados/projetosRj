/**
 * Pessoas e áreas do projeto com um rótulo só para cada: o cérebro trata gente por nome, e no app há nomes
 * e siglas repetidos (ASSCOM existe em mais de um órgão).
 *
 * Exemplo: duas "Ana Souza" viram "Ana Souza - SUBDGD" e "Ana Souza - SUPIM".
 */
import type { AreaDoProjeto, PessoaDoProjeto } from './tipos';

export const OUTRAS_AREAS = 'Outras áreas';

interface Rotulavel {
	id: number | null;
	nome: string;
	/** O que distingue dois com o mesmo nome, do melhor ao pior. */
	sobrenomes: string[];
}

function rotular(itens: readonly Rotulavel[]): Map<number | null, string> {
	const quantos = new Map<string, number>();
	const chave = (nome: string): string => nome.toLocaleLowerCase('pt-BR');
	itens.forEach(({ nome }) => quantos.set(chave(nome), (quantos.get(chave(nome)) ?? 0) + 1));
	const usados = new Set<string>();
	const rotulos = new Map<number | null, string>();
	for (const { id, nome, sobrenomes } of itens) {
		const repetido = (quantos.get(chave(nome)) ?? 0) > 1;
		const opcoes = [...(repetido ? [] : [nome]), ...sobrenomes.filter(Boolean).map((s) => `${nome} - ${limpo(s)}`)];
		const rotulo = opcoes.find((r) => !usados.has(chave(r))) ?? `${nome} - ${id}`;
		usados.add(chave(rotulo));
		rotulos.set(id, rotulo);
	}
	return rotulos;
}

export class Gente {
	#pessoas: Map<number | null, string>;
	#areas: Map<number | null, string>;
	/** Quem está numa tarefa ou etapa mas já não pode ser escolhido: aparece, sem entrar nas listas. */
	#deAntes = { pessoas: new Map<string, number>(), areas: new Map<string, number>() };

	constructor(pessoas: readonly PessoaDoProjeto[], areas: readonly AreaDoProjeto[]) {
		const siglas = new Map(areas.map((a) => [a.id, a.sigla]));
		this.#pessoas = rotular(
			pessoas.map((p) => ({ id: p.id, nome: limpo(p.name), sobrenomes: [p.subtitle] }))
		);
		this.#areas = rotular(
			areas.map((a) => ({
				id: a.id,
				nome: limpo(a.sigla),
				sobrenomes: [siglas.get(a.pai_id) ?? '', a.nome]
			}))
		);
	}

	get pessoas(): string[] {
		return [...this.#pessoas.values()];
	}
	get areas(): string[] {
		return [...this.#areas.values()];
	}

	pessoa(id: number, nome: string): string {
		const rotulo = this.#pessoas.get(id);
		if (rotulo) return rotulo;
		this.#deAntes.pessoas.set(limpo(nome), id);
		return limpo(nome);
	}

	area(id: number | null, sigla: string): string {
		if (id === null) return OUTRAS_AREAS;
		const rotulo = this.#areas.get(id);
		if (rotulo) return rotulo;
		this.#deAntes.areas.set(limpo(sigla), id);
		return limpo(sigla);
	}

	/** `undefined`: nome solto de um cadastro antigo, sem pessoa por trás. */
	idDaPessoa(rotulo: string): number | undefined {
		return idDe(this.#pessoas, rotulo) ?? this.#deAntes.pessoas.get(rotulo);
	}
	/** `null` é "Outras áreas"; `undefined`, não existe. */
	idDaArea(rotulo: string): number | null | undefined {
		if (rotulo === OUTRAS_AREAS) return null;
		return idDe(this.#areas, rotulo) ?? this.#deAntes.areas.get(rotulo);
	}
	podeAtribuir(rotulo: string): boolean {
		return idDe(this.#pessoas, rotulo) !== undefined;
	}
}

/** O cérebro monta expressões regulares com os nomes: parêntese solto as quebraria. */
const limpo = (nome: string): string => nome.replace(/[()[\]{}*+?^$|\\]/g, ' ').trim().replace(/\s+/g, ' ');

function idDe(rotulos: Map<number | null, string>, rotulo: string): number | undefined {
	for (const [id, r] of rotulos) if (r === rotulo && id !== null) return id;
	return undefined;
}
