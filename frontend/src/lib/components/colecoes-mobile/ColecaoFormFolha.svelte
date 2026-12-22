<script lang="ts">
	/**
	 * Folha de página "Nova coleção" / "Editar coleção" no celular
	 * ("Cancelar | título | Criar/Salvar"): nome e ícone (os 25 em 3D,
	 * na cor da coleção; a cor não se escolhe no celular).
	 *
	 * Criar grava `POST /api/colecoes` com a cor padrão do desktop (`primary`)
	 * e coleção vazia, "Só eu"; editar grava `PUT /api/colecoes/<id>` só com
	 * nome e ícone (a cor escolhida no desktop fica). O erro do backend (nome
	 * repetido, limite de 20 coleções) aparece no topo da folha.
	 *
	 * Exemplo:
	 *   <ColecaoFormFolha open={nova} onFechar={() => (nova = false)}
	 *     onGravada={(c) => goto(`/colecoes/${c.id}`)} />
	 *   <ColecaoFormFolha open={editar} colecao={atual} onFechar={…} onGravada={recarregar} />
	 */
	import { untrack } from 'svelte';
	import FolhaPagina from '$lib/components/mobile/FolhaPagina.svelte';
	import ColecaoIcone3d from '$lib/components/ColecaoIcone3d.svelte';
	import { criarColecao, editarColecao } from '$lib/api/collections';
	import { COLECAO_ICONE_3D_OPTIONS } from '$lib/icons/collectionIdentity';
	import { NOME_MAX_COLECAO, nomeDeColecaoValido } from '$lib/utils/colecoesMobile';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import type { ColecaoResumo, CollectionIconId } from '$lib/types/collections';

	interface Props {
		open: boolean;
		/** Ausente = criar; presente = editar esta coleção. */
		colecao?: Pick<ColecaoResumo, 'id' | 'nome' | 'icone' | 'cor'> | null;
		onFechar: () => void;
		onGravada: (colecao: ColecaoResumo) => void;
	}

	let { open, colecao = null, onFechar, onGravada }: Props = $props();

	const ICONE_PADRAO: CollectionIconId = 'camadas';

	let nome = $state('');
	let icone = $state<CollectionIconId>(ICONE_PADRAO);
	let enviando = $state(false);
	let erro = $state<string | null>(null);

	const editando = $derived(colecao !== null);
	const cor = $derived(colecao?.cor ?? 'primary');
	const podeConfirmar = $derived(nomeDeColecaoValido(nome));

	// Cada abertura começa do zero (criar) ou do que a coleção tem (editar).
	$effect(() => {
		if (!open) return;
		untrack(preencher);
	});

	function preencher(): void {
		nome = colecao?.nome ?? '';
		icone = colecao?.icone ?? ICONE_PADRAO;
		erro = null;
	}

	async function gravar(): Promise<ColecaoResumo> {
		const limpo = nome.trim();
		if (colecao) return editarColecao(colecao.id, { nome: limpo, icone });
		return criarColecao({ nome: limpo, icone, cor: 'primary' });
	}

	async function confirmar(): Promise<void> {
		if (!podeConfirmar || enviando) return;
		enviando = true;
		erro = null;
		try {
			onGravada(await gravar());
		} catch (falha) {
			if (!semSessao(falha)) erro = mensagemDoErro(falha, 'Não foi possível salvar a coleção.');
		} finally {
			enviando = false;
		}
	}
</script>

<FolhaPagina
	{open}
	titulo={editando ? 'Editar coleção' : 'Nova coleção'}
	rotuloConfirmar={editando ? 'Salvar' : 'Criar'}
	{podeConfirmar}
	{enviando}
	onCancelar={onFechar}
	onConfirmar={confirmar}
>
	{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
	<div class="cartao">
		<label class="sr-only" for="colecao-form-nome">Nome da coleção</label>
		<input
			id="colecao-form-nome"
			class="nome"
			bind:value={nome}
			placeholder="Nome da coleção"
			maxlength={NOME_MAX_COLECAO}
			autocomplete="off"
			enterkeyhint="done"
		/>
	</div>
	<p class="rotulo" id="colecao-form-icones">Ícone</p>
	<div class="cartao grade" role="radiogroup" aria-labelledby="colecao-form-icones">
		{#each COLECAO_ICONE_3D_OPTIONS as opcao (opcao.id)}
			<button
				type="button"
				role="radio"
				class="opcao"
				class:marcada={icone === opcao.id}
				aria-checked={icone === opcao.id}
				aria-label={opcao.label}
				onclick={() => (icone = opcao.id)}
			>
				<ColecaoIcone3d icone={opcao.id} {cor} size={54} />
			</button>
		{/each}
	</div>
</FolhaPagina>

<style>
	.cartao {
		margin-top: 12px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.cartao:first-of-type {
		margin-top: 8px;
	}
	.erro {
		margin: 8px 0 0;
		padding: 12px 16px;
		border-radius: 12px;
		background: var(--ds-color-danger-50);
		color: var(--ds-color-danger-700);
		font-size: 15px;
		line-height: 20px;
	}
	.nome {
		width: 100%;
		height: 52px;
		padding: 0 16px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
	}
	.nome::placeholder {
		color: var(--ds-color-neutral-400);
	}
	.nome:focus {
		outline: none;
	}
	.cartao:has(.nome:focus-visible) {
		outline: 2px solid var(--ds-color-focus-ring);
	}
	.rotulo {
		margin: 20px 16px 6px;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	.grade {
		margin-top: 0;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 4px;
		padding: 8px;
	}
	.opcao {
		height: 66px;
		padding: 0;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 12px;
		background: transparent;
	}
	.opcao :global(img) {
		max-width: 100%;
		height: auto;
	}
	.opcao.marcada {
		background: var(--ds-color-primary-50);
		box-shadow: inset 0 0 0 2px var(--ds-color-primary-600);
	}
	.opcao:active {
		background: var(--ds-color-neutral-100);
	}
	.opcao:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
	}
</style>
