import { describe, expect, it } from 'vitest';
import { nomeQueCabe } from './nomeQueCabe';

const ate = (limite: number) => (texto: string) => texto.length <= limite;

describe('nomeQueCabe', () => {
	it('nome que cabe fica inteiro', () => {
		expect(nomeQueCabe('Painel DEGASE', ate(13))).toBe('Painel DEGASE');
	});

	it('corta em palavra inteira, no maior começo que cabe', () => {
		expect(nomeQueCabe('Painel de Dados Abertos', ate(16))).toBe('Painel de Dados…');
		expect(nomeQueCabe('Painel de Dados Abertos', ate(15))).toBe('Painel de…');
	});

	it('não deixa pontuação antes das reticências', () => {
		expect(nomeQueCabe('SETD: Análise dos Serviços | IntegraDados', ate(30))).toBe('SETD: Análise dos Serviços…');
		expect(nomeQueCabe('ATA 0006/2025 - VIDEOMONITORAMENTO', ate(20))).toBe('ATA 0006/2025…');
	});

	it('nem a primeira palavra cabe: fica ela; palavra única não tem o que cortar', () => {
		expect(nomeQueCabe('Videomonitoramento da sede', ate(4))).toBe('Videomonitoramento…');
		expect(nomeQueCabe('Videomonitoramento', ate(4))).toBe('Videomonitoramento');
	});

	it('mede poucas vezes mesmo em nome comprido', () => {
		let medidas = 0;
		const nome = Array.from({ length: 64 }, (_, i) => `p${i}`).join(' ');
		nomeQueCabe(nome, (texto) => (medidas++, texto.length <= 90));
		expect(medidas).toBeLessThanOrEqual(8);
	});
});
