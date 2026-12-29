/**
 * Regras PURAS de Admin › Usuários no celular (`components/usuarios-mobile/`):
 * lista agrupada por letra, etiquetas, contagem, o que mudou no rascunho da
 * ficha, quem pode o quê e o CPF que nunca mostra os dígitos gravados.
 *
 * Exemplo:
 *   agruparPorLetra(usuarios) // → [{ letra: 'A', usuarios: [...] }, { letra: 'B', … }]
 */

import type { AdminOrgaoOption, AdminUser, AdminUserOrgaoVinculo } from '$lib/types/adminUsers';
import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
import type { ValoresDoUsuario } from '$lib/utils/formularioUsuario';
import { canGrantAdmin, type GrantTarget, type GrantViewer } from '$lib/utils/adminGrant';
import { papelLabel } from '$lib/utils/orgaoPapel';
import { ancestraisDoOrgao } from '$lib/utils/orgaoEscopo';
import {
	buildOrgaoTree,
	caminhoCurtoDaArea,
	computeOrgaoCoverage,
	normalizeSearchText,
	textoDoCaminhoCurto
} from '$lib/utils/orgaoTree';

// --- Lista ---------------------------------------------------------------

export interface GrupoDeUsuarios {
	letra: string;
	usuarios: AdminUser[];
}

/** Inicial sem acento, maiúscula; nome que não começa por letra cai em "#". */
export function letraDoNome(nome: string): string {
	const inicial = normalizeSearchText(nome.trim()).charAt(0).toUpperCase();
	return /[A-Z]/.test(inicial) ? inicial : '#';
}

/**
 * Agrupa na ordem do servidor, que ignora acento e caixa. Nome fora da ordem (a
 * lista mudou entre duas páginas) entra no grupo já aberto: a letra não se repete.
 */
export function agruparPorLetra(usuarios: readonly AdminUser[]): GrupoDeUsuarios[] {
	const porLetra = new Map<string, AdminUser[]>();
	for (const usuario of usuarios) {
		const letra = letraDoNome(usuario.name);
		const grupo = porLetra.get(letra);
		if (grupo) grupo.push(usuario);
		else porLetra.set(letra, [usuario]);
	}
	return [...porLetra].map(([letra, lista]) => ({ letra, usuarios: lista }));
}

/** Junta páginas sem repetir ninguém (a lista pode andar entre dois pedidos). */
export function juntarPaginas(paginas: readonly (readonly AdminUser[])[]): AdminUser[] {
	const porId = new Map<number, AdminUser>();
	for (const usuario of paginas.flat()) {
		if (!porId.has(usuario.id)) porId.set(usuario.id, usuario);
	}
	return [...porId.values()];
}

/** 2ª linha: "login · SIGLA (Papel), …", como as colunas do desktop. */
export function detalheDoUsuario(usuario: AdminUser): string {
	const areas = usuario.orgaos.map((area) => `${area.sigla} (${papelLabel(area.papel)})`);
	return `${usuario.username} · ${areas.length > 0 ? areas.join(', ') : 'Sem área definida'}`;
}

/** Etiqueta de perfil; o perfil padrão não ganha nenhuma. */
export function etiquetaDePerfil(usuario: AdminUser): 'Principal' | 'Admin' | null {
	if (usuario.is_super_admin) return 'Principal';
	return usuario.is_admin ? 'Admin' : null;
}

/** "68 usuários"; com filtro, "6 de 68 usuários" (`totalGeral` = sem filtro). */
export function textoDaContagem(total: number, totalGeral: number | null, comFiltro: boolean): string {
	const base = comFiltro && totalGeral !== null ? totalGeral : total;
	const unidade = base === 1 ? 'usuário' : 'usuários';
	return comFiltro && totalGeral !== null ? `${total} de ${base} ${unidade}` : `${total} ${unidade}`;
}

/** Áreas do Admin no formato das folhas de área do app. */
export function opcoesDeArea(opcoes: readonly AdminOrgaoOption[]): OrgaoSelectOption[] {
	return opcoes.map((opcao) => ({
		value: opcao.id,
		label: opcao.sigla,
		sigla: opcao.sigla,
		nome: opcao.nome,
		pai_id: opcao.pai_id
	}));
}

/** Caminho curto ("em SETD › GABSEC"), que separa as siglas repetidas; `null` no 1º nível. */
export function caminhoDaArea(id: number, areas: readonly OrgaoSelectOption[]): string | null {
	const porId = new Map(areas.map((area) => [area.value, area]));
	const ancestrais = ancestraisDoOrgao(id, areas)
		.reverse()
		.flatMap((ancestral) => porId.get(ancestral) ?? []);
	return textoDoCaminhoCurto(caminhoCurtoDaArea(ancestrais));
}

// --- Memória da lista (voltar da ficha reabre no mesmo ponto) -------------

export interface ListaLembrada {
	busca: string;
	areaId: number | null;
	usuarios: AdminUser[];
	pagina: number;
	totalDePaginas: number;
	total: number;
	totalGeral: number | null;
}

let lembrada: ListaLembrada | null = null;

export function listaLembrada(): ListaLembrada | null {
	return lembrada;
}

export function lembrarLista(lista: ListaLembrada | null): void {
	lembrada = lista;
}

/** Tira da memória quem acabou de ser excluído: a volta à lista não o mostra. */
export function esquecerUsuario(id: number): void {
	if (!lembrada?.usuarios.some((usuario) => usuario.id === id)) return;
	lembrada = {
		...lembrada,
		usuarios: lembrada.usuarios.filter((usuario) => usuario.id !== id),
		total: lembrada.total - 1,
		totalGeral: lembrada.totalGeral === null ? null : lembrada.totalGeral - 1
	};
}

// --- Rascunho da ficha ---------------------------------------------------

/** Mesmo mínimo e mesmo texto de `services/password_policy.py`. */
export const TAMANHO_MINIMO_DA_SENHA = 8;
export const ERRO_SENHA_CURTA = `A senha deve ter no mínimo ${TAMANHO_MINIMO_DA_SENHA} caracteres.`;

/** Erro da senha digitada; vazia não é erro (na edição mantém a atual). */
export function erroDaSenha(senha: string): string | null {
	return senha !== '' && senha.length < TAMANHO_MINIMO_DA_SENHA ? ERRO_SENHA_CURTA : null;
}

/** Mesmas áreas com os mesmos papéis; a ordem não importa para o servidor. */
function mesmosVinculos(
	a: readonly AdminUserOrgaoVinculo[],
	b: readonly AdminUserOrgaoVinculo[]
): boolean {
	const papeis = new Map(a.map((vinculo) => [vinculo.orgao_id, vinculo.papel]));
	return a.length === b.length && b.every((vinculo) => papeis.get(vinculo.orgao_id) === vinculo.papel);
}

/**
 * Junta área por área: a que a pessoa mexeu (incluiu, tirou, trocou o papel) fica
 * como ela deixou; as outras seguem o servidor. Trocar a lista inteira apagaria,
 * sem ninguém pedir, um vínculo criado enquanto a ficha estava aberta.
 */
function rebasearVinculos(
	original: readonly AdminUserOrgaoVinculo[],
	rascunho: readonly AdminUserOrgaoVinculo[],
	novo: readonly AdminUserOrgaoVinculo[]
): AdminUserOrgaoVinculo[] {
	const papeis = (lista: readonly AdminUserOrgaoVinculo[]) =>
		new Map(lista.map((vinculo) => [vinculo.orgao_id, vinculo.papel]));
	const [antes, agora, servidor] = [papeis(original), papeis(rascunho), papeis(novo)];
	return [...new Set([...agora.keys(), ...servidor.keys()])].flatMap((id) => {
		const papel = antes.get(id) === agora.get(id) ? servidor.get(id) : agora.get(id);
		return papel ? [{ orgao_id: id, papel }] : [];
	});
}

function mesmoCampo<K extends keyof ValoresDoUsuario>(
	campo: K,
	a: ValoresDoUsuario,
	b: ValoresDoUsuario
): boolean {
	return campo === 'orgaos' ? mesmosVinculos(a.orgaos, b.orgaos) : a[campo] === b[campo];
}

export function rascunhoMudou(original: ValoresDoUsuario, rascunho: ValoresDoUsuario): boolean {
	const campos = Object.keys(original) as (keyof ValoresDoUsuario)[];
	return campos.some((campo) => !mesmoCampo(campo, original, rascunho));
}

export function podeSalvarUsuario(original: ValoresDoUsuario, rascunho: ValoresDoUsuario): boolean {
	return (
		rascunho.name.trim() !== '' &&
		erroDaSenha(rascunho.password) === null &&
		rascunhoMudou(original, rascunho)
	);
}

export function podeCriarUsuario(rascunho: ValoresDoUsuario): boolean {
	return (
		rascunho.name.trim() !== '' &&
		rascunho.username.trim() !== '' &&
		rascunho.password !== '' &&
		erroDaSenha(rascunho.password) === null
	);
}

/**
 * O servidor respondeu com o usuário atualizado e a pessoa já tinha mexido na
 * ficha: campo mexido fica; campo intocado passa a valer o do servidor.
 */
export function rebasearRascunho(
	original: ValoresDoUsuario,
	rascunho: ValoresDoUsuario,
	novo: ValoresDoUsuario
): ValoresDoUsuario {
	const mexido = (campo: keyof ValoresDoUsuario): boolean => !mesmoCampo(campo, original, rascunho);
	return {
		name: mexido('name') ? rascunho.name : novo.name,
		username: novo.username,
		orgao: mexido('orgao') ? rascunho.orgao : novo.orgao,
		cpf_govbr: mexido('cpf_govbr') ? rascunho.cpf_govbr : novo.cpf_govbr,
		password: rascunho.password,
		is_admin: mexido('is_admin') ? rascunho.is_admin : novo.is_admin,
		orgaos: mexido('orgaos')
			? rebasearVinculos(original.orgaos, rascunho.orgaos, novo.orgaos)
			: novo.orgaos
	};
}

/** Edição não salva, à espera da tela da outra largura (`chave`: id ou "novo"). */
export interface RascunhoGuardado {
	chave: number | 'novo';
	original: ValoresDoUsuario;
	rascunho: ValoresDoUsuario;
}

let guardado: RascunhoGuardado | null = null;

/**
 * Girar o aparelho cruza os 768px e o layout troca de shell, o que remonta a
 * página: sem isto a edição em andamento sumiria. Só na memória e só se mudou algo.
 */
export function guardarRascunho(
	chave: number | 'novo',
	original: ValoresDoUsuario,
	rascunho: ValoresDoUsuario
): void {
	guardado = rascunhoMudou(original, rascunho) ? { chave, original, rascunho } : null;
}

/** Entrega UMA vez: a edição (com a senha digitada) não fica na memória. */
export function retomarRascunho(chave: number | 'novo'): RascunhoGuardado | null {
	const pendente = guardado;
	guardado = null;
	return pendente?.chave === chave ? pendente : null;
}

// --- CPF -----------------------------------------------------------------

export const CPF_MASCARADO = '•••.•••.•••-••';
export const CPF_VINCULADO = 'CPF já cadastrado — vinculado por gov.br';

/**
 * Texto do CPF na ficha: o gravado só aparece como estado ou máscara; o que a
 * pessoa acabou de digitar aparece como digitado, para ela poder conferir.
 */
export function textoDoCpf(gravado: string, noRascunho: string, travado: boolean): string {
	if (travado) return CPF_VINCULADO;
	return noRascunho !== '' && noRascunho === gravado ? CPF_MASCARADO : noRascunho;
}

/** Com o que a folha do CPF abre: nunca com os dígitos gravados. */
export function cpfParaEditar(gravado: string, noRascunho: string): string {
	return noRascunho === gravado ? '' : noRascunho;
}

/** "OK" da folha com o campo vazio mantém o CPF gravado (apagar é "Retirar CPF"). */
export function cpfDepoisDeEditar(gravado: string, digitado: string): string {
	return digitado.trim() || gravado;
}

// --- Permissões e vínculos -----------------------------------------------

/**
 * Quem vê o interruptor Administrador: só o administrador principal, e nunca na
 * ficha do próprio principal (o servidor recusa tirar o perfil dele).
 * `alvo = null` é a criação.
 */
export function podeAlternarAdmin(
	quemVe: GrantViewer | null | undefined,
	alvo: GrantTarget | null
): boolean {
	return canGrantAdmin(quemVe) && !alvo?.is_super_admin;
}

/** "7 vínculos · cobre 27 unidades" (vinculadas + herdadas, como o desktop). */
export function textoDosVinculos(
	opcoes: readonly AdminOrgaoOption[],
	vinculos: readonly AdminUserOrgaoVinculo[]
): string {
	const arvore = buildOrgaoTree(opcoes.map((opcao) => ({ value: opcao.id, pai_id: opcao.pai_id })));
	const cobertura = computeOrgaoCoverage(arvore, new Set(vinculos.map((v) => v.orgao_id)));
	const cobertas = [...cobertura.values()].filter((area) => area.state !== 'none').length;
	const vinculo = vinculos.length === 1 ? 'vínculo' : 'vínculos';
	return `${vinculos.length} ${vinculo} · cobre ${cobertas} ${cobertas === 1 ? 'unidade' : 'unidades'}`;
}
