<script lang="ts" module>
	/** Qual folha de escolha do "Editar projeto" está aberta. */
	export type FolhaDaEdicao = 'status' | 'prioridade' | 'tipo' | 'especial' | 'area';
</script>

<script lang="ts">
	/**
	 * Folhas de escolha do "Editar projeto" no celular, abertas sobre a folha
	 * do formulário (como a área da Nova etapa): Status, Prioridade, Tipo de
	 * entrega e Projeto especial (as listas dos menus dos chips do
	 * `ProjectHeader`, com os mesmos ícones) e Área responsável (a árvore do
	 * Início, só com as áreas que o detalhe oferece).
	 *
	 * Status nunca fica vazio e não oferece "Finalizado"; nas outras três a 1ª
	 * linha zera o campo com o texto do desktop ("Sem prioridade", "Sem tipo",
	 * "Sem categoria"). Tocar numa linha escolhe e fecha.
	 *
	 * Exemplo:
	 *   <EditarProjetoEscolhas aberta={folha} {opcoes} {areas} comBuscaNaArea
	 *     valores={{ status, prioridade, tipoDeEntrega, projetoEspecial, areaId }}
	 *     onEscolher={mudar} onFechar={() => (folha = null)} />
	 */
	import ProjectIcon from '$lib/components/ProjectIcon.svelte';
	import StateIcon from '$lib/components/StateIcon.svelte';
	import InicioFolhaArea from '$lib/components/inicio/InicioFolhaArea.svelte';
	import FolhaEscolhaLista from '$lib/components/novo-projeto-mobile/FolhaEscolhaLista.svelte';
	import { deliveryIconId, projectStatusIconId, specialProjectIconId } from '$lib/utils/projectLabels';
	import { priorityDotColor, priorityIconId } from '$lib/utils/taskLabels';
	import { VAZIOS_DO_PROJETO, opcoesDeStatus } from '$lib/utils/edicaoProjetoMobile';
	import type { ProjectIconId } from '$lib/icons/projectIcons';
	import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
	import type { ProjectDetailOptions } from '$lib/types/projectDetail';

	/** Os valores que as folhas mostram marcados. */
	interface ValoresDasEscolhas {
		status: string;
		prioridade: string;
		tipoDeEntrega: string;
		projetoEspecial: string;
		areaId: number | null;
	}

	interface Props {
		aberta: FolhaDaEdicao | null;
		valores: ValoresDasEscolhas;
		opcoes: ProjectDetailOptions;
		areas: OrgaoSelectOption[];
		comBuscaNaArea: boolean;
		onEscolher: (folha: Exclude<FolhaDaEdicao, 'area'>, valor: string) => void;
		onArea: (areaId: number) => void;
		onFechar: () => void;
	}

	let { aberta, valores, opcoes, areas, comBuscaNaArea, onEscolher, onArea, onFechar }: Props = $props();

	const comoOpcoes = (lista: readonly { value: string; label: string }[]) =>
		lista.map((item) => ({ valor: item.value, rotulo: item.label }));
	const deTextos = (lista: readonly string[]) => lista.map((item) => ({ valor: item, rotulo: item }));

	function escolherArea(opcao: OrgaoSelectOption | null): void {
		if (opcao) onArea(opcao.value);
		onFechar();
	}
</script>

{#snippet iconeDoApp(id: ProjectIconId | null)}
	{#if id}<span class="icone"><ProjectIcon {id} size={18} /></span>{/if}
{/snippet}

<FolhaEscolhaLista
	open={aberta === 'status'}
	titulo="Status"
	opcoes={comoOpcoes(opcoesDeStatus(opcoes.status))}
	valor={valores.status}
	obrigatoria
	onEscolher={(valor) => onEscolher('status', valor)}
	{onFechar}
>
	{#snippet iconeDaOpcao(valor)}{@render iconeDoApp(projectStatusIconId(valor))}{/snippet}
</FolhaEscolhaLista>

<FolhaEscolhaLista
	open={aberta === 'prioridade'}
	titulo="Prioridade"
	opcoes={comoOpcoes(opcoes.prioridade)}
	valor={valores.prioridade}
	opcaoVazia={VAZIOS_DO_PROJETO.prioridade}
	onEscolher={(valor) => onEscolher('prioridade', valor)}
	{onFechar}
>
	{#snippet iconeDaOpcao(valor)}
		{#if valor}
			<span class="icone" style:color={priorityDotColor(valor)}><StateIcon id={priorityIconId(valor)} size={18} /></span>
		{/if}
	{/snippet}
</FolhaEscolhaLista>

<FolhaEscolhaLista
	open={aberta === 'tipo'}
	titulo="Tipo de entrega"
	opcoes={deTextos(opcoes.delivery_type)}
	valor={valores.tipoDeEntrega}
	opcaoVazia={VAZIOS_DO_PROJETO.tipoDeEntrega}
	onEscolher={(valor) => onEscolher('tipo', valor)}
	{onFechar}
>
	{#snippet iconeDaOpcao(valor)}{@render iconeDoApp(deliveryIconId(valor))}{/snippet}
</FolhaEscolhaLista>

<FolhaEscolhaLista
	open={aberta === 'especial'}
	titulo="Projeto especial"
	opcoes={deTextos(opcoes.special_project)}
	valor={valores.projetoEspecial}
	opcaoVazia={VAZIOS_DO_PROJETO.projetoEspecial}
	onEscolher={(valor) => onEscolher('especial', valor)}
	{onFechar}
>
	{#snippet iconeDaOpcao(valor)}{@render iconeDoApp(specialProjectIconId(valor))}{/snippet}
</FolhaEscolhaLista>

<InicioFolhaArea
	open={aberta === 'area'}
	titulo="Área responsável"
	comTodas={false}
	opcoes={areas}
	valor={valores.areaId}
	comBusca={comBuscaNaArea}
	onEscolher={escolherArea}
	{onFechar}
/>

<style>
	.icone {
		display: flex;
		color: var(--ds-color-primary-600);
	}
</style>
