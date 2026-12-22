<script lang="ts">
	/**
	 * Folha "Senha" dos Ajustes no celular. Como no desktop, não pede a senha
	 * atual; a confirmação é conferida aqui e a força da senha, no servidor
	 * (`services/password_policy.py`), cuja mensagem aparece no topo.
	 * Salvando, os campos ficam `readonly`: com `disabled` o foco cairia fora do
	 * diálogo.
	 */
	import { trocarSenha } from '$lib/api/account';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import FolhaPagina from '$lib/components/mobile/FolhaPagina.svelte';
	import CampoDoCadastro from '$lib/components/novo-projeto-mobile/CampoDoCadastro.svelte';
	import ErroDaFolha from './ErroDaFolha.svelte';

	interface Props {
		open: boolean;
		onCancelar: () => void;
		onSalva: () => void;
	}

	let { open, onCancelar, onSalva }: Props = $props();

	let novaSenha = $state('');
	let confirmacao = $state('');
	let salvando = $state(false);
	let erro = $state('');

	// A senha digitada não sobrevive à folha: some ao abrir e ao fechar.
	$effect(() => {
		void open;
		novaSenha = '';
		confirmacao = '';
		erro = '';
	});

	/** Com o pedido no ar a folha não fecha: o resultado sairia sem ninguém ver. */
	function cancelar(): void {
		if (!salvando) onCancelar();
	}

	async function salvar(): Promise<void> {
		if (novaSenha !== confirmacao) {
			erro = 'A nova senha e a confirmação não correspondem.';
			return;
		}
		salvando = true;
		erro = '';
		try {
			await trocarSenha({ nova_senha: novaSenha, confirmacao });
			onSalva();
		} catch (falha) {
			if (!semSessao(falha)) erro = mensagemDoErro(falha, 'Falha ao trocar a senha.');
		} finally {
			salvando = false;
		}
	}
</script>

<FolhaPagina
	{open}
	titulo="Senha"
	rotuloConfirmar={salvando ? 'Salvando…' : 'Trocar senha'}
	podeConfirmar={novaSenha !== '' && confirmacao !== ''}
	enviando={salvando}
	onCancelar={cancelar}
	onConfirmar={() => void salvar()}
>
	<ErroDaFolha {erro} />
	<CampoDoCadastro titulo="Nova senha">
		{#snippet children(idDoRotulo)}
			<input
				bind:value={novaSenha}
				class="entrada"
				type="password"
				aria-labelledby={idDoRotulo}
				autocomplete="new-password"
				readonly={salvando}
				style:opacity={salvando ? 0.4 : null}
			/>
		{/snippet}
	</CampoDoCadastro>
	<CampoDoCadastro titulo="Confirmar nova senha">
		{#snippet children(idDoRotulo)}
			<input
				bind:value={confirmacao}
				class="entrada"
				type="password"
				aria-labelledby={idDoRotulo}
				autocomplete="new-password"
				readonly={salvando}
				style:opacity={salvando ? 0.4 : null}
			/>
		{/snippet}
	</CampoDoCadastro>
</FolhaPagina>
