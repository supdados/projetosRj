import { describe, expect, it } from 'vitest';
import { prioridadeLabel } from './taskLabels';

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
