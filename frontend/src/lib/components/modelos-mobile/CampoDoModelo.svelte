<script lang="ts">
	/**
	 * Campo da folha do modelo: rótulo 13 em cima e o texto 17 embaixo, sempre
	 * inteiro (a caixa cresce com ele). Com `umaLinha` (nomes), Enter só fecha o
	 * teclado e a quebra colada vira espaço: no desktop o campo é de uma linha.
	 *
	 * Exemplo:
	 *   <CampoDoModelo rotulo="Nome da etapa" umaLinha valor={nome} onMudar={(v) => (nome = v)} />
	 */
	import { crescerComTexto } from '$lib/actions/crescerComTexto';
	import { semQuebraDeLinha } from '$lib/utils/modelosMobile';

	interface Props {
		rotulo: string;
		valor: string;
		placeholder?: string;
		umaLinha?: boolean;
		onMudar: (valor: string) => void;
	}

	let { rotulo, valor, placeholder, umaLinha = false, onMudar }: Props = $props();

	function aoDigitar(evento: Event): void {
		const texto = (evento.currentTarget as HTMLTextAreaElement).value;
		onMudar(umaLinha ? semQuebraDeLinha(texto) : texto);
	}

	function aoTeclar(evento: KeyboardEvent): void {
		if (!umaLinha || evento.key !== 'Enter') return;
		evento.preventDefault();
		(evento.currentTarget as HTMLTextAreaElement).blur();
	}
</script>

<label class="campo">
	<span class="rotulo">{rotulo}</span>
	<textarea
		rows="1"
		value={valor}
		{placeholder}
		autocomplete="off"
		enterkeyhint={umaLinha ? 'done' : undefined}
		oninput={aoDigitar}
		onkeydown={aoTeclar}
		use:crescerComTexto={valor}
	></textarea>
</label>

<style>
	.campo {
		position: relative;
		display: block;
		padding: 10px 16px 11px;
	}
	.campo:not(:last-child)::after {
		content: '';
		position: absolute;
		left: 16px;
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: bottom;
	}
	.rotulo {
		display: block;
		margin-bottom: 2px;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	textarea {
		display: block;
		width: 100%;
		min-height: 22px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		resize: none;
		overflow: hidden;
	}
	textarea::placeholder {
		color: var(--ds-color-neutral-400);
	}
	/* Campo de texto em cartão iOS: o cursor é o sinal de foco (sem anel). */
	textarea:focus {
		outline: none;
	}
</style>
