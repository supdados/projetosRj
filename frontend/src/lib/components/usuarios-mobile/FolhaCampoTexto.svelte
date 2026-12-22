<script lang="ts">
	/**
	 * Folha que edita UM campo de texto da ficha do usuário. "OK" (ou Enter) só
	 * devolve o valor ao rascunho; quem grava é o botão do rodapé da ficha. Campo
	 * obrigatório vazio apaga o "OK"; `validar` devolve o erro mostrado embaixo.
	 *
	 * Exemplo:
	 *   <FolhaCampoTexto open={folha} campo={CAMPOS.name} valor={rascunho.name}
	 *     onConfirmar={(novo) => (rascunho.name = novo)} onFechar={fechar} />
	 */
	import { tick, untrack } from 'svelte';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import type { CampoDaFicha } from './campos';

	interface Props {
		open: boolean;
		campo: CampoDaFicha;
		/** Com o que a folha abre. */
		valor: string;
		validar?: (valor: string) => string | null;
		onConfirmar: (valor: string) => void;
		onFechar: () => void;
	}

	let { open, campo, valor, validar, onConfirmar, onFechar }: Props = $props();

	const erroId = $props.id();
	let texto = $state('');
	let erro = $state<string | null>(null);
	let entrada = $state<HTMLInputElement | null>(null);

	const vazio = $derived(campo.obrigatorio && texto.trim() === '');

	// Cada abertura parte do rascunho e já com o teclado; só `open` dispara.
	$effect(() => {
		if (!open) return;
		untrack(() => {
			texto = valor;
			erro = null;
		});
		void tick().then(() => entrada?.focus());
	});

	function confirmar(): void {
		if (vazio) return;
		// Espaço em volta faz parte da senha; nos outros campos é descuido.
		const novo = campo.tipo === 'senha' ? texto : texto.trim();
		erro = validar?.(novo) ?? null;
		if (erro) return;
		onConfirmar(novo);
		onFechar();
	}

	function aoEnviar(evento: SubmitEvent): void {
		evento.preventDefault();
		confirmar();
	}
</script>

<FolhaInferior
	{open}
	titulo={campo.rotulo}
	{onFechar}
	acao={{ rotulo: 'OK', aoTocar: confirmar, desativada: vazio }}
>
	<form class="campo" onsubmit={aoEnviar}>
		<input
			bind:this={entrada}
			bind:value={texto}
			oninput={() => (erro = null)}
			type={campo.tipo === 'senha' ? 'password' : 'text'}
			inputmode={campo.tipo === 'numero' ? 'numeric' : undefined}
			autocomplete={campo.tipo === 'senha' ? 'new-password' : 'off'}
			autocapitalize={campo.tipo === 'nome' ? 'words' : campo.tipo === 'texto' ? 'sentences' : 'none'}
			autocorrect="off"
			spellcheck="false"
			enterkeyhint="done"
			placeholder={campo.exemplo}
			aria-label={campo.rotulo}
			aria-required={campo.obrigatorio}
			aria-invalid={erro !== null}
			aria-describedby={erro ? erroId : undefined}
		/>
		{#if erro}<p id={erroId} class="erro" role="alert">{erro}</p>{/if}
	</form>
</FolhaInferior>

<style>
	.campo {
		padding: 4px 20px 8px;
	}
	input {
		width: 100%;
		height: 44px;
		padding: 0 12px;
		border: 0;
		border-radius: 12px;
		background: var(--campo-mobile);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
	}
	input::placeholder {
		color: var(--ds-color-neutral-400);
	}
	input:focus {
		outline: 2px solid var(--ds-color-focus-ring);
		outline-offset: 0;
	}
	.erro {
		margin: 8px 0 0;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-danger-600);
	}
</style>
