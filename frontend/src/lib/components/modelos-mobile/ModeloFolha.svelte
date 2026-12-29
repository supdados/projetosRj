<script lang="ts">
	/**
	 * Folha do modelo no celular (opção B, 11/12/2026): "Cancelar | Editar modelo
	 * | Salvar" ou, sem `modelo`, "Novo modelo" com "Criar". Tocar numa etapa troca
	 * a tela na MESMA folha ("‹ Editar modelo | Etapa 8") e o voltar devolve a
	 * lista na mesma rolagem, na linha da etapa.
	 *
	 * Mesmos campos, validação e corpo do formulário do desktop
	 * (`utils/modelosMobile`): nada é gravado até "Salvar", nem a ordem. Sair com
	 * algo por salvar pergunta antes. A folha grava, duplica e apaga; quem abriu
	 * fecha, avisa e recarrega a lista.
	 *
	 * Girar o aparelho com a folha aberta entrega a edição à tela do desktop
	 * (`guardarEdicaoDeModelo`), e `retomada` é a que veio de lá.
	 *
	 * Exemplo:
	 *   <ModeloFolha open={aberta} modelo={linha} onFechar={fechar}
	 *     onGravado={(aviso) => …} onApagado={(id) => …} />
	 */
	import { flushSync, onDestroy, onMount, untrack } from 'svelte';
	import {
		createTemplate,
		deleteTemplate,
		duplicateTemplate,
		fetchTemplateDetail,
		updateTemplate
	} from '$lib/api/adminTemplates';
	import CartaoErroMobile from '$lib/components/mobile/CartaoErroMobile.svelte';
	import ConfirmacaoMobile from '$lib/components/mobile/ConfirmacaoMobile.svelte';
	import EsqueletoLinhas from '$lib/components/mobile/EsqueletoLinhas.svelte';
	import FolhaPagina from '$lib/components/mobile/FolhaPagina.svelte';
	import EscolherPosicaoFolha from '$lib/components/projeto-mobile/EscolherPosicaoFolha.svelte';
	import ApagarModeloConfirmacao from './ApagarModeloConfirmacao.svelte';
	import ModeloEtapaTela from './ModeloEtapaTela.svelte';
	import ModeloVisaoGeral from './ModeloVisaoGeral.svelte';
	import { telaMobile } from '$lib/stores/telaMobile';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import {
		corpoDoModelo,
		erroDoModelo,
		etapaAnterior,
		fimDoPedido,
		guardarEdicaoDeModelo,
		modeloMudou,
		moverEtapaDoModelo,
		type EdicaoDeModelo,
		type EtapaDoRascunho,
		type FimDoPedido,
		type RascunhoDoModelo
	} from '$lib/utils/modelosMobile';
	import type { TemplateRow, TemplateStageInput } from '$lib/types/adminTemplates';

	interface Props {
		open: boolean;
		/** Linha da lista a editar; `null` = novo modelo. */
		modelo: TemplateRow | null;
		/** Edição começada na tela do desktop (aparelho girado); a folha já abre com ela. */
		retomada?: EdicaoDeModelo | null;
		onFechar: () => void;
		/** Criou, salvou ou duplicou: o texto do aviso (o flash do desktop). */
		onGravado: (aviso: string) => void;
		onApagado: (id: number) => void;
	}

	let { open, modelo, retomada = null, onFechar, onGravado, onApagado }: Props = $props();

	type Carga = 'carregando' | 'pronto' | 'erro';
	type Pergunta = 'descartar' | 'descartar-e-duplicar' | 'limpar' | 'apagar';

	let proximoId = 1;
	let original = $state.raw<RascunhoDoModelo>({ nome: '', descricao: '', etapas: [] });
	let rascunho = $state<RascunhoDoModelo>({ nome: '', descricao: '', etapas: [] });
	let carga = $state<Carga>('pronto');
	let erroDaCarga = $state('');
	let erro = $state<string | null>(null);
	let erroAoApagar = $state<string | null>(null);
	let ocupado = $state(false);
	let pergunta = $state<Pergunta | null>(null);
	let etapaId = $state<number | null>(null);
	let escolhendoPosicao = $state(false);
	/** Etapa recém-adicionada: se voltar sem nome, sai da lista (o rascunho do desktop). */
	let etapaNova = false;
	let rolagemDaLista = 0;
	let raiz = $state<HTMLElement | null>(null);
	let controle: AbortController | null = null;
	/** Gravação a caminho; ao girar, quem avisa do resultado é a outra tela. */
	let pedido: Promise<FimDoPedido> | null = null;
	let desmontada = false;

	const titulo = $derived(modelo ? 'Editar modelo' : 'Novo modelo');
	const indiceDaEtapa = $derived(rascunho.etapas.findIndex((etapa) => etapa.id === etapaId));
	const etapaAberta = $derived(rascunho.etapas[indiceDaEtapa] ?? null);
	const podeSalvar = $derived(carga === 'pronto' && erroDoModelo(rascunho.nome, rascunho.etapas) === null);
	const etapasDaPosicao = $derived(
		rascunho.etapas.filter((etapa) => etapa.id !== etapaId).map((etapa) => ({ id: etapa.id, descricao: etapa.name }))
	);
	const numerosDasEtapas = $derived(
		new Map(rascunho.etapas.map((etapa, indice) => [etapa.id, String(indice + 1)]))
	);

	// Cada abertura começa do modelo como está no servidor (só `open` dispara).
	$effect(() => {
		if (!open) return;
		untrack(iniciar);
		return () => controle?.abort();
	});
	onDestroy(() => {
		desmontada = true;
		controle?.abort();
	});

	// A troca de largura avisa antes de a página remontar no outro desenho.
	onMount(() =>
		telaMobile.subscribe((noCelular) => {
			if (noCelular || !open) return;
			const conteudo = { original, rascunho: $state.snapshot(rascunho) };
			guardarEdicaoDeModelo({ modelo, conteudo: carga === 'pronto' ? conteudo : null, pedido });
		})
	);

	function novaEtapa(dados: TemplateStageInput = { name: '', duration_days: 1 }): EtapaDoRascunho {
		return { id: proximoId++, name: dados.name, duration_days: dados.duration_days };
	}

	function preencher(nome: string, descricao: string, etapas: readonly TemplateStageInput[]): void {
		const linhas = etapas.length > 0 ? etapas.map((etapa) => novaEtapa(etapa)) : [novaEtapa()];
		original = { nome, descricao, etapas: linhas.map((etapa) => ({ ...etapa })) };
		rascunho = { nome, descricao, etapas: linhas };
	}

	function iniciar(): void {
		erro = null;
		erroAoApagar = null;
		ocupado = false;
		pergunta = null;
		etapaId = null;
		etapaNova = false;
		escolhendoPosicao = false;
		if (retomada?.conteudo) return retomar(retomada.conteudo, retomada.pedido);
		preencher(modelo?.name ?? '', modelo?.description ?? '', []);
		carga = 'pronto';
		if (modelo) void carregar(modelo.id);
	}

	/** Segue de onde a tela do desktop parou, inclusive uma gravação a caminho. */
	function retomar(conteudo: NonNullable<EdicaoDeModelo['conteudo']>, aCaminho: EdicaoDeModelo['pedido']): void {
		original = conteudo.original;
		rascunho = { ...conteudo.rascunho, etapas: conteudo.rascunho.etapas.map((etapa) => novaEtapa(etapa)) };
		carga = 'pronto';
		if (aCaminho) void esperar(aCaminho);
	}

	async function carregar(id: number): Promise<void> {
		controle?.abort();
		const atual = new AbortController();
		controle = atual;
		carga = 'carregando';
		try {
			const { template } = await fetchTemplateDetail(id, atual.signal);
			if (atual.signal.aborted) return;
			preencher(template.name, template.description ?? '', template.stages);
			carga = 'pronto';
		} catch (falha) {
			if (atual.signal.aborted || semSessao(falha)) return;
			erroDaCarga = mensagemDoErro(falha, 'Falha ao carregar o modelo.');
			carga = 'erro';
		}
	}

	// --- Telas da folha ---

	/** Quem rola é a folha (`FolhaPagina`), não esta raiz. */
	function rolarPara(topo: number): void {
		if (raiz?.parentElement) raiz.parentElement.scrollTop = topo;
	}

	/** `flushSync`: o iPhone só abre o teclado com o foco dado ainda dentro do toque. */
	function abrirEtapa(id: number, nova = false): void {
		rolagemDaLista = raiz?.parentElement?.scrollTop ?? 0;
		flushSync(() => (etapaId = id));
		etapaNova = nova;
		rolarPara(0);
		const alvo = etapaAberta?.name.trim() === '' ? raiz?.querySelector('textarea') : raiz;
		alvo?.focus({ preventScroll: true });
	}

	/** Volta à lista onde ela estava, com a etapa (talvez em outra posição) à vista. */
	function voltarParaALista(indice: number): void {
		flushSync(() => (etapaId = null));
		rolarPara(rolagemDaLista);
		const linha = raiz?.querySelectorAll<HTMLElement>('[data-etapas] > button')[indice];
		linha?.scrollIntoView({ block: 'nearest' });
		linha?.focus({ preventScroll: true });
	}

	function concluirEtapa(): void {
		if (!etapaAberta) return;
		const { id, name, duration_days: dias } = etapaAberta;
		const indice = indiceDaEtapa;
		if (etapaNova && name.trim() === '') return removerEtapa(id);
		if (dias < 1) etapaAberta.duration_days = 1;
		voltarParaALista(indice);
	}

	function adicionarEtapa(): void {
		const etapa = novaEtapa();
		rascunho.etapas.push(etapa);
		abrirEtapa(etapa.id, true);
	}

	function removerEtapa(id: number): void {
		const indice = rascunho.etapas.findIndex((etapa) => etapa.id === id);
		const restantes = rascunho.etapas.filter((etapa) => etapa.id !== id);
		rascunho.etapas = restantes.length > 0 ? restantes : [novaEtapa()];
		voltarParaALista(Math.min(indice, rascunho.etapas.length - 1));
	}

	function moverPara(depoisDe: number | null): void {
		escolhendoPosicao = false;
		if (etapaId !== null) rascunho.etapas = moverEtapaDoModelo(rascunho.etapas, etapaId, depoisDe);
	}

	function limparEtapas(): void {
		pergunta = null;
		rascunho.etapas = [novaEtapa()];
	}

	// --- Sair, gravar, duplicar e apagar ---

	function mudou(): boolean {
		return carga === 'pronto' && modeloMudou(original, rascunho);
	}

	function cancelar(): void {
		if (ocupado) return;
		if (mudou()) pergunta = 'descartar';
		else onFechar();
	}

	/** Duplicar copia o que está no servidor: o que não foi salvo se perderia calado. */
	function pedirDuplicar(): void {
		if (mudou()) pergunta = 'descartar-e-duplicar';
		else void duplicar();
	}

	/**
	 * Fecha a pergunta antes da folha: sem animação (movimento reduzido) as duas
	 * sairiam juntas, a folha primeiro.
	 */
	function fecharPergunta(): void {
		flushSync(() => (pergunta = null));
	}

	function descartar(): void {
		const duplicarDepois = pergunta === 'descartar-e-duplicar';
		fecharPergunta();
		if (duplicarDepois) void duplicar();
		else onFechar();
	}

	/** Folha travada até o pedido acabar; a recusa vai para a faixa no topo. */
	async function esperar(aCaminho: Promise<FimDoPedido>): Promise<void> {
		pedido = aCaminho;
		ocupado = true;
		erro = null;
		const fim = await aCaminho;
		if (desmontada) return;
		pedido = null;
		ocupado = false;
		if ('aviso' in fim) return onGravado(fim.aviso);
		if ('apagado' in fim) return onApagado(fim.apagado);
		erro = fim.erro || null;
		rolarPara(0);
	}

	async function gravar(acao: () => Promise<unknown>, aviso: string, padrao: string): Promise<void> {
		if (!ocupado) await esperar(fimDoPedido(acao(), { aviso }, padrao));
	}

	function salvar(): void {
		const corpo = corpoDoModelo(rascunho.nome, rascunho.descricao, rascunho.etapas);
		const id = modelo?.id;
		void gravar(
			() => (id === undefined ? createTemplate(corpo) : updateTemplate(id, corpo)),
			id === undefined ? 'Modelo criado.' : 'Modelo atualizado.',
			'Falha ao salvar o modelo.'
		);
	}

	async function duplicar(): Promise<void> {
		const id = modelo?.id;
		if (id === undefined) return;
		await gravar(() => duplicateTemplate(id), 'Modelo duplicado.', 'Falha ao duplicar o modelo.');
	}

	function pedirApagar(): void {
		erroAoApagar = null;
		pergunta = 'apagar';
	}

	async function apagar(): Promise<void> {
		if (!modelo || ocupado) return;
		ocupado = true;
		erroAoApagar = null;
		const aCaminho = fimDoPedido(deleteTemplate(modelo.id), { apagado: modelo.id }, 'Falha ao excluir o modelo.');
		pedido = aCaminho;
		const fim = await aCaminho;
		if (desmontada) return;
		pedido = null;
		ocupado = false;
		if ('erro' in fim) {
			erroAoApagar = fim.erro || null;
			return;
		}
		fecharPergunta();
		onApagado(fim.apagado);
	}
</script>

<FolhaPagina
	{open}
	titulo={etapaAberta ? `Etapa ${indiceDaEtapa + 1}` : titulo}
	rotuloConfirmar={modelo ? 'Salvar' : 'Criar'}
	podeConfirmar={podeSalvar}
	enviando={ocupado}
	voltar={etapaAberta ? { rotulo: titulo, aoTocar: concluirEtapa } : undefined}
	onCancelar={cancelar}
	onConfirmar={salvar}
>
	<div class="raiz" bind:this={raiz} tabindex="-1">
		{#if carga === 'carregando'}
			<EsqueletoLinhas linhas={8} anuncio="Carregando modelo…" />
		{:else if carga === 'erro'}
			<CartaoErroMobile mensagem={erroDaCarga} onTentar={() => modelo && void carregar(modelo.id)} />
		{:else if etapaAberta}
			<ModeloEtapaTela
				etapa={etapaAberta}
				etapas={rascunho.etapas}
				onNome={(nome) => etapaAberta && (etapaAberta.name = nome)}
				onDias={(dias) => etapaAberta && (etapaAberta.duration_days = dias)}
				onPosicao={() => (escolhendoPosicao = true)}
				onRemover={() => etapaAberta && removerEtapa(etapaAberta.id)}
			/>
		{:else}
			{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
			<ModeloVisaoGeral
				{rascunho}
				novo={modelo === null}
				{ocupado}
				onNome={(nome) => (rascunho.nome = nome)}
				onDescricao={(descricao) => (rascunho.descricao = descricao)}
				onEtapa={(id) => abrirEtapa(id)}
				onNovaEtapa={adicionarEtapa}
				onLimpar={() => (pergunta = 'limpar')}
				onDuplicar={pedirDuplicar}
				onExcluir={pedirApagar}
			/>
		{/if}
	</div>
</FolhaPagina>

<EscolherPosicaoFolha
	open={open && escolhendoPosicao}
	etapas={etapasDaPosicao}
	codigos={numerosDasEtapas}
	depoisDe={etapaId === null ? null : etapaAnterior(rascunho.etapas, etapaId)}
	onEscolher={moverPara}
	onFechar={() => (escolhendoPosicao = false)}
/>

<ConfirmacaoMobile
	open={open && (pergunta === 'descartar' || pergunta === 'descartar-e-duplicar')}
	titulo="Descartar alterações?"
	rotuloConfirmar="Descartar"
	rotuloCancelar="Continuar editando"
	perigo
	onConfirmar={descartar}
	onCancelar={() => (pergunta = null)}
/>

<ConfirmacaoMobile
	open={open && pergunta === 'limpar'}
	titulo="Limpar todas as etapas?"
	mensagem="Remove todas as etapas digitadas. A alteração só é aplicada quando você salvar o modelo."
	rotuloConfirmar="Limpar etapas"
	rotuloCancelar="Cancelar"
	perigo
	onConfirmar={limparEtapas}
	onCancelar={() => (pergunta = null)}
/>

<ApagarModeloConfirmacao
	open={open && pergunta === 'apagar'}
	nome={modelo?.name ?? ''}
	{ocupado}
	erro={erroAoApagar}
	onConfirmar={() => void apagar()}
	onCancelar={() => (pergunta = null)}
/>

<style>
	.raiz {
		padding-top: 4px;
	}
	.raiz:focus {
		outline: none;
	}
	.erro {
		margin: 0 0 12px;
		padding: 12px 16px;
		border-radius: 12px;
		background: var(--ds-color-danger-50);
		color: var(--ds-color-danger-700);
		font-size: 15px;
		line-height: 20px;
	}
</style>
