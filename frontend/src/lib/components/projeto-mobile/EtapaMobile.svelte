<script lang="ts">
	/**
	 * Detalhe da ETAPA no celular (`/projetos/<id>?etapa=<id>`), desenho 1C de
	 * 05/12/2026: contexto "Projeto · Etapa X de N" e título; aviso danger-50
	 * quando vencida; cartão de detalhes com Situação (1ª linha, abre a folha
	 * de situação), Início, Fim (vermelho se vencida) e Responsável; tarefas da
	 * etapa e o comentário único (`EtapaComentario`, desenho 2B).
	 *
	 * O PRÓXIMO PASSO real — "Iniciar etapa" (`toggle-iniciada`) e, iniciada,
	 * "Concluir etapa" (`toggle`) — é o botão fixo do rodapé
	 * (`BotaoAcaoRodape`); a barra de abas some nesta tela (`ProjetoMobile`).
	 * Sem próximo passo (concluída) ou sem permissão, não há rodapé. Quando o
	 * backend recusa, a mensagem dele aparece sob o cartão de detalhes.
	 *
	 * Ações só para quem edita, com o projeto fora de Finalizado e fora de
	 * reunião Google; etapa concluída não aceita tarefa nova nem comentário
	 * (regras de `assert_etapa_editavel` e da criação de tarefa).
	 *
	 * O "⋯" do topo (só com alguma ação permitida, `acoesDaEtapa`) abre Editar
	 * etapa e Excluir etapa (`EtapaAcoesMobile`).
	 */
	import { tick } from 'svelte';
	import BotaoAcaoRodape from '$lib/components/mobile/BotaoAcaoRodape.svelte';
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import EtapaTarefas from './EtapaTarefas.svelte';
	import EtapaSituacaoFolha from './EtapaSituacaoFolha.svelte';
	import ComentarioEtapaFolha from './ComentarioEtapaFolha.svelte';
	import EtapaComentario from './EtapaComentario.svelte';
	import EtapaAcoesMobile from './EtapaAcoesMobile.svelte';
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
	import { acoesDaEtapa } from '$lib/utils/acoesDoDetalheMobile';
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
	let erroEl = $state<HTMLParagraphElement | null>(null);
	let acoesAbertas = $state(false);

	const nome = $derived(etapa.descricao?.trim() || 'Etapa sem nome');
	const situacao = $derived(situacaoDaEtapa(etapa, hojeIso));
	const fluxo = $derived(fluxoDaEtapa(etapa));
	const podeMudar = $derived(podeEditar && !etapa.is_google_meeting);
	/** Botão do rodapé: só para quem pode mudar e enquanto houver próximo passo. */
	const passo = $derived(podeMudar ? proximoPasso(etapa) : null);
	const podeMexerNoConteudo = $derived(podeMudar && !etapa.done);
	const responsaveis = $derived(siglasDosResponsaveis(etapa));
	const comentario = $derived((etapa.comentarios ?? '').trim());
	const acoes = $derived(acoesDaEtapa(etapa, podeEditar));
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

	/** Rodapé: o erro sai sob o cartão de detalhes, que pode estar fora da vista. */
	async function avancar(): Promise<void> {
		if (!passo) return;
		await irPara(passo.alvo);
		if (!erroDoFluxo) return;
		await tick();
		erroEl?.scrollIntoView({ block: 'center', behavior: 'smooth' });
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
		{#if acoes.length > 0}
			<BotaoIconeMobile icone="mais" rotulo="Mais ações" abre="dialog" onToque={() => (acoesAbertas = true)} />
		{/if}
	</div>

	<p class="contexto">{contexto}</p>
	<h1 id="etapa-titulo" class="titulo">{nome}</h1>

	{#if situacao === 'vencida' && etapa.data_fim}
		<p class="alerta">
			<strong>{textoDoAtraso(etapa.data_fim, hojeIso)}</strong>
			O prazo era {formatIsoDatePartsBR(etapa.data_fim)}.
		</p>
	{/if}

	<div class="cartao">
		<LinhaLista rotulo="Situação" onEscolher={podeMudar ? abrirSituacao : undefined}>
			{#snippet fim()}
				<span class="valor-situacao">
					<IconeSituacao tipo="etapa" {situacao} tamanho={18} />
					{ROTULOS_DO_FLUXO[fluxo]}
				</span>
			{/snippet}
		</LinhaLista>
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
	{#if erroDoFluxo && !folhaSituacao}
		<p class="erro" role="alert" bind:this={erroEl}>{erroDoFluxo}</p>
	{/if}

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

		<EtapaComentario {comentario} podeEditar={podeMexerNoConteudo} onAbrir={abrirComentario} />
	{/if}
</article>

{#if passo}
	<BotaoAcaoRodape rotulo={passo.rotulo} enviando={mudando} onAcionar={avancar} />
{/if}

<EtapaSituacaoFolha
	open={folhaSituacao}
	atual={fluxo}
	ocupado={mudando}
	erro={erroDoFluxo}
	onEscolher={irPara}
	onFechar={() => (folhaSituacao = false)}
/>

<EtapaAcoesMobile
	bind:aberta={acoesAbertas}
	{projetoId}
	{projetoTitulo}
	{etapa}
	{nome}
	{acoes}
	{onRecarregar}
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
	/* Valor da linha "Situação": ícone de 18 à esquerda do texto, como no 1C. */
	.valor-situacao {
		flex: 0 1 auto;
		min-width: 0;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		white-space: nowrap;
		color: var(--ds-color-neutral-600);
	}
	.erro {
		margin: 10px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-danger-600);
	}
</style>
