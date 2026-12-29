<script lang="ts">
	/** Barra de comandos da Observação expandida: sempre à vista, ícone com nome. */
	import {
		COMANDOS,
		CORES,
		MARCAS,
		TRACOS,
		iconeDaCor,
		iconeDeTraco,
		type ComandoDaBarra
	} from '$lib/observacao/comandos';
	import type { EditorDaObservacao, EstadoDoTexto } from '$lib/observacao/editor/criarEditor';

	interface Props {
		editor: EditorDaObservacao;
		estado: EstadoDoTexto;
	}

	let { editor, estado }: Props = $props();

	let menuAberto = $state(false);
	let caixaDaCor = $state<HTMLElement | null>(null);

	const rotulos = new Map(COMANDOS.map(({ acao, rotulo }) => [acao, rotulo]));
	const DO_TEXTO = ['titulo', 'negrito', 'italico'] as const;
	const DA_LISTA = ['lista', 'numerada', 'caixinhas'] as const;

	/** Fecha o menu de cor; devolve se ele estava aberto. */
	export function fecharMenu(): boolean {
		const estava = menuAberto;
		menuAberto = false;
		return estava;
	}

	/** O cursor continua no texto. */
	const semTirarOFoco = (evento: MouseEvent): void => evento.preventDefault();

	function alternarMenu(evento: MouseEvent): void {
		if (fecharMenu()) return;
		menuAberto = true;
		const peloTeclado = evento.detail === 0;
		if (peloTeclado) queueMicrotask(() => caixaDaCor?.querySelector<HTMLElement>('.menu button')?.focus());
	}

	/** Todo comando fecha o menu de cor antes. */
	function aoClicar(executar: () => void): () => void {
		return () => {
			fecharMenu();
			executar();
		};
	}

	function clicarFora(evento: PointerEvent): void {
		if (!(evento.target instanceof Node && caixaDaCor?.contains(evento.target))) fecharMenu();
	}
</script>

<svelte:document onpointerdown={clicarFora} />

{#snippet comando(acao: ComandoDaBarra, executar: () => void, apertado?: boolean)}
	<button type="button" aria-pressed={apertado} onclick={aoClicar(executar)}>
		{@html iconeDeTraco(TRACOS[acao as keyof typeof TRACOS])}<span>{rotulos.get(acao)}</span>
	</button>
{/snippet}

{#snippet historico(acao: 'desfazer' | 'refazer', pode: boolean)}
	<button
		type="button"
		title={rotulos.get(acao)}
		aria-label={rotulos.get(acao)}
		aria-disabled={!pode}
		onclick={() => {
			if (pode) aoClicar(() => editor.executar(acao))();
		}}
	>
		{@html iconeDeTraco(TRACOS[acao])}
	</button>
{/snippet}

<!-- svelte-ignore a11y_interactive_supports_focus -->
<div class="comandos obs-cor" role="toolbar" aria-label="Comandos do texto" onmousedown={semTirarOFoco}>
	{#each DO_TEXTO as acao (acao)}
		{@render comando(acao, () => editor.executar(acao), estado[acao])}
	{/each}
	<div class="cor" bind:this={caixaDaCor}>
		<button
			type="button"
			aria-expanded={menuAberto}
			aria-pressed={estado.cor !== null || estado.marca !== null}
			onclick={alternarMenu}
		>
			{@html iconeDaCor(estado.cor)}<span>{rotulos.get('cor')}</span>{@html iconeDeTraco(TRACOS.seta, 12)}
		</button>
		{#if menuAberto}
			<div class="menu">
				<div role="group" aria-label="Cor do texto">
					<b aria-hidden="true">Cor do texto</b>
					{#each CORES as { id, nome } (id)}
						<button
							type="button"
							aria-pressed={estado.cor === id}
							onclick={aoClicar(() => editor.pintar('corTexto', id))}
						>
							<i data-cor={id} aria-hidden="true">A</i>{nome}
						</button>
					{/each}
				</div>
				<div role="group" aria-label="Marca-texto">
					<b aria-hidden="true">Marca-texto</b>
					{#each MARCAS as { id, nome } (id)}
						<button
							type="button"
							aria-pressed={estado.marca === id}
							onclick={aoClicar(() => editor.pintar('marcaTexto', id))}
						>
							<i data-marca={id} aria-hidden="true">A</i>{nome}
						</button>
					{/each}
				</div>
				<button type="button" class="sem-cor" onclick={aoClicar(() => editor.tirarCor())}>Sem cor</button>
			</div>
		{/if}
	</div>
	<hr />
	{#each DA_LISTA as acao (acao)}
		{@render comando(acao, () => editor.executar(acao), estado[acao])}
	{/each}
	{@render comando('mencionar', () => editor.executar('mencionar'))}
	<hr />
	{@render historico('desfazer', estado.podeDesfazer)}
	{@render historico('refazer', estado.podeRefazer)}
	<div class="escolha" role="group" aria-label="Colunas">
		{@render comando('uma', () => editor.unir({ automatica: false }), !estado.duasColunas)}
		{@render comando('duas', () => editor.dividir({ automatica: false }), estado.duasColunas)}
	</div>
</div>

<style>
	/* `--topo-da-barra`: o que a página já cobre no alto (cabeçalho compacto). */
	.comandos {
		position: sticky;
		top: var(--topo-da-barra, 0);
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2px;
		margin: 10px -20px 0;
		padding: 6px 14px;
		border: solid var(--ds-color-neutral-200);
		border-width: 1px 0;
		background: var(--ds-color-surface-base);
	}
	button {
		display: flex;
		align-items: center;
		gap: 6px;
		height: 32px;
		padding: 0 9px;
		border: 0;
		border-radius: 6px;
		background: transparent;
		color: var(--ds-color-neutral-700);
		font-size: 13px;
		font-weight: 500;
		white-space: nowrap;
		cursor: pointer;
	}
	button:hover {
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-900);
	}
	button[aria-pressed='true'] {
		background: var(--ds-color-primary-100);
		color: var(--ds-color-primary-600);
	}
	button[aria-disabled='true'] {
		background: none;
		color: #a5abb1;
		cursor: default;
	}
	button:focus-visible {
		outline: 2px solid var(--ds-color-primary-500);
		outline-offset: 2px;
	}
	.comandos :global(svg) {
		display: block;
		flex: none;
	}
	.comandos :global(.tom) {
		stroke: currentColor;
	}
	hr {
		flex: none;
		width: 1px;
		height: 20px;
		margin: 0 6px;
		border: 0;
		background: var(--ds-color-neutral-200);
	}
	.cor {
		position: relative;
	}
	.menu {
		position: absolute;
		left: 0;
		top: calc(100% + 6px);
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 4px 8px;
		width: 290px;
		padding: 10px;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 8px;
		background: var(--ds-color-surface-base);
		box-shadow: 0 8px 24px rgb(28 30 33 / 0.16);
	}
	.menu b {
		display: block;
		padding: 0 8px 4px;
		color: #686f76;
		font-size: 12px;
		font-weight: 600;
		line-height: 1.45;
	}
	.menu button {
		width: 100%;
	}
	.menu i {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 22px;
		height: 22px;
		border-radius: 5px;
		font-size: 15px;
		font-style: normal;
		font-weight: 700;
	}
	.menu .sem-cor {
		grid-column: 1 / -1;
		margin-top: 2px;
		border-top: 1px solid var(--ds-color-neutral-100);
		border-radius: 0 0 6px 6px;
	}
	.escolha {
		display: flex;
		gap: 2px;
		margin-left: auto;
	}
</style>
