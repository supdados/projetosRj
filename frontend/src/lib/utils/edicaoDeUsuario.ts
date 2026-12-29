/**
 * Ficha de usuário no computador (Admin › Usuários › Editar), fora do componente
 * para as regras de gravação terem teste. O componente cria a ficha com `$state` e
 * a entrega à `EdicaoDeUsuario`, que a atualiza. Cada uma vale para UM usuário: a página cria outra quando o `[id]` do endereço muda.
 *
 * A ficha abre com o último detalhe guardado, que é de ANTES da última gravação.
 * Salvar em cima dele devolveria CPF e vínculos já retirados; por isso salvar só
 * libera depois de uma resposta do servidor, e ela entra na ficha sem apagar o
 * que a pessoa já mexeu (`rebasearRascunho`, a mesma regra do celular).
 *
 * Exemplo:
 *   const ficha = $state(fichaInicial(peekAdminUserDetail(7), retomarRascunho(7)));
 *   const edicao = new EdicaoDeUsuario(7, ficha, servico);
 *   await edicao.carregar();
 *   if (await edicao.salvar()) await goto(lista);
 */

import { ApiClientError } from '$lib/api/client';
import type {
	AdminOrgaoOption,
	AdminUser,
	AdminUserDetail,
	AdminUserUpdatePayload
} from '$lib/types/adminUsers';
import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
import {
	payloadDeEdicao,
	valoresDoUsuario,
	valoresVazios,
	type ValoresDoUsuario
} from '$lib/utils/formularioUsuario';
import { rebasearRascunho, type RascunhoGuardado } from '$lib/utils/usuariosMobile';

const ERRO_AO_CARREGAR = 'Falha ao carregar o usuário.';

/** O que a ficha pede ao servidor (na tela, as funções de `$lib/api/adminUsers`). */
export interface ServicoDeUsuario {
	buscar: (id: number, sinal: AbortSignal) => Promise<AdminUserDetail>;
	salvar: (id: number, payload: AdminUserUpdatePayload) => Promise<{ usuario: AdminUser }>;
	retirarCpf: (id: number) => Promise<{ usuario: AdminUser }>;
}

export interface FichaDoUsuario {
	usuario: AdminUser | null;
	opcoes: AdminOrgaoOption[];
	/** Valores do servidor sobre os quais o rascunho foi feito. */
	original: ValoresDoUsuario;
	rascunho: ValoresDoUsuario;
	/** Já há valores do servidor (cache ou edição retomada) embaixo do rascunho. */
	temBase: boolean;
	/** O que está na ficha veio do servidor nesta visita, e não do cache. */
	conferido: boolean;
	naoEncontrado: boolean;
	erroAoCarregar: string;
	/** Recusa ao salvar ou ao retirar o CPF. */
	erro: string;
	salvando: boolean;
	retirandoCpf: boolean;
	/** Gravado: não há mais edição a guardar. */
	concluido: boolean;
}

/**
 * Como a ficha abre. `guardado`: último detalhe bom; `retomado`: edição começada
 * no desenho de celular (aparelho girado).
 */
export function fichaInicial(
	guardado: AdminUserDetail | null,
	retomado: RascunhoGuardado | null = null
): FichaDoUsuario {
	const doCache = guardado
		? valoresDoUsuario(guardado.usuario, guardado.orgaos_options)
		: valoresVazios();
	return {
		usuario: guardado?.usuario ?? null,
		opcoes: guardado?.orgaos_options ?? [],
		original: retomado?.original ?? doCache,
		rascunho: { ...(retomado?.rascunho ?? doCache) },
		temBase: guardado !== null || retomado !== null,
		conferido: false,
		naoEncontrado: false,
		erroAoCarregar: '',
		erro: '',
		salvando: false,
		retirandoCpf: false,
		concluido: false
	};
}

/** Só com a resposta do servidor na ficha e sem outra gravação em andamento. */
export function podeGravarFicha(ficha: FichaDoUsuario): boolean {
	return ficha.usuario !== null && ficha.conferido && !ficha.salvando && !ficha.retirandoCpf;
}

/** Pedidos da ficha do usuário `id`; cada resposta é escrita em `ficha`. */
export class EdicaoDeUsuario {
	#controle: AbortController | null = null;

	constructor(
		private readonly id: number,
		private readonly ficha: FichaDoUsuario,
		private readonly servico: ServicoDeUsuario
	) {}

	/** Busca o detalhe; enquanto ele não chega, não dá para gravar. */
	async carregar(): Promise<void> {
		this.#controle?.abort();
		const atual = new AbortController();
		this.#controle = atual;
		this.ficha.conferido = false;
		this.ficha.erroAoCarregar = '';
		try {
			const detalhe = await this.servico.buscar(this.id, atual.signal);
			if (atual.signal.aborted) return;
			this.ficha.opcoes = detalhe.orgaos_options;
			this.#receber(detalhe.usuario);
			this.ficha.conferido = true;
		} catch (falha) {
			if (!atual.signal.aborted && !semSessao(falha)) this.#aoFalharACarga(falha);
		}
	}

	/** Grava a ficha; `true` = gravou (quem chamou sai da tela). */
	async salvar(): Promise<boolean> {
		if (!podeGravarFicha(this.ficha) || !this.ficha.usuario) return false;
		this.ficha.salvando = true;
		this.ficha.erro = '';
		try {
			await this.servico.salvar(
				this.id,
				payloadDeEdicao(this.ficha.rascunho, this.ficha.usuario.govbr_link_locked)
			);
			this.ficha.concluido = true;
			return true;
		} catch (falha) {
			this.ficha.salvando = false;
			if (!semSessao(falha)) this.ficha.erro = mensagemDoErro(falha, 'Falha ao salvar o usuário.');
			return false;
		}
	}

	/** Retira CPF e vínculo gov.br; `true` = retirou. O resto da edição continua. */
	async retirarCpf(): Promise<boolean> {
		if (this.ficha.retirandoCpf || this.ficha.salvando) return false;
		this.ficha.retirandoCpf = true;
		this.ficha.erro = '';
		try {
			const { usuario } = await this.servico.retirarCpf(this.id);
			// O CPF digitado e ainda não salvo sai junto: a pessoa pediu para retirá-lo.
			this.ficha.rascunho.cpf_govbr = this.ficha.original.cpf_govbr;
			this.#receber(usuario);
			// Detalhe pedido antes da retirada traria o CPF de volta: pede outro.
			if (!this.ficha.conferido) void this.carregar();
			return true;
		} catch (falha) {
			if (!semSessao(falha)) this.ficha.erro = mensagemDoErro(falha, 'Falha ao retirar o CPF.');
			return false;
		} finally {
			this.ficha.retirandoCpf = false;
		}
	}

	/** A tela saiu: a resposta que ainda viria não interessa mais. */
	encerrar(): void {
		this.#controle?.abort();
	}

	#receber(novo: AdminUser): void {
		const valores = valoresDoUsuario(novo, this.ficha.opcoes);
		this.ficha.rascunho = this.ficha.temBase
			? rebasearRascunho(this.ficha.original, this.ficha.rascunho, valores)
			: { ...valores };
		this.ficha.original = valores;
		this.ficha.usuario = novo;
		this.ficha.temBase = true;
	}

	#aoFalharACarga(falha: unknown): void {
		if (falha instanceof ApiClientError && falha.code === 'not_found') {
			this.ficha.usuario = null;
			this.ficha.naoEncontrado = true;
			return;
		}
		// Falha de rede traz o texto do navegador, em inglês ("Failed to fetch").
		this.ficha.erroAoCarregar =
			falha instanceof ApiClientError
				? mensagemDoErro(falha, ERRO_AO_CARREGAR)
				: ERRO_AO_CARREGAR;
	}
}
