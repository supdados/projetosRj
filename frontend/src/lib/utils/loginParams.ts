/**
 * Parâmetros de URL da tela de login e montagem dos links que levam a ela.
 *
 * O `next` (destino depois do login) é só REPASSADO ao servidor: vai no campo
 * oculto do formulário e na query do `/login/govbr`. Quem valida é o Flask
 * (`safe_internal_path`); o cliente nunca navega para ele. Mesmo assim, só um
 * caminho interno chega ao campo oculto (defesa em profundidade): um `next`
 * como `https://<host>//evil.com` já virou open redirect no sucesso do login
 * local, quando o servidor validava uma vez só.
 *
 * Exemplo:
 *   const { next, localAberto } = readLoginUrlState($page.url);
 *   const href = buildGovbrLoginHref(next);
 */

/** Rota de login do Flask (imutável: o OAuth do Gov.br depende dela). */
const LOGIN_PATH = '/login';

/** Início do fluxo Gov.br no Flask (imutável). */
const GOVBR_LOGIN_PATH = '/login/govbr';

/** Teto do `next` aceito da URL; acima disso é lixo e é descartado. */
export const MAX_LOGIN_NEXT_LENGTH = 2048;

/** Estado da tela de login lido da query string. */
export interface LoginUrlState {
	/**
	 * Destino pedido (`?next=`) como caminho interno (`/x?y`); `''` quando
	 * ausente, longo demais ou fora da origem da página.
	 */
	next: string;
	/** `?local=1`: abre o formulário de usuário e senha sem esperar o toggle. */
	localAberto: boolean;
}

/**
 * Reduz o `next` a `pathname + search` da PRÓPRIA origem, ou `''`.
 *
 * O parser WHATWG é o mesmo do navegador: trata `\` como `/` e resolve
 * `//host`, então o que ele diz ser outra origem é outra origem. URL absoluto
 * da própria origem (o `login_required` do Flask manda `request.url`) vira
 * caminho relativo; caminho que começa com `//` (protocol-relative) é
 * descartado.
 *
 * Exemplo:
 *   toInternalNext('https://app.rj/projetos/1?a=b', 'https://app.rj'); // '/projetos/1?a=b'
 *   toInternalNext('https://app.rj//evil.com', 'https://app.rj');      // ''
 */
function toInternalNext(raw: string, origin: string): string {
	let destino: URL;
	try {
		destino = new URL(raw, origin);
	} catch {
		return '';
	}
	if (destino.origin !== origin) return '';
	const caminho = `${destino.pathname}${destino.search}`;
	if (caminho.startsWith('//') || caminho.length > MAX_LOGIN_NEXT_LENGTH) return '';
	return caminho;
}

/**
 * Lê `next` e `local` da URL da tela de login.
 *
 * Exemplo:
 *   readLoginUrlState(new URL('https://app.rj/login?local=1&next=%2Fprojetos%2F1'));
 *   // { next: '/projetos/1', localAberto: true }
 */
export function readLoginUrlState(url: URL): LoginUrlState {
	const bruto = (url.searchParams.get('next') ?? '').trim();
	const foraDoLimite = bruto === '' || bruto.length > MAX_LOGIN_NEXT_LENGTH;
	return {
		next: foraDoLimite ? '' : toInternalNext(bruto, url.origin),
		localAberto: url.searchParams.get('local') === '1'
	};
}

/**
 * Link do botão "Entrar com gov.br", levando o `next` adiante quando houver.
 *
 * Exemplo:
 *   buildGovbrLoginHref('');            // '/login/govbr'
 *   buildGovbrLoginHref('/projetos/1'); // '/login/govbr?next=%2Fprojetos%2F1'
 */
export function buildGovbrLoginHref(next: string): string {
	if (next === '') return GOVBR_LOGIN_PATH;
	return `${GOVBR_LOGIN_PATH}?next=${encodeURIComponent(next)}`;
}

/** `true` quando o caminho já é a tela de login (ou algo sob `/login/`). */
function isLoginPath(pathname: string): boolean {
	return pathname === LOGIN_PATH || pathname.startsWith(`${LOGIN_PATH}/`);
}

/**
 * Caminho de `/login` que preserva a tela atual como `next`, para o usuário
 * voltar a ela depois de entrar. Sem `next` quando já está no login (evita
 * `next` apontando para o próprio login) ou quando o caminho não é interno.
 *
 * Exemplo:
 *   buildLoginRedirectPath('/projetos/5', '?aba=etapas');
 *   // '/login?next=%2Fprojetos%2F5%3Faba%3Detapas'
 *   buildLoginRedirectPath('/login', '?local=1'); // '/login'
 */
export function buildLoginRedirectPath(pathname: string, search: string): string {
	// `??` defensivo: chamado com `window.location`, que em teste (stub parcial)
	// ou ambiente exótico pode vir sem `pathname`/`search`.
	const caminho = pathname ?? '';
	if (!caminho.startsWith('/') || isLoginPath(caminho)) return LOGIN_PATH;
	return `${LOGIN_PATH}?next=${encodeURIComponent(`${caminho}${search ?? ''}`)}`;
}
