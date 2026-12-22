<script lang="ts">
	/**
	 * Índice da administração no celular (`/administracao`, Entrada B aprovada em
	 * 22/12/2026): os quatro itens de admin do menu do desktop, com a contagem de
	 * cada área. Os números vêm das mesmas APIs das telas (o cache delas aparece na
	 * hora); sem resposta, a linha fica só com o nome, nunca com um 0 provisório.
	 */
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import { fetchAdminUsers, peekAdminUsers } from '$lib/api/adminUsers';
	import { fetchOrgaoTree, peekOrgaoTree } from '$lib/api/adminOrgaos';
	import { fetchTemplateList, peekTemplateList } from '$lib/api/adminTemplates';
	import { fetchNovidadesAdmin } from '$lib/api/novidades';
	import AdminMenuIcon, { type AdminIconKind } from '$lib/components/AdminMenuIcon.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import SubpaginaMobile from '$lib/components/mobile/SubpaginaMobile.svelte';
	import { formatarContagem } from '$lib/utils/inicioMobile';

	type Area = Extract<AdminIconKind, 'usuarios' | 'orgaos' | 'templates' | 'novidades'>;

	const AREAS: readonly { area: Area; rotulo: string }[] = [
		{ area: 'usuarios', rotulo: 'Usuários' },
		{ area: 'orgaos', rotulo: 'Órgãos' },
		{ area: 'templates', rotulo: 'Templates' },
		{ area: 'novidades', rotulo: 'Novidades' }
	];

	let totais = $state<Partial<Record<Area, number>>>({
		usuarios: peekAdminUsers()?.meta.total,
		orgaos: peekOrgaoTree()?.total,
		templates: peekTemplateList()?.meta.total
	});

	function contar(area: Area, total: Promise<number>): void {
		total
			.then((numero) => (totais[area] = numero))
			.catch(() => {
				// Falhou: a linha continua levando à área, só sem o número.
			});
	}

	onMount(() => {
		const controle = new AbortController();
		const { signal } = controle;
		contar('usuarios', fetchAdminUsers({}, signal).then((lista) => lista.meta.total));
		contar('orgaos', fetchOrgaoTree(signal).then((arvore) => arvore.total));
		contar('templates', fetchTemplateList({}, signal).then((lista) => lista.meta.total));
		contar('novidades', fetchNovidadesAdmin(signal).then((dados) => dados.novidades.length));
		return () => controle.abort();
	});
</script>

<SubpaginaMobile
	titulo="Administração"
	voltar={{ rotulo: 'Voltar para o Início', href: `${base}/dashboard` }}
>
	<nav class="cartao" aria-label="Administração">
		{#each AREAS as { area, rotulo } (area)}
			{@const total = totais[area]}
			<LinhaLista
				{rotulo}
				valor={total === undefined ? null : formatarContagem(total)}
				href={`${base}/admin/${area}`}
			>
				{#snippet icone()}<span class="icone"><AdminMenuIcon kind={area} /></span>{/snippet}
			</LinhaLista>
		{/each}
	</nav>
</SubpaginaMobile>

<style>
	/* O ícone do menu do desktop vem em 16 cinza; aqui, 22 azul como os atalhos do Início. */
	.icone {
		display: flex;
	}
	.icone :global(span),
	.icone :global(svg) {
		width: 22px;
		height: 22px;
	}
	.icone :global(span) {
		color: var(--ds-color-primary-600);
	}
</style>
