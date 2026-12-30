/**
 * O Word não grava onde as páginas quebram, a não ser que alguém o tenha salvado no próprio Word.
 * Aqui a folha comprida é dividida na altura do papel, entre parágrafos e entre linhas de tabela.
 *
 * Mede tudo numa leitura só e depois move: medir a cada bloco faria o navegador refazer a página
 * inteira a cada passo.
 */

/** Um bloco e onde ele está, em px, dentro da folha comprida. */
interface Bloco {
	no: HTMLElement;
	topo: number;
	base: number;
	linhas?: Bloco[];
}

const medir = (no: Element): Bloco => {
	const { top, bottom } = no.getBoundingClientRect();
	return { no: no as HTMLElement, topo: top, base: bottom };
};

const ehTitulo = (no: HTMLElement): boolean => /heading|t[ií]tulo/i.test(no.className);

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

/** Tabela mais alta que a página vira pedaços; o resto dos blocos fica inteiro. */
function dividirTabela(bloco: Bloco, util: number): Bloco[] {
	const linhas = bloco.linhas ?? [];
	if (linhas.length < 2) return [bloco];
	const cortes = quebras(linhas.map((l) => [l.topo, l.base]), util);
	if (cortes.length === 0) return [bloco];
	const partes = [0, ...cortes].map((de, i, todos) => linhas.slice(de, todos[i + 1]));
	let anterior = bloco.no;
	return partes.map((parte, i) => {
		if (i > 0) {
			const pedaco = bloco.no.cloneNode(false) as HTMLElement;
			const colunas = bloco.no.querySelector(':scope>colgroup');
			if (colunas) pedaco.append(colunas.cloneNode(true));
			pedaco.append(...parte.map((linha) => linha.no));
			anterior.after(pedaco);
			anterior = pedaco;
		}
		return { no: anterior, topo: parte[0].topo, base: parte[parte.length - 1].base };
	});
}

function blocosDe(folha: HTMLElement, util: number): Bloco[] {
	const blocos = [...folha.querySelectorAll(':scope>article>*')].map((no) => {
		const bloco = medir(no);
		const alta = no.localName === 'table' && bloco.base - bloco.topo > util;
		return alta ? { ...bloco, linhas: [...no.querySelectorAll(':scope>tr')].map(medir) } : bloco;
	});
	return blocos.flatMap((bloco) => dividirTabela(bloco, util));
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
function folhaIgual(folha: HTMLElement, blocos: readonly Bloco[]): HTMLElement {
	const nova = folha.cloneNode(false) as HTMLElement;
	const artigo = folha.querySelector(':scope>article')!.cloneNode(false) as HTMLElement;
	artigo.append(...blocos.map((bloco) => bloco.no));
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
	const blocos = blocosDe(folha, util);
	const cortes = quebras(blocos.map((b) => [b.topo, b.base]), util, (i) => ehTitulo(blocos[i].no));
	if (cortes.length === 0) return [folha];
	const grupos = [0, ...cortes].map((de, i, todos) => blocos.slice(de, todos[i + 1]));
	const paginas = grupos.slice(0, -1).map((grupo) => folhaIgual(folha, grupo));
	folha.before(...paginas);
	return [...paginas, folha];
}
