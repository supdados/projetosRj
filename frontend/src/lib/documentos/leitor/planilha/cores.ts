/** Cores da planilha: direta, da paleta antiga ou do tema com clareamento. Saem sempre `#rrggbb`. */

import { atributo, lerXml } from '../xml';

const PALETA = (
	'000000 ffffff ff0000 00ff00 0000ff ffff00 ff00ff 00ffff 000000 ffffff ff0000 00ff00 0000ff ffff00 ff00ff 00ffff ' +
	'800000 008000 000080 808000 800080 008080 c0c0c0 808080 9999ff 993366 ffffcc ccffff 660066 ff8080 0066cc ccccff ' +
	'000080 ff00ff ffff00 00ffff 800080 800000 008080 0000ff 00ccff ccffff ccffcc ffff99 99ccff ff99cc cc99ff ffcc99 ' +
	'3366ff 33cccc 99cc00 ffcc00 ff9900 ff6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333'
).split(' ');

const TEMA_DO_OFFICE = 'ffffff 000000 e7e6e6 44546a 4472c4 ed7d31 a5a5a5 ffc000 5b9bd5 70ad47 0563c1 954f72'.split(' ');
const ORDEM_NO_TEMA = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];

/** As doze cores do `theme1.xml`, na ordem em que a planilha as numera. */
export function lerTema(xml: string): string[] {
	const tema = [...TEMA_DO_OFFICE];
	let lugar = -1;
	lerXml(xml, {
		abre: (nome, atributos) => {
			const novo = ORDEM_NO_TEMA.indexOf(nome);
			if (novo >= 0) lugar = novo;
			else if (lugar >= 0 && (nome === 'srgbClr' || nome === 'sysClr')) {
				const cor = atributo(atributos, nome === 'srgbClr' ? 'val' : 'lastClr');
				if (cor && /^[0-9a-f]{6}$/i.test(cor)) tema[lugar] = cor.toLowerCase();
			}
		},
		fecha: (nome) => {
			if (ORDEM_NO_TEMA.includes(nome)) lugar = -1;
		}
	});
	return tema;
}

/** Clareia (> 0) ou escurece (< 0) na luminosidade, como o Excel: `clarear('000000', 0.5)` → `'808080'` */
export function clarear(cor: string, quanto: number): string {
	const canais = [0, 2, 4].map((i) => parseInt(cor.slice(i, i + 2), 16) / 255);
	const maior = Math.max(...canais);
	const menor = Math.min(...canais);
	const luz = (maior + menor) / 2;
	const nova = quanto < 0 ? luz * (1 + quanto) : luz + (1 - luz) * quanto;
	const vao = maior - menor;
	const saturacao = vao === 0 ? 0 : vao / (1 - Math.abs(2 * luz - 1));
	const vaoNovo = saturacao * (1 - Math.abs(2 * nova - 1));
	return canais
		.map((canal) => (vao === 0 ? nova : nova + ((canal - luz) / vao) * vaoNovo))
		.map((canal) => Math.round(Math.min(1, Math.max(0, canal)) * 255).toString(16).padStart(2, '0'))
		.join('');
}

/** A cor de um `<color>`/`<fgColor>`, ou `undefined` para automática. */
export function lerCor(atributos: string, tema: readonly string[]): string | undefined {
	const direta = atributo(atributos, 'rgb');
	const doTema = atributo(atributos, 'theme');
	const daPaleta = atributo(atributos, 'indexed');
	let cor: string | undefined;
	if (direta) cor = /^(?:[0-9a-f]{2})?([0-9a-f]{6})$/i.exec(direta)?.[1].toLowerCase();
	else if (doTema) cor = tema[Number(doTema)];
	else if (daPaleta) cor = PALETA[Number(daPaleta)];
	if (!cor) return undefined;
	const quanto = Number(atributo(atributos, 'tint') ?? 0);
	return `#${quanto ? clarear(cor, Math.min(1, Math.max(-1, quanto))) : cor}`;
}
