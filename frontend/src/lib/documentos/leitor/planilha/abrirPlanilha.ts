/** Um .xlsx → grade com abas. O worker continua vivo: cada aba só é lida quando a pessoa a abre. */

import type { Medidas } from '../imagem';
import { criarIsolada } from '../isolada';
import { Grade, REGUA, TOPO_DA_GRADE } from './grade';
import type { Vista } from './grade';
import { GRADE_CSS } from './gradeCss';
import { Trabalhador } from '../trabalhador';
import type { PedidoDaPlanilha } from './planilha.worker';
import type { AbaLida, PlanilhaLida } from './tipos';

function criarTrabalhador(): Trabalhador<PedidoDaPlanilha> {
	const worker = new Worker(new URL('./planilha.worker.ts', import.meta.url), { type: 'module' });
	return new Trabalhador<PedidoDaPlanilha>(worker);
}

/** O pedaço da primeira aba que a miniatura mostra. */
export const VISTA_DA_MINIATURA: Medidas = { larg: 780, alt: 585 };

export interface PlanilhaAberta {
	host: HTMLElement;
	abas: string[];
	/** Troca de aba; devolve se ela foi cortada. */
	mostrar: (aba: number) => Promise<boolean>;
	/** Desenha o que está à vista, com a aproximação `z`. */
	encher: (vista: Vista, z: number) => void;
	fechar: () => void;
}

export async function abrirPlanilha(bytes: Uint8Array): Promise<PlanilhaAberta> {
	const trabalhador = criarTrabalhador();
	try {
		const { abas, estilos } = await trabalhador.pedir<PlanilhaLida>({ bytes });
		const { host, raiz } = criarIsolada(GRADE_CSS);
		const lidas = new Map<number, AbaLida>();
		let grade: Grade | null = null;
		return {
			host,
			abas,
			mostrar: async (aba) => {
				const lida = lidas.get(aba) ?? (await trabalhador.pedir<AbaLida>({ aba }));
				lidas.set(aba, lida);
				grade?.no.remove();
				grade = new Grade(lida, estilos);
				raiz.append(grade.no);
				return lida.cortada;
			},
			encher: ({ larg, alt, topo }, z) => {
				if (!grade) return;
				grade.no.style.setProperty('zoom', String(z));
				grade.encher({ larg: larg / z, alt: alt / z, topo: Math.max(0, topo / z - TOPO_DA_GRADE) });
			},
			fechar: () => {
				trabalhador.fechar();
				host.remove();
			}
		};
	} catch (erro) {
		trabalhador.fechar();
		throw erro;
	}
}

/** O começo da primeira aba, sem as réguas, para a miniatura. */
export async function gradeDaMiniatura(bytes: Uint8Array): Promise<HTMLElement> {
	const trabalhador = criarTrabalhador();
	try {
		const { estilos } = await trabalhador.pedir<PlanilhaLida>({ bytes });
		const grade = new Grade(await trabalhador.pedir<AbaLida>({ aba: 0 }), estilos);
		grade.encher({ ...VISTA_DA_MINIATURA, topo: 0 });
		grade.no.classList.add('sem-regua');
		return grade.no;
	} finally {
		trabalhador.fechar();
	}
}

/** Onde a primeira célula fica, a 100%. */
export const CANTO_DA_GRADE = { left: REGUA, top: TOPO_DA_GRADE };
