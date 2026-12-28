<script lang="ts">
	/**
	 * "Nova etapa" no celular (folha de página): nome, Início (hoje por padrão)
	 * e Fim com o calendário aberto dentro da folha, Responsável (uma ou mais
	 * áreas, como o desktop), Posição e comentário opcional.
	 *
	 * Grava como o desktop: `POST /api/projetos/<id>/etapas` com `descricao`,
	 * datas, `responsaveis` (o backend exige ao menos uma área) e `comentarios`.
	 * A etapa nasce no fim; outra posição é gravada logo depois pela reordenação
	 * (`POST .../etapas/reordenar`, a mesma do arrastar do desktop). Erros do
	 * backend aparecem no topo da folha, com o texto dele.
	 *
	 * "Adicionar" acende com nome, fim e responsável (os obrigatórios do backend).
	 *
	 * Modo edição (`edicao`, "Editar etapa" do "⋯" do detalhe): os mesmos
	 * campos já preenchidos, menos o comentário (o detalhe o edita na própria
	 * linha), e "Salvar" no lugar de "Adicionar", aceso quando algo mudou. Mudar
	 * o início leva o fim junto pelos mesmos dias úteis (`fimComInicioNovo`), e
	 * o fim ainda pode ser ajustado. A
	 * folha só entrega o rascunho: quem abriu grava (`utils/edicaoEtapaMobile`)
	 * e devolve `enviando`/`erro`. `etapas` chega sem a etapa editada.
	 */
	import { untrack } from 'svelte';
	import FolhaPagina from '$lib/components/mobile/FolhaPagina.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import CalendarioPeriodo from './CalendarioPeriodo.svelte';
	import EscolherAreaFolha from './EscolherAreaFolha.svelte';
	import EscolherPosicaoFolha from './EscolherPosicaoFolha.svelte';
	import { addEtapa, reorderEtapas } from '$lib/api/projectDetail';
	import { flash } from '$lib/stores/flash';
	import { dataNoChip, hojeIsoLocal, type CampoDaData } from '$lib/utils/calendarioMobile';
	import { ordemComNovaEtapa } from '$lib/utils/etapasMobile';
	import {
		ancoraDoFimAjustado,
		fimComInicioNovo,
		mudancasDaEtapa,
		type AncoraDoFim,
		type RascunhoDaEtapa
	} from '$lib/utils/edicaoEtapaMobile';
	import { siglasDasAreas } from '$lib/utils/areasDaEtapaMobile';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import type { EtapaResponsavelArea } from '$lib/types/projectDetail';

	/** Modo edição: a etapa como está, o estado da gravação e quem grava. */
	interface EdicaoDaEtapa {
		original: RascunhoDaEtapa;
		enviando: boolean;
		erro: string | null;
		onSalvar: (rascunho: RascunhoDaEtapa) => void;
	}

	interface Props {
		open: boolean;
		projetoId: number;
		projetoTitulo: string;
		/** Etapas de fluxo na ordem do projeto (sem reuniões). */
		etapas: readonly { id: number; descricao: string | null }[];
		/** Código de cada etapa ("114.3", o da tabela do desktop). */
		codigos: ReadonlyMap<number, string>;
		onFechar: () => void;
		onCriada?: (etapaId: number) => void;
		edicao?: EdicaoDaEtapa | null;
	}

	let {
		open,
		projetoId,
		projetoTitulo,
		etapas,
		codigos,
		onFechar,
		onCriada,
		edicao = null
	}: Props = $props();

	let nome = $state('');
	let inicio = $state<string | null>(null);
	let fim = $state<string | null>(null);
	/** De onde o fim anda quando o início muda; `null` = não anda (Nova etapa). */
	let ancora = $state<AncoraDoFim | null>(null);
	let areas = $state<EtapaResponsavelArea[]>([]);
	let depoisDe = $state<number | null>(null);
	let comentario = $state('');
	let calendario = $state<CampoDaData | null>(null);
	let folha = $state<'area' | 'posicao' | null>(null);
	let enviando = $state(false);
	let erro = $state<string | null>(null);

	const fimAcompanha = $derived(ancora !== null && ancora.inicio !== null);
	const ultimaId = $derived(etapas.at(-1)?.id ?? null);
	const rascunho = $derived<RascunhoDaEtapa>({ nome, inicio, fim, areas, depoisDe });
	const podeConfirmar = $derived(
		edicao
			? nome.trim() !== '' && mudancasDaEtapa(edicao.original, rascunho).length > 0
			: nome.trim() !== '' && fim !== null && areas.length > 0
	);
	const rotuloDasAreas = $derived(siglasDasAreas(areas));
	const erroDaFolha = $derived(edicao ? edicao.erro : erro);
	const rotuloPosicao = $derived.by(() => {
		if (depoisDe === null) return 'No início';
		const etapa = etapas.find((item) => item.id === depoisDe);
		return `Depois de ${etapa?.descricao?.trim() || 'etapa sem nome'}`;
	});

	// Cada abertura começa limpa: hoje no início e a etapa no fim do projeto.
	// Só `open` dispara (uma re-busca das etapas com a folha aberta não apaga o que foi digitado).
	$effect(() => {
		if (!open) return;
		untrack(limpar);
	});

	function limpar(): void {
		preencher(edicao?.original ?? null);
		comentario = '';
		calendario = null;
		folha = null;
		erro = null;
	}

	/** Edição: os valores da etapa; criação: hoje no início e a etapa no fim. */
	function preencher(original: RascunhoDaEtapa | null): void {
		nome = original?.nome ?? '';
		inicio = original ? original.inicio : hojeIsoLocal();
		fim = original?.fim ?? null;
		ancora = original ? { inicio: original.inicio, fim: original.fim } : null;
		areas = original ? [...original.areas] : [];
		depoisDe = original ? original.depoisDe : (etapas.at(-1)?.id ?? null);
	}

	/**
	 * O nome cresce com o texto: na edição, um nome longo cortado numa linha
	 * só escondia o fim dele.
	 */
	function alturaDoNome(campo: HTMLTextAreaElement, _valor: string): { update: () => void } {
		const ajustar = (): void => {
			campo.style.height = 'auto';
			campo.style.height = `${campo.scrollHeight}px`;
		};
		ajustar();
		return { update: ajustar };
	}

	/** Nome de etapa não tem quebra de linha: Enter só fecha o teclado (como o "done"). */
	function fecharTecladoNoEnter(evento: KeyboardEvent): void {
		if (evento.key !== 'Enter') return;
		evento.preventDefault();
		(evento.currentTarget as HTMLTextAreaElement).blur();
	}

	function alternarCalendario(campo: CampoDaData): void {
		calendario = calendario === campo ? null : campo;
	}

	function escolherData(iso: string): void {
		if (calendario === 'inicio') escolherInicio(iso);
		else escolherFim(iso);
	}

	function escolherInicio(iso: string): void {
		inicio = iso;
		if (ancora) fim = fimComInicioNovo(ancora, iso);
	}

	function escolherFim(iso: string): void {
		fim = iso;
		if (edicao) ancora = ancoraDoFimAjustado(edicao.original, inicio, iso);
	}

	/** Grava a posição pedida; a etapa já existe no fim se esta parte falhar. */
	async function gravarPosicao(novaId: number): Promise<void> {
		if (depoisDe === ultimaId) return;
		const ids = [...etapas.map((etapa) => etapa.id), novaId];
		try {
			await reorderEtapas(projetoId, ordemComNovaEtapa(ids, novaId, depoisDe));
		} catch (falha) {
			if (!semSessao(falha)) flash.warning(mensagemDoErro(falha, 'A etapa ficou no fim do projeto.'));
		}
	}

	async function adicionar(): Promise<void> {
		if (!podeConfirmar || enviando || areas.length === 0) return;
		enviando = true;
		erro = null;
		try {
			const criada = await addEtapa(projetoId, {
				descricao: nome.trim(),
				data_inicio: inicio,
				data_fim: fim,
				responsaveis: areas,
				comentarios: comentario.trim() || null
			});
			await gravarPosicao(criada.etapa.id);
			onCriada?.(criada.etapa.id);
		} catch (falha) {
			if (!semSessao(falha)) erro = mensagemDoErro(falha, 'Não foi possível adicionar a etapa.');
		} finally {
			enviando = false;
		}
	}
</script>

{#snippet chipDeData(campo: CampoDaData, valor: string | null)}
	<button
		type="button"
		class="chip"
		class:vazio={valor === null}
		class:ativo={calendario === campo}
		aria-expanded={calendario === campo}
		aria-label={`${campo === 'inicio' ? 'Início' : 'Fim'}: ${valor ? dataNoChip(valor) : 'escolher data'}`}
		onclick={() => alternarCalendario(campo)}
	>
		{valor ? dataNoChip(valor) : 'Escolher'}
	</button>
{/snippet}

<FolhaPagina
	{open}
	titulo={edicao ? 'Editar etapa' : 'Nova etapa'}
	contexto={projetoTitulo}
	rotuloConfirmar={edicao ? 'Salvar' : 'Adicionar'}
	{podeConfirmar}
	enviando={edicao ? edicao.enviando : enviando}
	onCancelar={onFechar}
	onConfirmar={edicao ? () => edicao.onSalvar(rascunho) : adicionar}
>
	{#if erroDaFolha}<p class="erro" role="alert">{erroDaFolha}</p>{/if}

	<div class="cartao">
		<label class="sr-only" for="nova-etapa-nome">Nome da etapa</label>
		<textarea
			id="nova-etapa-nome"
			class="nome"
			rows="1"
			bind:value={nome}
			use:alturaDoNome={nome}
			onkeydown={fecharTecladoNoEnter}
			placeholder="Nome da etapa"
			autocomplete="off"
			enterkeyhint="done"
		></textarea>
	</div>

	<div class="cartao">
		<div class="linha-data">
			<span>Início</span>
			{@render chipDeData('inicio', inicio)}
		</div>
		{#if calendario === 'inicio'}
			<div class="calendario">
				<CalendarioPeriodo campo="inicio" {inicio} {fim} {fimAcompanha} onEscolher={escolherData} />
			</div>
		{/if}
		<div class="linha-data" class:ultima={calendario !== 'fim'}>
			<span>Fim</span>
			{@render chipDeData('fim', fim)}
		</div>
		{#if calendario === 'fim'}
			<div class="calendario">
				<CalendarioPeriodo campo="fim" {inicio} {fim} onEscolher={escolherData} />
			</div>
		{/if}
	</div>

	<div class="cartao linhas">
		<LinhaLista
			rotulo="Responsável"
			valor={rotuloDasAreas || 'Escolher'}
			tomValor={rotuloDasAreas ? 'padrao' : 'apagado'}
			onEscolher={() => (folha = 'area')}
		/>
		{#if etapas.length > 0}
			<LinhaLista rotulo="Posição" valor={rotuloPosicao} onEscolher={() => (folha = 'posicao')} />
		{/if}
	</div>

	{#if !edicao}
		<div class="cartao">
			<label class="sr-only" for="nova-etapa-comentario">Comentário (opcional)</label>
			<textarea
				id="nova-etapa-comentario"
				class="comentario"
				bind:value={comentario}
				placeholder="Comentário (opcional)"
				rows="3"
			></textarea>
		</div>
	{/if}
</FolhaPagina>

<EscolherAreaFolha
	open={open && folha === 'area'}
	escolhidas={areas}
	onConfirmar={(lista) => {
		areas = lista;
		folha = null;
	}}
	onFechar={() => (folha = null)}
/>

<EscolherPosicaoFolha
	open={open && folha === 'posicao'}
	{etapas}
	{codigos}
	{depoisDe}
	onEscolher={(posicao) => {
		depoisDe = posicao;
		folha = null;
	}}
	onFechar={() => (folha = null)}
/>

<style>
	.cartao {
		margin-top: 12px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.cartao:first-of-type {
		margin-top: 8px;
	}
	.erro {
		margin: 8px 0 0;
		padding: 12px 16px;
		border-radius: 12px;
		background: var(--ds-color-danger-50);
		color: var(--ds-color-danger-700);
		font-size: 15px;
		line-height: 20px;
	}
	.nome {
		display: block;
		width: 100%;
		min-height: 52px;
		padding: 13px 16px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 20px;
		line-height: 26px;
		font-weight: 600;
		resize: none;
		overflow: hidden;
	}
	.nome::placeholder,
	.comentario::placeholder {
		color: var(--ds-color-neutral-400);
		font-weight: inherit;
	}
	/* Campo de texto em folha iOS: o cursor é o sinal de foco (sem anel). */
	.nome:focus,
	.comentario:focus {
		outline: none;
	}
	.linha-data {
		position: relative;
		min-height: 52px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 0 16px;
		font-size: 17px;
		line-height: 22px;
	}
	.linha-data::after,
	.calendario::after {
		content: '';
		position: absolute;
		left: 16px;
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: bottom;
	}
	.linha-data.ultima::after {
		display: none;
	}
	.calendario {
		position: relative;
	}
	.calendario:last-child::after {
		display: none;
	}
	.chip {
		position: relative;
		min-height: 32px;
		padding: 0 10px;
		border: 0;
		border-radius: 8px;
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		font-variant-numeric: tabular-nums;
	}
	.chip::after {
		content: '';
		position: absolute;
		inset: -6px 0;
	}
	.chip.vazio {
		color: var(--ds-color-neutral-600);
	}
	.chip.ativo {
		background: var(--ds-color-primary-50);
		color: var(--ds-color-primary-700);
		font-weight: 600;
	}
	.chip:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
	/* O rótulo ("Posição") fica inteiro e o valor ("Depois de Sistema em
	   produção") ocupa o resto da linha, cortado só se não couber. */
	.linhas :global(.linha) {
		gap: 8px;
	}
	.linhas :global(.textos) {
		flex: none;
	}
	.linhas :global(.valor) {
		flex: 1;
		max-width: none;
		text-align: right;
	}
	.comentario {
		display: block;
		width: 100%;
		min-height: 88px;
		padding: 14px 16px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		resize: none;
	}
</style>
