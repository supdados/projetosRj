/**
 * Sem a linha "4 de 26 tarefas · Limpar" (resposta 67, 28/12/2026). Pelo texto do
 * arquivo: o Vitest daqui não compila Svelte.
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('a fileira de filtros não conta tarefas nem tem "Limpar"', () => {
	const fonte = readFileSync(new URL('./TarefasFiltrosLinha.svelte', import.meta.url), 'utf8');
	const marcacao = fonte.slice(fonte.indexOf('</script>'), fonte.indexOf('<style>'));
	expect(marcacao).toContain('Criadas por mim');
	expect(marcacao).not.toMatch(/Limpar|total|mostradas|textoDoResultado/);
});
