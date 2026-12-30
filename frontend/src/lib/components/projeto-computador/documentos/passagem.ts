/**
 * A passagem entre a prévia e a janela: a moldura cresce, as partes da janela aparecem e o documento
 * vai do papel da prévia para a mesa do leitor. Na volta, tudo ao contrário e mais depressa.
 */

import type { Caixa, Leitor } from '$lib/documentos/leitor/leitor.svelte';
import type { DocumentoDoProjeto } from '$lib/documentos/tipos';
import { PESO, VOLTA } from './movimento';
import type { Movimento } from './movimento';

export const ABRIR_MS = 380;
export const FECHAR_MS = 300;

interface Viagem {
	mov: Movimento;
	leitor: Leitor;
	mesa: Element | null;
	documento: DocumentoDoProjeto;
	/** De onde o documento sai, ou para onde volta. */
	papel: Caixa;
	abrindo: boolean;
	dur: number;
	curva: string;
}

/** Sem miniatura à vista, ele sai de um papel pequeno no começo da citação ou no meio da prévia. */
function papelPequeno(de: Caixa, documento: DocumentoDoProjeto): Caixa {
	const [x, y] = documento.medidas_da_miniatura ?? [794, 1123];
	const height = Math.min(de.height, 40);
	const width = (height * x) / y;
	const left = de.height < 40 ? de.left : de.left + (de.width - width) / 2;
	return { left, top: de.top + (de.height - height) / 2, width, height };
}

const aparecer = (abrindo: boolean): Keyframe[] =>
	abrindo ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }];

/** A planilha e a página já folheada não encaixam no papel: quem viaja é a miniatura. */
function levarMiniatura({ mov, mesa, documento, papel, abrindo, dur, curva }: Viagem, alvo: Caixa): void {
	if (!documento.url_miniatura) return mov.animar(mesa, aparecer(abrindo), 200);
	const [de, para] = abrindo ? [papel, alvo] : [alvo, papel];
	mov.voar(documento.url_miniatura, de, para, dur, curva);
	const quadros = abrindo ? [{ opacity: 0 }, ...aparecer(true)] : aparecer(false);
	mov.animar(mesa, quadros, abrindo ? dur * 0.85 : 120, { easing: 'linear' });
}

function levarDocumento(viagem: Viagem): void {
	const { mov, leitor, mesa, papel, abrindo, dur, curva } = viagem;
	const alvo = leitor.estado === 'sem' ? null : leitor.alvo();
	if (!alvo) return mov.animar(mesa, aparecer(abrindo), 200);
	if (leitor.forma === 'planilha' || (!abrindo && leitor.pagina !== 0)) {
		return levarMiniatura(viagem, alvo);
	}
	const peca = leitor.pecas[leitor.pagina];
	const escala = papel.width / alvo.width;
	const longe = `translate(${papel.left - alvo.left}px,${papel.top - alvo.top}px) scale(${escala})`;
	peca.style.transformOrigin = '0 0';
	const caminho = [{ transform: longe }, { transform: 'none' }];
	mov.animar(peca, abrindo ? caminho : caminho.reverse(), dur, { easing: curva });
	const outras = leitor.pecas.filter((outra) => outra !== peca).slice(0, 6);
	outras.forEach((outra) =>
		mov.animar(outra, aparecer(abrindo), abrindo ? 200 : 100, { delay: abrindo ? 160 : 0 })
	);
}

export interface Passagem {
	mov: Movimento;
	leitor: Leitor;
	abrindo: boolean;
	documento: DocumentoDoProjeto | null;
	/** A miniatura à vista na prévia. */
	papel: Caixa | null;
	/** A prévia ou a citação: o tamanho pequeno da janela. */
	menor: Caixa;
	/** `null` quando a janela saiu de uma citação. */
	previa: Element | null;
	janela: HTMLElement;
	partes: Element[];
	veu: Element | null;
	casca: Element | null;
	palco: Element | null;
	mesa: Element | null;
}

function abrir({ mov, menor, previa, janela, partes, veu, palco }: Passagem): void {
	mov.moldura(janela, menor, true, ABRIR_MS, PESO);
	mov.animar(veu, aparecer(true), ABRIR_MS * 0.7, { easing: 'ease-out' });
	for (const parte of partes) {
		mov.animar(parte, aparecer(true), 170, { delay: 170, easing: 'linear' });
	}
	mov.animar(previa, aparecer(false), 60, { easing: 'linear' });
	mov.animar(palco, [{ backgroundColor: '#fff' }, {}], 260, { easing: 'ease-out' });
}

function voltar({ mov, menor, previa, janela, partes, veu, casca, palco }: Passagem): void {
	mov.moldura(janela, menor, false, FECHAR_MS, VOLTA);
	mov.animar(veu, aparecer(false), FECHAR_MS, { easing: 'ease-in' });
	for (const parte of partes) mov.animar(parte, aparecer(false), 70, { easing: 'linear' });
	mov.animar(palco, [{}, { backgroundColor: '#fff' }], FECHAR_MS * 0.8, { easing: 'ease-in' });
	if (previa) {
		mov.animar(previa, [{ opacity: 0 }, ...aparecer(true)], FECHAR_MS, { easing: 'linear' });
		return;
	}
	const quadros = [{ opacity: 1, offset: 0.35 }, { opacity: 0, offset: 0.75 }, { opacity: 0 }];
	for (const no of [janela, casca]) mov.animar(no, quadros, FECHAR_MS, { easing: 'linear' });
}

export function passar(passagem: Passagem): void {
	const { mov, leitor, mesa, abrindo, documento, papel, menor } = passagem;
	if (abrindo) abrir(passagem);
	else voltar(passagem);
	if (!documento) return;
	levarDocumento({
		mov,
		leitor,
		mesa,
		documento,
		papel: papel ?? papelPequeno(menor, documento),
		abrindo,
		dur: abrindo ? ABRIR_MS : FECHAR_MS,
		curva: abrindo ? PESO : VOLTA
	});
}
