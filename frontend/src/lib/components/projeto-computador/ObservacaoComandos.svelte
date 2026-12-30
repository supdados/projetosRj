<script lang="ts">
	/** Barra de comandos no pé da Observação expandida: sempre no mesmo lugar, ícone com nome. */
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
	import GradeDaTabela from '$lib/observacao/GradeDaTabela.svelte';
	import MenuDaTabela from '$lib/observacao/MenuDaTabela.svelte';

	interface Props {
		editor: EditorDaObservacao;
		estado: EstadoDoTexto;
		/** Até onde o topo da página (menu e resumo do projeto) tapa. */
		fimDoTopo: () => number;
	}

	let { editor, estado, fimDoTopo }: Props = $props();

	/** Altura do menu de cor, o mais alto, com a folga dele. */
	const ALTURA_DO_MENU = 216;

	/** `grade`: o tamanho da tabela nova; `tabela`: o que se faz com a do cursor. */
	type Menu = 'cor' | 'tabela' | 'grade';
	let menuAberto = $state<Menu | null>(null);
	let paraBaixo = $state(false);
	let caixaDaCor = $state<HTMLElement | null>(null);
	let caixaDaTabela = $state<HTMLElement | null>(null);
	let botaoDaTabela = $state<HTMLElement | null>(null);
	/** O botão Tabela está apertado: dá para arrastar até a grade e soltar. */
	let apertandoTabela = $state(false);

	const rotulos = new Map(COMANDOS.map(({ acao, rotulo }) => [acao, rotulo]));
	const DO_TEXTO = ['titulo', 'negrito', 'italico'] as const;
	const DA_LISTA = ['lista', 'numerada', 'caixinhas'] as const;

	/** Fecha o menu de cor ou o de tabela; devolve se havia um aberto. */
	export function fecharMenu(): boolean {
		const estava = menuAberto !== null;
		menuAberto = null;
		return estava;
	}

	/** O cursor continua no texto. */
	const semTirarOFoco = (evento: MouseEvent): void => evento.preventDefault();

	function alternarMenu(evento: MouseEvent, menu: Menu): void {
		const era = menuAberto;
		if (fecharMenu() && era === menu) return;
		const { top, bottom } = (evento.currentTarget as HTMLElement).getBoundingClientRect();
		// Para cima, sobre o texto. Só desce se o alto do cartão já passou para baixo do cabeçalho.
		paraBaixo = top - fimDoTopo() < ALTURA_DO_MENU && innerHeight - bottom > ALTURA_DO_MENU;
		menuAberto = menu;
		const peloTeclado = evento.detail === 0;
		if (peloTeclado) queueMicrotask(() => caixaDoMenu()?.querySelector<HTMLElement>('.menu button')?.focus());
	}

	const caixaDoMenu = (): HTMLElement | null => (menuAberto === 'cor' ? caixaDaCor : caixaDaTabela);

	/** Fora de uma tabela, a grade abre já ao apertar, para o mesmo gesto escolher o tamanho. */
	function apertarTabela(evento: PointerEvent): void {
		if (evento.button !== 0 || estado.tabela) return;
		apertandoTabela = true;
		alternarMenu(evento, 'grade');
	}

	/** O clique que termina o aperto não conta: a grade já abriu, ou fechou, nele. */
	function clicarTabela(evento: MouseEvent): void {
		if (!apertandoTabela) alternarMenu(evento, estado.tabela ? 'tabela' : 'grade');
	}

	function fecharEVoltar(devolver: boolean): void {
		fecharMenu();
		if (devolver) editor.focar('atual');
	}

	// O cursor entrou numa tabela, ou saiu dela, com o menu do outro caso aberto.
	$effect(() => {
		if (menuAberto === (estado.tabela ? 'grade' : 'tabela')) fecharMenu();
	});

	/** Todo comando fecha o menu antes. */
	function aoClicar(executar: () => void): () => void {
		return () => {
			fecharMenu();
			executar();
		};
	}

	function clicarFora(evento: PointerEvent): void {
		if (!(evento.target instanceof Node && caixaDoMenu()?.contains(evento.target))) fecharMenu();
	}
</script>

<svelte:document onpointerdown={clicarFora} />
<!-- Depois do clique, que vem logo em seguida ao soltar. -->
<svelte:window
	onpointerup={() => setTimeout(() => (apertandoTabela = false))}
	onpointercancel={() => (apertandoTabela = false)}
/>

{#snippet comando(acao: ComandoDaBarra, executar: () => void, apertado?: boolean, pode = true)}
	<button
		type="button"
		data-comando={acao}
		aria-pressed={apertado}
		aria-disabled={!pode || undefined}
		onclick={aoClicar(() => pode && executar())}
	>
		{@html iconeDeTraco(TRACOS[acao as keyof typeof TRACOS])}<span>{rotulos.get(acao)}</span>
	</button>
{/snippet}

{#snippet historico(acao: 'desfazer' | 'refazer', pode: boolean)}
	<button
		type="button"
		data-comando={acao}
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
		{@const pode = acao !== 'titulo' || !estado.tabela}
		{@render comando(acao, () => editor.executar(acao), estado[acao], pode)}
	{/each}
	<div class="cor" bind:this={caixaDaCor}>
		<button
			type="button"
			data-comando="cor"
			aria-expanded={menuAberto === 'cor'}
			aria-pressed={estado.cor !== null || estado.marca !== null}
			onclick={(e) => alternarMenu(e, 'cor')}
		>
			{@html iconeDaCor(estado.cor)}<span>{rotulos.get('cor')}</span>{@html iconeDeTraco(TRACOS.seta, 12)}
		</button>
		{#if menuAberto === 'cor'}
			<div class="menu" class:para-baixo={paraBaixo}>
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
		{@render comando(acao, () => editor.executar(acao), estado[acao], !estado.tabela)}
	{/each}
	{@render comando('mencionar', () => editor.executar('mencionar'))}
	<div class="cor" bind:this={caixaDaTabela}>
		<button
			type="button"
			data-comando="tabela"
			bind:this={botaoDaTabela}
			aria-expanded={menuAberto === 'tabela' || menuAberto === 'grade'}
			aria-pressed={estado.tabela !== null}
			onpointerdown={apertarTabela}
			onclick={clicarTabela}
		>
			{@html iconeDeTraco(TRACOS.tabela)}<span>{rotulos.get('tabela')}</span>{@html iconeDeTraco(TRACOS.seta, 12)}
		</button>
		{#if menuAberto === 'tabela'}
			<div class="menu justo" class:para-baixo={paraBaixo}>
				<MenuDaTabela
					tamanho={estado.tabela}
					onAcao={(acao) => aoClicar(() => editor.mudarTabela(acao))()}
					onFechar={() => fecharEVoltar(true)}
				/>
			</div>
		{:else if menuAberto === 'grade'}
			<div class="menu justo" class:para-baixo={paraBaixo}>
				<GradeDaTabela
					apertado={apertandoTabela}
					botao={botaoDaTabela}
					onEscolher={(tamanho) => aoClicar(() => editor.criarTabela(tamanho))()}
					onFechar={fecharEVoltar}
				/>
			</div>
		{/if}
	</div>
	<hr />
	{@render historico('desfazer', estado.podeDesfazer)}
	{@render historico('refazer', estado.podeRefazer)}
	<div class="escolha" role="group" aria-label="Colunas">
		{@render comando('uma', () => editor.unir({ automatica: false }), !estado.duasColunas)}
		{@render comando('duas', () => editor.dividir({ automatica: false }), estado.duasColunas)}
	</div>
</div>

<style>
	/* No pé do cartão, encostada nele. Nada de `sticky`: ela não acompanha a rolagem da página. */
	.comandos {
		position: relative;
		flex: none;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2px;
		padding: 6px 14px;
		border: solid var(--ds-color-neutral-200);
		border-width: 1px 0 0;
		border-radius: 0 0 var(--canto) var(--canto);
		background: color-mix(
			in srgb,
			var(--ds-color-surface-muted) var(--obs-forca),
			var(--ds-color-surface-base)
		);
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
		bottom: calc(100% + 6px);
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
	.menu.justo {
		display: block;
		width: max-content;
	}
	.menu.para-baixo {
		top: calc(100% + 6px);
		bottom: auto;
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

	/* A 1280 a barra continua numa linha só, mesmo com a seta da Tabela. */
	@media (max-width: 1400px) {
		:is(.comandos, .cor, .escolha) > button {
			padding: 0 6px;
		}
		hr {
			margin: 0 4px;
		}
	}

	/* Os tons de `neutral` e `primary` não trocam com o tema: sem isto a barra some no escuro. */
	:global([data-theme='dark']) :is(.comandos, .menu, .menu .sem-cor) {
		border-color: var(--ds-color-border-base);
	}
	:global([data-theme='dark']) hr {
		background: var(--ds-color-border-base);
	}
	:global([data-theme='dark']) button {
		color: var(--ds-color-text-secondary);
	}
	:global([data-theme='dark']) button:hover {
		background: var(--ds-color-surface-raised);
		color: var(--ds-color-text-primary);
	}
	:global([data-theme='dark']) button[aria-pressed='true'] {
		background: var(--ds-color-wash-brand);
		color: var(--ds-color-text-brand);
	}
	:global([data-theme='dark']) button[aria-disabled='true'] {
		background: none;
		color: var(--ds-color-text-faint);
	}
	:global([data-theme='dark']) .menu b {
		color: var(--ds-color-text-muted);
	}
</style>
