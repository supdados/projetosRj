/** Formatos do texto além do parágrafo: título, itálico, numerada e cores com nome. */

import { Mark, type ChainedCommands, type Editor } from '@tiptap/core';
import { Heading } from '@tiptap/extension-heading';
import { Italic } from '@tiptap/extension-italic';
import { OrderedList } from '@tiptap/extension-list';
import { CORES, MARCAS } from '../comandos';
import { inicioDaLista } from '../documento';

/** Um nível só. Colado de fora, qualquer nível de título vira este. */
const NIVEL = 4;

const Titulo = Heading.extend({
	parseHTML: () => [1, 2, 3, 4, 5, 6].map((n) => ({ tag: `h${n}`, attrs: { level: NIVEL } })),
	addInputRules: () => [],
	addKeyboardShortcuts: () => ({})
}).configure({ levels: [NIVEL] });

/** Sem o atributo `type` ("a", "i"): o servidor não o guarda, e a lista mudaria ao recarregar. */
const Numerada = OrderedList.extend({
	addAttributes: () => ({
		start: {
			default: 1,
			parseHTML: (e: HTMLElement) => inicioDaLista(Number(e.getAttribute('start') ?? 1))
		}
	}),
	renderHTML: ({ node }) => ['ol', { start: inicioDaLista(node.attrs.start) }, 0]
});

/** Grava só o nome; o tom fica no CSS (data-cor, data-marca). */
const corComNome = (
	name: string,
	tag: string,
	dado: string,
	nomes: readonly { id: string }[]
): Mark =>
	Mark.create({
		name,
		addAttributes: () => ({
			cor: {
				default: nomes[0].id,
				parseHTML: (e: HTMLElement) => e.getAttribute(dado),
				renderHTML: (atributos: Record<string, unknown>) => ({ [dado]: atributos.cor })
			}
		}),
		parseHTML: () => nomes.map(({ id }) => ({ tag: `${tag}[${dado}=${id}]` })),
		renderHTML: ({ HTMLAttributes }) => [tag, HTMLAttributes, 0]
	});

export const formatos = [
	Titulo,
	Italic,
	Numerada,
	corComNome('corTexto', 'span', 'data-cor', CORES),
	corComNome('marcaTexto', 'mark', 'data-marca', MARCAS)
];

/** Liga ou desliga o título na linha atual, mesmo dentro de uma lista. */
export function alternarTitulo(corrente: ChainedCommands, editor: Editor): ChainedCommands {
	if (editor.isActive('heading')) return corrente.setNode('paragraph');
	return corrente.clearNodes().setNode('heading', { level: NIVEL });
}
