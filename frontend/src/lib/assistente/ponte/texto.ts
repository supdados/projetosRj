/** O texto do assistente por cima do que está na tela agora, sem apagar o que a pessoa escreveu depois. */
import { mesmoDocumento } from '$lib/observacao/documento';
import type { DocObservacao, NoObservacao } from '$lib/observacao/tipos';

const MUDOU = 'A observação mudou enquanto eu escrevia. Peça de novo.';
const blocos = (doc: DocObservacao | null): NoObservacao[] => doc?.content ?? [];
const soCom = (content: NoObservacao[]): DocObservacao => ({ type: 'doc', content });

/**
 * `antes` é o texto sobre o qual o assistente escreveu. Se a tela já tem outro, só dá para juntar quando ele apenas
 * acrescentou no fim; trocar o meio de um texto que mudou apagaria o da pessoa.
 */
export function juntarTexto(
	agora: DocObservacao | null,
	antes: DocObservacao | null,
	depois: DocObservacao | null
): DocObservacao | null {
	if (mesmoDocumento(agora, antes) || mesmoDocumento(agora, depois)) return depois;
	const n = blocos(antes).length;
	const acrescentou = blocos(depois).length > n && mesmoDocumento(soCom(blocos(depois).slice(0, n)), antes);
	if (!acrescentou) throw new Error(MUDOU);
	return soCom([...blocos(agora), ...blocos(depois).slice(n)]);
}
