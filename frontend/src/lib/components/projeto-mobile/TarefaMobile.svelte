<script lang="ts">
	/**
	 * Detalhe da TAREFA no app mobile (tela cheia dentro do projeto), no topo
	 * "5 + 7 + 6" aprovado em 07/12/2026: voltar e "⋯"; o cabeçalho em cartão
	 * (`TarefaCabecalho`: "Tarefa #N", situação em pílula, o nome tirado da
	 * descrição e o resto em 3 linhas com "Ler mais", que abre o leitor em tela
	 * cheia; no pé, o projeto e o código da etapa); os campos em grade
	 * (`TarefaCartaoDetalhes`); o cartão de anexos e a seção de comentários,
	 * que termina na linha "Adicionar comentário +" (abre a folha de página de
	 * escrever). No rodapé, sozinho como na etapa, o botão do próximo passo
	 * (Iniciar / Pedir validação / Finalizar; some sem passo). O container
	 * esconde a barra de abas enquanto esta tela está aberta.
	 *
	 * O pé do cabeçalho abre a etapa da tarefa (`onAbrirEtapa`) ou, sem etapa,
	 * o projeto (`onAbrirProjeto`). O "Editar" do leitor (só com a ação
	 * "Editar descrição") fecha o leitor e abre a mesma folha "Descrição".
	 *
	 * Dados e gravações pelos endpoints do drawer do desktop (store
	 * `createTaskDrawerStore`): `GET /api/tarefas/<id>/detalhe`, `/status`,
	 * `/campos`, `/responsaveis`, `/mover-etapa`, `/comentarios`, `/anexos`.
	 * O que a API não deixa fazer fica parado (ver `TarefaCartaoDetalhes`);
	 * recusas do servidor aparecem perto de onde a pessoa tocou.
	 *
	 * O "⋯" da barra (só com alguma ação permitida, `acoesDaTarefa`) abre
	 * Editar descrição e Excluir tarefa (`TarefaAcoesMobile`); excluída, a
	 * tela volta para a de origem (`onVoltar`). Tocar num comentário ou anexo
	 * com ação permitida abre a folha dele (`TarefaItensAcoes`).
	 *
	 * "Adicionar anexo" só para quem edita a tarefa (`podeAdicionarAnexo`, a
	 * trava do `AttachmentsPanel` do drawer do desktop).
	 *
	 * Tela própria: margem lateral e respiro do topo (safe area) vêm daqui.
	 * `onMudou` avisa quem mostra a lista (situação, prioridade, tipo,
	 * responsáveis ou etapa mudaram).
	 *
	 * Exemplo:
	 *   <TarefaMobile tarefaId={538} projetoId={114} projetoTitulo="Sistema Conselho de Usuários"
	 *     etapasDoProjeto={dados.etapas} onVoltar={() => (tarefaAberta = null)}
	 *     onMudou={() => versaoTarefas++} onAbrirEtapa={abrirEtapa} onAbrirProjeto={abrirResumo} />
	 */
	import { tick, untrack } from 'svelte';
	import TarefaCabecalho from '$lib/components/tarefa-mobile/TarefaCabecalho.svelte';
	import TarefaCartaoDetalhes from '$lib/components/tarefa-mobile/TarefaCartaoDetalhes.svelte';
	import TarefaCartaoAnexos from '$lib/components/tarefa-mobile/TarefaCartaoAnexos.svelte';
	import TarefaComentarios from '$lib/components/tarefa-mobile/TarefaComentarios.svelte';
	import TarefaComentarioFolha from '$lib/components/tarefa-mobile/TarefaComentarioFolha.svelte';
	import TarefaFolhasDoDetalhe from '$lib/components/tarefa-mobile/TarefaFolhasDoDetalhe.svelte';
	import TarefaPassoDoRodape from '$lib/components/tarefa-mobile/TarefaPassoDoRodape.svelte';
	import TarefaAcoesMobile from '$lib/components/tarefa-mobile/TarefaAcoesMobile.svelte';
	import TarefaItensAcoes from '$lib/components/tarefa-mobile/TarefaItensAcoes.svelte';
	import LeitorDoTexto from '$lib/components/mobile/LeitorDoTexto.svelte';
	import { gravarSituacao } from '$lib/components/tarefa-mobile/tarefaAcoes';
	import { createTaskDrawerStore } from '$lib/stores/taskDrawer';
	import { avisoMobile } from '$lib/stores/avisoMobile';
	import { acoesDaTarefa } from '$lib/utils/acoesDoDetalheMobile';
	import { acoesDoAnexo, podeAdicionarAnexo } from '$lib/utils/acoesComentarioAnexoMobile';
	import {
		codigoDaEtapaNoProjeto,
		codigoDaTarefa,
		type EtapaNaTabela
	} from '$lib/utils/topoDoDetalheMobile';
	import {
		ACEITA_NO_ANEXO,
		alturaDoPassoNoRodape,
		erroDeTamanhoDoAnexo,
		proximoPassoDaTarefa,
		type CampoDaTarefa,
		type ProximoPasso
	} from '$lib/utils/tarefaMobile';

	interface Props {
		tarefaId: number;
		projetoId: number;
		projetoTitulo: string;
		/** Todas as etapas do projeto (o código "3.19" da etapa da tarefa). */
		etapasDoProjeto: readonly EtapaNaTabela[];
		onVoltar: () => void;
		onMudou?: () => void;
		/** Pé do cabeçalho com etapa: abre a etapa. */
		onAbrirEtapa?: (etapaId: number) => void;
		/** Pé do cabeçalho sem etapa: abre o projeto. */
		onAbrirProjeto?: () => void;
	}

	let {
		tarefaId,
		projetoId,
		projetoTitulo,
		etapasDoProjeto,
		onVoltar,
		onMudou,
		onAbrirEtapa,
		onAbrirProjeto
	}: Props = $props();

	const store = createTaskDrawerStore();
	const tituloComentariosId = $props.id();

	let folha = $state<'situacao' | CampoDaTarefa | null>(null);
	let avancando = $state(false);
	let erroDoPasso = $state<string | null>(null);
	let anexando = $state(false);
	let erroDoAnexo = $state<string | null>(null);
	let folhaComentario = $state(false);
	let enviandoComentario = $state(false);
	let erroDoComentario = $state<string | null>(null);
	let seletorDeArquivo = $state<HTMLInputElement | null>(null);
	let acoesAbertas = $state(false);
	let acoesDosItens = $state<ReturnType<typeof TarefaItensAcoes>>();
	let menuDaTarefa = $state<ReturnType<typeof TarefaAcoesMobile>>();
	let lendo = $state(false);
	/** "Editar" do leitor: a folha "Descrição" abre quando o leitor terminar de sair. */
	let editarAoSairDoLeitor = false;

	const detalhe = $derived($store.detail);
	const acoes = $derived(detalhe ? acoesDaTarefa(detalhe.permissions) : []);
	const anexoTemAcoes = $derived(detalhe ? acoesDoAnexo(detalhe.permissions).length > 0 : false);
	const podeAnexar = $derived(detalhe ? podeAdicionarAnexo(detalhe.permissions) : false);
	const passo = $derived(
		detalhe ? proximoPassoDaTarefa(detalhe.status, detalhe.permissions.can_finalize) : null
	);
	const codigoDaEtapa = $derived(
		detalhe?.etapa ? codigoDaEtapaNoProjeto(projetoId, etapasDoProjeto, detalhe.etapa.id) : null
	);
	const podeEditarTexto = $derived(acoes.includes('editar'));
	/** Altura do botão do passo no rodapé, para o respiro do fim e a base do aviso. */
	const fixosDoRodape = $derived(alturaDoPassoNoRodape(passo !== null));

	$effect(() => {
		const id = tarefaId;
		untrack(() => abrir(id));
	});

	// Sai da tela: fecha a store (descarta pedidos em voo).
	$effect(() => () => store.discardAndClose());

	// Sem barra de abas aqui: o aviso fica logo acima do botão do passo.
	$effect(() => {
		const raiz = document.documentElement;
		const anterior = raiz.style.getPropertyValue('--aviso-base');
		const base = `calc(var(--menu-base, 12px) + ${fixosDoRodape + 12}px)`;
		raiz.style.setProperty('--aviso-base', base);
		return () => {
			if (anterior) raiz.style.setProperty('--aviso-base', anterior);
			else raiz.style.removeProperty('--aviso-base');
		};
	});

	function abrir(id: number): void {
		folha = null;
		folhaComentario = false;
		acoesAbertas = false;
		lendo = false;
		erroDoPasso = erroDoAnexo = erroDoComentario = null;
		window.scrollTo(0, 0);
		void store.open(id, { mode: 'list' });
	}

	/** Pé do cabeçalho: a etapa da tarefa ou, sem etapa, o projeto. */
	function abrirContexto(): void {
		const etapaId = detalhe?.etapa?.id ?? null;
		if (etapaId !== null) onAbrirEtapa?.(etapaId);
		else onAbrirProjeto?.();
	}

	function editarPeloLeitor(): void {
		editarAoSairDoLeitor = true;
		lendo = false;
	}

	function aoSairDoLeitor(): void {
		if (!editarAoSairDoLeitor) return;
		editarAoSairDoLeitor = false;
		menuDaTarefa?.abrirEdicao();
	}

	/** A folha de situação é outro caminho para o mesmo passo: a recusa anterior sai. */
	function abrirSituacao(): void {
		erroDoPasso = null;
		folha = 'situacao';
	}

	async function avancar(proximo: ProximoPasso): Promise<void> {
		erroDoPasso = null;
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

	/** A recusa anterior não reaparece numa folha nova. */
	function abrirComentario(): void {
		erroDoComentario = null;
		folhaComentario = true;
	}

	/** Grava pela store (a lista atualiza sozinha); com sucesso, fecha e mostra o novo. */
	async function comentar(texto: string): Promise<boolean> {
		if (enviandoComentario) return false;
		enviandoComentario = true;
		erroDoComentario = null;
		const ok = await store.addComment(texto);
		enviandoComentario = false;
		if (!ok) {
			erroDoComentario = $store.error ?? 'Não foi possível adicionar o comentário.';
			return false;
		}
		folhaComentario = false;
		avisoMobile.mostrar({ texto: 'Comentário adicionado' });
		await tick();
		document
			.querySelector('[data-comentario]:last-of-type')
			?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
		return true;
	}
</script>

<div class="tela" style:--fixos-do-rodape={`${fixosDoRodape}px`}>
	<TarefaCabecalho
		detalhe={detalhe ?? null}
		{projetoTitulo}
		{codigoDaEtapa}
		{onVoltar}
		onAcoes={acoes.length > 0 ? () => (acoesAbertas = true) : undefined}
		onSituacao={abrirSituacao}
		onLerMais={() => (lendo = true)}
		onPe={(detalhe?.etapa ? onAbrirEtapa : onAbrirProjeto) ? abrirContexto : undefined}
	/>

	{#if $store.status === 'error'}
		<div class="falha" role="alert">
			<p>{$store.error ?? 'Não foi possível carregar a tarefa.'}</p>
			<button type="button" class="tentar" onclick={() => abrir(tarefaId)}>Tentar de novo</button>
		</div>
	{:else if !detalhe}
		<p class="carregando" role="status">Carregando tarefa…</p>
	{:else}
		<div class="cartoes">
			<TarefaCartaoDetalhes {detalhe} onEditar={(campo) => (folha = campo)} />
			<TarefaCartaoAnexos
				anexos={detalhe.anexos}
				enviando={anexando}
				erro={erroDoAnexo}
				onAdicionar={podeAnexar ? escolherArquivo : undefined}
				onEscolher={anexoTemAcoes ? (anexo) => acoesDosItens?.escolherAnexo(anexo) : undefined}
			/>
		</div>
		<div class="comentarios">
			<TarefaComentarios
				comentarios={detalhe.comentarios}
				tituloId={tituloComentariosId}
				onAdicionar={abrirComentario}
				onEscolher={(comentario) => acoesDosItens?.escolherComentario(comentario)}
			/>
		</div>

		<TarefaComentarioFolha
			open={folhaComentario}
			contexto={detalhe.descricao}
			enviando={enviandoComentario}
			erro={erroDoComentario}
			onEnviar={comentar}
			onCancelar={() => (folhaComentario = false)}
		/>

		<TarefaFolhasDoDetalhe
			{store}
			{detalhe}
			{projetoId}
			bind:folha
			onMudou={() => onMudou?.()}
		/>

		<TarefaItensAcoes bind:this={acoesDosItens} {store} {detalhe} />

		<TarefaAcoesMobile
			bind:this={menuDaTarefa}
			bind:aberta={acoesAbertas}
			{store}
			{detalhe}
			{projetoTitulo}
			{acoes}
			onMudou={() => onMudou?.()}
			onExcluida={onVoltar}
		/>

		<LeitorDoTexto
			open={lendo}
			titulo={codigoDaTarefa(detalhe.id)}
			contexto={projetoTitulo}
			texto={detalhe.descricao}
			onFechar={() => (lendo = false)}
			onEditar={podeEditarTexto ? editarPeloLeitor : undefined}
			aoSumir={aoSairDoLeitor}
		/>
	{/if}
</div>

{#if detalhe && passo}
	<TarefaPassoDoRodape {passo} enviando={avancando} erro={erroDoPasso} onAcionar={avancar} />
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
		/* Respiro de baixo: botão do passo no rodapé (quando há) + barra do
		   Safari + folga. */
		padding: calc(env(safe-area-inset-top) + 10px) var(--borda, 20px)
			calc(var(--menu-base, 12px) + var(--fixos-do-rodape, 0px) + 28px);
		color: var(--ds-color-neutral-900);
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
		margin-top: 12px;
	}
	.comentarios {
		margin-top: 28px;
	}
	.arquivo {
		position: fixed;
		width: 1px;
		height: 1px;
		opacity: 0;
		pointer-events: none;
	}
</style>
