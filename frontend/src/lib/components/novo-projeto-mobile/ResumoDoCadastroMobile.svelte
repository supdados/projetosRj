<script lang="ts">
	/**
	 * Depois de criar, no celular (o "Resumo do cadastro" do desktop):
	 *
	 * - `criado`: a arte do confete, "Projeto criado!" e "Nome · ÁREA", com o
	 *   confete saindo da arte;
	 * - `resumo`: na volta de uma seção, o nome do projeto e "ÁREA · prioridade
	 *   baixa";
	 * - `concluido`: "Cadastro concluído" e, logo abaixo, a ficha do que ficou
	 *   gravado ("Área responsável  SUPDADOS", "Etapas  5"…), tudo centralizado
	 *   na altura da folha (como as telas de sucesso do Monarch e do Chime).
	 *
	 * Nos dois primeiros, o lápis reabre os 3 passos ("Editar informações
	 * essenciais") e a lista das 4 seções (01..04, ✓ quando salva), sob o rótulo
	 * "Falta preencher" / "Tudo preenchido", abre cada uma.
	 *
	 * Exemplo:
	 *   <ResumoDoCadastroMobile modo="criado" titulo="Integração SSO" area="SUPDADOS"
	 *     prioridade="Alta" {salvas} ficha={[]} onAbrirSecao={abrir} onEditar={editar} />
	 */
	import { onMount } from 'svelte';
	import { triggerTaskFinalizeConfetti } from '$lib/celebration/confettiEpic';
	import '$lib/celebration/confetti.css';
	import CampoDoCadastro from './CampoDoCadastro.svelte';
	import LinhaDoCadastro from './LinhaDoCadastro.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import type { LinhaDaFicha } from './tipos';
	import { SECOES_DO_CADASTRO } from '$lib/utils/cadastroProjeto';

	interface Props {
		modo: 'criado' | 'resumo' | 'concluido';
		titulo: string;
		/** Sigla da área responsável ('' = sem rótulo). */
		area: string;
		prioridade: string;
		salvas: readonly boolean[];
		/** O que ficou gravado, para a tela de cadastro concluído. */
		ficha: readonly LinhaDaFicha[];
		onAbrirSecao: (indice: number) => void;
		onEditar: () => void;
	}

	let { modo, titulo, area, prioridade, salvas, ficha, onAbrirSecao, onEditar }: Props = $props();

	/** Espera a folha aparecer antes do confete (ele sai da arte, não do meio da tela). */
	const ESPERA_DO_CONFETE_MS = 420;

	let arteEl = $state<HTMLElement | null>(null);

	const todasSalvas = $derived(salvas.every(Boolean));
	const nomeEArea = $derived(area ? `${titulo} · ${area}` : titulo);

	onMount(() => {
		if (modo !== 'criado') return;
		const temporizador = setTimeout(() => {
			if (!arteEl) return;
			const caixa = arteEl.getBoundingClientRect();
			triggerTaskFinalizeConfetti({ x: caixa.left + caixa.width / 2, y: caixa.top + caixa.height / 2 });
		}, ESPERA_DO_CONFETE_MS);
		return () => clearTimeout(temporizador);
	});
</script>

{#snippet lapis()}
	<button type="button" class="lapis" aria-label="Editar informações essenciais" onclick={onEditar}>
		<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
			<path d="M12 20h9" />
			<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
		</svg>
	</button>
{/snippet}

{#snippet celebracao()}
	<div class="festa">
		<span class="arte" bind:this={arteEl}>
			<img src="/static/img/confete-popper.png" alt="" class="popper" />
		</span>
		<h2 class="nome centro">{modo === 'criado' ? 'Projeto criado!' : 'Cadastro concluído'}</h2>
		<p class="linha-fina centro">{nomeEArea}</p>
		{#if modo === 'criado'}<div class="lapis-canto">{@render lapis()}</div>{/if}
	</div>
{/snippet}

{#if modo === 'concluido'}
	<div class="concluido">
		{@render celebracao()}
		<CampoDoCadastro>
			{#snippet children()}
				{#each ficha as linha (linha.rotulo)}
					{#if linha.longo}
						<LinhaLista rotulo={linha.rotulo}>
							{#snippet detalhe()}{linha.valor}{/snippet}
						</LinhaLista>
					{:else}
						<LinhaLista rotulo={linha.rotulo} valor={linha.valor} />
					{/if}
				{/each}
			{/snippet}
		</CampoDoCadastro>
	</div>
{:else}
	{#if modo === 'resumo'}
		<div class="cabeca-resumo">
			<div class="textos">
				<h2 class="nome">{titulo}</h2>
				<p class="linha-fina">{area ? `${area} · ` : ''}prioridade {prioridade.toLowerCase()}</p>
			</div>
			{@render lapis()}
		</div>
	{:else}
		{@render celebracao()}
	{/if}
	<CampoDoCadastro titulo={todasSalvas ? 'Tudo preenchido' : 'Falta preencher'}>
		{#snippet children()}
			{#each SECOES_DO_CADASTRO as secao, indice (indice)}
				{#if salvas[indice]}
					<LinhaDoCadastro texto={secao.title} detalhe={secao.subtitle} onEscolher={() => onAbrirSecao(indice)}>
						{#snippet icone()}
							<svg class="salva" viewBox="0 0 20 20" width="16" height="16" aria-label="Seção salva">
								<path d="m4.5 10.5 3.5 3.5 7.5-8" />
							</svg>
						{/snippet}
					</LinhaDoCadastro>
				{:else}
					<LinhaDoCadastro
						numero={String(indice + 1).padStart(2, '0')}
						texto={secao.title}
						detalhe={secao.subtitle}
						onEscolher={() => onAbrirSecao(indice)}
					/>
				{/if}
			{/each}
		{/snippet}
	</CampoDoCadastro>
{/if}

<style>
	.festa {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		padding-top: 8px;
	}
	/* Fim do cadastro: celebração + ficha no meio da altura da folha. */
	.concluido {
		min-height: 100%;
		display: flex;
		flex-direction: column;
		justify-content: center;
		padding-bottom: 16px;
	}
	.arte {
		display: block;
		width: 96px;
		height: 96px;
	}
	.popper {
		width: 96px;
		height: 96px;
		transform-origin: 35% 75%;
		animation: pop 0.9s cubic-bezier(0.34, 1.4, 0.64, 1) both;
	}
	@keyframes pop {
		0% {
			opacity: 0;
			transform: scale(0.5) rotate(0deg);
		}
		35% {
			opacity: 1;
			transform: scale(1.06) rotate(-9deg);
		}
		55% {
			transform: scale(1) rotate(7deg);
		}
		75% {
			transform: rotate(-4deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.popper {
			animation: none;
		}
	}
	.cabeca-resumo {
		display: flex;
		align-items: flex-start;
		gap: 8px;
	}
	.textos {
		flex: 1;
		min-width: 0;
	}
	.nome {
		margin: 6px 0 0;
		font-size: 24px;
		line-height: 30px;
		font-weight: 700;
		letter-spacing: -0.01em;
		overflow-wrap: anywhere;
	}
	.linha-fina {
		margin: 4px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		overflow-wrap: anywhere;
	}
	.centro {
		text-align: center;
	}
	.lapis-canto {
		position: absolute;
		top: 0;
		right: -8px;
	}
	.lapis {
		flex: none;
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 22px;
		background: transparent;
		color: var(--ds-color-primary-600);
	}
	.lapis path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.lapis:active {
		background: var(--ds-color-neutral-100);
	}
	.lapis:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 0;
	}
	.salva {
		align-self: flex-start;
		margin-top: 3px;
		color: var(--ds-color-success-600);
		fill: none;
		stroke: currentColor;
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
