import { describe, expect, it } from 'vitest';
import { usaShellMobile } from './rotasMobile';

describe('usaShellMobile', () => {
	it.each([
		'/dashboard',
		'/projetos',
		'/projetos/114',
		'/projetos/114/',
		'/projetos/114/historico',
		'/projetos/114/historico/',
		'/projetos/pendentes',
		'/projetos/pendentes/',
		'/colecoes',
		'/colecoes/3',
		'/tarefas',
		'/tarefas/',
		'/busca',
		'/notificacoes',
		'/notificacoes/',
		'/conta/ajustes',
		'/administracao',
		'/admin/usuarios',
		'/admin/usuarios/novo',
		'/admin/usuarios/12',
		'/admin/orgaos',
		'/admin/templates',
		'/admin/novidades'
	])(
		'%s usa o shell mobile',
		(caminho) => {
			expect(usaShellMobile(caminho, '')).toBe(true);
		}
	);

	it.each(['/tarefas/arquivadas', '/projetos/pendentesx', '/projetos/abc', '/projetos/abc/historico', '/projetos/114/historicos', '/colecoes/abc', '/', '/dashboardx', '/buscas', '/notificacoes/1', '/conta', '/admin', '/admin/usuarios/abc', '/admin/outra', '/api/notificacoes'])(
		'%s continua no shell do desktop',
		(caminho) => {
			expect(usaShellMobile(caminho, '')).toBe(false);
		}
	);

	it('ignora o base da aplicação', () => {
		expect(usaShellMobile('/app/projetos/7', '/app')).toBe(true);
		expect(usaShellMobile('/app/tarefas', '/app')).toBe(true);
		expect(usaShellMobile('/app/projetos/pendentes', '/app')).toBe(true);
		expect(usaShellMobile('/app/projetos/7/historico', '/app')).toBe(true);
		expect(usaShellMobile('/app/notificacoes', '/app')).toBe(true);
		expect(usaShellMobile('/app/tarefas/arquivadas', '/app')).toBe(false);
	});
});
