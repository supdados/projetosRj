<script lang="ts">
	/**
	 * Folha "Nome de exibição" dos Ajustes no celular. "Salvar" acende quando o
	 * nome muda e não está vazio; a recusa do servidor aparece no topo. Salvando,
	 * o campo fica `readonly`: com `disabled` o foco cairia fora do diálogo.
	 */
	import { trocarNome } from '$lib/api/account';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import FolhaPagina from '$lib/components/mobile/FolhaPagina.svelte';
	import CampoDoCadastro from '$lib/components/novo-projeto-mobile/CampoDoCadastro.svelte';
	import ErroDaFolha from './ErroDaFolha.svelte';

	interface Props {
		open: boolean;
		nomeAtual: string;
		onCancelar: () => void;
		onSalvo: (nome: string) => void;
	}

	let { open, nomeAtual, onCancelar, onSalvo }: Props = $props();

	let nome = $state('');
	let salvando = $state(false);
	let erro = $state('');
	let campo = $state<HTMLInputElement | null>(null);

	const podeSalvar = $derived(nome.trim() !== '' && nome.trim() !== nomeAtual);

	// Cada abertura começa do nome gravado, com o campo já focado.
	$effect(() => {
		if (!open) return;
		nome = nomeAtual;
		erro = '';
	});
	$effect(() => campo?.focus());

	/** Com o pedido no ar a folha não fecha: o resultado sairia sem ninguém ver. */
	function cancelar(): void {
		if (!salvando) onCancelar();
	}

	async function salvar(): Promise<void> {
		salvando = true;
		erro = '';
		try {
			onSalvo(await trocarNome(nome.trim()));
		} catch (falha) {
			if (!semSessao(falha)) erro = mensagemDoErro(falha, 'Falha ao trocar o nome.');
		} finally {
			salvando = false;
		}
	}
</script>

<FolhaPagina
	{open}
	titulo="Nome de exibição"
	rotuloConfirmar={salvando ? 'Salvando…' : 'Salvar'}
	podeConfirmar={podeSalvar}
	enviando={salvando}
	focoAoAbrir
	onCancelar={cancelar}
	onConfirmar={() => void salvar()}
>
	<ErroDaFolha {erro} />
	<CampoDoCadastro>
		{#snippet children()}
			<input
				bind:this={campo}
				bind:value={nome}
				class="entrada"
				type="text"
				aria-label="Nome de exibição"
				autocomplete="name"
				enterkeyhint="done"
				readonly={salvando}
				style:opacity={salvando ? 0.4 : null}
			/>
		{/snippet}
	</CampoDoCadastro>
</FolhaPagina>
