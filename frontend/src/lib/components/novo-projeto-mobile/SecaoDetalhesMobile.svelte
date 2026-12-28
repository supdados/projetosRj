<script lang="ts">
	/**
	 * Seção 2 de 4 do Novo projeto no celular, "Detalhes" — os mesmos campos e
	 * textos do desktop: Órgão (texto livre), Tipo de entrega, Processo SEI-RJ
	 * (vários), Projetos especiais e Observações. Os dois selects abrem uma
	 * folha com a lista (com os ícones do app); "Limpar" na folha zera o campo.
	 *
	 * Exemplo:
	 *   <SecaoDetalhesMobile bind:orgao bind:tipoDeEntrega bind:projetoEspecial
	 *     bind:processosSei bind:observacao bind:seiDigitado {tiposDeEntrega} {projetosEspeciais} />
	 */
	import ProjectIcon from '$lib/components/ProjectIcon.svelte';
	import CampoDoCadastro from './CampoDoCadastro.svelte';
	import LinhaDoCadastro from './LinhaDoCadastro.svelte';
	import FolhaEscolhaLista from './FolhaEscolhaLista.svelte';
	import ProcessosSeiMobile from './ProcessosSeiMobile.svelte';
	import { deliveryIconId, specialProjectIconId } from '$lib/utils/projectLabels';
	import type { ProjectIconId } from '$lib/icons/projectIcons';

	interface Props {
		orgao: string;
		tipoDeEntrega: string;
		projetoEspecial: string;
		processosSei: string[];
		observacao: string;
		/** Número SEI digitado e ainda não adicionado (só dígitos). */
		seiDigitado: string;
		tiposDeEntrega: readonly string[];
		projetosEspeciais: readonly string[];
	}

	let {
		orgao = $bindable(),
		tipoDeEntrega = $bindable(),
		projetoEspecial = $bindable(),
		processosSei = $bindable(),
		observacao = $bindable(),
		seiDigitado = $bindable(),
		tiposDeEntrega,
		projetosEspeciais
	}: Props = $props();

	let folha = $state<'tipo' | 'especial' | null>(null);

	const comoOpcoes = (lista: readonly string[]) => lista.map((item) => ({ valor: item, rotulo: item }));
</script>

{#snippet iconeDoApp(id: ProjectIconId | null)}
	{#if id}<span class="icone-app"><ProjectIcon {id} size={18} /></span>{/if}
{/snippet}

{#snippet seletor(valor: string, vazio: string, id: ProjectIconId | null, abrir: () => void)}
	{#if valor && id}
		<LinhaDoCadastro texto={valor} onEscolher={abrir}>
			{#snippet icone()}{@render iconeDoApp(id)}{/snippet}
		</LinhaDoCadastro>
	{:else}
		<LinhaDoCadastro texto={valor || vazio} apagado={!valor} onEscolher={abrir} />
	{/if}
{/snippet}

<CampoDoCadastro titulo="Órgão">
	{#snippet children(idDoRotulo)}
		<input
			class="entrada"
			type="text"
			bind:value={orgao}
			placeholder="Órgão responsável"
			aria-labelledby={idDoRotulo}
			autocomplete="off"
			enterkeyhint="done"
		/>
	{/snippet}
</CampoDoCadastro>

<CampoDoCadastro titulo="Tipo de entrega">
	{#snippet children()}
		{@render seletor(tipoDeEntrega, 'Selecione o tipo', deliveryIconId(tipoDeEntrega), () => (folha = 'tipo'))}
	{/snippet}
</CampoDoCadastro>

<CampoDoCadastro titulo="Processo SEI-RJ">
	{#snippet children(idDoRotulo)}
		<ProcessosSeiMobile
			processos={processosSei}
			{idDoRotulo}
			bind:digitos={seiDigitado}
			onMudar={(lista) => (processosSei = lista)}
		/>
	{/snippet}
</CampoDoCadastro>

<CampoDoCadastro titulo="Projetos especiais">
	{#snippet children()}
		{@render seletor(
			projetoEspecial,
			'Selecione o projeto especial',
			specialProjectIconId(projetoEspecial),
			() => (folha = 'especial')
		)}
	{/snippet}
</CampoDoCadastro>

<CampoDoCadastro titulo="Observações">
	{#snippet children(idDoRotulo)}
		<textarea
			class="texto-longo"
			rows="3"
			bind:value={observacao}
			placeholder="Digite observações detalhadas sobre o projeto…"
			aria-labelledby={idDoRotulo}
		></textarea>
	{/snippet}
</CampoDoCadastro>

<FolhaEscolhaLista
	open={folha === 'tipo'}
	titulo="Tipo de entrega"
	opcoes={comoOpcoes(tiposDeEntrega)}
	valor={tipoDeEntrega}
	onEscolher={(valor) => (tipoDeEntrega = valor)}
	onFechar={() => (folha = null)}
>
	{#snippet iconeDaOpcao(valor)}{@render iconeDoApp(deliveryIconId(valor))}{/snippet}
</FolhaEscolhaLista>

<FolhaEscolhaLista
	open={folha === 'especial'}
	titulo="Projetos especiais"
	opcoes={comoOpcoes(projetosEspeciais)}
	valor={projetoEspecial}
	onEscolher={(valor) => (projetoEspecial = valor)}
	onFechar={() => (folha = null)}
>
	{#snippet iconeDaOpcao(valor)}{@render iconeDoApp(specialProjectIconId(valor))}{/snippet}
</FolhaEscolhaLista>

<style>
	.icone-app {
		display: flex;
		color: var(--ds-color-primary-600);
	}
	.texto-longo {
		min-height: 96px;
	}
</style>
