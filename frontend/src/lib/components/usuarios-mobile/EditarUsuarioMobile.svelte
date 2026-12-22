<script lang="ts">
	/**
	 * Ficha do usuário no celular: `GET /api/admin/usuarios/<id>` com o último
	 * detalhe bom já na tela (SWR), "Salvar Alterações" gravando tudo de uma vez,
	 * "Retirar CPF" e "Excluir usuário" com as perguntas do desktop. Quem não pode
	 * editar a conta (admin comum em outro admin) vê só a mensagem de lá.
	 *
	 * Exemplo: `{#if $telaMobile}<EditarUsuarioMobile {userId} />{:else}…desktop…{/if}`
	 */
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/stores';
	import {
		deleteAdminUser,
		fetchAdminUserDetail,
		peekAdminUserDetail,
		removeAdminUserCpf,
		updateAdminUser
	} from '$lib/api/adminUsers';
	import { ApiClientError } from '$lib/api/client';
	import { auth } from '$lib/stores/auth';
	import { avisoMobile } from '$lib/stores/avisoMobile';
	import { flash } from '$lib/stores/flash';
	import { telaMobile } from '$lib/stores/telaMobile';
	import type { AdminOrgaoOption, AdminUser, AdminUserDetail } from '$lib/types/adminUsers';
	import { MSG_SO_SUPER_ADMIN_GERE_ADMIN, canDeleteUser, canManageUser } from '$lib/utils/adminGrant';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import { payloadDeEdicao, valoresDoUsuario, valoresVazios } from '$lib/utils/formularioUsuario';
	import {
		esquecerUsuario,
		guardarRascunho,
		podeAlternarAdmin,
		podeSalvarUsuario,
		rascunhoMudou,
		rebasearRascunho,
		retomarRascunho
	} from '$lib/utils/usuariosMobile';
	import CartaoErroMobile from '$lib/components/mobile/CartaoErroMobile.svelte';
	import ConfirmacaoMobile from '$lib/components/mobile/ConfirmacaoMobile.svelte';
	import EsqueletoLinhas from '$lib/components/mobile/EsqueletoLinhas.svelte';
	import SubpaginaMobile from '$lib/components/mobile/SubpaginaMobile.svelte';
	import CartaoVoltarALista from './CartaoVoltarALista.svelte';
	import FichaUsuario from './FichaUsuario.svelte';
	import PerguntaAoSair from './PerguntaAoSair.svelte';
	import RodapeDaFicha from './RodapeDaFicha.svelte';
	import { voltarDepoisDeGravar, voltarParaALista } from './saidaDaFicha';

	interface Props {
		userId: number;
	}

	let { userId }: Props = $props();

	const doCache = untrack(() => peekAdminUserDetail(userId));
	const guardado = untrack(() => retomarRascunho(userId));
	const iniciais = doCache
		? valoresDoUsuario(doCache.usuario, doCache.orgaos_options)
		: valoresVazios();
	const caminho = $page.url.pathname;

	let usuario = $state.raw<AdminUser | null>(doCache?.usuario ?? null);
	let opcoes = $state.raw<AdminOrgaoOption[]>(doCache?.orgaos_options ?? []);
	let original = $state.raw(guardado?.original ?? iniciais);
	let rascunho = $state({ ...(guardado?.rascunho ?? iniciais) });

	let naoEncontrado = $state(false);
	let erroAoCarregar = $state('');
	let erro = $state('');
	let salvando = $state(false);
	/**
	 * O cache guarda o detalhe de ANTES da última gravação: salvar em cima dele
	 * devolveria CPF e vínculos já retirados. Salvar espera o servidor responder.
	 */
	let conferindo = $state(true);
	/** Gravado ou excluído: sair não pergunta mais nada. */
	let concluido = $state(false);
	let pergunta = $state<'cpf' | 'excluir' | null>(null);
	let confirmando = $state(false);
	let controle: AbortController | null = null;

	const podeEditar = $derived(usuario !== null && canManageUser($auth.user, usuario));
	const podeExcluir = $derived(usuario !== null && canDeleteUser($auth.user, usuario));
	const pronto = $derived(!conferindo && podeSalvarUsuario(original, rascunho));
	const carregando = $derived(usuario === null && !naoEncontrado && !erroAoCarregar);

	/** Estado do servidor na ficha, sem perder o que a pessoa já mexeu. */
	function receber(novo: AdminUser): void {
		const valores = valoresDoUsuario(novo, opcoes);
		rascunho = usuario ? rebasearRascunho(original, rascunho, valores) : { ...valores };
		original = valores;
		usuario = novo;
	}

	function receberDetalhe(detalhe: AdminUserDetail): void {
		opcoes = detalhe.orgaos_options;
		receber(detalhe.usuario);
	}

	async function carregar(): Promise<void> {
		controle?.abort();
		const atual = new AbortController();
		controle = atual;
		conferindo = true;
		erroAoCarregar = '';
		try {
			const detalhe = await fetchAdminUserDetail(userId, atual.signal);
			if (!atual.signal.aborted) receberDetalhe(detalhe);
		} catch (falha) {
			if (!atual.signal.aborted && !semSessao(falha)) aoFalharACarga(falha);
		} finally {
			if (controle === atual) conferindo = false;
		}
	}

	function aoFalharACarga(falha: unknown): void {
		if (falha instanceof ApiClientError && falha.code === 'not_found') {
			usuario = null;
			naoEncontrado = true;
			return;
		}
		const mensagem = mensagemDoErro(falha, 'Falha ao carregar o usuário.');
		if (usuario) flash.danger(mensagem);
		else erroAoCarregar = mensagem;
	}

	async function salvar(): Promise<void> {
		if (salvando || !usuario || !pronto) return;
		salvando = true;
		erro = '';
		try {
			await updateAdminUser(userId, payloadDeEdicao(rascunho, usuario.govbr_link_locked));
			concluido = true;
			voltarDepoisDeGravar($page.state, caminho);
			avisoMobile.mostrar({ texto: 'Usuário atualizado.' });
		} catch (falha) {
			salvando = false;
			if (!semSessao(falha)) erro = mensagemDoErro(falha, 'Falha ao salvar o usuário.');
		}
	}

	async function retirarCpf(): Promise<void> {
		const { usuario: atualizado } = await removeAdminUserCpf(userId);
		// Detalhe pedido antes da retirada traria o CPF de volta para a ficha.
		controle?.abort();
		// O CPF digitado e ainda não salvo sai junto: a pessoa pediu para retirá-lo.
		rascunho.cpf_govbr = original.cpf_govbr;
		receber(atualizado);
		avisoMobile.mostrar({ texto: 'CPF e vínculo gov.br removidos.' });
	}

	async function excluir(): Promise<void> {
		await deleteAdminUser(userId);
		esquecerUsuario(userId);
		concluido = true;
		voltarDepoisDeGravar($page.state, caminho);
	}

	/** Executa a ação da pergunta aberta; a recusa vai para a faixa da ficha. */
	async function confirmar(acao: () => Promise<void>, falhaPadrao: string): Promise<void> {
		if (confirmando) return;
		confirmando = true;
		erro = '';
		try {
			await acao();
		} catch (falha) {
			if (!semSessao(falha)) erro = mensagemDoErro(falha, falhaPadrao);
		} finally {
			confirmando = false;
			pergunta = null;
		}
	}

	function cancelarPergunta(): void {
		if (!confirmando) pergunta = null;
	}

	onMount(() => {
		void carregar();
		// A troca de largura avisa antes de a página remontar no outro desenho.
		const pararDeOuvir = telaMobile.subscribe((noCelular) => {
			if (noCelular || !usuario || concluido) return;
			guardarRascunho(userId, original, $state.snapshot(rascunho));
		});
		return () => {
			pararDeOuvir();
			controle?.abort();
		};
	});
</script>

<SubpaginaMobile
	titulo={usuario?.name ?? 'Editar Usuário'}
	nome={Boolean(usuario?.name)}
	voltar={{ rotulo: 'Voltar à lista', onToque: () => voltarParaALista($page.state) }}
	{carregando}
>
	{#if naoEncontrado}
		<CartaoVoltarALista
			mensagem="Usuário não encontrado."
			onVoltar={() => voltarParaALista($page.state)}
		/>
	{:else if erroAoCarregar}
		<CartaoErroMobile mensagem={erroAoCarregar} onTentar={() => void carregar()} />
	{:else if usuario && !podeEditar}
		<CartaoVoltarALista
			mensagem={MSG_SO_SUPER_ADMIN_GERE_ADMIN}
			onVoltar={() => voltarParaALista($page.state)}
		/>
	{:else if usuario}
		<FichaUsuario
			bind:rascunho
			{usuario}
			{opcoes}
			{erro}
			{salvando}
			alternaAdmin={podeAlternarAdmin($auth.user, usuario)}
			onRetirarCpf={() => (pergunta = 'cpf')}
			onExcluir={podeExcluir ? () => (pergunta = 'excluir') : undefined}
		/>
	{:else}
		<EsqueletoLinhas comDetalhe anuncio="Carregando usuário…" />
	{/if}
	{#snippet rodape()}
		{#if podeEditar}
			<RodapeDaFicha
				rotulo="Salvar Alterações"
				{pronto}
				{salvando}
				onAcionar={() => void salvar()}
			/>
		{/if}
	{/snippet}
</SubpaginaMobile>

<ConfirmacaoMobile
	open={pergunta === 'cpf'}
	titulo="Retirar CPF e vínculo gov.br?"
	mensagem={`O CPF e o vínculo gov.br de "${usuario?.name ?? 'este usuário'}" serão removidos.`}
	rotuloConfirmar="Retirar CPF"
	rotuloCancelar="Cancelar"
	ocupado={confirmando}
	onConfirmar={() => void confirmar(retirarCpf, 'Falha ao retirar o CPF.')}
	onCancelar={cancelarPergunta}
/>

<ConfirmacaoMobile
	open={pergunta === 'excluir'}
	titulo={`Excluir usuário ${usuario?.name ?? ''}?`}
	mensagem={`O usuário "${usuario?.name ?? ''}" será excluído do sistema. Esta ação não pode ser desfeita.`}
	rotuloConfirmar="Excluir usuário"
	rotuloCancelar="Cancelar"
	perigo
	ocupado={confirmando}
	onConfirmar={() => void confirmar(excluir, 'Falha ao excluir o usuário.')}
	onCancelar={cancelarPergunta}
/>

<PerguntaAoSair alterado={rascunhoMudou(original, rascunho) && !concluido} />
