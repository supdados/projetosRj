<script lang="ts">
	/**
	 * Tela 1 do Compartilhar no celular: convidar por Área (lote, os vínculos
	 * diretos do órgão hoje) ou por Usuário, como a barra de convite do modal do
	 * desktop. Mesmos campos, textos e APIs: "Convidar por" Área | Usuário, a
	 * busca (pessoas: 2 caracteres e 250ms de espera; áreas: o catálogo inteiro
	 * filtrado aqui, com o caminho curto da folha "Área"), e a frase
	 * "como Leitor ⌄ | por 30 dias ⌄ · até 05/01/2027". Papel e período são
	 * `<select>` nativos: no iPhone abrem o menu do sistema.
	 *
	 * O botão "Convidar" mora no cabeçalho da folha (`CompartilharProjetoFolha`),
	 * que chama `convidar()` e lê `podeConvidar`/`enviando` pelo `bind:`. O
	 * resultado volta em `onConvidou` (recibo; a folha re-busca os membros) ou
	 * `onFalhou`.
	 *
	 * Exemplo:
	 *   <CompartilharConvite bind:this={convite} bind:podeConvidar bind:enviando {projetoId}
	 *     onConvidou={aoConvidar} onFalhou={mostrarErro} onTrocarModo={limparAviso} />
	 */
	import { onMount } from 'svelte';
	import ControleSegmentado from '$lib/components/mobile/ControleSegmentado.svelte';
	import CampoBuscaMobile from '$lib/components/mobile/CampoBuscaMobile.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import { fetchAreas, type AreaOption } from '$lib/api/areas';
	import { bulkInviteOrgao, createProjectMember, searchInvitableUsers } from '$lib/api/projectMembers';
	import {
		CONVITE_PAPEL_OPTIONS,
		CONVITE_PAPEL_PADRAO,
		CONVITE_PERIODO_OPTIONS,
		CONVITE_PERIODO_PADRAO_DIAS,
		conviteLoteResumo,
		convitePapelLabel,
		convitePeriodoDias,
		convitePeriodoValue,
		expiracaoDoPeriodo,
		normalizeConvitePapel
	} from '$lib/utils/projectMembers';
	import { caminhoCurtoDoCaminho, mensagemDaFalhaDoConvite, reciboDoConvite } from '$lib/utils/compartilharMobile';
	import { buildOrgaoTree, flattenTreeWithPath, type OrgaoTreeRow } from '$lib/utils/orgaoTree';
	import { formatIsoDateBR } from '$lib/utils/dateFormat';
	import { semSessao } from '$lib/utils/erroMobile';
	import type { ConvitePapel, UsuarioConvidavel } from '$lib/types/projectMembers';

	interface Props {
		projetoId: number;
		/** Há um alvo escolhido e nada no ar (o "Convidar" do cabeçalho acende). */
		podeConvidar?: boolean;
		enviando?: boolean;
		onConvidou: (recibo: string) => Promise<void>;
		onFalhou: (texto: string) => void;
		/** Trocar o modo apaga o recibo/erro da ação anterior (como no desktop). */
		onTrocarModo: () => void;
	}

	let {
		projetoId,
		podeConvidar = $bindable(false),
		enviando = $bindable(false),
		onConvidou,
		onFalhou,
		onTrocarModo
	}: Props = $props();

	type ModoDoConvite = 'area' | 'pessoa';
	type OrgaoCandidato = AreaOption & { value: number };

	const ESPERA_DA_BUSCA_MS = 250;

	let modo = $state<ModoDoConvite>('area');
	let termo = $state('');
	let resultados = $state.raw<UsuarioConvidavel[]>([]);
	let buscando = $state(false);
	let listaAberta = $state(false);
	let selecionado = $state<UsuarioConvidavel | null>(null);
	let papel = $state<ConvitePapel>(CONVITE_PAPEL_PADRAO);
	let periodoDias = $state<number | null>(CONVITE_PERIODO_PADRAO_DIAS);

	let orgaos = $state.raw<AreaOption[]>([]);
	let orgaosCarregando = $state(false);
	let termoOrgao = $state('');
	let orgaoSelecionado = $state<AreaOption | null>(null);
	let listaOrgaoAberta = $state(false);
	let campoConvite = $state<HTMLDivElement | null>(null);

	const alvoEscolhido = $derived(modo === 'pessoa' ? selecionado !== null : orgaoSelecionado !== null);
	const expiracaoPrevista = $derived(expiracaoDoPeriodo(periodoDias));
	const rotuloDoPeriodo = $derived(
		CONVITE_PERIODO_OPTIONS.find((o) => o.value === convitePeriodoValue(periodoDias))?.label ?? ''
	);
	const linhasOrgao = $derived.by<OrgaoTreeRow<OrgaoCandidato>[]>(() =>
		flattenTreeWithPath(
			buildOrgaoTree(orgaos.map((a) => ({ ...a, value: a.id }))),
			termoOrgao,
			{ omitRootAncestor: true }
		)
	);

	$effect(() => {
		podeConvidar = alvoEscolhido && !enviando;
	});

	onMount(() => {
		void carregarOrgaos();
	});

	// Autocomplete de pessoas: 250ms de folga e aborto da busca anterior a cada tecla.
	$effect(() => {
		const q = termo.trim();
		if (modo !== 'pessoa' || q.length < 2 || selecionado !== null) {
			resultados = [];
			buscando = false;
			return;
		}
		const controle = new AbortController();
		const espera = setTimeout(() => void buscarPessoas(q, controle), ESPERA_DA_BUSCA_MS);
		return () => {
			clearTimeout(espera);
			controle.abort();
		};
	});

	async function buscarPessoas(q: string, controle: AbortController): Promise<void> {
		buscando = true;
		try {
			resultados = await searchInvitableUsers(q, controle.signal);
			listaAberta = true;
		} catch (falha) {
			if (controle.signal.aborted || semSessao(falha)) return;
			resultados = [];
			onFalhou(mensagemDaFalhaDoConvite(falha, 'Falha ao buscar usuários.'));
		} finally {
			if (!controle.signal.aborted) buscando = false;
		}
	}

	/** Catálogo de órgãos, uma vez por abertura da folha. */
	async function carregarOrgaos(): Promise<void> {
		if (orgaos.length > 0 || orgaosCarregando) return;
		orgaosCarregando = true;
		try {
			orgaos = (await fetchAreas()).areas;
		} catch (falha) {
			if (!semSessao(falha)) onFalhou(mensagemDaFalhaDoConvite(falha, 'Falha ao carregar as áreas.'));
		} finally {
			orgaosCarregando = false;
		}
	}

	function trocarModo(alvo: ModoDoConvite): void {
		if (modo === alvo) return;
		modo = alvo;
		listaAberta = false;
		listaOrgaoAberta = false;
		onTrocarModo();
		if (alvo === 'area') void carregarOrgaos();
	}

	/** Escolher fecha a lista e o teclado: a frase e o "Convidar" voltam à vista. */
	function soltarTeclado(): void {
		(document.activeElement as HTMLElement | null)?.blur();
	}

	function escolherPessoa(usuario: UsuarioConvidavel): void {
		selecionado = usuario;
		termo = usuario.name;
		resultados = [];
		listaAberta = false;
		soltarTeclado();
	}

	function escolherOrgao(orgao: AreaOption): void {
		orgaoSelecionado = orgao;
		termoOrgao = orgao.sigla || orgao.nome;
		listaOrgaoAberta = false;
		soltarTeclado();
	}

	function aoDigitarPessoa(): void {
		selecionado = null;
		listaAberta = true;
	}

	function aoDigitarOrgao(): void {
		orgaoSelecionado = null;
		listaOrgaoAberta = true;
	}

	// Toque fora do campo e da lista fecha os dois autocompletes (como o clique-fora do desktop).
	$effect(() => {
		if (!listaOrgaoAberta && !listaAberta) return;
		const fecharSeFora = (evento: PointerEvent): void => {
			if (campoConvite?.contains(evento.target as Node)) return;
			listaOrgaoAberta = false;
			listaAberta = false;
		};
		window.addEventListener('pointerdown', fecharSeFora, true);
		return () => window.removeEventListener('pointerdown', fecharSeFora, true);
	});

	/** Chamado pelo "Convidar" do cabeçalho da folha. */
	export function convidar(): void {
		if (!podeConvidar) return;
		if (modo === 'area') void convidarArea();
		else void convidarPessoa();
	}

	/** Lote por área: o recibo é o resumo das contagens, não uma linha nova. */
	async function convidarArea(): Promise<void> {
		if (!orgaoSelecionado) return;
		enviando = true;
		try {
			const contagens = await bulkInviteOrgao(projetoId, {
				orgao_id: orgaoSelecionado.id,
				papel,
				expires_at: expiracaoDoPeriodo(periodoDias)
			});
			orgaoSelecionado = null;
			termoOrgao = '';
			await onConvidou(conviteLoteResumo(contagens));
		} catch (falha) {
			if (!semSessao(falha)) onFalhou(mensagemDaFalhaDoConvite(falha, 'Falha ao convidar a área.'));
		} finally {
			enviando = false;
		}
	}

	async function convidarPessoa(): Promise<void> {
		if (!selecionado) return;
		enviando = true;
		const nome = selecionado.name;
		try {
			await createProjectMember(projetoId, {
				user_id: selecionado.id,
				papel,
				expires_at: expiracaoDoPeriodo(periodoDias)
			});
			selecionado = null;
			termo = '';
			await onConvidou(reciboDoConvite(nome, papel));
		} catch (falha) {
			if (!semSessao(falha)) onFalhou(mensagemDaFalhaDoConvite(falha, 'Falha ao criar o convite.'));
		} finally {
			enviando = false;
		}
	}
</script>

<div class="convite">
	<ControleSegmentado
		rotulo="Convidar por"
		valor={modo}
		onEscolher={trocarModo}
		itens={[
			{ valor: 'area', rotulo: 'Área' },
			{ valor: 'pessoa', rotulo: 'Usuário' }
		]}
	/>

	<div class="campo" bind:this={campoConvite}>
		{#if modo === 'pessoa'}
			<CampoBuscaMobile bind:valor={termo} semMargem placeholder="Nome ou usuário…" onDigitar={aoDigitarPessoa} />
		{:else}
			<!-- O desktop abre a lista de áreas ao tocar no campo, antes de digitar. -->
			<div onfocusin={() => (listaOrgaoAberta = true)}>
				<CampoBuscaMobile
					bind:valor={termoOrgao}
					semMargem
					placeholder={orgaosCarregando ? 'Carregando áreas…' : 'Sigla ou nome da área…'}
					onDigitar={aoDigitarOrgao}
				/>
			</div>
		{/if}

		{#if modo === 'area' && listaOrgaoAberta && linhasOrgao.length > 0}
			<div class="resultados areas" role="group" aria-label="Áreas encontradas">
				{#each linhasOrgao as linha (linha.value)}
					{@const caminho = caminhoCurtoDoCaminho(linha.path)}
					<LinhaLista rotulo={linha.option.sigla || linha.option.nome} chevron={false} onEscolher={() => escolherOrgao(linha.option)}>
						{#snippet detalhe()}
							<span class="nome">{linha.option.nome}</span>
							{#if caminho}<span class="caminho">{caminho}</span>{/if}
						{/snippet}
					</LinhaLista>
				{/each}
			</div>
		{:else if modo === 'pessoa' && listaAberta && resultados.length > 0}
			<div class="resultados" role="group" aria-label="Usuários encontrados">
				{#each resultados as usuario (usuario.id)}
					<LinhaLista
						rotulo={usuario.name}
						valor={usuario.orgao_sigla}
						chevron={false}
						onEscolher={() => escolherPessoa(usuario)}
					>
						{#snippet detalhe()}@{usuario.username}{/snippet}
					</LinhaLista>
				{/each}
			</div>
		{:else if modo === 'pessoa' && buscando}
			<p class="buscando" role="status">Buscando…</p>
		{/if}
	</div>

	<!-- Papel e período leem como uma frase, como no desktop. -->
	<div class="frase">
		<span>como</span>
		<label class="gatilho">
			<span class="escolha">{convitePapelLabel(papel)}</span>
			{@render seta()}
			<select
				aria-label="Papel do convite"
				value={papel}
				onchange={(e) => (papel = normalizeConvitePapel(e.currentTarget.value))}
			>
				{#each CONVITE_PAPEL_OPTIONS as opcao (opcao.value)}
					<option value={opcao.value}>{opcao.label}</option>
				{/each}
			</select>
		</label>
		<span class="barra" aria-hidden="true"></span>
		<span>por</span>
		<label class="gatilho">
			<span class="escolha numerica">{rotuloDoPeriodo}</span>
			{@render seta()}
			<select
				aria-label="Período de validade do convite"
				value={convitePeriodoValue(periodoDias)}
				onchange={(e) => (periodoDias = convitePeriodoDias(e.currentTarget.value))}
			>
				{#each CONVITE_PERIODO_OPTIONS as opcao (opcao.value)}
					<option value={opcao.value}>{opcao.label}</option>
				{/each}
			</select>
		</label>
		{#if expiracaoPrevista}
			<span class="ate">· até {formatIsoDateBR(expiracaoPrevista)}</span>
		{/if}
	</div>
</div>

{#snippet seta()}
	<svg class="seta" viewBox="0 0 12 8" width="10" height="7" aria-hidden="true">
		<path d="M1 1.5 6 6.5l5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
	</svg>
{/snippet}

<style>
	.convite {
		padding: 4px 20px 0;
	}
	.campo {
		margin-top: 12px;
	}
	/* A lista sai da margem de 20 da folha: linhas de ponta a ponta, fio recuado. */
	.resultados {
		margin: 6px -20px 0;
	}
	.resultados :global(.linha) {
		min-height: 56px;
	}
	/* Área: a sigla inteira em semibold, o nome e o caminho embaixo (como a folha "Área"). */
	.areas :global(.rotulo) {
		font-weight: 600;
	}
	.resultados :global(.detalhe) {
		display: flex;
		flex-direction: column;
	}
	.caminho {
		font-size: 13px;
		line-height: 18px;
	}
	.buscando {
		margin: 10px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.frase {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		column-gap: 6px;
		margin-top: 8px;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	/* O select nativo cobre o gatilho inteiro (alvo de 44) e fica invisível. */
	.gatilho {
		position: relative;
		min-height: 44px;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 0 2px;
		color: var(--ds-color-neutral-900);
		font-weight: 600;
	}
	.gatilho select {
		position: absolute;
		inset: 0;
		width: 100%;
		opacity: 0;
		font-size: 16px;
		-webkit-appearance: none;
		appearance: none;
	}
	.gatilho:has(select:focus-visible) {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 0;
		border-radius: 8px;
	}
	.gatilho:active .escolha {
		opacity: 0.6;
	}
	.numerica,
	.ate {
		font-variant-numeric: tabular-nums;
	}
	.seta {
		flex: none;
		color: var(--ds-color-neutral-400);
	}
	.barra {
		width: 1px;
		height: 14px;
		margin: 0 4px;
		background: var(--fio-mobile);
	}
</style>
