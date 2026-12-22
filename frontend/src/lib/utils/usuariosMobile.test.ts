import { describe, expect, it } from 'vitest';
import {
	CPF_MASCARADO,
	CPF_VINCULADO,
	ERRO_SENHA_CURTA,
	agruparPorLetra,
	caminhoDaArea,
	cpfDepoisDeEditar,
	cpfParaEditar,
	detalheDoUsuario,
	erroDaSenha,
	esquecerUsuario,
	etiquetaDePerfil,
	guardarRascunho,
	juntarPaginas,
	lembrarLista,
	letraDoNome,
	listaLembrada,
	opcoesDeArea,
	podeAlternarAdmin,
	podeCriarUsuario,
	podeSalvarUsuario,
	rascunhoMudou,
	rebasearRascunho,
	retomarRascunho,
	textoDaContagem,
	textoDoCpf,
	textoDosVinculos
} from './usuariosMobile';
import { valoresVazios } from './formularioUsuario';
import type { AdminUser } from '$lib/types/adminUsers';

function usuario(id: number, name: string, extra: Partial<AdminUser> = {}): AdminUser {
	return {
		id,
		name,
		username: `login${id}`,
		is_admin: false,
		is_super_admin: false,
		orgao: null,
		orgaos: [],
		cpf_govbr: null,
		has_govbr_link: false,
		govbr_link_locked: false,
		auth_provider: 'local',
		...extra
	};
}

describe('lista por letra', () => {
	it('usa a inicial sem acento e "#" para o que não é letra', () => {
		expect([letraDoNome('Érica'), letraDoNome(' ana'), letraDoNome('3 Poderes'), letraDoNome('')]).toEqual([
			'E',
			'A',
			'#',
			'#'
		]);
	});

	it('mantém a ordem do servidor e não repete a letra que ele separou', () => {
		const grupos = agruparPorLetra([usuario(1, 'Ana'), usuario(2, 'Bia'), usuario(3, 'Zeca'), usuario(4, 'Álvaro')]);
		expect(grupos.map((g) => [g.letra, g.usuarios.map((u) => u.id)])).toEqual([
			['A', [1, 4]],
			['B', [2]],
			['Z', [3]]
		]);
	});

	it('junta páginas sem repetir', () => {
		const paginas = [[usuario(1, 'Ana'), usuario(2, 'Bia')], [usuario(2, 'Bia'), usuario(3, 'Caio')]];
		expect(juntarPaginas(paginas).map((u) => u.id)).toEqual([1, 2, 3]);
	});

	it('monta a 2ª linha, a etiqueta e a contagem', () => {
		const setd = { id: 1, sigla: 'SETD', nome: 'Secretaria', papel: 'leitor' as const };
		expect(detalheDoUsuario(usuario(1, 'Ana', { orgaos: [setd] }))).toBe('login1 · SETD (Leitor)');
		expect(detalheDoUsuario(usuario(1, 'Ana'))).toBe('login1 · Sem área definida');
		expect(etiquetaDePerfil(usuario(1, 'Ana'))).toBeNull();
		expect(etiquetaDePerfil(usuario(1, 'Ana', { is_admin: true }))).toBe('Admin');
		expect(etiquetaDePerfil(usuario(1, 'Ana', { is_admin: true, is_super_admin: true }))).toBe('Principal');
		expect(textoDaContagem(68, 68, false)).toBe('68 usuários');
		expect(textoDaContagem(1, 68, true)).toBe('1 de 68 usuários');
		expect(textoDaContagem(1, null, true)).toBe('1 usuário');
	});

	it('tira o excluído da lista lembrada', () => {
		lembrarLista({
			busca: '',
			areaId: null,
			usuarios: [usuario(1, 'Ana'), usuario(2, 'Bia')],
			pagina: 1,
			totalDePaginas: 1,
			total: 2,
			totalGeral: 2
		});
		esquecerUsuario(1);
		expect(listaLembrada()).toMatchObject({ usuarios: [{ id: 2 }], total: 1, totalGeral: 1 });
		lembrarLista(null);
	});
});

describe('rascunho', () => {
	const original = {
		...valoresVazios(),
		name: 'Ana',
		username: 'ana',
		orgaos: [
			{ orgao_id: 1, papel: 'gestor' as const },
			{ orgao_id: 2, papel: 'leitor' as const }
		]
	};

	it('trocar só a ordem das áreas não é mudança; trocar o papel é', () => {
		const [setd, supim] = original.orgaos;
		expect(rascunhoMudou(original, { ...original, orgaos: [supim, setd] })).toBe(false);
		expect(rascunhoMudou(original, { ...original, orgaos: [{ ...setd, papel: 'editor' }, supim] })).toBe(true);
	});

	it('salvar pede mudança, nome e senha válida', () => {
		expect(podeSalvarUsuario(original, original)).toBe(false);
		expect(podeSalvarUsuario(original, { ...original, orgao: 'SETD' })).toBe(true);
		expect(podeSalvarUsuario(original, { ...original, name: ' ' })).toBe(false);
		expect(podeSalvarUsuario(original, { ...original, password: 'curta' })).toBe(false);
	});

	it('criar pede nome, login e senha de 8', () => {
		const novo = { ...valoresVazios(), name: 'Ana', username: 'ana', password: '12345678' };
		expect(podeCriarUsuario(novo)).toBe(true);
		expect(podeCriarUsuario({ ...novo, username: '' })).toBe(false);
		expect(podeCriarUsuario({ ...novo, password: '' })).toBe(false);
		expect(erroDaSenha('1234567')).toBe(ERRO_SENHA_CURTA);
		expect(erroDaSenha('')).toBeNull();
	});

	it('resposta do servidor não apaga o que a pessoa mexeu', () => {
		const rascunho = { ...original, name: 'Ana Maria' };
		const novo = { ...original, name: 'Aninha', orgao: 'SETD', orgaos: [] };
		expect(rebasearRascunho(original, rascunho, novo)).toMatchObject({
			name: 'Ana Maria',
			orgao: 'SETD',
			orgaos: []
		});
	});

	it('mexer numa área não apaga a criada nem devolve a retirada no servidor', () => {
		const rascunho = { ...original, orgaos: [{ orgao_id: 1, papel: 'editor' as const }, original.orgaos[1]] };
		const novo = { ...original, orgaos: [original.orgaos[0], { orgao_id: 3, papel: 'leitor' as const }] };
		expect(rebasearRascunho(original, rascunho, novo).orgaos).toEqual([
			{ orgao_id: 1, papel: 'editor' },
			{ orgao_id: 3, papel: 'leitor' }
		]);
	});

	it('área tirada ou incluída na ficha continua assim depois da resposta', () => {
		const nova = { orgao_id: 4, papel: 'gestor' as const };
		const rascunho = { ...original, orgaos: [original.orgaos[1], nova] };
		expect(rebasearRascunho(original, rascunho, original).orgaos).toEqual([original.orgaos[1], nova]);
	});

	it('a edição guardada ao girar é da mesma ficha e sai uma vez só', () => {
		const rascunho = { ...original, name: 'Ana Maria' };
		guardarRascunho(7, original, rascunho);
		expect(retomarRascunho(7)?.rascunho).toEqual(rascunho);
		expect(retomarRascunho(7)).toBeNull();
		guardarRascunho(7, original, rascunho);
		expect(retomarRascunho('novo')).toBeNull();
		guardarRascunho(7, original, original);
		expect(retomarRascunho(7)).toBeNull();
	});
});

describe('CPF', () => {
	const gravado = '11122233344';

	it('nunca mostra os dígitos gravados', () => {
		expect(textoDoCpf(gravado, gravado, true)).toBe(CPF_VINCULADO);
		expect(textoDoCpf(gravado, gravado, false)).toBe(CPF_MASCARADO);
		expect(cpfParaEditar(gravado, gravado)).toBe('');
	});

	it('mostra o digitado agora e volta ao gravado quando o campo fica vazio', () => {
		expect(textoDoCpf(gravado, '555', false)).toBe('555');
		expect(textoDoCpf('', '', false)).toBe('');
		expect(cpfDepoisDeEditar(gravado, ' ')).toBe(gravado);
		expect(cpfDepoisDeEditar(gravado, ' 555 ')).toBe('555');
	});
});

describe('permissões e vínculos', () => {
	const principal = { id: 1, is_admin: true, is_super_admin: true };

	it('só o principal alterna Administrador, e nunca o dele', () => {
		expect(podeAlternarAdmin(principal, { id: 2, is_admin: true })).toBe(true);
		expect(podeAlternarAdmin(principal, null)).toBe(true);
		expect(podeAlternarAdmin(principal, principal)).toBe(false);
		expect(podeAlternarAdmin({ id: 2 }, { id: 3, is_admin: false })).toBe(false);
		expect(podeAlternarAdmin(null, null)).toBe(false);
	});

	it('o caminho separa as siglas repetidas', () => {
		const areas = opcoesDeArea([
			{ id: 1, sigla: 'GOVRJ', nome: '', pai_id: null },
			{ id: 2, sigla: 'SETD', nome: '', pai_id: 1 },
			{ id: 3, sigla: 'PRODERJ', nome: '', pai_id: 1 },
			{ id: 4, sigla: 'CHEGAB', nome: '', pai_id: 2 },
			{ id: 5, sigla: 'CHEGAB', nome: '', pai_id: 3 }
		]);
		expect([caminhoDaArea(4, areas), caminhoDaArea(5, areas), caminhoDaArea(2, areas)]).toEqual([
			'em SETD',
			'em PRODERJ',
			null
		]);
	});

	it('conta as unidades herdadas uma vez só', () => {
		const opcoes = [
			{ id: 1, sigla: 'SETD', nome: '', pai_id: null },
			{ id: 2, sigla: 'SUPIM', nome: '', pai_id: 1 },
			{ id: 3, sigla: 'OUTRA', nome: '', pai_id: null }
		];
		expect(textoDosVinculos(opcoes, [{ orgao_id: 1, papel: 'gestor' }])).toBe('1 vínculo · cobre 2 unidades');
		expect(
			textoDosVinculos(opcoes, [
				{ orgao_id: 1, papel: 'gestor' },
				{ orgao_id: 2, papel: 'leitor' }
			])
		).toBe('2 vínculos · cobre 2 unidades');
	});
});
