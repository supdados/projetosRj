<script lang="ts">
	/**
	 * "Apagar modelo?" no celular: os textos do desktop e a frase a digitar, com
	 * o botão apagado até ela estar certa. A recusa do servidor aparece aqui
	 * mesmo, como no diálogo do desktop.
	 *
	 * Exemplo:
	 *   <ApagarModeloConfirmacao open={apagar} nome={modelo.name} {ocupado} {erro}
	 *     onConfirmar={apagarModelo} onCancelar={() => (apagar = false)} />
	 */
	import ConfirmacaoMobile from '$lib/components/mobile/ConfirmacaoMobile.svelte';
	import { FRASE_DE_APAGAR_MODELO, fraseDeApagarConfere } from '$lib/utils/modelosMobile';

	interface Props {
		open: boolean;
		nome: string;
		ocupado: boolean;
		erro: string | null;
		onConfirmar: () => void;
		onCancelar: () => void;
	}

	let { open, nome, ocupado, erro, onConfirmar, onCancelar }: Props = $props();

	const idDoRotulo = $props.id();
	let frase = $state('');

	$effect(() => {
		if (open) frase = '';
	});

	/** Enter só fecha o teclado: apagar exige o toque no botão, como no desktop. */
	function aoTeclar(evento: KeyboardEvent): void {
		if (evento.key !== 'Enter') return;
		evento.preventDefault();
		(evento.currentTarget as HTMLInputElement).blur();
	}
</script>

<ConfirmacaoMobile
	{open}
	titulo="Apagar modelo?"
	mensagem={`Você está prestes a apagar "${nome}" e todas as suas etapas. Esta ação não pode ser desfeita.`}
	rotuloConfirmar={ocupado ? 'Apagando…' : 'Apagar modelo'}
	rotuloCancelar="Cancelar"
	perigo
	comCampo
	confirmarDesativado={!fraseDeApagarConfere(frase)}
	{ocupado}
	{onConfirmar}
	onCancelar={() => !ocupado && onCancelar()}
>
	{#snippet conteudo()}
		<div class="frase">
			<p id={idDoRotulo}>Digite <strong>{FRASE_DE_APAGAR_MODELO}</strong> para liberar o botão</p>
			<input
				type="text"
				bind:value={frase}
				disabled={ocupado}
				autocomplete="off"
				autocapitalize="none"
				spellcheck="false"
				enterkeyhint="done"
				aria-labelledby={idDoRotulo}
				onkeydown={aoTeclar}
			/>
			{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
		</div>
	{/snippet}
</ConfirmacaoMobile>

<style>
	.frase {
		padding: 0 16px 14px;
		text-align: center;
		box-shadow: inset 0 calc(-1 * var(--fio-largura)) 0 var(--fio-mobile);
	}
	p {
		margin: 0;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	strong {
		font-weight: 600;
		color: var(--ds-color-neutral-900);
	}
	input {
		width: 100%;
		height: 40px;
		margin-top: 10px;
		padding: 0 12px;
		border: 0;
		border-radius: 12px;
		background: var(--campo-mobile);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
	}
	input:focus {
		outline: 2px solid var(--ds-color-focus-ring);
		outline-offset: 0;
	}
	.erro {
		margin-top: 10px;
		color: var(--ds-color-danger-600);
	}
</style>
