import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { OPCOES_DE_PRIORIDADE, opcoesDePrioridadeDoMenu, prioridadeLabel } from './taskLabels';

// Regressão da dúvida 39 (07/12/2026): o Resumo do projeto no celular mostrava
// "media" cru; o desktop mostra "Média". O celular usa este mesmo mapeamento.
describe('prioridadeLabel', () => {
	it('dá o rótulo do desktop, com acento e maiúscula', () => {
		expect(prioridadeLabel('baixa')).toBe('Baixa');
		expect(prioridadeLabel('media')).toBe('Média');
		expect(prioridadeLabel('alta')).toBe('Alta');
		expect(prioridadeLabel('urgente')).toBe('Urgente');
	});

	it('sem prioridade devolve null (quem mostra escolhe o texto do vazio)', () => {
		expect(prioridadeLabel(null)).toBeNull();
		expect(prioridadeLabel('')).toBeNull();
	});

	it('valor desconhecido passa como veio', () => {
		expect(prioridadeLabel('critica')).toBe('critica');
	});
});

describe('nomes das prioridades num lugar só', () => {
	it('as opções vêm da menos à mais urgente, com o ponto e o anel de cada uma', () => {
		expect(OPCOES_DE_PRIORIDADE.map((o) => o.label)).toEqual(['Baixa', 'Média', 'Alta', 'Urgente']);
		expect(opcoesDePrioridadeDoMenu()[2]).toEqual({
			value: 'alta',
			label: 'Alta',
			dot: 'var(--ds-color-priority-alta)',
			icon: 'prio-alta'
		});
	});

	it('nenhum outro arquivo do frontend escreve os nomes', () => {
		const raiz = fileURLToPath(new URL('../..', import.meta.url));
		const repetidos = readdirSync(raiz, { recursive: true, encoding: 'utf8' })
			// importTemplates: o CSV de exemplo segue o vocabulário que o servidor lê, não o da tela.
			.filter((f) => /\.(svelte|ts)$/.test(f) && !/\.test\.ts$|utils\/(taskLabels|importTemplates)\.ts$/.test(f))
			.filter((f) => {
				const semComentarios = readFileSync(raiz + f, 'utf8').replace(
					/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|^\s*\/\/.*$/gm,
					''
				);
				return /['"`](Baixa|Média|Alta|Urgente|Sem prioridade)['"`]|^\s*Sem prioridade\s*$/m.test(
					semComentarios
				);
			});
		expect(repetidos).toEqual([]);
	});
});
