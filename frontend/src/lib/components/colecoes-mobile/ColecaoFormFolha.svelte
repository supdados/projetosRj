<script lang="ts">
	/**
	 * Folha de página "Nova coleção" / "Editar coleção" no celular
	 * ("Cancelar | título | Criar/Salvar"): a cor no alto
	 * (`ColecaoCorPalco`), nome e ícone (os 25 em 3D, na cor escolhida; ao trocar
	 * a cor a grade pinta em onda a partir do ícone marcado, `ColecaoIconeDaGrade`).
	 *
	 * Criar grava `POST /api/colecoes` com coleção vazia, "Só eu"; editar grava `PUT /api/colecoes/<id>` com
	 * nome, ícone e cor. O erro do backend (nome
	 * repetido, limite de 20 coleções) aparece no topo da folha.
	 *
	 * Exemplo:
	 *   <ColecaoFormFolha open={nova} onFechar={() => (nova = false)}
	 *     onGravada={(c) => goto(`/colecoes/${c.id}`)} />
	 *   <ColecaoFormFolha open={editar} colecao={atual} onFechar={…} onGravada={recarregar} />
	 */
	import { untrack } from 'svelte';
	import FolhaPagina from '$lib/components/mobile/FolhaPagina.svelte';
	import ColecaoCorPalco from './ColecaoCorPalco.svelte';
	import ColecaoIconeDaGrade from './ColecaoIconeDaGrade.svelte';
	import { criarColecao, editarColecao } from '$lib/api/collections';
	import { COLECAO_ICONE_3D_OPTIONS } from '$lib/icons/collectionIdentity';
	import { NOME_MAX_COLECAO, nomeDeColecaoValido } from '$lib/utils/colecoesMobile';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import type { ColecaoResumo, CollectionColorId, CollectionIconId } from '$lib/types/collections';

	interface Props {
		open: boolean;
		/** Ausente = criar; presente = editar esta coleção. */
		colecao?: Pick<ColecaoResumo, 'id' | 'nome' | 'icone' | 'cor'> | null;
		onFechar: () => void;
		onGravada: (colecao: ColecaoResumo) => void;
	}

	let { open, colecao = null, onFechar, onGravada }: Props = $props();

	const ICONE_PADRAO: CollectionIconId = 'camadas';
	const COR_PADRAO: CollectionColorId = 'primary';
	const COLUNAS_DA_GRADE = 5;
	/** Atraso da onda por ícone de distância do marcado. */
	const ONDA_MS = 45;
	/** Outra troca antes disso é "rápida": a grade espera a pessoa parar (`PAUSA_MS`) e faz uma onda só. */
	const TROCA_RAPIDA_MS = 600;
	const PAUSA_MS = 180;

	let nome = $state('');
	let icone = $state<CollectionIconId>(ICONE_PADRAO);
	let cor = $state<CollectionColorId>(COR_PADRAO);
	/** A pessoa já trocou a cor nesta abertura: daqui em diante a grade muda em onda. */
	let pintando = $state(false);
	let pausa = $state(0);
	let ultimaTroca = -Infinity;
	let enviando = $state(false);
	let erro = $state<string | null>(null);

	const editando = $derived(colecao !== null);
	const podeConfirmar = $derived(nomeDeColecaoValido(nome));

	// Cada abertura começa do zero (criar) ou do que a coleção tem (editar).
	$effect(() => {
		if (!open) return;
		untrack(preencher);
	});

	function preencher(): void {
		nome = colecao?.nome ?? '';
		icone = colecao?.icone ?? ICONE_PADRAO;
		cor = colecao?.cor ?? COR_PADRAO;
		pintando = false;
		erro = null;
	}

	function escolherCor(nova: CollectionColorId): void {
		if (nova === cor) return;
		const agora = performance.now();
		pausa = agora - ultimaTroca < TROCA_RAPIDA_MS ? PAUSA_MS : 0;
		ultimaTroca = agora;
		pintando = true;
		cor = nova;
	}

	/** A vez de cada ícone na onda: quanto mais longe do marcado, mais tarde. */
	function atrasoNaOnda(indice: number): number {
		const marcado = COLECAO_ICONE_3D_OPTIONS.findIndex((item) => item.id === icone);
		const colunas = (indice % COLUNAS_DA_GRADE) - (marcado % COLUNAS_DA_GRADE);
		const linhas = Math.floor(indice / COLUNAS_DA_GRADE) - Math.floor(marcado / COLUNAS_DA_GRADE);
		return pausa + Math.hypot(colunas, linhas) * ONDA_MS;
	}

	async function gravar(): Promise<ColecaoResumo> {
		const limpo = nome.trim();
		if (colecao) return editarColecao(colecao.id, { nome: limpo, icone, cor });
		return criarColecao({ nome: limpo, icone, cor });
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
	<ColecaoCorPalco {icone} {cor} onEscolher={escolherCor} />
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
		{#each COLECAO_ICONE_3D_OPTIONS as opcao, indice (opcao.id)}
			<button
				type="button"
				role="radio"
				class="opcao"
				class:marcada={icone === opcao.id}
				aria-checked={icone === opcao.id}
				aria-label={opcao.label}
				onclick={() => (icone = opcao.id)}
			>
				<ColecaoIconeDaGrade icone={opcao.id} {cor} atraso={atrasoNaOnda(indice)} animar={pintando} />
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
