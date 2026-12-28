/** Testes do aviso que traduz `?govbr=<codigo>` na tela de Ajustes. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { avisoDoVinculo } from './vinculoGovbr';

/** Códigos que o backend pode devolver, lidos da fonte para as listas não divergirem. */
function codigosDoBackend(): string[] {
	const fonte = readFileSync(
		new URL('../../../../routes/govbr_link.py', import.meta.url),
		'utf-8'
	);
	const bloco = fonte.split('REFUSAL_CODES: dict[str, str] = {')[1].split('\n}')[0];
	return [...bloco.matchAll(/: "([a-z_]+)"/g)].map((achado) => achado[1]);
}

describe('avisoDoVinculo', () => {
	it('tem texto para todo código que o backend devolve', () => {
		const codigos = codigosDoBackend();
		expect(codigos.length).toBeGreaterThan(10);
		for (const codigo of codigos) {
			expect(avisoDoVinculo(codigo, 'nenhum')?.texto, codigo).toBeTruthy();
		}
	});

	it('só anuncia sucesso com a conta de fato vinculada', () => {
		expect(avisoDoVinculo('vinculado', 'vinculado')?.tom).toBe('sucesso');
		expect(avisoDoVinculo('vinculado', 'nenhum')).toBeNull();
		expect(avisoDoVinculo('vinculado', 'cpf_pendente')).toBeNull();
	});

	it('não manda tentar de novo quando o gov.br não informa a hora da entrada', () => {
		const texto = avisoDoVinculo('sem_confirmacao', 'nenhum')?.texto;
		expect(texto).toContain('Procure o administrador.');
		expect(texto).not.toContain('Tente de novo');
	});

	it('trata cancelamento como informação, não como erro', () => {
		expect(avisoDoVinculo('cancelado', 'nenhum')?.tom).toBe('info');
	});

	it.each([null, '', 'constructor', '__proto__', '<b>oi</b>', 'Vinculado'])(
		'ignora %s',
		(codigo) => {
			expect(avisoDoVinculo(codigo, 'vinculado')).toBeNull();
		}
	);
});
