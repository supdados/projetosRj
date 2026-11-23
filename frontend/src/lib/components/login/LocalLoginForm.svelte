<script lang="ts">
	/**
	 * Formulário de usuário e senha da tela de login. Portado de
	 * templates/auth/login.html:243-272 (campos) e :302-309 (olho da senha), com o
	 * estilo de static/css/auth/login.css:363-489 em tokens da régua.
	 *
	 * `required` nos dois campos só para o leitor de tela anunciar "obrigatório"
	 * (como na tela antiga): o `novalidate` desliga o balão nativo e a checagem
	 * fica em `aoEnviar`. O olho da senha troca só o `aria-label` (sem
	 * `aria-pressed`: rótulo que alterna + estado "pressionado" soaria
	 * contraditório — "Ocultar senha, pressionado" com a senha à mostra).
	 *
	 * POST NATIVO para `/login` (sem fetch, sem `use:enhance`): o router do Kit não
	 * intercepta POST, e o servidor responde com redirect (PRG 303 nos erros, com o
	 * aviso em flash; 302 para o destino no sucesso). O `csrf_token` vai no corpo
	 * porque o CSRFProtect do Flask valida o campo do formulário — antes era o
	 * script do base.html que o injetava em todo form. `id`, `method`, `action` e
	 * os `name` dos campos são contrato com o Flask (`routes/login_form_feedback.py`),
	 * conferido por tests/routes/test_login_form_source_contract.py.
	 *
	 * Exemplo:
	 *   <LocalLoginForm next="/projetos/1" autofocus />
	 */
	import AppIcon from '$lib/components/AppIcon.svelte';
	import { currentCsrfToken } from '$lib/api/client';
	import { flash } from '$lib/stores/flash';

	interface Props {
		/** Destino depois do login (campo oculto `next`; o servidor valida). */
		next: string;
		/** Foca o usuário ao montar/virar `true`, se nenhum outro campo tiver o foco. */
		autofocus?: boolean;
	}

	let { next, autofocus = false }: Props = $props();

	const CAMPOS_OBRIGATORIOS = 'Usuário e senha são obrigatórios.';

	// Lido uma vez: o token da página vale para este envio (o servidor gira a
	// sessão no login, e a página seguinte já vem com outro shell).
	const csrfToken = currentCsrfToken() ?? '';

	let usuario = $state('');
	let senha = $state('');
	let senhaVisivel = $state(false);
	let enviando = $state(false);
	let usuarioEl = $state<HTMLInputElement | null>(null);
	let senhaEl = $state<HTMLInputElement | null>(null);

	/**
	 * Foca o campo de usuário sem rolar ancestrais: durante o `slide` de abertura
	 * o wrapper tem `overflow:hidden`, e o foco com rolagem deslocaria o conteúdo.
	 */
	export function focusUsername(): void {
		usuarioEl?.focus({ preventScroll: true });
	}

	/** `true` quando nada além do `<body>` está focado (não rouba foco de ninguém). */
	function focoLivre(): boolean {
		const ativo = document.activeElement;
		return ativo === null || ativo === document.body;
	}

	$effect(() => {
		if (!autofocus || !usuarioEl || !focoLivre()) return;
		focusUsername();
	});

	/** Primeiro campo vazio na ordem da tela, ou `null` se os dois estão preenchidos. */
	function primeiroCampoVazio(): HTMLInputElement | null {
		if (usuario.trim() === '') return usuarioEl;
		if (senha === '') return senhaEl;
		return null;
	}

	function aoEnviar(event: SubmitEvent): void {
		const vazio = primeiroCampoVazio();
		if (vazio) {
			event.preventDefault();
			flash.warning(CAMPOS_OBRIGATORIOS);
			vazio.focus();
			return;
		}
		// Sem preventDefault: o navegador segue com o POST nativo.
		enviando = true;
	}

	// Voltar pelo histórico restaura a página do bfcache com o botão ainda em
	// "Entrando…"; `persisted` distingue essa restauração de uma carga nova.
	function aoReexibirPagina(event: PageTransitionEvent): void {
		if (event.persisted) enviando = false;
	}

	const rotuloCls = 'mb-1.5 block text-xs font-semibold uppercase tracking-caps text-text-muted';
	// `lp-input-wrap` fica literal no markup (não aqui) para o CSS com escopo enxergá-la.
	const caixaCls =
		'relative flex items-center rounded-lg border-[1.5px] border-border-subtle bg-surface-muted transition-ui duration-fast focus-within:border-brand focus-within:bg-surface';
	const iconeCls = 'flex w-[42px] shrink-0 justify-center text-text-muted';
	const inputCls =
		'h-[46px] min-w-0 flex-1 border-0 bg-transparent p-0 pr-2 text-base text-text-primary outline-none placeholder:text-text-muted placeholder:opacity-70';
</script>

<svelte:window onpageshow={aoReexibirPagina} />

<form
	id="lpLocalForm"
	method="POST"
	action="/login"
	autocomplete="off"
	novalidate
	class="pt-[18px]"
	onsubmit={aoEnviar}
>
	<input type="hidden" name="csrf_token" value={csrfToken} />
	<input type="hidden" name="next" value={next} />

	<div class="mb-4">
		<label class={rotuloCls} for="lp-username">Usuário</label>
		<div class="lp-input-wrap {caixaCls}">
			<span class={iconeCls}><AppIcon id="usuario" size={18} /></span>
			<input
				bind:this={usuarioEl}
				bind:value={usuario}
				id="lp-username"
				type="text"
				name="username"
				class={inputCls}
				placeholder="Usuário"
				required
				autocomplete="username"
				autocapitalize="none"
				spellcheck="false"
			/>
		</div>
	</div>

	<div class="mb-4">
		<label class={rotuloCls} for="lp-password">Senha</label>
		<div class="lp-input-wrap {caixaCls}">
			<span class={iconeCls}><AppIcon id="cadeado" size={18} /></span>
			<input
				bind:this={senhaEl}
				bind:value={senha}
				id="lp-password"
				type={senhaVisivel ? 'text' : 'password'}
				name="password"
				class={inputCls}
				placeholder="••••••••"
				required
				autocomplete="current-password"
			/>
			<button
				type="button"
				id="lpPwToggle"
				class="flex h-[46px] shrink-0 items-center rounded-r-lg pl-2 pr-3.5 text-text-muted transition-ui duration-fast hover:text-brand focus:outline-none focus-visible:text-brand focus-visible:ring-2 focus-visible:ring-brand"
				aria-label={senhaVisivel ? 'Ocultar senha' : 'Mostrar senha'}
				aria-controls="lp-password"
				onclick={() => (senhaVisivel = !senhaVisivel)}
			>
				<AppIcon id={senhaVisivel ? 'olho-riscado' : 'olho'} size={18} />
			</button>
		</div>
	</div>

	<button
		type="submit"
		class="mt-5 block h-12 w-full rounded-lg bg-brand text-base font-semibold text-on-brand transition-ui duration-fast hover:bg-brand-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-80"
		disabled={enviando}
		aria-busy={enviando}
	>
		{enviando ? 'Entrando…' : 'Entrar'}
	</button>
</form>

<style>
	/* Anel suave do campo em foco (era rgba(0,90,146,.12)). `ring-brand/12` não
	   compila: as cores do tema são var(...), daí o color-mix explícito. */
	.lp-input-wrap:focus-within {
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--ds-color-focus-ring) 14%, transparent);
	}
</style>
