<script lang="ts">
	/**
	 * Seção 3 de 4 do Novo projeto no celular, "Links" — os mesmos campos do
	 * desktop: Link GitHub, Link documentação, Link para o produto e até 3
	 * links personalizados (nome + endereço; "Remover link" no rótulo). No fim,
	 * "Adicionar link personalizado" e a contagem "N de M itens preenchidos.".
	 *
	 * `textos` troca os rótulos: no "Editar projeto" valem os do detalhe do
	 * desktop (`TEXTOS_DOS_LINKS_DO_DETALHE`: "Github", "Adicionar link"…, sem a
	 * contagem de preenchidos). `erros` traz a recusa do servidor para o campo dela.
	 *
	 * Exemplo:
	 *   <SecaoLinksMobile bind:github bind:documentacao bind:produto bind:personalizados />
	 */
	import { tick } from 'svelte';
	import CampoDoCadastro from './CampoDoCadastro.svelte';
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';
	import {
		MAX_LINKS_PERSONALIZADOS,
		TEXTOS_DOS_LINKS_DO_CADASTRO,
		resumoDosLinks,
		type TextosDosLinks
	} from '$lib/utils/cadastroProjeto';
	import type { LinkPersonalizado } from './tipos';

	interface ErrosDosLinks {
		github?: string;
		documentacao?: string;
		produto?: string;
		/** Um por link personalizado, na mesma ordem. */
		personalizados: readonly (string | null)[];
	}

	interface Props {
		github: string;
		documentacao: string;
		produto: string;
		personalizados: LinkPersonalizado[];
		textos?: TextosDosLinks;
		erros?: ErrosDosLinks;
	}

	let {
		github = $bindable(),
		documentacao = $bindable(),
		produto = $bindable(),
		personalizados = $bindable(),
		textos = TEXTOS_DOS_LINKS_DO_CADASTRO,
		erros = { personalizados: [] }
	}: Props = $props();

	let listaEl = $state<HTMLDivElement | null>(null);

	const preenchidos = $derived(
		[github, documentacao, produto].filter((valor) => valor.trim() !== '').length +
			personalizados.filter((link) => link.label.trim() !== '' && link.url.trim() !== '').length
	);
	const resumo = $derived(
		textos.comResumo ? resumoDosLinks(preenchidos, 3 + personalizados.length, personalizados.length) : ''
	);

	/** Adicionar já é intenção de digitar: foca o nome do link novo. */
	async function adicionar(): Promise<void> {
		if (personalizados.length >= MAX_LINKS_PERSONALIZADOS) return;
		personalizados = [...personalizados, { label: '', url: '' }];
		await tick();
		const nomes = listaEl?.querySelectorAll<HTMLInputElement>('[data-nome-do-link]');
		nomes?.[nomes.length - 1]?.focus();
	}

	function remover(indice: number): void {
		personalizados = personalizados.filter((_, posicao) => posicao !== indice);
	}
</script>

{#snippet endereco(
	{ titulo, placeholder }: { titulo: string; placeholder: string },
	valor: string,
	erro: string | undefined,
	mudar: (novo: string) => void
)}
	<CampoDoCadastro {titulo} {erro}>
		{#snippet children(idDoRotulo)}
			<input
				class="entrada"
				type="url"
				inputmode="url"
				autocapitalize="off"
				autocomplete="off"
				spellcheck="false"
				enterkeyhint="done"
				{placeholder}
				aria-labelledby={idDoRotulo}
				aria-invalid={erro ? true : undefined}
				value={valor}
				oninput={(evento) => mudar(evento.currentTarget.value)}
			/>
		{/snippet}
	</CampoDoCadastro>
{/snippet}

{@render endereco(textos.github, github, erros.github, (novo) => (github = novo))}
{@render endereco(textos.documentacao, documentacao, erros.documentacao, (novo) => (documentacao = novo))}
{@render endereco(textos.produto, produto, erros.produto, (novo) => (produto = novo))}

<div bind:this={listaEl} class:com-itens={personalizados.length > 0}>
	{#each personalizados as link, indice (link)}
		<CampoDoCadastro
			titulo={link.label.trim() || textos.personalizado}
			acao={{ rotulo: 'Remover link', aoTocar: () => remover(indice) }}
			erro={erros.personalizados[indice]}
		>
			{#snippet children()}
				<input
					class="entrada"
					type="text"
					maxlength="80"
					bind:value={link.label}
					placeholder={textos.nomePlaceholder}
					aria-label="Nome do link personalizado"
					data-nome-do-link
					enterkeyhint="next"
				/>
				<hr class="fio" />
				<input
					class="entrada"
					type="url"
					inputmode="url"
					maxlength="500"
					autocapitalize="off"
					autocomplete="off"
					spellcheck="false"
					bind:value={link.url}
					placeholder="https://..."
					aria-label="URL do link personalizado"
					aria-invalid={erros.personalizados[indice] ? true : undefined}
					enterkeyhint="done"
				/>
			{/snippet}
		</CampoDoCadastro>
	{/each}
</div>

{#if personalizados.length < MAX_LINKS_PERSONALIZADOS}
	<div class="adicionar">
		<CampoDoCadastro nota={resumo || null}>
			{#snippet children()}
				<LinhaAcaoMobile rotulo={textos.adicionar} onAcionar={adicionar} />
			{/snippet}
		</CampoDoCadastro>
	</div>
{:else if resumo}
	<p class="resumo">{resumo}</p>
{/if}

<style>
	.com-itens {
		margin-top: 24px;
	}
	.adicionar {
		margin-top: 24px;
	}
	.resumo {
		margin: 8px 0 0;
		padding: 0 16px;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
</style>
