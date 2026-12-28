<script lang="ts">
	/**
	 * "Editar projeto" no celular (folha de página "Cancelar | Editar projeto |
	 * Salvar"): os MESMOS campos que o detalhe do desktop edita no lugar, na
	 * ordem e com os textos de lá —
	 *
	 * 1. título e descrição (o cabeçalho do desktop);
	 * 2. Status, Prioridade, Tipo de entrega e Projeto especial (os chips);
	 * 3. "Informações Adicionais": Área responsável, Órgão e Processo SEI;
	 * 4. "EEGD - Estratégia Estadual de Governo Digital": a cascata objetivo →
	 *    resultado esperado → até 4 indicadores (trocar o de cima apaga os de
	 *    baixo, como no desktop);
	 * 5. "Links e Observação": Github, Documentação, Produto, até 3 links
	 *    personalizados e Observação.
	 *
	 * O período não aparece: é derivado das etapas. As peças são as do Novo
	 * projeto do celular (`novo-projeto-mobile/`); as escolhas abrem folhas por
	 * cima (`EditarProjetoEscolhas`). A folha só entrega o rascunho: quem abriu
	 * grava (`utils/edicaoProjetoMobile`) e devolve `enviando`/`erro`. "Salvar"
	 * acende com título e alguma mudança; "Cancelar" com algo não salvo pergunta
	 * "Descartar alterações?".
	 *
	 * Exemplo:
	 *   <EditarProjetoFolha open={editar} projeto={dados.project} opcoes={dados.options}
	 *     enviando={salvando} erro={erroDaEdicao} onCancelar={fechar} onSalvar={salvar} />
	 */
	import { flushSync, untrack } from 'svelte';
	import ConfirmacaoMobile from '$lib/components/mobile/ConfirmacaoMobile.svelte';
	import FolhaPagina from '$lib/components/mobile/FolhaPagina.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import CampoDoCadastro from '$lib/components/novo-projeto-mobile/CampoDoCadastro.svelte';
	import LinhaDoCadastro from '$lib/components/novo-projeto-mobile/LinhaDoCadastro.svelte';
	import ProcessosSeiMobile from '$lib/components/novo-projeto-mobile/ProcessosSeiMobile.svelte';
	import SecaoLinksMobile from '$lib/components/novo-projeto-mobile/SecaoLinksMobile.svelte';
	import SecaoObjetivosMobile from '$lib/components/novo-projeto-mobile/SecaoObjetivosMobile.svelte';
	import EditarProjetoEscolhas, { type FolhaDaEdicao } from './EditarProjetoEscolhas.svelte';
	import { crescerComTexto } from '$lib/actions/crescerComTexto';
	import { fetchObjetivosCatalogo, type ObjetivoCatalogo } from '$lib/api/projects';
	import { loadIndicadores, loadResultados, peekIndicadores, peekResultados } from '$lib/api/eegdCatalogCache';
	import { auth } from '$lib/stores/auth';
	import { CascataEegd, estadoInicialDaCascata } from '$lib/utils/cascataEegd';
	import { folhaDeAreaTemBusca } from '$lib/utils/orgaoEscopo';
	import {
		TEXTOS_DOS_LINKS_DO_DETALHE,
		VAZIOS_DO_PROJETO,
		areasDoProjeto,
		podeSalvarProjeto,
		rascunhoDoProjeto,
		rotuloDaOpcao,
		siglaDaArea,
		temAlgoNaoSalvo,
		type RascunhoDoProjeto
	} from '$lib/utils/edicaoProjetoMobile';
	import type { ProjectDetail, ProjectDetailOptions } from '$lib/types/projectDetail';

	interface Props {
		open: boolean;
		projeto: ProjectDetail;
		opcoes: ProjectDetailOptions;
		/** Salvando: a ação não reage de novo. */
		enviando: boolean;
		/** Recusa do backend, mostrada no topo da folha. */
		erro: string | null;
		onCancelar: () => void;
		onSalvar: (original: RascunhoDoProjeto, rascunho: RascunhoDoProjeto) => void;
	}

	let { open, projeto, opcoes, enviando, erro, onCancelar, onSalvar }: Props = $props();

	let original = $state.raw<RascunhoDoProjeto>(rascunhoDoProjeto(untrack(() => projeto)));
	let rascunho = $state<RascunhoDoProjeto>(rascunhoDoProjeto(untrack(() => projeto)));
	let folha = $state<FolhaDaEdicao | null>(null);
	/** Dígitos do SEI ainda não adicionados à lista. */
	let digitosSei = $state('');
	let perguntando = $state(false);
	let objetivos = $state<ObjetivoCatalogo[]>([]);
	const estadoDaCascata = $state(estadoInicialDaCascata());
	const cascata = new CascataEegd(
		{
			espiarResultados: peekResultados,
			carregarResultados: loadResultados,
			espiarIndicadores: peekIndicadores,
			carregarIndicadores: loadIndicadores
		},
		estadoDaCascata
	);

	const areas = $derived(areasDoProjeto(opcoes.orgaos));
	const comBuscaNaArea = $derived(folhaDeAreaTemBusca(areas.length, $auth.user?.is_admin ?? false));
	const areaEscolhida = $derived(areas.find((area) => area.value === rascunho.areaId) ?? null);
	const sigla = $derived(siglaDaArea(areas, rascunho.areaId, projeto.orgao_sigla));
	// A EEGD vive na cascata (a mesma do Novo projeto); o resto, no rascunho.
	const atual = $derived<RascunhoDoProjeto>({
		...rascunho,
		objetivoId: estadoDaCascata.objetivoId ? Number(estadoDaCascata.objetivoId) : null,
		resultadoId: estadoDaCascata.resultadoId ? Number(estadoDaCascata.resultadoId) : null,
		indicadoresIds: estadoDaCascata.indicadoresMarcados
	});
	const podeSalvar = $derived(podeSalvarProjeto(original, atual));

	// Cada abertura parte do projeto como está agora (só `open` dispara).
	$effect(() => {
		if (!open) return;
		untrack(preencher);
	});

	function preencher(): void {
		original = rascunhoDoProjeto(projeto);
		rascunho = rascunhoDoProjeto(projeto);
		folha = null;
		digitosSei = '';
		perguntando = false;
		const { objetivoId, resultadoId, indicadoresIds } = original;
		void cascata.restaurar(objetivoId ? String(objetivoId) : '', resultadoId ? String(resultadoId) : '', indicadoresIds);
		void carregarObjetivos();
	}

	async function carregarObjetivos(): Promise<void> {
		if (objetivos.length > 0) return;
		try {
			objetivos = await fetchObjetivosCatalogo();
		} catch {
			// Sem o catálogo a seção EEGD fica vazia; o resto da edição segue.
		}
	}

	function escolher(campo: Exclude<FolhaDaEdicao, 'area'>, valor: string): void {
		if (campo === 'status') rascunho.status = valor;
		else if (campo === 'prioridade') rascunho.prioridade = valor;
		else if (campo === 'tipo') rascunho.tipoDeEntrega = valor;
		else rascunho.projetoEspecial = valor;
	}

	/**
	 * Enter num campo de uma linha só fecha o teclado: a folha é um formulário
	 * e o Enter "salvaria" o projeto inteiro no meio da edição. Quem trata o
	 * Enter (o "Adicionar" do SEI) marca o evento antes.
	 */
	function enterFechaTeclado(evento: KeyboardEvent): void {
		const campo = evento.target as HTMLElement;
		if (evento.key !== 'Enter' || evento.defaultPrevented || campo.tagName !== 'INPUT') return;
		evento.preventDefault();
		campo.blur();
	}

	/** O título não tem quebra de linha: Enter só fecha o teclado. */
	function enterNoTitulo(evento: KeyboardEvent): void {
		if (evento.key !== 'Enter') return;
		evento.preventDefault();
		(evento.currentTarget as HTMLTextAreaElement).blur();
	}

	function salvar(): void {
		if (podeSalvar && !enviando) onSalvar(original, atual);
	}

	function cancelar(): void {
		if (enviando) return;
		if (digitosSei !== '' || temAlgoNaoSalvo(original, atual)) perguntando = true;
		else onCancelar();
	}

	/** A pergunta fecha antes da folha: sem animação as duas sairiam juntas. */
	function descartar(): void {
		flushSync(() => (perguntando = false));
		onCancelar();
	}
</script>

<FolhaPagina
	{open}
	titulo="Editar projeto"
	rotuloConfirmar="Salvar"
	podeConfirmar={podeSalvar}
	{enviando}
	onCancelar={cancelar}
	onConfirmar={salvar}
>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="campos" onkeydown={enterFechaTeclado}>
		{#if erro}<p class="erro" role="alert">{erro}</p>{/if}

		<div class="cartao">
			<label class="sr-only" for="editar-projeto-titulo">Título do projeto</label>
			<textarea
				id="editar-projeto-titulo"
				class="titulo"
				rows="1"
				bind:value={rascunho.titulo}
				use:crescerComTexto={rascunho.titulo}
				onkeydown={enterNoTitulo}
				placeholder="Nome do projeto"
				autocomplete="off"
				enterkeyhint="done"
			></textarea>
			<hr class="fio" />
			<label class="sr-only" for="editar-projeto-descricao">Descrição do projeto</label>
			<textarea
				id="editar-projeto-descricao"
				class="descricao"
				rows="2"
				bind:value={rascunho.descricao}
				use:crescerComTexto={rascunho.descricao}
				placeholder="Descrição do projeto"
			></textarea>
		</div>

		<div class="cartao">
			<LinhaLista
				rotulo="Status"
				valor={rotuloDaOpcao(opcoes.status, rascunho.status, rascunho.status)}
				onEscolher={() => (folha = 'status')}
			/>
			<LinhaLista
				rotulo="Prioridade"
				valor={rotuloDaOpcao(opcoes.prioridade, rascunho.prioridade, VAZIOS_DO_PROJETO.prioridade)}
				tomValor={rascunho.prioridade ? 'padrao' : 'apagado'}
				onEscolher={() => (folha = 'prioridade')}
			/>
			<LinhaLista
				rotulo="Tipo de entrega"
				valor={rascunho.tipoDeEntrega || VAZIOS_DO_PROJETO.tipoDeEntrega}
				tomValor={rascunho.tipoDeEntrega ? 'padrao' : 'apagado'}
				onEscolher={() => (folha = 'tipo')}
			/>
			<LinhaLista
				rotulo="Projeto especial"
				valor={rascunho.projetoEspecial || VAZIOS_DO_PROJETO.projetoEspecial}
				tomValor={rascunho.projetoEspecial ? 'padrao' : 'apagado'}
				onEscolher={() => (folha = 'especial')}
			/>
		</div>

		<h3 class="grupo">Informações Adicionais</h3>
		<CampoDoCadastro titulo="Área responsável">
			{#snippet children()}
				<LinhaDoCadastro
					texto={sigla || VAZIOS_DO_PROJETO.campo}
					detalhe={areaEscolhida?.nome ?? null}
					apagado={!sigla}
					onEscolher={() => (folha = 'area')}
				/>
			{/snippet}
		</CampoDoCadastro>
		<CampoDoCadastro titulo="Órgão">
			{#snippet children(idDoRotulo)}
				<input
					class="entrada"
					type="text"
					bind:value={rascunho.orgao}
					placeholder={VAZIOS_DO_PROJETO.campo}
					aria-labelledby={idDoRotulo}
					autocomplete="off"
					enterkeyhint="done"
				/>
			{/snippet}
		</CampoDoCadastro>
		<CampoDoCadastro titulo="Processo SEI">
			{#snippet children(idDoRotulo)}
				<ProcessosSeiMobile
					processos={rascunho.processosSei}
					{idDoRotulo}
					onMudar={(lista) => (rascunho.processosSei = lista)}
					bind:digitos={digitosSei}
				/>
			{/snippet}
		</CampoDoCadastro>

		<h3 class="grupo">EEGD - Estratégia Estadual de Governo Digital</h3>
		<SecaoObjetivosMobile {objetivos} {cascata} podeRemover={false} />

		<h3 class="grupo">Links e Observação</h3>
		<SecaoLinksMobile
			bind:github={rascunho.github}
			bind:documentacao={rascunho.documentacao}
			bind:produto={rascunho.produto}
			bind:personalizados={rascunho.personalizados}
			textos={TEXTOS_DOS_LINKS_DO_DETALHE}
		/>
		<CampoDoCadastro titulo="Observação">
			{#snippet children(idDoRotulo)}
				<textarea
					class="texto-longo observacao"
					rows="3"
					bind:value={rascunho.observacao}
					use:crescerComTexto={rascunho.observacao}
					placeholder={VAZIOS_DO_PROJETO.observacao}
					aria-labelledby={idDoRotulo}
				></textarea>
			{/snippet}
		</CampoDoCadastro>
	</div>
</FolhaPagina>

<EditarProjetoEscolhas
	aberta={open ? folha : null}
	valores={rascunho}
	{opcoes}
	{areas}
	{comBuscaNaArea}
	onEscolher={escolher}
	onArea={(areaId) => (rascunho.areaId = areaId)}
	onFechar={() => (folha = null)}
/>

<ConfirmacaoMobile
	open={open && perguntando}
	titulo="Descartar alterações?"
	rotuloConfirmar="Descartar"
	rotuloCancelar="Continuar editando"
	perigo
	onConfirmar={descartar}
	onCancelar={() => (perguntando = false)}
/>

<style>
	.campos {
		padding-bottom: 8px;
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
	.cartao {
		margin-top: 12px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.cartao:first-child,
	.erro + .cartao {
		margin-top: 8px;
	}
	.titulo,
	.descricao {
		display: block;
		width: 100%;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		resize: none;
		overflow: hidden;
	}
	/* O título é o "Nome do projeto" do Novo projeto: 20 semibold, como o nome da etapa. */
	.titulo {
		min-height: 52px;
		padding: 14px 16px;
		font-size: 20px;
		line-height: 24px;
		font-weight: 600;
	}
	.descricao {
		min-height: 52px;
		padding: 15px 16px;
		font-size: 17px;
		line-height: 22px;
	}
	.titulo::placeholder,
	.descricao::placeholder {
		color: var(--ds-color-neutral-400);
	}
	/* Campo de texto em cartão iOS: o cursor é o sinal de foco (sem anel). */
	.titulo:focus,
	.descricao:focus {
		outline: none;
	}
	.fio {
		height: 1px;
		margin: 0 0 0 16px;
		border: 0;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: top;
	}
	/* Os subtítulos do bloco "Detalhes do Projeto" do desktop, como título de seção (20 bold). */
	.grupo {
		margin: 32px 0 12px;
		padding: 0 4px;
		font-size: 20px;
		line-height: 24px;
		font-weight: 700;
	}
	/* O campo seguinte já encosta no título do grupo. */
	.grupo + :global(.campo) {
		margin-top: 0;
	}
	.observacao {
		min-height: 96px;
	}
</style>
