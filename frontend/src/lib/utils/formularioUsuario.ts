/**
 * Formulário de usuário (Admin): valores do form e payload de criação/edição,
 * os MESMOS para o desktop (`UserForm`) e o celular (`usuarios-mobile/`), para as
 * regras de envio não divergirem entre as duas telas.
 *
 * Exemplo:
 *   const valores = valoresDoUsuario(detalhe.usuario, detalhe.orgaos_options);
 *   await updateAdminUser(id, payloadDeEdicao(valores, detalhe.usuario.govbr_link_locked));
 */

import type {
	AdminOrgaoOption,
	AdminUser,
	AdminUserCreatePayload,
	AdminUserOrgaoVinculo,
	AdminUserUpdatePayload
} from '$lib/types/adminUsers';
import { vinculosFromRefs } from '$lib/utils/orgaoPapel';

export interface ValoresDoUsuario {
	name: string;
	username: string;
	orgao: string;
	cpf_govbr: string;
	password: string;
	is_admin: boolean;
	orgaos: AdminUserOrgaoVinculo[];
}

/** Formulário vazio (criação, ou edição antes de o detalhe chegar). */
export function valoresVazios(): ValoresDoUsuario {
	return {
		name: '',
		username: '',
		orgao: '',
		cpf_govbr: '',
		password: '',
		is_admin: false,
		orgaos: []
	};
}

/** Valores do form a partir do usuário carregado; a senha nunca vem do servidor. */
export function valoresDoUsuario(
	usuario: AdminUser,
	opcoes: readonly AdminOrgaoOption[]
): ValoresDoUsuario {
	return {
		name: usuario.name ?? '',
		username: usuario.username ?? '',
		orgao: usuario.orgao ?? '',
		cpf_govbr: usuario.cpf_govbr ?? '',
		password: '',
		is_admin: usuario.is_admin,
		orgaos: vinculosFromRefs(usuario.orgaos, new Set(opcoes.map((opcao) => opcao.id)))
	};
}

export function payloadDeCriacao(valores: ValoresDoUsuario): AdminUserCreatePayload {
	return {
		username: valores.username.trim(),
		name: valores.name.trim(),
		password: valores.password,
		orgao: valores.orgao.trim() || undefined,
		is_admin: valores.is_admin,
		cpf_govbr: valores.cpf_govbr.trim() || undefined,
		orgaos: valores.orgaos
	};
}

/** `cpfTravado`: vínculo gov.br ativo, o CPF não é editável e não vai no payload. */
export function payloadDeEdicao(
	valores: ValoresDoUsuario,
	cpfTravado: boolean
): AdminUserUpdatePayload {
	const payload: AdminUserUpdatePayload = {
		name: valores.name.trim(),
		orgao: valores.orgao.trim() || undefined,
		is_admin: valores.is_admin,
		orgaos: valores.orgaos
	};
	// Senha só é enviada quando preenchida (preserva a existente).
	if (valores.password) payload.password = valores.password;
	if (!cpfTravado) payload.cpf_govbr = valores.cpf_govbr.trim();
	return payload;
}
