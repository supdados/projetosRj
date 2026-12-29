import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ApiClientError } from '$lib/api/client';
import type { AdminUser, AdminUserDetail, AdminUserUpdatePayload } from '$lib/types/adminUsers';
import { valoresVazios } from './formularioUsuario';
import {
	EdicaoDeUsuario,
	fichaInicial,
	podeGravarFicha,
	type FichaDoUsuario,
	type ServicoDeUsuario
} from './edicaoDeUsuario';

const CPF = '52998224725';

function usuario(extra: Partial<AdminUser> = {}): AdminUser {
	return {
		id: 7,
		name: 'Beatriz Gomes',
		username: 'bia',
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

function detalhe(extra: Partial<AdminUser> = {}): AdminUserDetail {
	return {
		usuario: usuario(extra),
		orgao_ids: [],
		orgaos_options: [
			{ id: 1, sigla: 'SETD', nome: 'Transformação Digital', pai_id: null },
			{ id: 2, sigla: 'GABSEC', nome: 'Gabinete', pai_id: 1 }
		]
	};
}

const vinculo = (id: number, sigla: string): AdminUser['orgaos'][number] => ({
	id,
	sigla,
	nome: sigla,
	papel: 'editor'
});

/** Servidor em que cada busca só responde quando o teste manda. */
class ServidorLento implements ServicoDeUsuario {
	buscas: { sinal: AbortSignal; responder: (d: AdminUserDetail) => void; falhar: (e: Error) => void }[] = [];
	gravados: { id: number; payload: AdminUserUpdatePayload }[] = [];
	retiradas = 0;
	aoRetirar: () => Promise<{ usuario: AdminUser }> = async () => ({ usuario: usuario() });

	buscar = (_id: number, sinal: AbortSignal): Promise<AdminUserDetail> =>
		new Promise((responder, falhar) => this.buscas.push({ sinal, responder, falhar }));
	salvar = async (id: number, payload: AdminUserUpdatePayload): Promise<{ usuario: AdminUser }> => {
		this.gravados.push({ id, payload });
		return { usuario: usuario() };
	};
	retirarCpf = (): Promise<{ usuario: AdminUser }> => {
		this.retiradas += 1;
		return this.aoRetirar();
	};
}

/** Ficha aberta com o detalhe `guardado`, já com os pedidos ligados a ela. */
function abrir(
	guardado: AdminUserDetail | null,
	retomado: Parameters<typeof fichaInicial>[1] = null
): { servidor: ServidorLento; ficha: FichaDoUsuario; edicao: EdicaoDeUsuario } {
	const servidor = new ServidorLento();
	const ficha = fichaInicial(guardado, retomado);
	return { servidor, ficha, edicao: new EdicaoDeUsuario(7, ficha, servidor) };
}

describe('salvar só com a ficha conferida', () => {
	it('recusa gravar a ficha guardada enquanto o servidor não responde', async () => {
		const { servidor, ficha, edicao } = abrir(detalhe({ cpf_govbr: CPF }));
		const carga = edicao.carregar();

		expect(ficha.rascunho.cpf_govbr).toBe(CPF);
		expect(podeGravarFicha(ficha)).toBe(false);
		expect(await edicao.salvar()).toBe(false);
		expect(servidor.gravados).toEqual([]);

		servidor.buscas[0].responder(detalhe());
		await carga;
		expect(podeGravarFicha(ficha)).toBe(true);
	});

	it('continua sem gravar quando a atualização falha, até uma nova tentativa dar certo', async () => {
		const { servidor, ficha, edicao } = abrir(detalhe({ cpf_govbr: CPF }));
		const carga = edicao.carregar();
		servidor.buscas[0].falhar(new TypeError('Failed to fetch'));
		await carga;

		expect(ficha.erroAoCarregar).toBe('Falha ao carregar o usuário.');
		expect(ficha.usuario?.name).toBe('Beatriz Gomes');
		expect(await edicao.salvar()).toBe(false);

		const outra = edicao.carregar();
		servidor.buscas[1].responder(detalhe());
		await outra;
		expect(ficha.erroAoCarregar).toBe('');
		expect(podeGravarFicha(ficha)).toBe(true);
	});

	it('usuário excluído entre as visitas deixa de aparecer', async () => {
		const { servidor, ficha, edicao } = abrir(detalhe());
		const carga = edicao.carregar();
		servidor.buscas[0].falhar(new ApiClientError('not_found', 'Usuário não encontrado.', 404));
		await carga;
		expect([ficha.naoEncontrado, ficha.usuario, podeGravarFicha(ficha)]).toEqual([true, null, false]);
	});
});

describe('a atualização chega com a ficha aberta', () => {
	it('CPF e vínculo já retirados não voltam no que é gravado', async () => {
		const { servidor, ficha, edicao } = abrir(
			detalhe({ cpf_govbr: CPF, orgaos: [vinculo(1, 'SETD'), vinculo(2, 'GABSEC')] })
		);
		const carga = edicao.carregar();
		servidor.buscas[0].responder(detalhe({ orgaos: [vinculo(2, 'GABSEC')] }));
		await carga;

		expect(await edicao.salvar()).toBe(true);
		expect(servidor.gravados).toEqual([
			{
				id: 7,
				payload: expect.objectContaining({
					cpf_govbr: '',
					orgaos: [{ orgao_id: 2, papel: 'editor' }]
				})
			}
		]);
	});

	it('mantém o que a pessoa já digitou', async () => {
		const { servidor, ficha, edicao } = abrir(detalhe({ cpf_govbr: CPF }));
		const carga = edicao.carregar();
		ficha.rascunho.name = 'Beatriz G. Lima';
		ficha.rascunho.password = 'segredo-novo';
		servidor.buscas[0].responder(detalhe({ orgao: 'SEPLAG' }));
		await carga;

		expect(ficha.rascunho).toMatchObject({
			name: 'Beatriz G. Lima',
			password: 'segredo-novo',
			orgao: 'SEPLAG',
			cpf_govbr: ''
		});
	});

	it('a edição trazida do celular sobrevive mesmo sem ficha guardada', async () => {
		const original = { ...valoresVazios(), name: 'Beatriz Gomes' };
		const { servidor, ficha, edicao } = abrir(null, {
			chave: 7,
			original,
			rascunho: { ...original, name: 'Beatriz Lima' }
		});
		const carga = edicao.carregar();
		servidor.buscas[0].responder(detalhe());
		await carga;
		expect(ficha.rascunho.name).toBe('Beatriz Lima');
	});
});

describe('retirar o CPF', () => {
	it('não grava enquanto a retirada anda e não deixa resposta antiga devolver o CPF', async () => {
		const { servidor, ficha, edicao } = abrir(detalhe({ cpf_govbr: CPF }));
		void edicao.carregar();
		ficha.rascunho.name = 'Beatriz Lima';

		const retirada = edicao.retirarCpf();
		expect(podeGravarFicha(ficha)).toBe(false);
		expect(await retirada).toBe(true);
		expect(ficha.rascunho).toMatchObject({ name: 'Beatriz Lima', cpf_govbr: '' });

		// A busca feita antes da retirada foi trocada por outra.
		expect(servidor.buscas[0].sinal.aborted).toBe(true);
		servidor.buscas[0].responder(detalhe({ cpf_govbr: CPF }));
		await Promise.resolve();
		expect(podeGravarFicha(ficha)).toBe(false);
		expect(ficha.rascunho.cpf_govbr).toBe('');
	});

	it('trava o salvar durante a retirada com a ficha já conferida', async () => {
		const { servidor, ficha, edicao } = abrir(null);
		const carga = edicao.carregar();
		servidor.buscas[0].responder(detalhe({ cpf_govbr: CPF }));
		await carga;

		const retirada = edicao.retirarCpf();
		expect(await edicao.salvar()).toBe(false);
		await retirada;
		expect(await edicao.salvar()).toBe(true);
		expect(servidor.gravados[0].payload.cpf_govbr).toBe('');
	});

	it('CPF digitado e não salvo sai junto; recusa vira mensagem', async () => {
		const { servidor, ficha, edicao } = abrir(detalhe({ cpf_govbr: CPF }));
		ficha.rascunho.cpf_govbr = '111';
		await edicao.retirarCpf();
		expect(ficha.rascunho.cpf_govbr).toBe('');

		servidor.aoRetirar = async () => {
			throw new Error('Sem permissão.');
		};
		expect(await edicao.retirarCpf()).toBe(false);
		expect([ficha.erro, ficha.retirandoCpf]).toEqual(['Sem permissão.', false]);
	});
});

/** Sem DOM nos testes: confere no fonte das telas as ligações que as regras acima supõem. */
describe('ligação com as telas', () => {
	const fonte = (caminho: string): string =>
		readFileSync(new URL(`../../routes/(app)/admin/usuarios/${caminho}`, import.meta.url), 'utf8');

	it('a página recria a ficha quando o usuário do endereço muda', () => {
		expect(fonte('[id]/+page.svelte')).toMatch(
			/\{#key userId\}[\s\S]*<EditarUsuarioDesktop \{userId\} \/>[\s\S]*\{\/key\}/
		);
	});

	it('o formulário trava o botão e o Enter com a mesma regra', () => {
		expect(fonte('[id]/EditarUsuarioDesktop.svelte')).toContain('bloqueado={!podeGravarFicha(ficha)}');
		expect(fonte('UserForm.svelte')).toContain('if (saving || bloqueado) return;');
		expect(fonte('UserForm.svelte')).toContain('disabled={saving || bloqueado}');
	});
});
