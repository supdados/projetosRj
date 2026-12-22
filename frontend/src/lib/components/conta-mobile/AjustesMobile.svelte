<script lang="ts">
	/**
	 * Ajustes da conta no celular (`/conta/ajustes`, opção A aprovada em
	 * 22/12/2026): cartão de identidade e uma linha por ajuste, cada uma com a
	 * própria folha (`AjustesNomeFolha`, `AjustesSenhaFolha`). Mesma API do desktop.
	 *
	 * O bloco "Acesso gov.br" fica FORA até o vínculo exigir prova de posse do CPF
	 * (`docs/pendencias-seguranca-vinculo-govbr.txt`), motivo de o desktop também
	 * esconder a entrada (`AJUSTES_ENABLED` na topnav).
	 */
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import { fetchConta, type ContaData } from '$lib/api/account';
	import { definirNomeDoUsuario } from '$lib/stores/auth';
	import { avisoMobile } from '$lib/stores/avisoMobile';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import { iniciaisDoNome } from '$lib/utils/inicioMobile';
	import CartaoErroMobile from '$lib/components/mobile/CartaoErroMobile.svelte';
	import EsqueletoLinhas from '$lib/components/mobile/EsqueletoLinhas.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import SubpaginaMobile from '$lib/components/mobile/SubpaginaMobile.svelte';
	import AjustesNomeFolha from './AjustesNomeFolha.svelte';
	import AjustesSenhaFolha from './AjustesSenhaFolha.svelte';

	let conta = $state.raw<ContaData | null>(null);
	let erro = $state('');
	let folha = $state<'nome' | 'senha' | null>(null);
	let controle: AbortController | null = null;

	const quem = $derived(
		conta ? [conta.username, conta.orgao_sigla].filter(Boolean).join(' · ') : ''
	);

	async function carregar(): Promise<void> {
		controle?.abort();
		const atual = new AbortController();
		controle = atual;
		erro = '';
		try {
			conta = await fetchConta(atual.signal);
		} catch (falha) {
			if (atual.signal.aborted || semSessao(falha)) return;
			erro = mensagemDoErro(falha, 'Falha ao carregar a conta.');
		}
	}

	function aoTrocarNome(nome: string): void {
		if (conta) conta = { ...conta, name: nome };
		folha = null;
		avisoMobile.mostrar({ texto: 'Nome atualizado.' });
		definirNomeDoUsuario(nome);
	}

	function aoTrocarSenha(): void {
		folha = null;
		avisoMobile.mostrar({ texto: 'Senha alterada com sucesso.' });
	}

	onMount(() => {
		void carregar();
		return () => controle?.abort();
	});
</script>

<SubpaginaMobile
	titulo="Ajustes"
	voltar={{ rotulo: 'Voltar para o Início', href: `${base}/dashboard` }}
	carregando={!conta && !erro}
>
	{#if erro}
		<CartaoErroMobile mensagem={erro} onTentar={() => void carregar()} />
	{:else if !conta}
		<EsqueletoLinhas linhas={3} anuncio="Carregando a conta…" />
	{:else}
		<div class="cartao quem">
			<span class="avatar" aria-hidden="true">{iniciaisDoNome(conta.name || conta.username)}</span>
			<div class="dados">
				<p class="nome">{conta.name || conta.username}</p>
				<p class="login">{quem}</p>
			</div>
		</div>
		<div class="cartao">
			<LinhaLista
				rotulo="Nome de exibição"
				valor={conta.name}
				onEscolher={() => (folha = 'nome')}
			/>
			<LinhaLista rotulo="Senha" onEscolher={() => (folha = 'senha')} />
		</div>
	{/if}
</SubpaginaMobile>

{#if conta}
	<AjustesNomeFolha
		open={folha === 'nome'}
		nomeAtual={conta.name}
		onCancelar={() => (folha = null)}
		onSalvo={aoTrocarNome}
	/>
	<AjustesSenhaFolha
		open={folha === 'senha'}
		onCancelar={() => (folha = null)}
		onSalva={aoTrocarSenha}
	/>
{/if}

<style>
	.quem {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 16px;
	}
	.avatar {
		flex: none;
		width: 56px;
		height: 56px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 28px;
		background: var(--ds-color-primary-700);
		color: var(--ds-color-neutral-0);
		font-size: 20px;
		font-weight: 600;
	}
	.dados {
		min-width: 0;
	}
	.nome {
		margin: 0;
		font-size: 20px;
		line-height: 25px;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.login {
		margin: 2px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		overflow-wrap: anywhere;
	}
</style>
