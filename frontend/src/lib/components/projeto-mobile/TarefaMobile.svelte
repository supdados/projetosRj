<script lang="ts">
	/**
	 * Detalhe da TAREFA no app mobile (tela cheia dentro do projeto): voltar,
	 * contexto (projeto), título, pílula de situação + próximo passo, cartão de
	 * detalhes, cartão de anexos, comentários e o campo de comentário fixo no
	 * rodapé (o container esconde a barra de abas enquanto esta tela está
	 * aberta).
	 *
	 * Dados e gravações pelos endpoints do drawer do desktop (store
	 * `createTaskDrawerStore`): `GET /api/tarefas/<id>/detalhe`, `/status`,
	 * `/campos`, `/responsaveis`, `/mover-etapa`, `/comentarios`, `/anexos`.
	 * O que a API não deixa fazer fica parado (ver `TarefaCartaoDetalhes`);
	 * recusas do servidor aparecem perto de onde a pessoa tocou.
	 *
	 * Tela própria: margem lateral e respiro do topo (safe area) vêm daqui.
	 * `onMudou` avisa quem mostra a lista (situação, prioridade, tipo,
	 * responsáveis ou etapa mudaram).
	 *
	 * Exemplo:
	 *   <TarefaMobile tarefaId={538} projetoId={114} projetoTitulo="Sistema Conselho de Usuários"
	 *     onVoltar={() => (tarefaAberta = null)} onMudou={() => versaoTarefas++} />
	 */
	import { tick, untrack } from 'svelte';
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import TarefaCabecalho from '$lib/components/tarefa-mobile/TarefaCabecalho.svelte';
	import TarefaCartaoDetalhes from '$lib/components/tarefa-mobile/TarefaCartaoDetalhes.svelte';
	import TarefaCartaoAnexos from '$lib/components/tarefa-mobile/TarefaCartaoAnexos.svelte';
	import TarefaComentarios from '$lib/components/tarefa-mobile/TarefaComentarios.svelte';
	import TarefaCampoComentario from '$lib/components/tarefa-mobile/TarefaCampoComentario.svelte';
	import TarefaFolhasDoDetalhe from '$lib/components/tarefa-mobile/TarefaFolhasDoDetalhe.svelte';
	import { gravarSituacao } from '$lib/components/tarefa-mobile/tarefaAcoes';
	import { createTaskDrawerStore } from '$lib/stores/taskDrawer';
	import {
		ACEITA_NO_ANEXO,
		erroDeTamanhoDoAnexo,
		proximoPassoDaTarefa,
		type CampoDaTarefa,
		type ProximoPasso
	} from '$lib/utils/tarefaMobile';

	interface Props {
		tarefaId: number;
		projetoId: number;
		projetoTitulo: string;
		onVoltar: () => void;
		onMudou?: () => void;
	}

	let { tarefaId, projetoId, projetoTitulo, onVoltar, onMudou }: Props = $props();

	const store = createTaskDrawerStore();
	const tituloComentariosId = $props.id();

	let folha = $state<'situacao' | CampoDaTarefa | null>(null);
	let avancando = $state(false);
	let erroDoPasso = $state<string | null>(null);
	let anexando = $state(false);
	let erroDoAnexo = $state<string | null>(null);
	let enviandoComentario = $state(false);
	let erroDoComentario = $state<string | null>(null);
	let seletorDeArquivo = $state<HTMLInputElement | null>(null);

	const detalhe = $derived($store.detail);
	const passo = $derived(
		detalhe ? proximoPassoDaTarefa(detalhe.status, detalhe.permissions.can_finalize) : null
	);

	$effect(() => {
		const id = tarefaId;
		untrack(() => abrir(id));
	});

	// Sai da tela: fecha a store (descarta pedidos em voo).
	$effect(() => () => store.discardAndClose());

	// Sem barra de abas aqui: o aviso desce para logo acima do campo fixo.
	$effect(() => {
		const raiz = document.documentElement;
		const anterior = raiz.style.getPropertyValue('--aviso-base');
		raiz.style.setProperty('--aviso-base', 'calc(var(--menu-base, 12px) + 64px)');
		return () => {
			if (anterior) raiz.style.setProperty('--aviso-base', anterior);
			else raiz.style.removeProperty('--aviso-base');
		};
	});

	function abrir(id: number): void {
		folha = null;
		erroDoPasso = erroDoAnexo = erroDoComentario = null;
		window.scrollTo(0, 0);
		void store.open(id, { mode: 'list' });
	}

	async function avancar(proximo: ProximoPasso): Promise<void> {
		avancando = true;
		erroDoPasso = await gravarSituacao(store, tarefaId, proximo.destino);
		avancando = false;
		if (!erroDoPasso) onMudou?.();
	}

	function escolherArquivo(): void {
		erroDoAnexo = null;
		seletorDeArquivo?.click();
	}

	async function enviarArquivo(evento: Event): Promise<void> {
		const campo = evento.currentTarget as HTMLInputElement;
		const arquivo = campo.files?.[0];
		campo.value = '';
		if (!arquivo) return;
		erroDoAnexo = erroDeTamanhoDoAnexo(arquivo.size);
		if (erroDoAnexo) return;
		anexando = true;
		const ok = await store.uploadAttachment(arquivo);
		anexando = false;
		if (!ok) erroDoAnexo = $store.error ?? 'Não foi possível enviar o anexo.';
	}

	async function comentar(texto: string): Promise<boolean> {
		enviandoComentario = true;
		erroDoComentario = null;
		const ok = await store.addComment(texto);
		enviandoComentario = false;
		if (!ok) {
			erroDoComentario = $store.error ?? 'Não foi possível adicionar o comentário.';
			return false;
		}
		await tick();
		document
			.querySelector('[data-comentario]:last-of-type')
			?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
		return true;
	}
</script>

<div class="tela">
	<nav class="barra" aria-label="Tarefa">
		<BotaoIconeMobile icone="voltar" rotulo="Voltar" onToque={onVoltar} />
	</nav>

	{#if $store.status === 'error'}
		<p class="contexto">{projetoTitulo}</p>
		<div class="falha" role="alert">
			<p>{$store.error ?? 'Não foi possível carregar a tarefa.'}</p>
			<button type="button" class="tentar" onclick={() => abrir(tarefaId)}>Tentar de novo</button>
		</div>
	{:else if !detalhe}
		<p class="contexto">{projetoTitulo}</p>
		<p class="carregando" role="status">Carregando tarefa…</p>
	{:else}
		<TarefaCabecalho
			contexto={projetoTitulo}
			titulo={detalhe.descricao}
			status={detalhe.status}
			{passo}
			ocupado={avancando}
			erro={erroDoPasso}
			onAbrirSituacao={() => (folha = 'situacao')}
			onPasso={avancar}
		/>
		<div class="cartoes">
			<TarefaCartaoDetalhes {detalhe} onEditar={(campo) => (folha = campo)} />
			<TarefaCartaoAnexos
				anexos={detalhe.anexos}
				enviando={anexando}
				erro={erroDoAnexo}
				onAdicionar={escolherArquivo}
			/>
		</div>
		<div class="comentarios">
			<TarefaComentarios comentarios={detalhe.comentarios} tituloId={tituloComentariosId} />
			{#if erroDoComentario}<p class="erro" role="alert">{erroDoComentario}</p>{/if}
		</div>

		<TarefaFolhasDoDetalhe
			{store}
			{detalhe}
			{projetoId}
			bind:folha
			onMudou={() => onMudou?.()}
		/>
	{/if}
</div>

{#if detalhe}
	<TarefaCampoComentario
		enviando={enviandoComentario}
		{anexando}
		onEnviar={comentar}
		onAnexar={escolherArquivo}
	/>
{/if}
<input
	bind:this={seletorDeArquivo}
	class="arquivo"
	type="file"
	accept={ACEITA_NO_ANEXO}
	tabindex="-1"
	aria-hidden="true"
	onchange={enviarArquivo}
/>

<style>
	.tela {
		display: flex;
		flex-direction: column;
		/* Respiro de baixo: campo fixo (52) + barra do Safari + folga. */
		padding: calc(env(safe-area-inset-top) + 10px) var(--borda, 20px)
			calc(var(--menu-base, 12px) + 52px + 28px);
		color: var(--ds-color-neutral-900);
	}
	.barra {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 44px;
		margin-left: -4px;
	}
	.contexto {
		margin: 16px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.carregando,
	.falha p {
		margin: 24px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.tentar {
		min-height: 44px;
		margin-top: 4px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		font-weight: 600;
	}
	.tentar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 8px;
	}
	.cartoes {
		display: flex;
		flex-direction: column;
		gap: 12px;
		margin-top: 16px;
	}
	.comentarios {
		margin-top: 28px;
	}
	.erro {
		margin: 8px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-danger-600);
	}
	.arquivo {
		position: fixed;
		width: 1px;
		height: 1px;
		opacity: 0;
		pointer-events: none;
	}
</style>
