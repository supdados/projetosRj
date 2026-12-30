<script lang="ts" module>
	/** O que está aberto por cima da barra. */
	export type PainelDaBarra = 'cor' | 'tabela' | 'grade' | null;
</script>

<script lang="ts">
	/**
	 * Comandos do texto da Observação no celular: a barra logo acima do teclado (rola para o lado) e,
	 * em "Cor", o painel de cores por cima dela. "Tabela" abre a grade do tamanho da nova
	 * ou, com o cursor numa tabela, o que se faz com ela. Desfazer e Refazer ficam no cabeçalho da tela.
	 *
	 * O toque nunca tira o cursor do texto (`mousedown` impedido): sem isso o teclado fecharia.
	 *
	 * Exemplo:
	 *   <ObservacaoComandosMobile {editor} {estado} bind:painel />
	 */
	import {
		COMANDOS,
		CORES,
		iconeDaCor,
		iconeDeTraco,
		MARCAS,
		TRACOS,
		type ComandoDaBarra
	} from '$lib/observacao/comandos';
	import type { EditorDaObservacao, EstadoDoTexto } from '$lib/observacao/editor/criarEditor';
	import GradeDaTabela from '$lib/observacao/GradeDaTabela.svelte';
	import MenuDaTabela from '$lib/observacao/MenuDaTabela.svelte';
	import type { AcaoDaTabela, TamanhoDaTabela } from '$lib/observacao/tabela';

	interface Props {
		/** `null` enquanto o editor carrega. */
		editor: EditorDaObservacao | null;
		estado: EstadoDoTexto | null;
		painel: PainelDaBarra;
	}

	let { editor, estado, painel = $bindable() }: Props = $props();

	const NA_BARRA = [
		'titulo',
		'negrito',
		'italico',
		'cor',
		'lista',
		'numerada',
		'caixinhas',
		'mencionar',
		'tabela'
	] as const;
	type ComandoDoCelular = (typeof NA_BARRA)[number];
	const naBarra = (acao: ComandoDaBarra): acao is ComandoDoCelular =>
		(NA_BARRA as readonly string[]).includes(acao);
	const comandos = COMANDOS.flatMap(({ acao, rotulo }) => (naBarra(acao) ? [{ acao, rotulo }] : []));

	let barra: HTMLElement;
	let temAntes = $state(false);
	let temDepois = $state(false);

	/** O esmaecido das pontas diz que há mais comandos daquele lado. */
	function medirPontas(): void {
		temAntes = barra.scrollLeft > 4;
		temDepois = barra.scrollLeft + barra.clientWidth < barra.scrollWidth - 4;
	}

	$effect(() => {
		const observador = new ResizeObserver(medirPontas);
		observador.observe(barra);
		return () => observador.disconnect();
	});

	function aceso(acao: ComandoDoCelular): boolean | undefined {
		if (acao === 'mencionar') return undefined;
		if (acao === 'cor') return Boolean(estado?.cor || estado?.marca);
		if (acao === 'tabela') return Boolean(estado?.tabela);
		return estado?.[acao] ?? false;
	}

	/** Célula de tabela não tem título nem lista. */
	const SO_FORA_DA_TABELA: readonly ComandoDoCelular[] = ['titulo', 'lista', 'numerada', 'caixinhas'];
	const impedido = (acao: ComandoDoCelular): boolean =>
		Boolean(estado?.tabela) && SO_FORA_DA_TABELA.includes(acao);

	/** O painel que o botão abre; `null` nos que agem na hora. */
	function painelDo(acao: ComandoDoCelular): PainelDaBarra {
		if (acao === 'cor') return 'cor';
		if (acao !== 'tabela') return null;
		return estado?.tabela ? 'tabela' : 'grade';
	}

	function tocar(acao: ComandoDoCelular): void {
		if (!editor) return;
		if (acao === 'cor' || acao === 'tabela') {
			const seu = painelDo(acao);
			editor.focar('atual');
			painel = painel === seu ? null : seu;
			return;
		}
		painel = null;
		if (!impedido(acao)) editor.executar(acao);
	}

	function pintar(marca: 'corTexto' | 'marcaTexto', cor: string): void {
		editor?.pintar(marca, cor);
		painel = null;
	}

	function mudarTabela(acao: AcaoDaTabela): void {
		editor?.mudarTabela(acao);
		painel = null;
	}

	function criarTabela(tamanho: TamanhoDaTabela): void {
		painel = null;
		editor?.criarTabela(tamanho);
	}

	// O cursor entrou numa tabela, ou saiu dela, com o painel do outro caso aberto.
	$effect(() => {
		if (painel === (estado?.tabela ? 'grade' : 'tabela')) painel = null;
	});

	function tirarCor(): void {
		editor?.tirarCor();
		painel = null;
	}

	const segurarFoco = (evento: MouseEvent): void => evento.preventDefault();
</script>

{#if painel === 'cor'}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div class="cores obs-cor" role="group" aria-label="Cor" onmousedown={segurarFoco}>
		<div role="group" aria-label="Cor do texto">
			<b aria-hidden="true">Cor do texto</b>
			<div class="amostras">
				{#each CORES as { id, nome } (id)}
					<button type="button" aria-pressed={estado?.cor === id} onclick={() => pintar('corTexto', id)}>
						<i data-cor={id} aria-hidden="true">A</i>{nome}
					</button>
				{/each}
			</div>
		</div>
		<div role="group" aria-label="Marca-texto">
			<b aria-hidden="true">Marca-texto</b>
			<div class="amostras">
				{#each MARCAS as { id, nome } (id)}
					<button type="button" aria-pressed={estado?.marca === id} onclick={() => pintar('marcaTexto', id)}>
						<i data-marca={id} aria-hidden="true">A</i>{nome}
					</button>
				{/each}
			</div>
		</div>
		<button type="button" class="sem-cor" onclick={tirarCor}>Sem cor</button>
	</div>
{:else if painel === 'tabela'}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="cores" onmousedown={segurarFoco}>
		<MenuDaTabela
			celular
			tamanho={estado?.tabela ?? null}
			onAcao={mudarTabela}
			onFechar={() => {
				painel = null;
				editor?.focar('atual');
			}}
		/>
	</div>
{:else if painel === 'grade'}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="cores" onmousedown={segurarFoco}>
		<GradeDaTabela celular onEscolher={criarTabela} onFechar={() => (painel = null)} />
	</div>
{/if}

<!-- svelte-ignore a11y_interactive_supports_focus -->
<div
	bind:this={barra}
	class="comandos obs-cor"
	class:tem-antes={temAntes}
	class:tem-mais={temDepois}
	role="toolbar"
	aria-label="Comandos do texto"
	onmousedown={segurarFoco}
	onscroll={medirPontas}
>
	{#each comandos as { acao, rotulo } (acao)}
		<button
			type="button"
			aria-pressed={aceso(acao)}
			aria-disabled={impedido(acao) || undefined}
			aria-expanded={painelDo(acao) ? painel === painelDo(acao) : undefined}
			onclick={() => tocar(acao)}
		>
			{@html acao === 'cor' ? iconeDaCor(estado?.cor ?? null, 22) : iconeDeTraco(TRACOS[acao], 22)}
			<span>{rotulo}</span>
		</button>
	{/each}
</div>

<style>
	.comandos {
		--e: 0px;
		--d: 0px;
		--pontas: linear-gradient(90deg, transparent, #000 var(--e), #000 calc(100% - var(--d)), transparent);
		flex: none;
		display: flex;
		gap: 2px;
		padding: 4px 6px calc(4px + var(--base-segura, 0px));
		overflow-x: auto;
		overscroll-behavior: contain;
		background: var(--ds-color-neutral-0);
		box-shadow: inset 0 var(--fio-largura) 0 var(--fio-mobile);
		scrollbar-width: none;
		touch-action: pan-x;
		-webkit-mask-image: var(--pontas);
		mask-image: var(--pontas);
	}
	.comandos::-webkit-scrollbar {
		display: none;
	}
	.comandos.tem-antes {
		--e: 44px;
	}
	.comandos.tem-mais {
		--d: 44px;
	}
	button {
		border: 0;
		border-radius: 10px;
		background: transparent;
		color: inherit;
		font: inherit;
		touch-action: manipulation;
		-webkit-user-select: none;
		user-select: none;
	}
	.comandos button {
		flex: none;
		min-width: 58px;
		height: 48px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 3px;
		padding: 0 6px;
		color: var(--ds-color-neutral-600);
		font-size: 11px;
		line-height: 13px;
		font-weight: 500;
	}
	.comandos button:active {
		background: var(--ds-color-neutral-100);
	}
	.comandos button[aria-pressed='true'],
	.comandos button[aria-expanded='true'] {
		background: var(--ds-color-primary-100);
		color: var(--ds-color-primary-700);
	}
	.comandos :global(.tom) {
		stroke: currentColor;
	}
	.cores {
		flex: none;
		padding: 10px 12px 6px;
		box-shadow: inset 0 var(--fio-largura) 0 var(--fio-mobile);
		touch-action: none;
	}
	b {
		display: block;
		padding: 0 4px 2px;
		color: var(--ds-color-neutral-600);
		font-size: 13px;
		line-height: 18px;
		font-weight: 400;
	}
	.amostras {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 4px;
		margin-bottom: 6px;
	}
	.cores button {
		height: 52px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		padding: 0;
		font-size: 12px;
		line-height: 15px;
	}
	.cores button[aria-pressed='true'] {
		background: var(--ds-color-primary-100);
	}
	i {
		width: 28px;
		height: 28px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 7px;
		font-size: 19px;
		font-style: normal;
		font-weight: 700;
	}
	button[aria-disabled='true'] {
		opacity: 0.4;
	}
	.cores .sem-cor {
		width: 100%;
		height: 44px;
		font-size: 15px;
	}
	button:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
	}
</style>
