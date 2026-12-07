<script lang="ts">
	/**
	 * Topo claro do Início mobile: avatar (abre a conta), "Olá, <primeiro nome>",
	 * a lupa da Busca e o sino de Notificações (o mesmo componente do desktop, na
	 * aparência clara, com ícone de traço, polling e ponto). O toque no sino abre
	 * a página Notificações (`/notificacoes`), não o menu suspenso do desktop.
	 * Fica fixo no alto se a página rolar (tela pequena) e só então ganha o
	 * fio/sombra (`sombraAoRolar`).
	 *
	 * As Novidades moraram aqui; agora ficam na folha da conta. Por isso o avatar
	 * ganha o ponto laranja enquanto houver novidade não vista (padrão de apps
	 * que guardam o "o que há de novo" no perfil, ex.: Notion).
	 *
	 * A lupa abre `/busca` com o teclado já de pé (`anteciparTeclado`: no iPhone
	 * o teclado só sobe se o foco nascer no toque) e marca a entrada como aberta
	 * daqui (`interno`), para o "Cancelar" da busca voltar pelo histórico.
	 */
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import NotificationBell from '$lib/components/NotificationBell.svelte';
	import { anteciparTeclado } from '$lib/actions/tecladoAntecipado';
	import { sombraAoRolar } from '$lib/actions/sombraAoRolar';
	import { temConteudoNovidade } from '$lib/novidades/conteudo';
	import { temNovidadeNaoVista } from '$lib/novidades/selecao';
	import { novidades } from '$lib/stores/novidades';
	import type { User } from '$lib/types/entities';
	import { iniciaisDoNome, primeiroNome } from '$lib/utils/inicioMobile';

	interface Props {
		usuario: User;
		onConta: () => void;
	}

	let { usuario, onConta }: Props = $props();

	const nomeCompleto = $derived(usuario.name?.trim() || usuario.username);
	const saudacao = $derived(`Olá, ${primeiroNome(nomeCompleto)}`);
	const naoVista = $derived(temNovidadeNaoVista($novidades.itens, temConteudoNovidade));
	const rotuloDaConta = $derived(
		`Sua conta: ${nomeCompleto}${naoVista ? ' (há novidade não vista)' : ''}`
	);
	const hrefDaBusca = `${base}/busca`;
	const hrefDasNotificacoes = `${base}/notificacoes`;

	function abrirBusca(evento: MouseEvent): void {
		// Clique com modificador (nova aba etc.) segue o link comum.
		if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
		evento.preventDefault();
		anteciparTeclado();
		void goto(hrefDaBusca, { state: { interno: true } as App.PageState });
	}
</script>

<header class="topo" use:sombraAoRolar={'sombra'}>
	<div class="linha">
		<button type="button" class="conta" aria-haspopup="dialog" aria-label={rotuloDaConta} onclick={onConta}>
			{iniciaisDoNome(nomeCompleto)}
			{#if naoVista}<span class="ponto" aria-hidden="true"></span>{/if}
		</button>
		<h1 class="ola">{saudacao}</h1>
		<div class="icones">
			<a class="lupa" href={hrefDaBusca} aria-label="Buscar" onclick={abrirBusca}>
				<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true">
					<circle cx="10.6" cy="10.6" r="6.6" />
					<path d="m15.5 15.5 5 5" />
				</svg>
			</a>
			<NotificationBell userId={usuario.id} aparencia="clara" href={hrefDasNotificacoes} />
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
		background: var(--fundo-mobile);
		transition: box-shadow 0.2s ease;
	}
	/* Só com rolagem real: o conteúdo passa por baixo e o fio marca a borda. */
	.topo:global(.sombra) {
		box-shadow:
			0 var(--fio-largura) 0 var(--fio-mobile),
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
	/* Novidade não vista: o ponto laranja que o botão Novidades tinha, no canto
	   do avatar, com anel da cor do fundo que o descola do círculo. */
	.ponto {
		position: absolute;
		top: -1px;
		right: -1px;
		width: 12px;
		height: 12px;
		border-radius: 6px;
		background: var(--ds-color-warning-300);
		box-shadow: 0 0 0 2px var(--fundo-mobile);
	}
	/* Lupa: o mesmo alvo de 44 e traço de 22 do sino ao lado. */
	.lupa {
		width: 44px;
		height: 44px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 22px;
		color: var(--ds-color-neutral-900);
	}
	.lupa:active {
		background: color-mix(in srgb, var(--ds-color-neutral-900) 8%, transparent);
	}
	.lupa:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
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
