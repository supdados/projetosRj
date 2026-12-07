<script lang="ts">
	/**
	 * "Compartilhar" do detalhe do projeto no celular: o `CompartilharProjetoModal`
	 * do desktop numa `FolhaInferior`, com os MESMOS campos, textos, regras e
	 * APIs (`routes/api/project_members.py`). Quem abre é decidido pelo servidor
	 * (`permissions.can_manage_members`), nada é recalculado aqui.
	 *
	 * Três telas na mesma folha (nunca uma folha sobre outra):
	 * - Compartilhar (`CompartilharConvite`): "Convidar" no cabeçalho; embaixo o
	 *   recibo/erro da última ação e a linha "Gerenciar acesso" com o resumo de
	 *   quem tem acesso (o rodapé clicável do desktop).
	 * - Gerenciar acesso (`CompartilharAcessos`): "‹" volta ao convite; filtro
	 *   fixo no topo.
	 * - A concessão tocada (`CompartilharConcessao`): papel e ações; revogar pede
	 *   confirmação (`ConfirmacaoMobile`, acima da folha) e volta à lista.
	 * Cada mutação RE-BUSCA a lista de membros, como no desktop.
	 *
	 * Exemplo:
	 *   <CompartilharProjetoFolha open={aberta} {projetoId} onFechar={fechar} />
	 */
	import { tick, untrack } from 'svelte';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import CampoBuscaMobile from '$lib/components/mobile/CampoBuscaMobile.svelte';
	import ConfirmacaoMobile from '$lib/components/mobile/ConfirmacaoMobile.svelte';
	import CompartilharConvite from './CompartilharConvite.svelte';
	import CompartilharAcessos from './CompartilharAcessos.svelte';
	import CompartilharConcessao from './CompartilharConcessao.svelte';
	import {
		createProjectMember,
		fetchProjectMembers,
		revokeProjectMember,
		updateProjectMember
	} from '$lib/api/projectMembers';
	import { CONVITE_PERIODO_PADRAO_DIAS, expiracaoDoPeriodo } from '$lib/utils/projectMembers';
	import {
		confirmacaoDeRevogar,
		falhaDaAcao,
		mensagemDaFalhaDoConvite,
		reciboDaAcao,
		resumoDosAcessos,
		type AcaoDaConcessao,
		type TelaDoCompartilhar
	} from '$lib/utils/compartilharMobile';
	import { semSessao } from '$lib/utils/erroMobile';
	import type { AcaoDaFolha } from '$lib/components/mobile/tipos';
	import type {
		ConvitePapel,
		ProjectMemberDireto,
		ProjectMemberHerdado
	} from '$lib/types/projectMembers';

	interface Props {
		open: boolean;
		projetoId: number;
		onFechar: () => void;
	}

	let { open, projetoId, onFechar }: Props = $props();

	/** Recibo (check) ou erro da última ação, mostrado na tela em que a pessoa está. */
	type AvisoDoCompartilhar = { tipo: 'recibo' | 'erro'; texto: string };

	let tela = $state<TelaDoCompartilhar>('convite');
	let carga = $state<'carregando' | 'pronta' | 'falhou'>('carregando');
	let erroDaCarga = $state('');
	let diretos = $state.raw<ProjectMemberDireto[]>([]);
	let herdados = $state.raw<ProjectMemberHerdado[]>([]);
	let aviso = $state<AvisoDoCompartilhar | null>(null);
	let filtro = $state('');
	let concessaoId = $state<number | null>(null);
	let linhaOcupada = $state<number | null>(null);
	let revogando = $state<ProjectMemberDireto | null>(null);
	let podeConvidar = $state(false);
	let enviando = $state(false);
	let convite = $state<{ convidar: () => void } | null>(null);
	let raiz = $state<HTMLDivElement | null>(null);

	const concessao = $derived(diretos.find((membro) => membro.id === concessaoId) ?? null);
	const titulo = $derived(
		tela === 'convite' ? 'Compartilhar' : tela === 'acessos' ? 'Gerenciar acesso' : (concessao?.user_name ?? '')
	);
	const voltar = $derived.by<AcaoDaFolha | undefined>(() => {
		if (tela === 'acessos') return { rotulo: 'Voltar para o convite', aoTocar: () => irPara('convite') };
		if (tela === 'concessao') return { rotulo: 'Voltar', aoTocar: () => irPara('acessos') };
		return undefined;
	});
	const acao = $derived<AcaoDaFolha | undefined>(
		tela === 'convite'
			? { rotulo: enviando ? 'Convidando…' : 'Convidar', aoTocar: () => convite?.convidar(), desativada: !podeConvidar }
			: undefined
	);
	const resumo = $derived.by<string>(() => {
		if (carga === 'carregando') return 'Carregando acessos…';
		if (carga === 'falhou') return 'Não foi possível carregar os acessos';
		return resumoDosAcessos(diretos, herdados);
	});

	// Cada abertura começa no convite e busca a lista de novo.
	$effect(() => {
		if (!open) return;
		untrack(() => {
			tela = 'convite';
			aviso = null;
			filtro = '';
			concessaoId = null;
			void carregar();
		});
	});

	async function carregar(): Promise<void> {
		carga = 'carregando';
		try {
			const dados = await fetchProjectMembers(projetoId);
			diretos = dados.diretos;
			herdados = dados.herdados;
			carga = 'pronta';
		} catch (falha) {
			if (semSessao(falha)) return;
			erroDaCarga = mensagemDaFalhaDoConvite(falha, 'Falha ao carregar os membros do projeto.');
			carga = 'falhou';
		}
	}

	/** Re-busca depois de uma mutação; a falha vira aviso (a lista antiga fica). */
	async function recarregar(): Promise<void> {
		try {
			const dados = await fetchProjectMembers(projetoId);
			diretos = dados.diretos;
			herdados = dados.herdados;
			carga = 'pronta';
		} catch (falha) {
			if (!semSessao(falha)) aviso = { tipo: 'erro', texto: mensagemDaFalhaDoConvite(falha, 'Falha ao recarregar os membros.') };
		}
	}

	/** Troca de tela; o foco vai para o topo da tela nova (o botão tocado sumiu). */
	async function irPara(destino: TelaDoCompartilhar, manterAviso = false): Promise<void> {
		tela = destino;
		if (!manterAviso) aviso = null;
		await tick();
		raiz?.focus({ preventScroll: true });
	}

	function abrirConcessao(membro: ProjectMemberDireto): void {
		concessaoId = membro.id;
		void irPara('concessao');
	}

	async function aoConvidar(recibo: string): Promise<void> {
		aviso = { tipo: 'recibo', texto: recibo };
		await recarregar();
	}

	/** Roda uma mutação de linha travando a concessão e re-buscando a lista. */
	async function mutar(id: number, pedido: () => Promise<void>, falhaPadrao: string, recibo?: string): Promise<boolean> {
		linhaOcupada = id;
		aviso = null;
		try {
			await pedido();
			await recarregar();
			if (recibo) aviso = { tipo: 'recibo', texto: recibo };
			return true;
		} catch (falha) {
			if (!semSessao(falha)) aviso = { tipo: 'erro', texto: mensagemDaFalhaDoConvite(falha, falhaPadrao) };
			return false;
		} finally {
			linhaOcupada = null;
		}
	}

	function trocarPapel(membro: ProjectMemberDireto, papel: ConvitePapel): void {
		if (papel === membro.papel || linhaOcupada !== null) return;
		void mutar(membro.id, () => updateProjectMember(projetoId, membro.id, { papel }), 'Falha ao alterar o papel.');
	}

	/** Renovar e reativar dão o prazo padrão (30 dias); reativar reusa a MESMA linha (POST). */
	function pedidoDaAcao(membro: ProjectMemberDireto, acaoDaLinha: AcaoDaConcessao): () => Promise<void> {
		const expires_at = expiracaoDoPeriodo(CONVITE_PERIODO_PADRAO_DIAS);
		if (acaoDaLinha === 'renovar') return () => updateProjectMember(projetoId, membro.id, { expires_at });
		if (acaoDaLinha === 'reativar') {
			return () => createProjectMember(projetoId, { user_id: membro.user_id, papel: membro.papel, expires_at });
		}
		return () => revokeProjectMember(projetoId, membro.id);
	}

	function executar(membro: ProjectMemberDireto, acaoDaLinha: AcaoDaConcessao): void {
		if (linhaOcupada !== null) return;
		if (acaoDaLinha === 'revogar') {
			revogando = membro;
			return;
		}
		const recibo = reciboDaAcao(acaoDaLinha, membro.user_name);
		void mutar(membro.id, pedidoDaAcao(membro, acaoDaLinha), falhaDaAcao(acaoDaLinha), recibo);
	}

	async function confirmarRevogacao(): Promise<void> {
		const membro = revogando;
		revogando = null;
		if (!membro) return;
		const recibo = reciboDaAcao('revogar', membro.user_name);
		const ok = await mutar(membro.id, pedidoDaAcao(membro, 'revogar'), falhaDaAcao('revogar'), recibo);
		if (ok) await irPara('acessos', true);
	}
</script>

{#snippet filtroDosAcessos()}
	<CampoBuscaMobile bind:valor={filtro} semMargem placeholder="Filtrar por nome, área…" rotulo="Filtrar concessões" />
{/snippet}

<FolhaInferior
	{open}
	{titulo}
	{onFechar}
	{acao}
	{voltar}
	fixoNoTopo={tela === 'acessos' && carga === 'pronta' && diretos.length > 0 ? filtroDosAcessos : undefined}
>
	<div class="raiz" bind:this={raiz} tabindex="-1">
		<!-- O convite fica montado nas outras telas: a escolha em curso não se perde. -->
		<div hidden={tela !== 'convite'}>
			<CompartilharConvite
				bind:this={convite}
				bind:podeConvidar
				bind:enviando
				{projetoId}
				onConvidou={aoConvidar}
				onFalhou={(texto) => (aviso = { tipo: 'erro', texto })}
				onTrocarModo={() => (aviso = null)}
			/>
			{@render avisoDaAcao()}
			<div class="gerenciar">
				<LinhaLista rotulo="Gerenciar acesso" onEscolher={() => void irPara('acessos')}>
					{#snippet detalhe()}{resumo}{/snippet}
				</LinhaLista>
			</div>
		</div>

		{#if tela === 'acessos'}
			{@render avisoDaAcao()}
			<CompartilharAcessos {diretos} {carga} {erroDaCarga} {filtro} onAbrir={abrirConcessao} />
		{:else if tela === 'concessao' && concessao}
			{@render avisoDaAcao()}
			<CompartilharConcessao
				membro={concessao}
				ocupada={linhaOcupada === concessao.id}
				onPapel={(papel) => trocarPapel(concessao, papel)}
				onAcao={(acaoDaLinha) => executar(concessao, acaoDaLinha)}
			/>
		{/if}
	</div>
</FolhaInferior>

<ConfirmacaoMobile
	open={revogando !== null}
	{...confirmacaoDeRevogar(revogando?.user_name ?? '')}
	perigo
	onConfirmar={() => void confirmarRevogacao()}
	onCancelar={() => (revogando = null)}
/>

{#snippet avisoDaAcao()}
	{#if aviso?.tipo === 'erro'}
		<p class="aviso erro" role="alert">{aviso.texto}</p>
	{:else if aviso}
		<p class="aviso" role="status">
			<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
				<path d="M5 12.5 9.8 17 19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
			{aviso.texto}
		</p>
	{/if}
{/snippet}

<style>
	.raiz:focus {
		outline: none;
	}
	.aviso {
		display: flex;
		align-items: flex-start;
		gap: 6px;
		margin: 4px 20px 0;
		padding: 6px 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.aviso svg {
		flex: none;
		margin-top: 2px;
		color: var(--ds-color-success-600);
	}
	.aviso.erro {
		color: var(--ds-color-danger-600);
	}
	/* O "Gerenciar acesso" fecha a tela com um fio em cima, como o rodapé do desktop. */
	.gerenciar {
		margin-top: 12px;
		box-shadow: inset 0 var(--fio-largura) 0 var(--fio-mobile);
	}
	.gerenciar :global(.linha) {
		min-height: 60px;
	}
</style>
