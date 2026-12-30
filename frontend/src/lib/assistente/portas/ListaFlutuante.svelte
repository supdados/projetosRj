<script lang="ts" module>
	export interface OpcaoDaLista {
		valor: string;
		nome: string;
	}
</script>

<script lang="ts">
	/**
	 * Lista com busca presa a um campo do rascunho: a mesma aparência do `SelectMenu`, para um campo
	 * que não é da página. Fica no `top layer`, por cima de gaveta e tabela.
	 */
	import { onMount } from 'svelte';

	interface Props {
		id: string;
		ancora: HTMLElement;
		opcoes: readonly OpcaoDaLista[];
		marcado: string | null;
		onEscolher: (valor: string) => void;
		onFechar: () => void;
	}

	let { id, ancora, opcoes, marcado, onEscolher, onFechar }: Props = $props();

	const COM_BUSCA = 8;
	const [VAO, MARGEM, ALTURA, LARGURA] = [6, 8, 320, 260];

	let painel = $state<HTMLElement | null>(null);
	let busca = $state('');
	let destaque = $state(0);
	let lugar = $state('');

	const limpo = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
	const visiveis = $derived(opcoes.filter(({ nome }) => limpo(nome).includes(limpo(busca.trim()))));

	function posicionar(): void {
		const r = ancora.getBoundingClientRect();
		const abaixo = innerHeight - r.bottom - VAO - MARGEM;
		const acima = r.top - VAO - MARGEM;
		const sobe = abaixo < 180 && acima > abaixo;
		const esquerda = Math.max(MARGEM, Math.min(r.left, innerWidth - LARGURA - MARGEM));
		const vertical = sobe ? `bottom:${innerHeight - r.top + VAO}px` : `top:${r.bottom + VAO}px`;
		lugar = `left:${esquerda}px;${vertical};width:${LARGURA}px;max-height:${Math.min(ALTURA, sobe ? acima : abaixo)}px`;
	}

	function teclar(evento: KeyboardEvent): void {
		const passo = { ArrowDown: 1, ArrowUp: -1 }[evento.key];
		if (passo) destaque = (destaque + passo + visiveis.length) % Math.max(1, visiveis.length);
		else if (evento.key === 'Enter' && visiveis[destaque]) onEscolher(visiveis[destaque].valor);
		else if (evento.key === 'Escape' || evento.key === 'Tab') onFechar();
		else return;
		evento.stopPropagation();
		if (evento.key !== 'Tab') evento.preventDefault();
	}

	function clicarFora(evento: PointerEvent): void {
		const alvo = evento.target as Node;
		if (!painel?.contains(alvo) && !ancora.contains(alvo)) onFechar();
	}

	onMount(() => {
		posicionar();
		painel?.showPopover?.();
		(painel?.querySelector<HTMLElement>('input') ?? painel)?.focus({ preventScroll: true });
	});
</script>

<svelte:window onpointerdowncapture={clicarFora} onresize={posicionar} onscrollcapture={posicionar} />

<div
	{id}
	bind:this={painel}
	popover="manual"
	role="listbox"
	tabindex="-1"
	aria-label={ancora.getAttribute('aria-label') ?? 'Opções'}
	onkeydown={teclar}
	style={lugar}
	class="thin-scroll fixed z-dropdown m-0 overflow-auto rounded-xl border border-border-subtle bg-surface p-1.5 shadow-lg focus:outline-none"
>
	{#if opcoes.length > COM_BUSCA}
		<div class="sticky top-0 z-[1] bg-surface pb-1.5 pt-0.5">
			<input
				bind:value={busca}
				oninput={() => (destaque = 0)}
				type="text"
				autocomplete="off"
				placeholder="Buscar..."
				aria-label="Buscar opção"
				class="w-full rounded-md border border-border-subtle bg-surface px-2.5 py-1.5 text-sm text-text-primary placeholder:text-text-muted focus:border-brand focus:outline-none"
			/>
		</div>
	{/if}
	{#each visiveis as { valor, nome }, i (valor)}
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<div
			role="option"
			aria-selected={valor === marcado}
			tabindex="-1"
			onclick={() => onEscolher(valor)}
			onmouseenter={() => (destaque = i)}
			class="cursor-pointer rounded-md px-2.5 py-1.5 text-sm text-text-primary {i === destaque
				? 'bg-surface-muted'
				: ''}"
		>
			<span class="block truncate">{nome}</span>
		</div>
	{:else}
		<div class="px-2.5 py-6 text-center text-sm text-text-muted">Nenhuma opção encontrada</div>
	{/each}
</div>
