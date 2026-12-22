<script lang="ts">
	/**
	 * Admin › Novidades no celular (até 767px): um cartão por novidade, com tudo à
	 * mostra (`NovidadeAdminCartao`). Só apresentação: a página
	 * (`routes/(app)/admin/novidades`) carrega e grava; aqui mora apenas a
	 * pergunta de "Mostrar de novo", na folha de confirmação do app.
	 */
	import { base } from '$app/paths';
	import type { NovidadeAdmin, NovidadesAdminData } from '$lib/types/novidades';
	import { contagemDeNovidades, mensagemDeMostrarDeNovo } from '$lib/utils/novidadesAdmin';
	import CartaoErroMobile from '$lib/components/mobile/CartaoErroMobile.svelte';
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import ConfirmacaoMobile from '$lib/components/mobile/ConfirmacaoMobile.svelte';
	import SubpaginaMobile from '$lib/components/mobile/SubpaginaMobile.svelte';
	import IconeNovidades from '$lib/components/novidades/IconeNovidades.svelte';
	import NovidadeAdminCartao from './NovidadeAdminCartao.svelte';

	interface Props {
		dados: NovidadesAdminData | null;
		estado: 'loading' | 'ready' | 'error';
		erro: string;
		podeTentar: boolean;
		/**
		 * Slug da novidade com gravação em andamento. Trava todos os cartões: a página
		 * guarda um slug só, e duas gravações juntas podem recarregar a lista fora de ordem.
		 */
		ocupado: string | null;
		onRecarregar: () => void;
		onAlternar: (item: NovidadeAdmin) => void;
		onPreVisualizar: (item: NovidadeAdmin) => void;
		/** Já confirmado. */
		onMostrarDeNovo: (item: NovidadeAdmin) => void;
	}

	let {
		dados,
		estado,
		erro,
		podeTentar,
		ocupado,
		onRecarregar,
		onAlternar,
		onPreVisualizar,
		onMostrarDeNovo
	}: Props = $props();

	// O item fica depois de fechar: a folha ainda mostra o texto enquanto sai.
	let itemDaPergunta = $state.raw<NovidadeAdmin | null>(null);
	let perguntando = $state(false);

	function perguntar(item: NovidadeAdmin): void {
		itemDaPergunta = item;
		perguntando = true;
	}

	function confirmar(): void {
		perguntando = false;
		if (itemDaPergunta) onMostrarDeNovo(itemDaPergunta);
	}
</script>

<SubpaginaMobile
	titulo="Novidades"
	voltar={{ rotulo: 'Voltar para Administração', href: `${base}/administracao` }}
	carregando={estado === 'loading'}
>
	{#if estado === 'loading'}
		<div class="cartoes" aria-hidden="true">
			{#each { length: 2 } as _, indice (indice)}
				<div class="cartao esqueleto"><span></span><span></span></div>
			{/each}
		</div>
		<p class="sr-only" role="status">Carregando novidades…</p>
	{:else if estado === 'error'}
		<CartaoErroMobile mensagem={erro} onTentar={podeTentar ? onRecarregar : undefined} />
	{:else if dados && dados.novidades.length === 0}
		<CartaoVazio texto="Nenhuma novidade cadastrada.">
			{#snippet iconeProprio()}
				<span class="icone"><IconeNovidades tamanho={40} traco={1.4} /></span>
			{/snippet}
		</CartaoVazio>
	{:else if dados}
		<div class="cartoes">
			<p class="contagem">{contagemDeNovidades(dados.novidades.length)}</p>
			{#each dados.novidades as item (item.slug)}
				<NovidadeAdminCartao
					{item}
					usuariosAtivos={dados.usuarios_ativos}
					ocupada={ocupado !== null}
					onAlternar={() => onAlternar(item)}
					onPreVisualizar={() => onPreVisualizar(item)}
					onMostrarDeNovo={() => perguntar(item)}
				/>
			{/each}
		</div>
	{/if}
</SubpaginaMobile>

<ConfirmacaoMobile
	open={perguntando}
	titulo={`Mostrar "${itemDaPergunta?.titulo ?? ''}" de novo?`}
	mensagem={mensagemDeMostrarDeNovo(itemDaPergunta?.vistas ?? 0)}
	rotuloConfirmar="Mostrar de novo"
	rotuloCancelar="Cancelar"
	onConfirmar={confirmar}
	onCancelar={() => (perguntando = false)}
/>

<style>
	.cartoes {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.contagem {
		margin: 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.esqueleto {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 8px;
		min-height: 92px;
		padding: 0 16px;
	}
	.esqueleto span {
		width: 34%;
		height: 14px;
		border-radius: 7px;
		background: var(--ds-color-neutral-100);
	}
	.esqueleto span + span {
		width: 72%;
		height: 12px;
	}
	.icone {
		display: flex;
		color: var(--ds-color-neutral-400);
	}
</style>
