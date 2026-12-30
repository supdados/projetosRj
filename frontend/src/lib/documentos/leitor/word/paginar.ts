/**
 * O Word não grava onde as páginas quebram, a não ser que alguém o tenha salvado no próprio Word.
 * Aqui a folha comprida é dividida na altura do papel, entre parágrafos e entre linhas de tabela.
 *
 * Mede tudo numa leitura só e depois move: medir a cada bloco faria o navegador refazer a página
 * inteira a cada passo.
 */

/** Um parágrafo, ou linhas de tabela que não se separam, e onde está, em px, na folha comprida. */
interface Bloco {
	nos: HTMLElement[];
	topo: number;
	base: number;
	/** De qual tabela são as linhas. */
	tabela?: HTMLElement;
}

const medir = (nos: Element[], tabela?: HTMLElement): Bloco => ({
	nos: nos as HTMLElement[],
	topo: nos[0].getBoundingClientRect().top,
	base: nos[nos.length - 1].getBoundingClientRect().bottom,
	tabela
});

const ehTitulo = ({ nos, tabela }: Bloco): boolean =>
	!tabela && /heading|t[ií]tulo/i.test(nos[0].className);

/**
 * Índices em que começa página nova. `alturas` são [topo, base] de cada bloco, na ordem.
 *
 * Exemplo: `quebras([[0, 60], [60, 120], [120, 180]], 130)` → `[2]`
 */
export function quebras(
	alturas: readonly (readonly [number, number])[],
	util: number,
	comOProximo: (indice: number) => boolean = () => false
): number[] {
	const saida: number[] = [];
	let primeiro = 0;
	alturas.forEach(([, base], i) => {
		if (i === primeiro || base - alturas[primeiro][0] <= util) return;
		let corte = i;
		// Título não fica sozinho no pé da página.
		while (corte - 1 > primeiro && comOProximo(corte - 1)) corte--;
		saida.push(corte);
		primeiro = corte;
	});
	return saida;
}

/**
 * Tamanho de cada grupo de linhas que fica junto: célula mesclada na vertical prende as linhas que
 * ela cobre. `mescladas[i]` é quantas linhas a maior célula da linha `i` ocupa.
 *
 * Exemplo: `gruposDeLinhas([1, 3, 1, 1, 1])` → `[1, 3, 1]`
 */
export function gruposDeLinhas(mescladas: readonly number[]): number[] {
	const grupos: number[] = [];
	for (let i = 0; i < mescladas.length; ) {
		let fim = i + 1;
		for (let j = i; j < fim; j++) fim = Math.min(mescladas.length, Math.max(fim, j + mescladas[j]));
		grupos.push(fim - i);
		i = fim;
	}
	return grupos;
}

function linhasDe(tabela: HTMLTableElement): Bloco[] {
	const linhas = [...tabela.querySelectorAll<HTMLTableRowElement>(':scope>tr')];
	if (linhas.length < 2) return [medir([tabela])];
	const mescladas = linhas.map((linha) => Math.max(1, ...[...linha.cells].map((celula) => celula.rowSpan)));
	let i = 0;
	return gruposDeLinhas(mescladas).map((quantas) => medir(linhas.slice(i, (i += quantas)), tabela));
}

const blocosDe = (folha: HTMLElement): Bloco[] =>
	[...folha.querySelectorAll(':scope>article>*')].flatMap((no) =>
		no instanceof HTMLTableElement ? linhasDe(no) : [medir([no])]
	);

/** Continuação de uma tabela: a mesma moldura, com outras linhas. */
function continuar(tabela: HTMLElement): HTMLElement {
	const pedaco = tabela.cloneNode(false) as HTMLElement;
	const colunas = tabela.querySelector(':scope>colgroup');
	if (colunas) pedaco.append(colunas.cloneNode(true));
	return pedaco;
}

/**
 * Os blocos de cada página → os nós dela. A tabela que passa de uma página para outra fica com as
 * primeiras linhas; as outras vão para continuações, postas logo depois dela.
 */
function separar(paginas: readonly Bloco[][]): HTMLElement[][] {
	/** Último pedaço de cada tabela, e a página em que ele está. */
	const pedacos = new Map<HTMLElement, { no: HTMLElement; pagina: number }>();
	return paginas.map((blocos, pagina) => {
		const nos = new Set<HTMLElement>();
		for (const { nos: conteudo, tabela } of blocos) {
			if (!tabela) {
				nos.add(conteudo[0]);
				continue;
			}
			let pedaco = pedacos.get(tabela);
			if (pedaco?.pagina !== pagina) {
				const no = pedaco ? continuar(tabela) : tabela;
				pedaco?.no.after(no);
				pedaco = { no, pagina };
				pedacos.set(tabela, pedaco);
			}
			if (pedaco.no !== tabela) pedaco.no.append(...conteudo);
			nos.add(pedaco.no);
		}
		return [...nos];
	});
}

/** O que a folha ocupa fora do texto: margens, cabeçalho, rodapé e notas. */
function alturaUtil(folha: HTMLElement, papel: number): number {
	const texto = [...folha.querySelectorAll(':scope>article')].reduce(
		(soma, artigo) => soma + artigo.getBoundingClientRect().height,
		0
	);
	return papel - (folha.getBoundingClientRect().height - texto);
}

/** Folha nova com o mesmo cabeçalho e rodapé; as notas ficam na última. */
function folhaIgual(folha: HTMLElement, nos: readonly HTMLElement[]): HTMLElement {
	const nova = folha.cloneNode(false) as HTMLElement;
	const artigo = folha.querySelector(':scope>article')!.cloneNode(false) as HTMLElement;
	artigo.append(...nos);
	const partes = [...folha.children].filter((no) => /^(?:header|footer)$/.test(no.localName));
	const [cima, baixo] = ['header', 'footer'].map((nome) =>
		partes.filter((no) => no.localName === nome).map((no) => no.cloneNode(true))
	);
	nova.append(...cima, artigo, ...baixo);
	return nova;
}

/** Cabeçalho e rodapé são copiados para cada página nova: o total sai desta conta. */
export interface Orcamento {
	pecas: number;
}

/** Desconta as cópias; `false` se não couberem, e aí a folha fica comprida. */
function cabemAsCopias(folha: HTMLElement, copias: number, orcamento: Orcamento): boolean {
	const repetidas = folha.querySelectorAll(':scope>header, :scope>footer, :scope>header *, :scope>footer *');
	const total = (repetidas.length + 1) * copias;
	if (total > orcamento.pecas) return false;
	orcamento.pecas -= total;
	return true;
}

/** Divide uma `section` do documento em quantas páginas precisar; já no lugar dela. */
export function paginar(folha: HTMLElement, orcamento: Orcamento): HTMLElement[] {
	const papel = parseFloat(getComputedStyle(folha).minHeight) || 0;
	const altura = folha.getBoundingClientRect().height;
	const artigos = [...folha.querySelectorAll<HTMLElement>(':scope>article')];
	const emColunas = artigos.some((artigo) => artigo.style.columnCount);
	if (!papel || altura <= papel + 2 || artigos.length === 0 || emColunas) return [folha];
	const util = alturaUtil(folha, papel);
	if (util < papel * 0.25 || !cabemAsCopias(folha, Math.ceil(altura / util), orcamento)) return [folha];
	const blocos = blocosDe(folha);
	const cortes = quebras(blocos.map((b) => [b.topo, b.base]), util, (i) => ehTitulo(blocos[i]));
	if (cortes.length === 0) return [folha];
	const grupos = separar([0, ...cortes].map((de, i, todos) => blocos.slice(de, todos[i + 1])));
	const paginas = grupos.slice(0, -1).map((nos) => folhaIgual(folha, nos));
	folha.before(...paginas);
	return [...paginas, folha];
}
