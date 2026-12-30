import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ler = (arquivo: string): string =>
	readFileSync(fileURLToPath(new URL(arquivo, import.meta.url)), 'utf8');

/**
 * A barra de comandos da Observação expandida fica fixa no pé do cartão. Quando era `sticky`, no
 * Safari ela aparecia no meio dele, e acompanhar a rolagem pareceu defeito. A posição só se mede no
 * navegador; aqui fica guardada a regra.
 */
describe('barra de comandos da Observação expandida', () => {
	it('não acompanha a rolagem', () => {
		const regra = ler('./ObservacaoComandos.svelte').match(/\n\t\.comandos {([^}]*)}/)?.[1];
		expect(regra).toBeDefined();
		expect(regra).not.toMatch(/position:\s*(sticky|fixed|absolute)/);
		expect(regra).not.toMatch(/(^|\s)(top|bottom|transform):/);
	});

	it('vem depois do texto, que rola por dentro, e do aviso de gravação', () => {
		const tela = ler('./ObservacaoComputador.svelte');
		const lugares = ['class="rotulo"', 'class="rolo"', '<AvisoDaGravacao', '<ObservacaoComandos'].map(
			(trecho) => tela.indexOf(trecho)
		);
		expect(lugares).not.toContain(-1);
		expect(lugares).toEqual([...lugares].sort((a, b) => a - b));
		expect(tela).toMatch(/\.cobrindo \.rolo {\s*overflow-y: auto;/);
	});
});
