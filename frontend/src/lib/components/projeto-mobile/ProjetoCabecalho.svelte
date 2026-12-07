<script lang="ts">
	/**
	 * Cabeçalho do projeto no celular: voltar (círculo) para a página de origem
	 * (`voltarPara`; padrão: lista de Projetos), a estrela de favorito (coleção de sistema "Favoritos", o mesmo
	 * mecanismo da lista do desktop) e o "⋯" das ações do projeto
	 * (`ProjetoAcoesMobile`); título 28 bold em até 2 linhas e a área do projeto
	 * em 15 cinza.
	 */
	import { base } from '$app/paths';
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';

	interface Props {
		titulo: string;
		area: string;
		/** `null` enquanto o estado da estrela não chegou (botão desativado). */
		favorito: boolean | null;
		onFavoritar: () => void;
		/** Destino do voltar (página de onde a pessoa veio); padrão: `/projetos`. */
		voltarPara?: string;
		/** Abre a folha de ações do "⋯"; ausente = sem o botão. */
		onAcoes?: () => void;
	}

	let { titulo, area, favorito, onFavoritar, voltarPara, onAcoes }: Props = $props();
</script>

<header class="cabecalho">
	<div class="botoes">
		<BotaoIconeMobile icone="voltar" rotulo="Voltar" href={voltarPara ?? `${base}/projetos`} />
		<div class="direita">
			<BotaoIconeMobile
				icone="estrela"
				rotulo="Favorito"
				pressionado={favorito === true}
				desativado={favorito === null}
				onToque={onFavoritar}
			/>
			{#if onAcoes}
				<BotaoIconeMobile icone="mais" rotulo="Mais ações" abre="dialog" onToque={onAcoes} />
			{/if}
		</div>
	</div>
	<h1 class="titulo" id="projeto-mobile-titulo">{titulo}</h1>
	{#if area}<p class="area">{area}</p>{/if}
</header>

<style>
	.botoes {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	/* 12 entre os círculos de 36: os alvos de toque (36 + 5 de cada lado) não se sobrepõem. */
	.direita {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.titulo {
		margin: 12px 0 0;
		font-size: 28px;
		line-height: 34px;
		font-weight: 700;
		letter-spacing: 0;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.area {
		margin: 4px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
</style>
