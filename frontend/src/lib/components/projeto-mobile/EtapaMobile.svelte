<script lang="ts">
	/**
	 * Detalhe da ETAPA no celular (`/projetos/<id>?etapa=<id>`): contexto
	 * "Projeto · Etapa X de N", título, pílula de situação (abre a folha de
	 * situação) e o botão do PRÓXIMO PASSO real — "Iniciar etapa"
	 * (`toggle-iniciada`) e, iniciada, "Concluir etapa" (`toggle`), com a
	 * mensagem do backend quando ele recusa. Aviso danger-50 quando vencida;
	 * Início, Fim (vermelho se vencida) e Responsável; tarefas da etapa e o
	 * comentário único da etapa.
	 *
	 * Ações só para quem edita, com o projeto fora de Finalizado e fora de
	 * reunião Google; etapa concluída não aceita tarefa nova nem comentário
	 * (regras de `assert_etapa_editavel` e da criação de tarefa).
	 */
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import EtapaTarefas from './EtapaTarefas.svelte';
	import EtapaSituacaoFolha from './EtapaSituacaoFolha.svelte';
	import ComentarioEtapaFolha from './ComentarioEtapaFolha.svelte';
	import { saveEtapaComentario, toggleEtapaDone, toggleEtapaIniciada } from '$lib/api/projectDetail';
	import { avisoMobile } from '$lib/stores/avisoMobile';
	import { situacaoDaEtapa } from '$lib/utils/situacaoMobile';
	import {
		ROTULOS_DO_FLUXO,
		chamadaDoFluxo,
		fluxoDaEtapa,
		proximoPasso,
		siglasDosResponsaveis,
		textoDoAtraso,
		type FluxoDaEtapa
	} from '$lib/utils/etapasMobile';
	import { formatIsoDatePartsBR } from '$lib/utils/dateFormat';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import type { EtapaDetail } from '$lib/types/projectDetail';

	interface Props {
		projetoId: number;
		projetoTitulo: string;
		etapa: EtapaDetail;
		posicao: { numero: number; total: number } | null;
		hojeIso: string;
		/** Editor e projeto fora de Finalizado. */
		podeEditar: boolean;
		versaoTarefas: number;
		onVoltar: () => void;
		onAbrirTarefa: (tarefaId: number) => void;
		onNovaTarefa: (etapaId: number) => void;
		onRecarregar: () => Promise<void>;
	}

	let {
		projetoId,
		projetoTitulo,
		etapa,
		posicao,
		hojeIso,
		podeEditar,
		versaoTarefas,
		onVoltar,
		onAbrirTarefa,
		onNovaTarefa,
		onRecarregar
	}: Props = $props();

	const AVISO_DO_FLUXO: Readonly<Record<FluxoDaEtapa, string>> = {
		nao_iniciada: 'Etapa marcada como não iniciada',
		em_andamento: 'Etapa iniciada',
		concluida: 'Etapa concluída'
	};

	let folhaSituacao = $state(false);
	let folhaComentario = $state(false);
	let mudando = $state(false);
	let erroDoFluxo = $state<string | null>(null);
	let salvandoComentario = $state(false);
	let erroDoComentario = $state<string | null>(null);

	const nome = $derived(etapa.descricao?.trim() || 'Etapa sem nome');
	const situacao = $derived(situacaoDaEtapa(etapa, hojeIso));
	const fluxo = $derived(fluxoDaEtapa(etapa));
	const passo = $derived(proximoPasso(etapa));
	const podeMudar = $derived(podeEditar && !etapa.is_google_meeting);
	const podeMexerNoConteudo = $derived(podeMudar && !etapa.done);
	const responsaveis = $derived(siglasDosResponsaveis(etapa));
	const comentario = $derived((etapa.comentarios ?? '').trim());
	const contexto = $derived(
		posicao ? `${projetoTitulo} · Etapa ${posicao.numero} de ${posicao.total}` : projetoTitulo
	);

	async function irPara(alvo: FluxoDaEtapa): Promise<void> {
		const chamada = chamadaDoFluxo(fluxo, alvo);
		if (chamada === null || mudando) {
			folhaSituacao = false;
			return;
		}
		mudando = true;
		erroDoFluxo = null;
		try {
			const { etapa: nova } =
				chamada === 'toggle' ? await toggleEtapaDone(etapa.id) : await toggleEtapaIniciada(etapa.id);
			folhaSituacao = false;
			avisoMobile.mostrar({ texto: AVISO_DO_FLUXO[fluxoDaEtapa(nova)] });
			await onRecarregar();
		} catch (falha) {
			if (!semSessao(falha)) erroDoFluxo = mensagemDoErro(falha, 'Não foi possível mudar a situação da etapa.');
		} finally {
			mudando = false;
		}
	}

	function abrirSituacao(): void {
		erroDoFluxo = null;
		folhaSituacao = true;
	}

	function abrirComentario(): void {
		erroDoComentario = null;
		folhaComentario = true;
	}

	async function salvarComentario(texto: string): Promise<void> {
		if (salvandoComentario) return;
		salvandoComentario = true;
		erroDoComentario = null;
		try {
			await saveEtapaComentario(etapa.id, texto);
			folhaComentario = false;
			avisoMobile.mostrar({ texto: texto ? 'Comentário salvo' : 'Comentário apagado' });
			await onRecarregar();
		} catch (falha) {
			if (!semSessao(falha)) erroDoComentario = mensagemDoErro(falha, 'Não foi possível salvar o comentário.');
		} finally {
			salvandoComentario = false;
		}
	}
</script>

<article class="etapa" aria-labelledby="etapa-titulo">
	<div class="topo">
		<BotaoIconeMobile icone="voltar" rotulo="Voltar" onToque={onVoltar} />
	</div>

	<p class="contexto">{contexto}</p>
	<h1 id="etapa-titulo" class="titulo">{nome}</h1>

	<div class="acoes">
		{#if podeMudar}
			<button type="button" class="pilula" aria-haspopup="dialog" onclick={abrirSituacao}>
				<IconeSituacao tipo="etapa" {situacao} />
				<span>{ROTULOS_DO_FLUXO[fluxo]}</span>
				<svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="m1.5 1.5 4.5 4.5 4.5-4.5" /></svg>
			</button>
			{#if passo}
				<button
					type="button"
					class="primario"
					disabled={mudando}
					aria-busy={mudando}
					onclick={() => passo && irPara(passo.alvo)}
				>
					{passo.rotulo}
				</button>
			{/if}
		{:else}
			<p class="pilula parada">
				<IconeSituacao tipo="etapa" {situacao} />
				<span>{ROTULOS_DO_FLUXO[fluxo]}</span>
			</p>
		{/if}
	</div>
	{#if erroDoFluxo && !folhaSituacao}<p class="erro" role="alert">{erroDoFluxo}</p>{/if}

	{#if situacao === 'vencida' && etapa.data_fim}
		<p class="alerta">
			<strong>{textoDoAtraso(etapa.data_fim, hojeIso)}</strong>
			O prazo era {formatIsoDatePartsBR(etapa.data_fim)}.
		</p>
	{/if}

	<div class="cartao">
		<LinhaLista
			rotulo="Início"
			valor={etapa.data_inicio ? formatIsoDatePartsBR(etapa.data_inicio) : 'Sem data'}
			tomValor={etapa.data_inicio ? 'padrao' : 'apagado'}
		/>
		<LinhaLista
			rotulo="Fim"
			valor={etapa.data_fim ? formatIsoDatePartsBR(etapa.data_fim) : 'Sem data'}
			tomValor={situacao === 'vencida' ? 'perigo' : etapa.data_fim ? 'padrao' : 'apagado'}
		/>
		<LinhaLista
			rotulo="Responsável"
			valor={responsaveis || 'Sem responsável'}
			tomValor={responsaveis ? 'padrao' : 'apagado'}
		/>
	</div>

	{#if !etapa.is_google_meeting}
		<EtapaTarefas
			{projetoId}
			etapaId={etapa.id}
			totalConhecido={etapa.task_count?.total ?? 0}
			podeAdicionar={podeMexerNoConteudo}
			versao={versaoTarefas}
			{onAbrirTarefa}
			onAdicionar={() => onNovaTarefa(etapa.id)}
		/>

		<section class="secao" aria-labelledby="etapa-comentarios">
			<h2 class="secao-titulo" id="etapa-comentarios">Comentários</h2>
			{#if comentario || podeMexerNoConteudo}
				<div class="cartao">
					{#if comentario}<p class="comentario">{comentario}</p>{/if}
					{#if podeMexerNoConteudo}
						<button type="button" class="acao" aria-haspopup="dialog" onclick={abrirComentario}>
							{comentario ? 'Editar comentário' : 'Escrever comentário'}
							<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M10 3.5v13M3.5 10h13" /></svg>
						</button>
					{/if}
				</div>
			{:else}
				<p class="vazio">Nenhum comentário ainda.</p>
			{/if}
		</section>
	{/if}
</article>

<EtapaSituacaoFolha
	open={folhaSituacao}
	atual={fluxo}
	ocupado={mudando}
	erro={erroDoFluxo}
	onEscolher={irPara}
	onFechar={() => (folhaSituacao = false)}
/>

<ComentarioEtapaFolha
	open={folhaComentario}
	etapaNome={nome}
	valorInicial={etapa.comentarios ?? ''}
	enviando={salvandoComentario}
	erro={erroDoComentario}
	onSalvar={salvarComentario}
	onCancelar={() => (folhaComentario = false)}
/>

<style>
	.topo {
		display: flex;
		justify-content: space-between;
		min-height: 36px;
	}
	.contexto {
		margin: 16px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.titulo {
		margin: 4px 0 0;
		font-size: 26px;
		line-height: 32px;
		font-weight: 700;
		letter-spacing: 0;
		overflow-wrap: anywhere;
	}
	.acoes {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 14px;
	}
	.pilula {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 38px;
		margin: 0;
		padding: 0 12px 0 9px;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 19px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		font-weight: 600;
	}
	.pilula.parada {
		padding-right: 14px;
	}
	.pilula svg path {
		fill: none;
		stroke: var(--ds-color-neutral-600);
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.primario {
		position: relative;
		height: 38px;
		padding: 0 16px;
		border: 0;
		border-radius: 19px;
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
		font: inherit;
		font-size: 17px;
		font-weight: 600;
	}
	/* Alvos de 44 sem crescer os botões de 38. */
	button.pilula::after,
	.primario::after {
		content: '';
		position: absolute;
		inset: -3px 0;
	}
	.primario:disabled {
		opacity: 0.6;
	}
	.pilula:active,
	.primario:active {
		opacity: 0.8;
	}
	.erro {
		margin: 10px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-danger-600);
	}
	.alerta {
		margin: 16px 0 0;
		padding: 12px 16px;
		border-radius: 12px;
		background: var(--ds-color-danger-50);
		color: var(--ds-color-danger-700);
		font-size: 15px;
		line-height: 20px;
	}
	.alerta strong {
		font-weight: 600;
	}
	.cartao {
		margin-top: 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.secao {
		margin-top: 24px;
	}
	.secao .cartao {
		margin-top: 0;
	}
	.secao-titulo {
		margin: 0 0 8px;
		font-size: 20px;
		line-height: 24px;
		font-weight: 700;
	}
	.comentario {
		position: relative;
		margin: 0;
		padding: 14px 16px;
		font-size: 17px;
		line-height: 22px;
		white-space: pre-line;
		overflow-wrap: anywhere;
	}
	.comentario + .acao::before {
		content: '';
		position: absolute;
		top: 0;
		left: 16px;
		right: 0;
		height: 0.5px;
		background: var(--fio-mobile, #d9dde1);
	}
	.acao {
		position: relative;
		width: 100%;
		min-height: 50px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 16px;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		text-align: left;
	}
	.acao:active {
		background: var(--ds-color-neutral-50);
	}
	.acao path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}
	.vazio {
		margin: 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.pilula:focus-visible,
	.primario:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
	.acao:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
</style>
