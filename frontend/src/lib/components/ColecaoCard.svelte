<script lang="ts">
	/**
	 * Cartão de coleção do índice (`/colecoes`) no computador: ícone 3D, nome e
	 * "5 projetos · 2 áreas" na mesma altura, uma barra fina das etapas e uma
	 * linha de texto. A cor da coleção aparece só no ícone.
	 *
	 * O card inteiro é clicável por um link SOBREPOSTO (`absolute inset-0`), e não
	 * envolvendo o conteúdo num `<a>` — assim o menu e "2 áreas" continuam sendo
	 * controles legítimos (interativo dentro de link é HTML inválido).
	 *
	 * Favoritos (`tipo === 'favoritos'`) não tem menu — coleção de sistema não é
	 * renomeável nem deletável — e, vazia, mostra a dica de usar a estrela sob a
	 * mesma barra dos outros cards.
	 *
	 * Coleção que chegou por share mostra a procedência ("Compartilhada por
	 * Fulano · Leitura") no pé e NÃO tem menu: editar, apagar e gerir acessos são
	 * só do dono.
	 */
	import AppIcon from '$lib/components/AppIcon.svelte';
	import ColecaoAreasPill from '$lib/components/ColecaoAreasPill.svelte';
	import ColecaoIcone3d from '$lib/components/ColecaoIcone3d.svelte';
	import SelectMenu from '$lib/components/SelectMenu.svelte';
	import { andamentoDoCartao, plural } from '$lib/utils/colecaoCapa';
	import { COR_DA_PARTE } from '$lib/utils/coresDasEtapas';
	import type { SelectMenuOption } from '$lib/types/selectMenu';
	import type { ColecaoResumo } from '$lib/types/collections';

	interface Props {
		colecao: ColecaoResumo;
		/** Destino do card inteiro (ex.: `${base}/colecoes/12`). */
		href: string;
		/** Abre o modal de edição; ausente esconde o item do menu. */
		onEditar?: () => void;
		/** Abre o modal de compartilhamento; ausente esconde o item do menu. */
		onCompartilhar?: () => void;
		/** Pede confirmação e apaga; ausente esconde o item do menu. */
		onApagar?: () => void;
	}

	let { colecao, href, onEditar, onCompartilhar, onApagar }: Props = $props();

	const isFavoritos = $derived(colecao.tipo === 'favoritos');
	const isDono = $derived(colecao.papel === 'dono');
	const favoritosVazio = $derived(isFavoritos && colecao.projetos === 0);
	const andamento = $derived(andamentoDoCartao(colecao));
	const projetosLabel = $derived(plural(colecao.projetos, 'projeto'));
	const linkLabel = $derived(
		`Abrir coleção ${colecao.nome}: ${projetosLabel}, ${plural(colecao.etapas_total, 'etapa')}, ${colecao.progresso_pct}% concluído`
	);

	const PAPEL_LABEL: Record<string, string> = { viewer: 'Leitura', editor: 'Edição' };

	// `?? []`: payload antigo em cache SWR (pré-capa) não quebra o card.
	const areas = $derived(colecao.areas ?? []);

	// Procedência de coleção alheia; `owner` só vem preenchido quando papel ≠ dono.
	const procedencia = $derived(
		isDono || !colecao.owner
			? ''
			: `Compartilhada por ${colecao.owner.nome} · ${PAPEL_LABEL[colecao.papel] ?? 'Leitura'}`
	);

	const acoesMenu = $derived.by<SelectMenuOption[]>(() => {
		const out: SelectMenuOption[] = [];
		if (onEditar) out.push({ value: 'editar', label: 'Editar' });
		if (onCompartilhar) out.push({ value: 'compartilhar', label: 'Compartilhar' });
		if (onApagar) out.push({ value: 'apagar', label: 'Apagar' });
		return out;
	});

	function executarAcao(acao: string | null): void {
		if (acao === 'editar') onEditar?.();
		if (acao === 'compartilhar') onCompartilhar?.();
		if (acao === 'apagar') onApagar?.();
	}
</script>

<!-- Sem `h-full`: num item de grid o 100% resolve contra a LINHA inteira e o
     card esticava até o painel do estado vazio mesmo com `items-start`. A
     altura igual entre cards vem do `align-items: stretch` do grid. -->
<article
	class="relative flex flex-col gap-4 rounded-xl border border-border-subtle bg-surface p-[1.125rem] shadow-sm transition-ui duration-fast focus-within:border-brand hover:border-brand motion-reduce:transition-none"
>
	<a
		{href}
		aria-label={linkLabel}
		class="absolute inset-0 z-10 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
	></a>

	<div class="flex min-h-[2.625rem] items-center gap-3">
		<ColecaoIcone3d icone={colecao.icone} cor={colecao.cor} size={38} class="shrink-0" />
		<div class="min-w-0 flex-1">
			<span
				class="line-clamp-2 break-words text-base font-semibold leading-[1.375rem] text-text-primary"
			>
				{colecao.nome}
			</span>
			{#if !favoritosVazio}
				<div class="text-sm text-text-muted">
					{projetosLabel}{#if areas.length > 0}{' · '}<ColecaoAreasPill
							{areas}
							cor={colecao.cor}
							detalhe
						/>{/if}
				</div>
			{/if}
		</div>
		{#if !isFavoritos && isDono && acoesMenu.length > 0}
			<div class="relative z-20 -mr-2 -mt-1 w-[1.875rem] shrink-0 self-start focus-within:z-30">
				<SelectMenu
					options={acoesMenu}
					value={null}
					onSelect={executarAcao}
					unstyled
					hideCheck
					align="right"
					ariaLabel={`Ações da coleção ${colecao.nome}`}
				>
					{#snippet trigger()}
						<span
							class="flex h-[1.875rem] w-[1.875rem] items-center justify-center rounded-md text-text-muted transition-colors duration-fast hover:bg-wash-neutral hover:text-text-primary"
						>
							<AppIcon id="kebab" size={16} />
						</span>
					{/snippet}
				</SelectMenu>
			</div>
		{/if}
	</div>

	<div class="flex flex-col gap-[0.5625rem]">
		<!-- A barra repete o link do card por cima dele: é o que deixa o `title`
		     aparecer no mouse sem abrir um buraco na área clicável. -->
		<a
			{href}
			tabindex="-1"
			aria-hidden="true"
			title={andamento.detalhe || undefined}
			class="relative z-20 flex h-[5px] gap-0.5 overflow-hidden rounded-full"
		>
			{#each andamento.partes as parte (parte.faixa)}
				<span class={COR_DA_PARTE[parte.faixa]} style:flex="{parte.valor} 0 0"></span>
			{:else}
				<span class="flex-1 {COR_DA_PARTE.resto}"></span>
			{/each}
		</a>
		{#if favoritosVazio}
			<p class="m-0 text-sm text-text-muted">
				Use a estrela nos projetos para <span class="whitespace-nowrap">guardá-los</span> aqui.
			</p>
		{:else}
			<div class="flex flex-wrap justify-between gap-x-2.5 text-sm">
				<span class="text-text-primary">{andamento.texto}</span>
				{#if andamento.atraso}
					<span class={andamento.temAtraso ? 'font-semibold text-danger' : 'text-text-muted'}>
						{andamento.atraso}
					</span>
				{/if}
			</div>
		{/if}
	</div>

	{#if procedencia}
		<span class="mt-auto block min-w-0 truncate text-sm text-text-muted" title={procedencia}>
			{procedencia}
		</span>
	{/if}
</article>
