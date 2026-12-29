<script lang="ts">
	/**
	 * Topo do projeto no celular, numa linha só (`TopoMobile`): voltar para a
	 * página de origem (`voltarPara`; padrão: lista de Projetos), "ID - nome" com
	 * a área embaixo, a estrela de favorito (coleção de sistema "Favoritos", o
	 * mesmo mecanismo da lista do desktop) e o "⋯" das ações
	 * (`ProjetoAcoesMobile`).
	 */
	import { base } from '$app/paths';
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import { ancora } from '$lib/observacao/mencoesNaTela';
	import TopoMobile from '$lib/components/mobile/TopoMobile.svelte';

	interface Props {
		projetoId: number;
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

	let { projetoId, titulo, area, favorito, onFavoritar, voltarPara, onAcoes }: Props = $props();
</script>

<TopoMobile
	{titulo}
	tituloId="projeto-mobile-titulo"
	nome
	codigo={projetoId}
	voltar={{ rotulo: 'Voltar', href: voltarPara ?? `${base}/projetos` }}
	detalhe={area ? linhaDaArea : undefined}
>
	{#snippet acoes()}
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
	{/snippet}
</TopoMobile>

{#snippet linhaDaArea()}<span data-mencao={ancora({ tipo: 'area', id: 'area' })}>{area}</span>{/snippet}
