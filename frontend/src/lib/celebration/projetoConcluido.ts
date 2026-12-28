/**
 * Confete da conclusão de um projeto no celular: três rajadas do alto da tela,
 * nos tempos do overlay do desktop (`ConcludeCelebrationOverlay`), sem o som e
 * sem o cartão. Com "movimento reduzido" não acontece nada (`confettiEpic`).
 *
 * Exemplo: `soltarConfeteDoProjeto()` junto do aviso "Objetivo concluído".
 */
import { triggerTaskFinalizeConfetti } from './confettiEpic';
import './confetti.css';

const ATRASOS_DAS_RAJADAS_MS = [0, 360, 720];
/** Altura da origem: alto o bastante para o confete cair pela tela toda. */
const ALTURA_DA_ORIGEM = 0.3;

export function soltarConfeteDoProjeto(): void {
	for (const atraso of ATRASOS_DAS_RAJADAS_MS) {
		window.setTimeout(
			() => triggerTaskFinalizeConfetti({ x: window.innerWidth / 2, y: window.innerHeight * ALTURA_DA_ORIGEM }),
			atraso
		);
	}
}
