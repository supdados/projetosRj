<script lang="ts">
	/**
	 * Cartão de uma novidade no admin do celular: título, slug e data, interruptor
	 * Ligada/Desligada, alcance com barra e as ações do desktop. "Mostrar de novo"
	 * fica apagada com 0 vistas; sem conteúdo nesta versão não há o que
	 * pré-visualizar.
	 */
	import { temConteudoNovidade } from '$lib/novidades/conteudo';
	import type { NovidadeAdmin } from '$lib/types/novidades';
	import { alcanceDaNovidade, dataDaPublicacao, percentualDeVistas } from '$lib/utils/novidadesAdmin';
	import InterruptorMobile from '$lib/components/mobile/InterruptorMobile.svelte';
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';

	interface Props {
		item: NovidadeAdmin;
		usuariosAtivos: number;
		/** Gravação em andamento: interruptor e "Mostrar de novo" travam. */
		ocupada: boolean;
		onAlternar: () => void;
		onPreVisualizar: () => void;
		onMostrarDeNovo: () => void;
	}

	let { item, usuariosAtivos, ocupada, onAlternar, onPreVisualizar, onMostrarDeNovo }: Props =
		$props();

	const tituloId = $props.id();
	const comConteudo = $derived(temConteudoNovidade(item.slug));
</script>

<article class="cartao" aria-labelledby={tituloId}>
	<header class="cabeca">
		<h2 id={tituloId}>{item.titulo}</h2>
		<p>{item.slug} · publicada em {dataDaPublicacao(item.publicada_em)}</p>
		{#if !comConteudo}<span class="etiqueta">Sem conteúdo nesta versão</span>{/if}
	</header>
	<div class="linha">
		<InterruptorMobile
			rotulo={item.ativa ? 'Ligada' : 'Desligada'}
			rotuloAcessivel={`${item.titulo}: ${item.ativa ? 'ligada' : 'desligada'}`}
			ligado={item.ativa}
			desativado={ocupada}
			{onAlternar}
		/>
	</div>
	<div class="linha alcance">
		<span>{alcanceDaNovidade(item, usuariosAtivos)}</span>
		<div class="barra" aria-hidden="true">
			<div style:width="{percentualDeVistas(item, usuariosAtivos)}%"></div>
		</div>
	</div>
	{#if comConteudo}
		<LinhaAcaoMobile
			rotulo="Pré-visualizar"
			mais={false}
			fioAcima
			abreDialogo
			onAcionar={onPreVisualizar}
		/>
	{/if}
	<LinhaAcaoMobile
		rotulo="Mostrar de novo"
		mais={false}
		fioAcima
		abreDialogo
		desativada={ocupada || item.vistas === 0}
		onAcionar={onMostrarDeNovo}
	/>
</article>

<style>
	/* O interruptor alinha com o recuo de 16 do cartão (nas folhas é 20). */
	.cartao {
		--linha-x: 16px;
	}
	.cabeca {
		padding: 13px 16px 12px;
		overflow-wrap: anywhere;
	}
	h2 {
		margin: 0;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
	}
	.cabeca p {
		margin: 2px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.etiqueta {
		display: inline-flex;
		align-items: center;
		height: 22px;
		margin-top: 8px;
		padding: 0 7px;
		border-radius: 7px;
		background: var(--campo-mobile);
		color: var(--ds-color-neutral-600);
		font-size: 13px;
		line-height: 1;
		font-weight: 600;
	}
	.linha {
		position: relative;
	}
	.linha::before {
		content: '';
		position: absolute;
		top: 0;
		left: 16px;
		right: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: top;
	}
	.alcance {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 13px 16px 15px;
		font-size: 17px;
		line-height: 22px;
	}
	.barra {
		height: 6px;
		border-radius: 3px;
		background: var(--campo-mobile);
		overflow: hidden;
	}
	.barra div {
		height: 100%;
		border-radius: 3px;
		background: var(--ds-color-primary-600);
	}
</style>
