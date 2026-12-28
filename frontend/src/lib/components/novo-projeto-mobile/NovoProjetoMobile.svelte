<script lang="ts">
	/**
	 * "Novo projeto" no celular (até 767px), no lugar do `CriarProjetoModal` e
	 * com o MESMO fluxo e os MESMOS textos dele:
	 *
	 * 1. três passos que terminam criando o projeto — "Nome do projeto",
	 *    "Descrição do projeto" e "Prioridade e responsável" → "Criar projeto"
	 *    (o único `POST /api/projetos`);
	 * 2. "Projeto criado!": a pessoa decide se continua o cadastro
	 *    ("Continuar cadastro"), abre o projeto ("Ver o projeto") ou cria outro;
	 * 3. as 4 seções complementares (Objetivos e indicadores · Detalhes · Links
	 *    · Etapas), cada uma salva no projeto que já existe: "Continuar" salva
	 *    e abre a próxima ("Concluir" na última), "‹ Voltar" e "Fechar" salvam
	 *    o que mudou e saem (menos Etapas, que só importa no botão azul); o
	 *    lápis reabre os 3 passos;
	 * 4. "Cadastro concluído" → "Ver o projeto".
	 *
	 * Fechar antes de criar, com algo preenchido, pergunta "Descartar o
	 * cadastro?". Depois de criar, fechar não perde nada e avisa a página
	 * (`onCreatedDismissed`) para ela listar o projeto novo. Sair de uma seção só
	 * pergunta se algo não pôde ser salvo (falha ou item pela metade).
	 *
	 * Mesmas props do `CriarProjetoModal`: a página troca um pelo outro conforme
	 * `$telaMobile`. Regras compartilhadas em `utils/cadastroProjeto.ts`.
	 */
	import { flushSync, tick, untrack } from 'svelte';
	import FluxoCadastroMobile from './FluxoCadastroMobile.svelte';
	import CampoDoCadastro from './CampoDoCadastro.svelte';
	import PassoPrioridadeArea from './PassoPrioridadeArea.svelte';
	import ResumoDoCadastroMobile from './ResumoDoCadastroMobile.svelte';
	import SecaoObjetivosMobile from './SecaoObjetivosMobile.svelte';
	import SecaoDetalhesMobile from './SecaoDetalhesMobile.svelte';
	import SecaoLinksMobile from './SecaoLinksMobile.svelte';
	import SecaoEtapasMobile from './SecaoEtapasMobile.svelte';
	import ConfirmacaoMobile from '$lib/components/mobile/ConfirmacaoMobile.svelte';
	import {
		createProject,
		fetchObjetivosCatalogo,
		fetchTemplates,
		fetchTemplateStages,
		type CreateProjectResult,
		type ObjetivoCatalogo,
		type TemplateOption,
		type TemplateStage
	} from '$lib/api/projects';
	import { loadIndicadores, loadResultados, peekIndicadores, peekResultados } from '$lib/api/eegdCatalogCache';
	import {
		applyStageTemplate,
		saveDetailsSection,
		saveEssentials,
		saveGoalsSection,
		saveLinksSection
	} from '$lib/api/projectSections';
	import { CascataEegd, estadoInicialDaCascata } from '$lib/utils/cascataEegd';
	import {
		SECOES_DO_CADASTRO,
		TIPOS_DE_ENTREGA_PADRAO,
		fichaDoCadastro,
		projetosEspeciaisDaCriacao,
		rotuloDaPrioridade
	} from '$lib/utils/cadastroProjeto';
	import {
		CAMPOS_DAS_SECOES,
		corpoDosDetalhes,
		corpoDosLinks,
		corpoDosObjetivos,
		linksCompletos,
		pendenciaDaSecao,
		secaoMudou,
		type RetratoDasSecoes
	} from '$lib/utils/secoesDoCadastro';
	import { comProcessoSei, hasMinimumSeiDigits } from '$lib/utils/seiFormat';
	import { folhaDeAreaTemBusca } from '$lib/utils/orgaoEscopo';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import { auth } from '$lib/stores/auth';
	import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
	import type { ProjectsListOptions } from '$lib/types/projects';
	import type { FaseDoCadastro, LinkPersonalizado } from './tipos';

	interface Props {
		open: boolean;
		/** Opções do GET /api/projetos (áreas em que pode criar, tipos, especiais). */
		options: ProjectsListOptions | null;
		onClose: () => void;
		/** "Ver o projeto": a página fecha e navega. */
		onCreated: (result: CreateProjectResult) => void;
		/** Fechou depois de criar sem "Ver o projeto": a página lista o projeto novo. */
		onCreatedDismissed?: (result: CreateProjectResult) => void;
	}

	let { open, options, onClose, onCreated, onCreatedDismissed }: Props = $props();

	/** Posição de "Etapas" em `SECOES_DO_CADASTRO`: importa um modelo, não grava campos. */
	const SECAO_ETAPAS = 3;
	type DestinoDaSaida = 'resumo' | 'fechar';

	// --- Fluxo ---------------------------------------------------------------
	let fase = $state<FaseDoCadastro>('passo1');
	let secaoAtiva = $state(0);
	let salvas = $state<boolean[]>([false, false, false, false]);
	let criado = $state<CreateProjectResult | null>(null);
	let acabouDeCriar = $state(false);
	let editandoEssenciais = $state(false);
	let enviando = $state(false);
	let erro = $state<string | null>(null);
	let tentouNome = $state(false);
	let tentouArea = $state(false);
	let perguntarDescarte = $state(false);
	let perguntarSaida = $state(false);
	let saida = $state<{ destino: DestinoDaSaida; descartar: boolean; titulo: string; mensagem: string }>({
		destino: 'resumo',
		descartar: false,
		titulo: '',
		mensagem: ''
	});
	let nomeEl = $state<HTMLInputElement | null>(null);
	let descricaoEl = $state<HTMLTextAreaElement | null>(null);
	// Fechar depois de criar avisa a página, por qualquer caminho.
	let criadoNestaAbertura: CreateProjectResult | null = null;
	let antesDaEdicao: { titulo: string; descricao: string; prioridade: string; areaId: string } | null = null;

	// --- Passos 1-3 -----------------------------------------------------------
	let titulo = $state('');
	let descricao = $state('');
	let prioridade = $state('baixa');
	let areaId = $state('');

	// --- Seções ---------------------------------------------------------------
	let objetivos = $state<ObjetivoCatalogo[]>([]);
	let catalogosCarregados = false;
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
	let orgao = $state('');
	let tipoDeEntrega = $state('');
	let projetoEspecial = $state('');
	let processosSei = $state<string[]>([]);
	let seiDigitado = $state('');
	let observacao = $state('');
	let github = $state('');
	let documentacao = $state('');
	let produto = $state('');
	let personalizados = $state<LinkPersonalizado[]>([]);
	let modelos = $state<TemplateOption[]>([]);
	let modeloId = $state('');
	let inicio = $state('');
	let etapasDoModelo = $state<TemplateStage[]>([]);
	let carregandoModelo = $state(false);
	// `importar-modelo` ACRESCENTA etapas a cada chamada: depois da 1ª, trava.
	let importadas = $state<number | null>(null);
	let modeloImportado = $state('');
	// O que o servidor tem de cada seção: diz se ela mudou desde a última gravação.
	let gravado: RetratoDasSecoes = retratar();

	// Só áreas em que a pessoa pode criar (rank ≥ editor), como no desktop.
	const areas = $derived<OrgaoSelectOption[]>(
		(options?.orgaos_assignable_options ?? []).map((area) => ({
			value: area.id,
			label: area.sigla || area.nome,
			sigla: area.sigla,
			nome: area.nome,
			pai_id: area.pai_id
		}))
	);
	const siglaDaArea = $derived(
		areas.length === 1 ? areas[0].label : (areas.find((area) => String(area.value) === areaId)?.label ?? '')
	);
	const tiposDeEntrega = $derived(options?.delivery_types_options ?? TIPOS_DE_ENTREGA_PADRAO);
	const projetosEspeciais = $derived(projetosEspeciaisDaCriacao(options?.special_projects_options));
	const comBuscaNaArea = $derived(folhaDeAreaTemBusca(areas.length, $auth.user?.is_admin ?? false));
	const nomeDoCriado = $derived(titulo.trim() || criado?.project?.titulo || '');
	const erroNome = $derived(tentouNome && !titulo.trim() ? 'Informe o título do projeto.' : null);
	const erroArea = $derived.by(() => {
		if (!tentouArea || areaId.trim()) return null;
		return areas.length === 0 ? 'Nenhuma área atribuída ao seu perfil.' : 'Selecione a área responsável.';
	});
	// Área única vem pré-escolhida: só conta escolha da pessoa.
	const preenchido = $derived(
		titulo.trim() !== '' ||
			descricao.trim() !== '' ||
			prioridade !== 'baixa' ||
			(areas.length > 1 && areaId.trim() !== '')
	);
	const pendente = $derived(salvas.findIndex((salva) => !salva));
	// Ficha do "Cadastro concluído": o que ficou gravado, com os rótulos do desktop.
	const ficha = $derived.by(() => {
		const indiceDoObjetivo = objetivos.findIndex((o) => String(o.id) === estadoDaCascata.objetivoId);
		const links =
			[github, documentacao, produto].filter((valor) => valor.trim() !== '').length +
			personalizados.filter((link) => link.label.trim() !== '' && link.url.trim() !== '').length;
		return fichaDoCadastro({
			area: siglaDaArea,
			prioridade: rotuloDaPrioridade(prioridade),
			objetivo: indiceDoObjetivo >= 0 ? String(indiceDoObjetivo + 1).padStart(2, '0') : null,
			tipoDeEntrega,
			processosSei,
			projetoEspecial,
			links,
			etapas: importadas
		});
	});

	// Ao abrir: tudo limpo, catálogos (uma vez) e o foco no nome. Só `open` dispara.
	$effect(() => {
		if (!open) return;
		untrack(() => {
			criadoNestaAbertura = null;
			limparTudo();
			void carregarCatalogos();
		});
		void tick().then(() => nomeEl?.focus());
	});

	// `options` pode chegar depois de abrir: a área única entra sozinha.
	$effect(() => {
		if (open && areas.length === 1 && areaId === '') areaId = String(areas[0].value);
	});

	function limparTudo(): void {
		fase = 'passo1';
		secaoAtiva = 0;
		salvas = [false, false, false, false];
		criado = null;
		acabouDeCriar = false;
		editandoEssenciais = false;
		antesDaEdicao = null;
		enviando = false;
		erro = null;
		tentouNome = false;
		tentouArea = false;
		perguntarDescarte = false;
		perguntarSaida = false;
		titulo = '';
		descricao = '';
		prioridade = 'baixa';
		areaId = areas.length === 1 ? String(areas[0].value) : '';
		cascata.limpar();
		orgao = '';
		tipoDeEntrega = '';
		projetoEspecial = '';
		processosSei = [];
		seiDigitado = '';
		observacao = '';
		github = '';
		documentacao = '';
		produto = '';
		personalizados = [];
		modeloId = '';
		inicio = '';
		etapasDoModelo = [];
		carregandoModelo = false;
		importadas = null;
		modeloImportado = '';
		gravado = retratar();
	}

	async function carregarCatalogos(): Promise<void> {
		if (catalogosCarregados) return;
		try {
			const [listaDeObjetivos, listaDeModelos] = await Promise.all([
				fetchObjetivosCatalogo(),
				fetchTemplates()
			]);
			objetivos = listaDeObjetivos;
			modelos = listaDeModelos;
			catalogosCarregados = true;
		} catch {
			// Catálogos são auxiliares: a falha não impede criar o projeto.
		}
	}

	/** Troca de fase já com o DOM novo: o foco no campo abre o teclado no mesmo toque. */
	function irPara(nova: FaseDoCadastro): void {
		erro = null;
		flushSync(() => (fase = nova));
		if (nova === 'passo1') nomeEl?.focus();
		if (nova === 'passo2') descricaoEl?.focus();
	}

	function avancarDoNome(): void {
		tentouNome = true;
		if (!titulo.trim()) {
			nomeEl?.focus();
			return;
		}
		irPara('passo2');
	}

	async function criarProjeto(): Promise<void> {
		tentouArea = true;
		if (!titulo.trim()) {
			tentouNome = true;
			irPara('passo1');
			return;
		}
		if (!areaId.trim() || enviando || criado) return;
		enviando = true;
		erro = null;
		try {
			const resultado = await createProject({
				titulo: titulo.trim(),
				orgao_id: areaId,
				prioridade,
				short_description: descricao.trim() || undefined
			});
			criado = resultado;
			criadoNestaAbertura = resultado;
			acabouDeCriar = true;
			irPara('hub');
		} catch (falha) {
			if (!semSessao(falha)) erro = mensagemDoErro(falha, 'Ocorreu um erro ao adicionar o projeto.');
		} finally {
			enviando = false;
		}
	}

	async function salvarEssenciais(): Promise<void> {
		const id = criado?.id;
		if (!id || enviando) return;
		tentouNome = true;
		tentouArea = true;
		if (!titulo.trim()) {
			irPara('passo1');
			return;
		}
		if (!areaId.trim()) return;
		enviando = true;
		try {
			await saveEssentials(id, {
				titulo: titulo.trim(),
				short_description: descricao.trim(),
				prioridade,
				orgao_id: Number(areaId)
			});
			editandoEssenciais = false;
			antesDaEdicao = null;
			irPara('hub');
		} catch (falha) {
			if (!semSessao(falha)) erro = mensagemDoErro(falha, 'Não foi possível salvar as informações do projeto.');
		} finally {
			enviando = false;
		}
	}

	function editarEssenciais(): void {
		antesDaEdicao = { titulo, descricao, prioridade, areaId };
		editandoEssenciais = true;
		acabouDeCriar = false;
		irPara('passo1');
	}

	function cancelarEdicao(): void {
		if (antesDaEdicao) ({ titulo, descricao, prioridade, areaId } = antesDaEdicao);
		antesDaEdicao = null;
		editandoEssenciais = false;
		irPara('hub');
	}

	function abrirSecao(indice: number): void {
		if (indice < 0) {
			irPara('done');
			return;
		}
		acabouDeCriar = false;
		secaoAtiva = indice;
		irPara('secao');
	}

	function retratar(): RetratoDasSecoes {
		return {
			objetivos: {
				objetivoId: estadoDaCascata.objetivoId,
				resultadoId: estadoDaCascata.resultadoId,
				indicadoresMarcados: [...estadoDaCascata.indicadoresMarcados]
			},
			detalhes: {
				orgao,
				tipoDeEntrega,
				projetoEspecial,
				processosSei: [...processosSei],
				observacao
			},
			links: { github, documentacao, produto, personalizados: personalizados.map((link) => ({ ...link })) }
		};
	}

	/** Volta a seção aberta ao que está gravado: quem saiu sem salvar não reencontra o descartado. */
	function desfazerSecao(): void {
		if (secaoAtiva === 0) {
			const { objetivoId, resultadoId, indicadoresMarcados } = gravado.objetivos;
			void cascata.restaurar(objetivoId, resultadoId, indicadoresMarcados);
		}
		if (secaoAtiva === 1) {
			({ orgao, tipoDeEntrega, projetoEspecial, observacao } = gravado.detalhes);
			processosSei = [...gravado.detalhes.processosSei];
			seiDigitado = '';
		}
		if (secaoAtiva === 2) {
			({ github, documentacao, produto } = gravado.links);
			personalizados = gravado.links.personalizados.map((link) => ({ ...link }));
		}
	}

	/** Número SEI digitado inteiro sem "Adicionar" entra na lista ao salvar. */
	function juntarSeiDigitado(): void {
		if (secaoAtiva !== 1 || !hasMinimumSeiDigits(seiDigitado)) return;
		processosSei = comProcessoSei(processosSei, seiDigitado);
		seiDigitado = '';
	}

	/** Grava a seção aberta no projeto criado; só marca como salva se der certo. */
	async function salvarSecao(): Promise<boolean> {
		const id = criado?.id;
		if (!id || enviando) return false;
		enviando = true;
		erro = null;
		try {
			await gravarSecao(id);
			salvas = salvas.map((salva, indice) => salva || indice === secaoAtiva);
			return true;
		} catch (falha) {
			if (!semSessao(falha)) erro = mensagemDoErro(falha, 'Não foi possível salvar esta seção.');
			return false;
		} finally {
			enviando = false;
		}
	}

	async function gravarSecao(id: number): Promise<void> {
		if (secaoAtiva === SECAO_ETAPAS) {
			await importarModelo(id);
			return;
		}
		// O retrato é de antes da chamada: o que for digitado durante ela segue por salvar.
		const atual = retratar();
		if (!secaoMudou(gravado, atual, secaoAtiva)) return;
		if (secaoAtiva === 0) await saveGoalsSection(id, corpoDosObjetivos(atual.objetivos));
		if (secaoAtiva === 1) await saveDetailsSection(id, corpoDosDetalhes(atual.detalhes));
		if (secaoAtiva === 2) await saveLinksSection(id, corpoDosLinks(atual.links));
		const campos = CAMPOS_DAS_SECOES[secaoAtiva];
		gravado = { ...gravado, [campos]: atual[campos] };
	}

	async function importarModelo(id: number): Promise<void> {
		if (!modeloId || !inicio || importadas !== null) return;
		const resposta = await applyStageTemplate(id, Number(modeloId), inicio);
		importadas = resposta.etapas_criadas;
		modeloImportado = modelos.find((modelo) => String(modelo.id) === modeloId)?.name ?? '';
	}

	async function continuarCadastro(): Promise<void> {
		const pendencia = pendenciaDaSecao(secaoAtiva, seiDigitado, personalizados);
		if (pendencia) {
			// Zera antes: o mesmo aviso de novo volta a rolar até ele.
			flushSync(() => (erro = null));
			erro = pendencia.aviso;
			return;
		}
		juntarSeiDigitado();
		if (await salvarSecao()) abrirSecao(salvas.findIndex((salva) => !salva));
	}

	/** "Voltar", "Fechar" e Esc numa seção: salvam o que mudou e saem. */
	async function sairDaSecao(destino: DestinoDaSaida): Promise<void> {
		if (enviando) return;
		const pendencia = pendenciaDaSecao(secaoAtiva, seiDigitado, personalizados);
		if (pendencia) {
			saida = { destino, descartar: false, titulo: 'Sair desta seção?', mensagem: pendencia.aoSair };
			perguntarSaida = true;
			return;
		}
		await salvarESair(destino);
	}

	async function salvarESair(destino: DestinoDaSaida): Promise<void> {
		juntarSeiDigitado();
		// Etapas não importa ao sair: criaria etapas de verdade sem a pessoa pedir.
		if (secaoAtiva === SECAO_ETAPAS || !secaoMudou(gravado, retratar(), secaoAtiva)) {
			concluirSaida(destino);
			return;
		}
		if (await salvarSecao()) {
			concluirSaida(destino);
			return;
		}
		// Sem `erro` a sessão venceu, e o login já está a caminho.
		if (!erro) return;
		saida = {
			destino,
			descartar: true,
			titulo: 'Sair sem salvar?',
			mensagem: `${erro} O que mudou nesta seção será perdido.`
		};
		perguntarSaida = true;
	}

	function sairMesmoAssim(): void {
		perguntarSaida = false;
		if (saida.descartar) {
			desfazerSecao();
			concluirSaida(saida.destino);
			return;
		}
		// Só o item pela metade fica de fora; o resto da seção é salvo.
		if (secaoAtiva === 1) seiDigitado = '';
		if (secaoAtiva === 2) personalizados = linksCompletos(personalizados);
		void salvarESair(saida.destino);
	}

	function concluirSaida(destino: DestinoDaSaida): void {
		if (destino === 'resumo') irPara('hub');
		else fecharEAvisar();
	}

	async function escolherModelo(id: string): Promise<void> {
		modeloId = id;
		etapasDoModelo = [];
		if (!id) {
			carregandoModelo = false;
			return;
		}
		// `importar-modelo` recusa sem data: escolher o modelo já põe hoje.
		if (!inicio) inicio = new Date().toLocaleDateString('sv-SE');
		carregandoModelo = true;
		try {
			const etapas = await fetchTemplateStages(id);
			if (id !== modeloId) return;
			etapasDoModelo = [...etapas].sort((a, b) => (a.order || 0) - (b.order || 0));
		} catch {
			if (id === modeloId) etapasDoModelo = [];
		} finally {
			if (id === modeloId) carregandoModelo = false;
		}
	}

	function fecharEAvisar(): void {
		if (criadoNestaAbertura) onCreatedDismissed?.(criadoNestaAbertura);
		onClose();
	}

	function pedirFechar(): void {
		if (enviando) return;
		if (fase === 'secao') {
			void sairDaSecao('fechar');
			return;
		}
		if (criado || !preenchido) {
			fecharEAvisar();
			return;
		}
		perguntarDescarte = true;
	}

	function criarOutro(): void {
		limparTudo();
		irPara('passo1');
	}

	function verProjeto(): void {
		if (criado) onCreated(criado);
	}

	function aoTeclarNoNome(evento: KeyboardEvent): void {
		if (evento.key !== 'Enter') return;
		evento.preventDefault();
		avancarDoNome();
	}

	function aoTeclarNaDescricao(evento: KeyboardEvent): void {
		if (evento.key !== 'Enter') return;
		evento.preventDefault();
		irPara('passo3');
	}

	/** A descrição cresce com o texto, como no desktop. */
	function crescer(evento: Event): void {
		const campo = evento.currentTarget as HTMLTextAreaElement;
		campo.style.height = 'auto';
		campo.style.height = `${campo.scrollHeight}px`;
	}

	const tituloDaFase = $derived.by(() => {
		if (fase === 'passo1') return 'Nome do projeto';
		if (fase === 'passo2') return 'Descrição do projeto';
		if (fase === 'passo3') return 'Prioridade e responsável';
		if (fase === 'secao') return SECOES_DO_CADASTRO[secaoAtiva].title;
		return undefined;
	});

	const progresso = $derived.by(() => {
		const passo = ['passo1', 'passo2', 'passo3'].indexOf(fase) + 1;
		if (passo > 0) return { feitos: passo, total: 3, rotulo: `Passo ${passo} de 3` };
		if (fase !== 'secao') return null;
		const feitos = Math.max(salvas.filter(Boolean).length, secaoAtiva + 1);
		return { feitos, total: 4, rotulo: `Seção ${secaoAtiva + 1} de 4` };
	});

	const onVoltar = $derived.by(() => {
		if (fase === 'passo2') return () => irPara('passo1');
		if (fase === 'passo3') return () => irPara('passo2');
		if (fase === 'secao') return () => void sairDaSecao('resumo');
		return null;
	});

	const principal = $derived.by(() => {
		if (fase === 'passo1') return { rotulo: 'Continuar', aoTocar: avancarDoNome };
		if (fase === 'passo2') return { rotulo: 'Continuar', aoTocar: () => irPara('passo3') };
		if (fase === 'passo3') {
			return editandoEssenciais
				? { rotulo: 'Salvar', rotuloOcupado: 'Salvando…', ocupado: enviando, aoTocar: salvarEssenciais }
				: { rotulo: 'Criar projeto', rotuloOcupado: 'Criando…', ocupado: enviando, aoTocar: criarProjeto };
		}
		if (fase === 'hub') {
			const rotulo = pendente < 0 ? 'Concluir cadastro' : 'Continuar cadastro';
			return { rotulo, aoTocar: () => abrirSecao(pendente) };
		}
		if (fase === 'secao') {
			const ultima = salvas.every((salva, indice) => salva || indice === secaoAtiva);
			return {
				rotulo: ultima ? 'Concluir' : 'Continuar',
				rotuloOcupado: 'Salvando…',
				ocupado: enviando,
				aoTocar: continuarCadastro
			};
		}
		return { rotulo: 'Ver o projeto', aoTocar: verProjeto };
	});

	const esquerda = $derived.by(() => {
		if (fase === 'hub' || fase === 'done') return { rotulo: 'Criar novo projeto', aoTocar: criarOutro };
		return editandoEssenciais ? { rotulo: 'Cancelar edição', aoTocar: cancelarEdicao } : null;
	});
</script>

<FluxoCadastroMobile
	{open}
	chave={fase === 'secao' ? `secao-${secaoAtiva}` : fase}
	titulo={tituloDaFase}
	{progresso}
	{onVoltar}
	fechar={{ rotulo: criado ? 'Fechar' : 'Cancelar', aoTocar: pedirFechar }}
	onEsc={fase === 'secao' ? () => void sairDaSecao('resumo') : pedirFechar}
	{principal}
	{esquerda}
	direita={fase === 'hub' ? { rotulo: 'Ver o projeto', aoTocar: verProjeto } : null}
	{erro}
	inerte={perguntarDescarte || perguntarSaida}
>
	{#if fase === 'passo1'}
		<CampoDoCadastro erro={erroNome}>
			{#snippet children()}
				<input
					bind:this={nomeEl}
					bind:value={titulo}
					class="entrada grande"
					type="text"
					placeholder="Digite o nome do projeto…"
					aria-label="Nome do projeto"
					aria-invalid={erroNome !== null}
					autocomplete="off"
					enterkeyhint="next"
					onkeydown={aoTeclarNoNome}
				/>
			{/snippet}
		</CampoDoCadastro>
	{:else if fase === 'passo2'}
		<CampoDoCadastro>
			{#snippet children()}
				<textarea
					bind:this={descricaoEl}
					bind:value={descricao}
					class="texto-longo"
					rows="1"
					placeholder="Breve descrição do projeto"
					aria-label="Descrição do projeto (opcional)"
					enterkeyhint="next"
					oninput={crescer}
					onkeydown={aoTeclarNaDescricao}
				></textarea>
			{/snippet}
		</CampoDoCadastro>
	{:else if fase === 'passo3'}
		<PassoPrioridadeArea
			{prioridade}
			{areas}
			{areaId}
			comBusca={comBuscaNaArea}
			{erroArea}
			onPrioridade={(valor) => (prioridade = valor)}
			onArea={(id) => (areaId = id)}
		/>
	{:else if fase === 'hub' || fase === 'done'}
		<ResumoDoCadastroMobile
			modo={fase === 'done' ? 'concluido' : acabouDeCriar ? 'criado' : 'resumo'}
			titulo={nomeDoCriado}
			area={siglaDaArea}
			prioridade={rotuloDaPrioridade(prioridade)}
			{salvas}
			{ficha}
			onAbrirSecao={abrirSecao}
			onEditar={editarEssenciais}
		/>
	{:else if secaoAtiva === 0}
		<SecaoObjetivosMobile {objetivos} {cascata} />
	{:else if secaoAtiva === 1}
		<SecaoDetalhesMobile
			bind:orgao
			bind:tipoDeEntrega
			bind:projetoEspecial
			bind:processosSei
			bind:observacao
			bind:seiDigitado
			{tiposDeEntrega}
			{projetosEspeciais}
		/>
	{:else if secaoAtiva === 2}
		<SecaoLinksMobile bind:github bind:documentacao bind:produto bind:personalizados />
	{:else}
		<SecaoEtapasMobile
			{modelos}
			{modeloId}
			bind:inicio
			{etapasDoModelo}
			carregando={carregandoModelo}
			{importadas}
			{modeloImportado}
			onModelo={escolherModelo}
		/>
	{/if}
</FluxoCadastroMobile>

<ConfirmacaoMobile
	open={perguntarDescarte}
	titulo="Descartar o cadastro?"
	mensagem="As informações preenchidas serão perdidas e o projeto não será criado."
	rotuloConfirmar="Descartar cadastro"
	rotuloCancelar="Continuar editando"
	perigo
	onConfirmar={() => {
		perguntarDescarte = false;
		fecharEAvisar();
	}}
	onCancelar={() => (perguntarDescarte = false)}
/>

<ConfirmacaoMobile
	open={perguntarSaida}
	titulo={saida.titulo}
	mensagem={saida.mensagem}
	rotuloConfirmar={saida.descartar ? 'Sair sem salvar' : 'Sair mesmo assim'}
	rotuloCancelar="Continuar editando"
	perigo
	onConfirmar={sairMesmoAssim}
	onCancelar={() => (perguntarSaida = false)}
/>
