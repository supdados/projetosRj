import { describe, expect, it } from 'vitest';
import { usaShellMobile } from './rotasMobile';

describe('usaShellMobile', () => {
	it.each(['/dashboard', '/projetos', '/projetos/114', '/projetos/114/'])(
		'%s usa o shell mobile',
		(caminho) => {
			expect(usaShellMobile(caminho, '')).toBe(true);
		}
	);

	it.each(['/tarefas', '/projetos/pendentes', '/projetos/abc', '/colecoes/3', '/', '/dashboardx'])(
		'%s continua no shell do desktop',
		(caminho) => {
			expect(usaShellMobile(caminho, '')).toBe(false);
		}
	);

	it('ignora o base da aplicação', () => {
		expect(usaShellMobile('/app/projetos/7', '/app')).toBe(true);
		expect(usaShellMobile('/app/tarefas', '/app')).toBe(false);
	});
});
