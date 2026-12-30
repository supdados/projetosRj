/**
 * Um trecho que a docx-preview não sabe tratar some daquele ponto, em vez de derrubar o documento.
 * Ela não oferece isso: os métodos dela são envolvidos aqui, e `docxPreview.test.ts` confere que
 * eles continuam existindo.
 */

import { parseAsync } from 'docx-preview';
import { montarPacote } from '../montarPacote';
import { SemPrevia } from '../recusa';
import { pulados } from './pulados';

const vazio = (): object => ({ type: 'pulado', children: [] });
const lista = (): unknown[] => [];

/** Método da leitura → o que fica no lugar quando ele falha. */
const LEITURA: Record<string, () => unknown> = {
	parseParagraph: vazio, parseRun: vazio, parseHyperlink: vazio, parseSmartTag: vazio,
	parseTable: vazio, parseTableRow: vazio, parseTableCell: vazio, parseVmlPicture: vazio,
	parseMathElement: vazio, parseDrawing: () => undefined,
	parseStylesFile: lista, parseNumberingFile: lista, parseNotes: lista
};

type Metodos = Record<string, ((...args: unknown[]) => unknown) | undefined>;

function envolver(dono: Metodos, nome: string, noLugar: () => unknown): void {
	const original = dono[nome];
	if (!original) throw new Error(`A docx-preview não tem mais ${nome}(); esperado na 0.4.1.`);
	dono[nome] = function (this: unknown, ...args: unknown[]) {
		try {
			return original.apply(this, args);
		} catch (erro) {
			if (erro instanceof SemPrevia) throw erro; // limite: esse derruba mesmo
			pulados.quantos += 1;
			return noLugar();
		}
	};
}

const TIPO = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument';
const DOCUMENTO_VAZIO: Record<string, string> = {
	'[Content_Types].xml': '<Types/>',
	'_rels/.rels': `<Relationships><Relationship Id="d" Type="${TIPO}" Target="word/document.xml"/></Relationships>`,
	'word/document.xml': '<document><body/></document>'
};

let leituraEnvolvida = false;

/** A classe que lê não é exportada: chega-se a ela por um documento vazio. */
export async function envolverLeitura(): Promise<void> {
	if (leituraEnvolvida) return;
	const partes = Object.entries(DOCUMENTO_VAZIO).map(
		([nome, xml]) => [nome, new TextEncoder().encode(xml)] as const
	);
	const molde = await parseAsync(new Blob([montarPacote(new Map(partes)) as Uint8Array<ArrayBuffer>]));
	const leitura = Object.getPrototypeOf(molde._parser) as Metodos;
	for (const [nome, noLugar] of Object.entries(LEITURA)) envolver(leitura, nome, noLugar);
	leituraEnvolvida = true;
}

/** `desenho` é quem chama o `h`: um objeto por documento. */
export function envolverDesenho(desenho: object): void {
	envolver(desenho as Metodos, 'renderElement', () => null);
}
