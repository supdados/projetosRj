<script lang="ts">
	/**
	 * Uma pessoa na lista de Usuários do celular: nome (com "Você" ao lado), login
	 * e áreas embaixo, "Principal"/"Admin" à direita. Não é a `LinhaLista` porque a
	 * etiqueta corre junto com o nome, que pode ocupar duas linhas.
	 *
	 * Exemplo: `<LinhaUsuario {usuario} href={…} ehVoce={false} onAbrir={abrir} />`
	 */
	import type { AdminUser } from '$lib/types/adminUsers';
	import { detalheDoUsuario, etiquetaDePerfil } from '$lib/utils/usuariosMobile';
	import EtiquetaMobile from './EtiquetaMobile.svelte';

	interface Props {
		usuario: AdminUser;
		href: string;
		ehVoce: boolean;
		onAbrir: (evento: MouseEvent) => void;
	}

	let { usuario, href, ehVoce, onAbrir }: Props = $props();

	const perfil = $derived(etiquetaDePerfil(usuario));
</script>

<a class="linha" {href} onclick={onAbrir}>
	<span class="textos">
		<span class="nome">
			{usuario.name}
			{#if ehVoce}<EtiquetaMobile texto="Você" />{/if}
		</span>
		<span class="detalhe">{detalheDoUsuario(usuario)}</span>
	</span>
	{#if perfil}<EtiquetaMobile texto={perfil} />{/if}
	<svg class="chevron" viewBox="0 0 7 12" width="7" height="12" aria-hidden="true">
		<path d="M1 1l5 5-5 5" />
	</svg>
</a>

<style>
	.linha {
		position: relative;
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 64px;
		padding: 10px 16px;
		color: var(--ds-color-neutral-900);
		text-decoration: none;
	}
	.linha::after {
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
	.linha:last-child::after {
		display: none;
	}
	.linha:active {
		background: var(--ds-color-neutral-50);
	}
	.textos {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.nome {
		font-size: 17px;
		line-height: 22px;
		overflow-wrap: anywhere;
	}
	.detalhe {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.chevron {
		flex: none;
		color: var(--ds-color-neutral-400);
	}
	.chevron path {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.linha:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
</style>
