<script lang="ts">
	/**
	 * "Projetos relacionados" do detalhe do projeto no celular: a versão em folha
	 * do `ProjetosRelacionadosDrawer` do desktop, com as MESMAS APIs, regras e
	 * textos. A lista chega pronta do detalhe (`relacionados`); vincular e
	 * desvincular acontecem aqui e pedem `onMudou` (a tela re-busca o detalhe).
	 *
	 * Quem edita o projeto (`podeEditar` = `can_edit`) tem a busca fixa no topo
	 * (2 caracteres, 300ms de espera, a resposta atrasada de um termo antigo
	 * nunca vence). Buscando, a folha mostra só os candidatos (até 10, o teto do
	 * backend); tocar num deles vincula e a busca continua, para vincular vários
	 * em sequência. Sem busca, a seção "Vinculados (N)": cada linha abre o
	 * projeto e, para quem edita, tem a lixeira que desvincula (sem confirmação,
	 * como no desktop: religar custa um toque).
	 *
	 * Exemplo:
	 *   <RelacionadosFolha open={aberta} {projetoId} relacionados={dados.relacionados ?? []}
	 *     podeEditar={dados.permissions.can_edit} onMudou={onRecarregar} onFechar={fechar} />
	 */
	import { tick, untrack } from 'svelte';
	import { base } from '$app/paths';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import CampoBuscaMobile from '$lib/components/mobile/CampoBuscaMobile.svelte';
	import {
		linkRelatedProject,
		searchRelatedCandidates,
		unlinkRelatedProject
	} from '$lib/api/projectDetail';
	import { flash } from '$lib/stores/flash';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import type {
		ProjetoRelacionado,
		ProjetoRelacionadoCandidato
	} from '$lib/types/projectDetail';

	interface Props {
		open: boolean;
		projetoId: number;
		relacionados: ProjetoRelacionado[];
		podeEditar: boolean;
		/** Re-busca o detalhe depois de vincular/desvincular. */
		onMudou: () => Promise<void>;
		onFechar: () => void;
	}

	let { open, projetoId, relacionados, podeEditar, onMudou, onFechar }: Props = $props();

	const ESPERA_DA_BUSCA_MS = 300;
	const TERMO_MINIMO = 2;
	const MAX_CANDIDATOS = 10;

	let termo = $state('');
	let campo = $state<HTMLInputElement | null>(null);
	let candidatos = $state.raw<ProjetoRelacionadoCandidato[]>([]);
	let estadoDaBusca = $state<'parada' | 'buscando' | 'pronta' | 'falhou'>('parada');
	let vinculandoId = $state<number | null>(null);
	let desvinculandoId = $state<number | null>(null);

	let temporizador: ReturnType<typeof setTimeout> | null = null;
	let controle: AbortController | null = null;
	// Geração da busca: resposta atrasada de um termo anterior não pode vencer.
	let geracao = 0;

	const vinculados = $derived(new Set(relacionados.map((rel) => rel.id)));
	// Reforço do cliente; o backend já tira o próprio projeto e os vinculados.
	const visiveis = $derived(candidatos.filter((c) => c.id !== projetoId && !vinculados.has(c.id)));

	/** "Vigente · SUPIM": a linha cinza de cada projeto (o ID vai junto do nome). */
	function detalheDoProjeto(projeto: Pick<ProjetoRelacionado, 'status' | 'orgao_sigla'>): string {
		return [projeto.status, projeto.orgao_sigla].filter(Boolean).join(' · ');
	}

	function pararBusca(): void {
		geracao += 1;
		controle?.abort();
		if (temporizador) clearTimeout(temporizador);
		temporizador = null;
		candidatos = [];
		estadoDaBusca = 'parada';
	}

	// Cada abertura começa sem busca; fechar cancela o que estava no ar.
	$effect(() => {
		if (!open) return;
		untrack(() => {
			termo = '';
			pararBusca();
		});
		return () => untrack(pararBusca);
	});

	async function buscar(q: string): Promise<void> {
		const minha = ++geracao;
		controle?.abort();
		controle = new AbortController();
		estadoDaBusca = 'buscando';
		try {
			const achados = await searchRelatedCandidates(projetoId, q, controle.signal);
			if (minha !== geracao) return;
			candidatos = achados;
			estadoDaBusca = 'pronta';
		} catch (falha) {
			if (minha !== geracao || semSessao(falha)) return;
			if (falha instanceof DOMException && falha.name === 'AbortError') return;
			estadoDaBusca = 'falhou';
		}
	}

	function aoDigitar(valor: string): void {
		const q = valor.trim();
		if (q.length < TERMO_MINIMO) {
			pararBusca();
			return;
		}
		if (temporizador) clearTimeout(temporizador);
		temporizador = setTimeout(() => {
			temporizador = null;
			void buscar(q);
		}, ESPERA_DA_BUSCA_MS);
	}

	// `onMudou` (re-busca do detalhe) trata os próprios erros: fica fora do try
	// para uma falha de recarga não virar aviso de vínculo fracassado.
	async function vincular(candidato: ProjetoRelacionadoCandidato): Promise<void> {
		if (vinculandoId !== null) return;
		vinculandoId = candidato.id;
		try {
			await linkRelatedProject(projetoId, candidato.id);
		} catch (falha) {
			if (!semSessao(falha)) flash.danger(mensagemDoErro(falha, 'Não foi possível vincular o projeto.'));
			return;
		} finally {
			vinculandoId = null;
		}
		flash.success('Projeto vinculado.');
		await onMudou();
	}

	async function desvincular(relacionado: ProjetoRelacionado): Promise<void> {
		if (desvinculandoId !== null) return;
		desvinculandoId = relacionado.id;
		try {
			await unlinkRelatedProject(projetoId, relacionado.id);
		} catch (falha) {
			if (!semSessao(falha)) flash.danger(mensagemDoErro(falha, 'Não foi possível desvincular o projeto.'));
			return;
		} finally {
			desvinculandoId = null;
		}
		flash.success('Vínculo removido.');
		await onMudou();
		// A linha tocada sumiu e levaria o foco junto: volta para a busca (ou a folha).
		await tick();
		campo?.focus({ preventScroll: true });
	}
</script>

{#snippet busca()}
	<CampoBuscaMobile
		bind:valor={termo}
		bind:campo
		semMargem
		placeholder="Buscar projeto pelo nome…"
		rotulo="Buscar projeto para vincular pelo nome"
		onDigitar={aoDigitar}
	/>
{/snippet}

<!-- A busca (fixa no topo) é só de quem edita, como no desktop. -->
<FolhaInferior {open} titulo="Projetos relacionados" {onFechar} fixoNoTopo={podeEditar ? busca : undefined}>
	{#if podeEditar && estadoDaBusca !== 'parada'}
		{@render resultados()}
	{:else}
		{@render vinculadosDoProjeto()}
	{/if}
</FolhaInferior>

{#snippet resultados()}
	{#if estadoDaBusca === 'buscando'}
		<p class="estado" role="status">Buscando projetos…</p>
	{:else if estadoDaBusca === 'falhou'}
		<div class="estado">
			<p class="erro">Não foi possível buscar projetos.</p>
			<button type="button" class="tentar" onclick={() => void buscar(termo.trim())}>Tentar novamente</button>
		</div>
	{:else if visiveis.length === 0}
		<p class="estado" role="status">
			{candidatos.length > 0
				? 'Todos os projetos encontrados já estão vinculados.'
				: `Nenhum projeto encontrado para "${termo.trim()}".`}
		</p>
	{:else}
		<div class="lista" role="group" aria-label="Projetos disponíveis para vincular">
			{#each visiveis as candidato (candidato.id)}
				<LinhaLista
					codigo={String(candidato.id)}
					rotulo={candidato.titulo}
					chevron={false}
					desativada={vinculandoId !== null && vinculandoId !== candidato.id}
					onEscolher={() => void vincular(candidato)}
				>
					{#snippet detalhe()}{detalheDoProjeto(candidato)}{/snippet}
					{#snippet fim()}<span class="vincular">Vincular</span>{/snippet}
				</LinhaLista>
			{/each}
		</div>
		{#if candidatos.length === MAX_CANDIDATOS}
			<p class="teto">Mostrando os {MAX_CANDIDATOS} primeiros — refine a busca</p>
		{/if}
	{/if}
{/snippet}

{#snippet vinculadosDoProjeto()}
	{#if relacionados.length === 0}
		<div class="vazio">
			<p class="vazio-titulo">Nenhum projeto vinculado.</p>
			<p class="vazio-texto">
				{podeEditar
					? 'Use a busca acima para vincular o primeiro projeto.'
					: 'Quando este projeto tiver projetos relacionados, eles aparecerão aqui.'}
			</p>
		</div>
	{:else}
		<section aria-labelledby="relacionados-vinculados">
			<h3 id="relacionados-vinculados" class="secao">Vinculados ({relacionados.length})</h3>
			<ul class="lista" aria-label="Projetos relacionados">
				{#each relacionados as rel (rel.id)}
					<li class="vinculo">
						<a class="alvo" href={`${base}/projetos/${rel.id}`}>
							<span class="titulo"><span class="codigo">{rel.id}</span>{'\u00a0- '}{rel.titulo}</span>
							<span class="detalhe">{detalheDoProjeto(rel)}</span>
						</a>
						{#if podeEditar}
							<button
								type="button"
								class="desvincular"
								aria-label="Desvincular {rel.titulo}"
								aria-busy={desvinculandoId === rel.id}
								disabled={desvinculandoId !== null}
								onclick={() => void desvincular(rel)}
							>
								<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
									<path
										d="M4.5 6.5h15M9.5 6.5V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3v1.7M6.5 6.5l.8 12.3c.1 1 .9 1.7 1.9 1.7h5.6c1 0 1.8-.7 1.9-1.7l.8-12.3M10 10.5v6M14 10.5v6"
										fill="none"
										stroke="currentColor"
										stroke-width="1.7"
										stroke-linecap="round"
										stroke-linejoin="round"
									/>
								</svg>
							</button>
						{:else}
							<!-- Quem só lê não tem a lixeira: o chevron diz que a linha abre o projeto. -->
							<svg class="chevron" viewBox="0 0 7 12" width="7" height="12" aria-hidden="true">
								<path d="M1 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}
{/snippet}

<style>
	.lista {
		margin: 0;
		padding: 0 0 8px;
		list-style: none;
	}
	.lista :global(.linha) {
		min-height: 60px;
	}
	.vincular {
		flex: none;
		font-size: 15px;
		line-height: 20px;
		font-weight: 600;
		color: var(--ds-color-primary-600);
	}
	.estado {
		margin: 0;
		padding: 24px 20px;
		text-align: center;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.erro {
		margin: 0;
		color: var(--ds-color-danger-600);
	}
	.tentar {
		min-height: 44px;
		margin-top: 4px;
		padding: 0 12px;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 15px;
		font-weight: 600;
	}
	.teto {
		margin: 0;
		padding: 4px 20px 12px;
		text-align: center;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	.vazio {
		padding: 28px 20px 32px;
		text-align: center;
	}
	.vazio-titulo {
		margin: 0;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
	}
	.vazio-texto {
		margin: 4px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.secao {
		margin: 8px 20px 4px;
		font-size: 13px;
		line-height: 18px;
		font-weight: 400;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--ds-color-neutral-600);
	}
	/* Linha no desenho da `LinhaLista` com `codigo` (mínimo 60, fio de 1 pixel
	   físico recuado 20), com o link e a lixeira lado a lado. */
	.vinculo {
		position: relative;
		display: flex;
		align-items: center;
		min-height: 60px;
	}
	.vinculo::after {
		content: '';
		position: absolute;
		left: 20px;
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: bottom;
	}
	.vinculo:last-child::after {
		display: none;
	}
	.alvo {
		flex: 1;
		min-width: 0;
		align-self: stretch;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 2px;
		padding: 10px 12px 10px 20px;
		color: var(--ds-color-neutral-900);
		text-decoration: none;
	}
	.alvo:active {
		background: var(--ds-color-neutral-50);
	}
	.titulo {
		font-size: 17px;
		line-height: 22px;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.codigo {
		white-space: nowrap;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
		color: var(--ds-color-neutral-500);
	}
	.detalhe {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		font-variant-numeric: tabular-nums;
	}
	/* Sobre o link (que vai até a borda), sem pegar o toque: tocar nele abre o projeto. */
	.chevron {
		position: absolute;
		right: 20px;
		top: 50%;
		transform: translateY(-50%);
		color: var(--ds-color-neutral-400);
		pointer-events: none;
	}
	.vinculo:not(:has(.desvincular)) .alvo {
		padding-right: 40px;
	}
	.desvincular {
		flex: none;
		width: 44px;
		height: 44px;
		margin-right: 8px;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 0;
		border-radius: 22px;
		background: transparent;
		color: var(--ds-color-neutral-600);
	}
	.desvincular:active {
		background: var(--ds-color-neutral-100);
	}
	.desvincular:disabled {
		color: var(--ds-color-neutral-400);
	}
	.alvo:focus-visible,
	.desvincular:focus-visible,
	.tentar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
</style>
