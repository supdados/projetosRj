<script lang="ts">
	/**
	 * Detalhe da ETAPA no celular (`/projetos/<id>?etapa=<id>`), no topo
	 * "5 + 7 + 6" aprovado em 07/12/2026 (o mesmo da tarefa): voltar e "⋯";
	 * logo abaixo, o aviso danger-50 quando vencida ("Venceu há N dias. O prazo
	 * era …", o PRIMEIRO item, acima do cartão: ajuste de 07/12/2026); o
	 * cabeçalho em cartão (`TopoDoDetalheMobile`) com "Etapa 3.19" (código
	 * projeto.posição, `codigo`, sem ícone), a situação numa pílula na cor do
	 * fluxo, como no desktop (vencida não pinta a pílula; abre a folha de
	 * situação para quem pode mudar), o nome tirado do texto
	 * (`mancheteDoTexto`, só exibição) e o resto em 3 linhas com "Ler mais"
	 * (abre o texto inteiro no próprio cartão; "Ler menos" recolhe; a etapa
	 * vizinha das setas remonta esta tela, então volta recolhido); no pé, o projeto, "10 de 14" e as setas ‹ › para
	 * a etapa vizinha (`vizinhas`, `onTrocarDeEtapa`). Depois, os campos em
	 * grade (Início | Fim, vermelho se vencida; Responsável); tarefas da etapa e
	 * o comentário único (`EtapaComentario`, desenho 2B).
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
	 * etapa e Excluir etapa (`EtapaAcoesMobile`): é por ali que o texto se edita.
	 */
	import { tick } from 'svelte';
	import BotaoAcaoRodape from '$lib/components/mobile/BotaoAcaoRodape.svelte';
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import TopoMobile from '$lib/components/mobile/TopoMobile.svelte';
	import CelulaDaGrade from '$lib/components/mobile/CelulaDaGrade.svelte';
	import GradeDeCampos from '$lib/components/mobile/GradeDeCampos.svelte';
	import PilulaSituacao from '$lib/components/mobile/PilulaSituacao.svelte';
	import TopoDoDetalheMobile from '$lib/components/mobile/TopoDoDetalheMobile.svelte';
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
		textoDoVencimento,
		type FluxoDaEtapa
	} from '$lib/utils/etapasMobile';
	import { acoesDaEtapa } from '$lib/utils/acoesDoDetalheMobile';
	import { codigoDaEtapa, type EtapasVizinhas, type SetaDoTopo } from '$lib/utils/topoDoDetalheMobile';
	import { formatIsoDatePartsBR } from '$lib/utils/dateFormat';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import type { EtapaDetail } from '$lib/types/projectDetail';

	interface Props {
		projetoId: number;
		projetoTitulo: string;
		etapa: EtapaDetail;
		posicao: { numero: number; total: number } | null;
		/** Código "projeto.posição" desta etapa ("2404.10"). */
		codigo: string | null;
		/** Etapas antes e depois (com o código, para o nome das setas); `null` = sem setas. */
		vizinhas: EtapasVizinhas<{ id: number; codigo: string | null }> | null;
		hojeIso: string;
		/** Editor e projeto fora de Finalizado. */
		podeEditar: boolean;
		versaoTarefas: number;
		onVoltar: () => void;
		onAbrirTarefa: (tarefaId: number) => void;
		onNovaTarefa: (etapaId: number) => void;
		onRecarregar: () => Promise<void>;
		/** Seta ‹ › do pé: troca para a etapa vizinha. */
		onTrocarDeEtapa: (etapaId: number) => void;
	}

	let {
		projetoId,
		projetoTitulo,
		etapa,
		posicao,
		codigo,
		vizinhas,
		hojeIso,
		podeEditar,
		versaoTarefas,
		onVoltar,
		onAbrirTarefa,
		onNovaTarefa,
		onRecarregar,
		onTrocarDeEtapa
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
	const rotuloDoCodigo = $derived(codigoDaEtapa(codigo));
	/** Setas do pé só quando há ao menos uma vizinha (etapa única: nenhuma). */
	const setas = $derived(
		vizinhas && (vizinhas.anterior || vizinhas.proxima)
			? { anterior: seta(vizinhas.anterior), proxima: seta(vizinhas.proxima) }
			: null
	);

	function seta(alvo: { id: number; codigo: string | null } | null): SetaDoTopo | null {
		if (!alvo) return null;
		return { rotulo: codigoDaEtapa(alvo.codigo), aoTocar: () => onTrocarDeEtapa(alvo.id) };
	}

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
	<TopoMobile
		titulo={rotuloDoCodigo}
		tituloId="etapa-titulo"
		voltar={{ rotulo: 'Voltar', onToque: onVoltar }}
		acoes={acoes.length > 0 ? botaoMais : undefined}
	/>
	{#snippet botaoMais()}
		<BotaoIconeMobile icone="mais" rotulo="Mais ações" abre="dialog" onToque={() => (acoesAbertas = true)} />
	{/snippet}

	{#if situacao === 'vencida' && etapa.data_fim}
		<p class="alerta">
			<strong>{textoDoVencimento(etapa.data_fim, hojeIso)}.</strong>
			O prazo era {formatIsoDatePartsBR(etapa.data_fim)}.
		</p>
	{/if}

	<div class="cabecalho">
		<TopoDoDetalheMobile
			texto={etapa.descricao?.trim() ? etapa.descricao : nome}
			projeto={projetoTitulo}
			posicaoNoPe={posicao ? `${posicao.numero} de ${posicao.total}` : null}
			{setas}
		>
			{#snippet pilula()}
				<PilulaSituacao
					tipo="etapa"
					situacao={fluxo}
					rotulo={ROTULOS_DO_FLUXO[fluxo]}
					onEscolher={podeMudar ? abrirSituacao : undefined}
				/>
			{/snippet}
		</TopoDoDetalheMobile>
	</div>

	<div class="campos">
		<GradeDeCampos rotulo="Detalhes da etapa">
			<CelulaDaGrade
				rotulo="Início"
				valor={etapa.data_inicio ? formatIsoDatePartsBR(etapa.data_inicio) : 'Sem data'}
				tom={etapa.data_inicio ? 'padrao' : 'apagado'}
				posicao="esquerda"
				fio
			/>
			<CelulaDaGrade
				rotulo="Fim"
				valor={etapa.data_fim ? formatIsoDatePartsBR(etapa.data_fim) : 'Sem data'}
				tom={situacao === 'vencida' ? 'perigo' : etapa.data_fim ? 'padrao' : 'apagado'}
				posicao="direita"
				fio
			/>
			<CelulaDaGrade
				rotulo="Responsável"
				valor={responsaveis || 'Sem responsável'}
				tom={responsaveis ? 'padrao' : 'apagado'}
				posicao="larga"
			/>
		</GradeDeCampos>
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
	.cabecalho {
		margin-top: 12px;
	}
	.alerta {
		margin: 12px 0 0;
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
	.campos {
		margin-top: 12px;
	}
	.erro {
		margin: 10px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-danger-600);
	}
</style>
