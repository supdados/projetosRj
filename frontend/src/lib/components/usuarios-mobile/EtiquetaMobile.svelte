<script lang="ts">
	/**
	 * Etiqueta neutra pequena (13 semibold) da área Usuários: "Você", "Principal",
	 * "Admin", "dentro de SUPIM", motivo do convite órfão.
	 *
	 * Exemplo: `<EtiquetaMobile texto="Você" />`
	 */
	interface Props {
		texto: string;
	}

	let { texto }: Props = $props();
</script>

<span class="etiqueta">{texto}</span>

<style>
	.etiqueta {
		flex: none;
		display: inline-flex;
		align-items: center;
		height: 22px;
		padding: 0 7px;
		border-radius: 7px;
		background: var(--campo-mobile);
		color: var(--ds-color-neutral-600);
		font-size: 13px;
		line-height: 1;
		font-weight: 600;
		white-space: nowrap;
		vertical-align: 1px;
	}
</style>
