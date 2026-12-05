<script lang="ts">
	/**
	 * Topo claro do Início mobile: avatar (abre a conta), "Olá, <primeiro nome>",
	 * Novidades e o sino de Notificações (os mesmos componentes do desktop, na
	 * aparência clara, com ícones de traço). Fica fixo no alto se a página rolar
	 * (tela pequena) e só então ganha o fio/sombra (`sombraAoRolar`).
	 */
	import NotificationBell from '$lib/components/NotificationBell.svelte';
	import NovidadesBotao from '$lib/components/novidades/NovidadesBotao.svelte';
	import { sombraAoRolar } from '$lib/actions/sombraAoRolar';
	import type { User } from '$lib/types/entities';
	import { iniciaisDoNome, primeiroNome } from '$lib/utils/inicioMobile';

	interface Props {
		usuario: User;
		onConta: () => void;
	}

	let { usuario, onConta }: Props = $props();

	const nomeCompleto = $derived(usuario.name?.trim() || usuario.username);
	const saudacao = $derived(`Olá, ${primeiroNome(nomeCompleto)}`);
</script>

<header class="topo" use:sombraAoRolar={'sombra'}>
	<div class="linha">
		<button
			type="button"
			class="conta"
			aria-haspopup="dialog"
			aria-label={`Sua conta: ${nomeCompleto}`}
			onclick={onConta}
		>
			{iniciaisDoNome(nomeCompleto)}
		</button>
		<h1 class="ola">{saudacao}</h1>
		<div class="icones">
			<NovidadesBotao aparencia="clara" />
			<NotificationBell userId={usuario.id} aparencia="clara" />
		</div>
	</div>
</header>

<style>
	/* Avatar de 40px numa linha de 44px (alvo de toque dos ícones): 12px acima
	   + 8px abaixo dão os 14px e 22px do desenho em volta do avatar. O espaço de
	   cima cresce com a sobra da tela (`--e`). */
	.topo {
		flex: none;
		position: sticky;
		top: 0;
		z-index: 20;
		padding: calc(env(safe-area-inset-top) + 12px + var(--e) * 0.15) 20px 8px;
		background: var(--ds-color-neutral-50);
		transition: box-shadow 0.2s ease;
	}
	/* Só com rolagem real: o conteúdo passa por baixo e o fio marca a borda. */
	.topo:global(.sombra) {
		box-shadow:
			0 0.5px 0 var(--fio-mobile),
			0 6px 16px color-mix(in srgb, var(--ds-color-neutral-900) 6%, transparent);
	}
	.linha {
		height: 44px;
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.conta {
		position: relative;
		flex: none;
		width: 40px;
		height: 40px;
		border: 0;
		border-radius: 20px;
		padding: 0;
		background: var(--ds-color-primary-700);
		color: var(--ds-color-neutral-0);
		font: inherit;
		font-size: 15px;
		line-height: 1;
		font-weight: 600;
	}
	/* Alvo de toque de 44px sem crescer o círculo. */
	.conta::after {
		content: '';
		position: absolute;
		inset: -2px;
	}
	.conta:active {
		background: var(--ds-color-primary-800);
	}
	.conta:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
	.ola {
		flex: 1;
		min-width: 0;
		margin: 0;
		font-family: inherit;
		font-size: 28px;
		line-height: 33px;
		font-weight: 700;
		letter-spacing: 0.2px;
		color: var(--ds-color-neutral-900);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	/* Botões de 44px com ícone de 22px: lado a lado, os ícones ficam a 22px um
	   do outro. As margens negativas devolvem a folga do alvo de toque, para o
	   último ícone alinhar na borda de 20px como no desenho. */
	.icones {
		flex: none;
		display: flex;
		align-items: center;
		margin: 0 -11px;
	}
	@media (prefers-reduced-motion: reduce) {
		.topo {
			transition: none;
		}
	}
</style>
