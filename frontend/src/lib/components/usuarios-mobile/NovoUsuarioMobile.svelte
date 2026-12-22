<script lang="ts">
	/**
	 * Novo Usuário no celular: a ficha vazia, com "Criar Usuário" no rodapé, aceso
	 * quando nome, login e senha estão preenchidos. Mesmo payload do desktop; ao
	 * criar volta à lista sem aviso, como lá.
	 *
	 * Exemplo: `{#if $telaMobile}<NovoUsuarioMobile />{:else}…desktop…{/if}`
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import {
		createAdminUser,
		fetchOrgaoOptionsForUser,
		peekOrgaoOptionsForUser
	} from '$lib/api/adminUsers';
	import { auth } from '$lib/stores/auth';
	import { flash } from '$lib/stores/flash';
	import { telaMobile } from '$lib/stores/telaMobile';
	import type { AdminOrgaoOption } from '$lib/types/adminUsers';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import { payloadDeCriacao, valoresVazios } from '$lib/utils/formularioUsuario';
	import {
		guardarRascunho,
		podeAlternarAdmin,
		podeCriarUsuario,
		rascunhoMudou,
		retomarRascunho
	} from '$lib/utils/usuariosMobile';
	import CartaoErroMobile from '$lib/components/mobile/CartaoErroMobile.svelte';
	import EsqueletoLinhas from '$lib/components/mobile/EsqueletoLinhas.svelte';
	import SubpaginaMobile from '$lib/components/mobile/SubpaginaMobile.svelte';
	import FichaUsuario from './FichaUsuario.svelte';
	import PerguntaAoSair from './PerguntaAoSair.svelte';
	import RodapeDaFicha from './RodapeDaFicha.svelte';
	import { voltarDepoisDeGravar, voltarParaALista } from './saidaDaFicha';

	const caminho = $page.url.pathname;

	let opcoes = $state.raw<AdminOrgaoOption[] | null>(peekOrgaoOptionsForUser());
	let erroAoCarregar = $state('');
	let rascunho = $state(retomarRascunho('novo')?.rascunho ?? valoresVazios());
	let erro = $state('');
	let salvando = $state(false);
	let criado = $state(false);
	let controle: AbortController | null = null;

	const mudou = $derived(rascunhoMudou(valoresVazios(), rascunho));

	async function carregarOpcoes(): Promise<void> {
		controle?.abort();
		const atual = new AbortController();
		controle = atual;
		erroAoCarregar = '';
		try {
			const lista = await fetchOrgaoOptionsForUser(atual.signal);
			if (!atual.signal.aborted) opcoes = lista;
		} catch (falha) {
			if (atual.signal.aborted || semSessao(falha)) return;
			const mensagem = mensagemDoErro(falha, 'Falha ao carregar as opções de órgãos.');
			// Com as opções do cache na tela, a ficha segue e só avisa.
			if (opcoes) flash.danger(mensagem);
			else erroAoCarregar = mensagem;
		}
	}

	async function criar(): Promise<void> {
		if (salvando || !podeCriarUsuario(rascunho)) return;
		salvando = true;
		erro = '';
		try {
			await createAdminUser(payloadDeCriacao(rascunho));
			criado = true;
			voltarDepoisDeGravar($page.state, caminho);
		} catch (falha) {
			salvando = false;
			if (!semSessao(falha)) erro = mensagemDoErro(falha, 'Falha ao criar o usuário.');
		}
	}

	onMount(() => {
		void carregarOpcoes();
		// A troca de largura avisa antes de a página remontar no outro desenho.
		const pararDeOuvir = telaMobile.subscribe((noCelular) => {
			if (!noCelular && !criado) {
				guardarRascunho('novo', valoresVazios(), $state.snapshot(rascunho));
			}
		});
		return () => {
			pararDeOuvir();
			controle?.abort();
		};
	});
</script>

<SubpaginaMobile
	titulo="Novo Usuário"
	tituloAbaixo
	voltar={{ rotulo: 'Voltar à lista', onToque: () => voltarParaALista($page.state) }}
	carregando={opcoes === null && !erroAoCarregar}
>
	{#if opcoes}
		<FichaUsuario
			bind:rascunho
			usuario={null}
			{opcoes}
			{erro}
			{salvando}
			alternaAdmin={podeAlternarAdmin($auth.user, null)}
		/>
	{:else if erroAoCarregar}
		<CartaoErroMobile mensagem={erroAoCarregar} onTentar={() => void carregarOpcoes()} />
	{:else}
		<EsqueletoLinhas comDetalhe anuncio="Carregando…" />
	{/if}
	{#snippet rodape()}
		{#if opcoes}
			<RodapeDaFicha
				rotulo="Criar Usuário"
				pronto={podeCriarUsuario(rascunho)}
				{salvando}
				onAcionar={() => void criar()}
			/>
		{/if}
	{/snippet}
</SubpaginaMobile>

<PerguntaAoSair alterado={mudou && !criado} />
