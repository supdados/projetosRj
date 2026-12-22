<script lang="ts">
	/**
	 * Admin › Usuários no celular (até 767px): a tela do desktop
	 * (`routes/(app)/admin/usuarios`) com a mesma API, busca e filtro de área, em
	 * lista agrupada pela inicial. A paginação vira rolagem infinita e o "+" da
	 * barra é o Novo Usuário; editar e excluir ficam na ficha.
	 *
	 * A lista (com busca, área e páginas já abertas) fica lembrada até recarregar:
	 * voltar da ficha reabre no mesmo ponto e revalida por trás.
	 *
	 * Exemplo: `{#if $telaMobile}<UsuariosMobile />{:else}…desktop…{/if}`
	 */
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import { goto } from '$app/navigation';
	import {
		fetchAdminUsers,
		fetchOrgaoOptionsForUser,
		peekAdminUsers,
		peekOrgaoOptionsForUser
	} from '$lib/api/adminUsers';
	import { auth } from '$lib/stores/auth';
	import { flash } from '$lib/stores/flash';
	import type { AdminUser, AdminUsersListResult } from '$lib/types/adminUsers';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import { ROTULO_TODAS_AS_AREAS } from '$lib/utils/orgaoEscopo';
	import {
		agruparPorLetra,
		juntarPaginas,
		lembrarLista,
		listaLembrada,
		opcoesDeArea,
		textoDaContagem
	} from '$lib/utils/usuariosMobile';
	import CampoBuscaMobile from '$lib/components/mobile/CampoBuscaMobile.svelte';
	import CartaoErroMobile from '$lib/components/mobile/CartaoErroMobile.svelte';
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import EsqueletoLinhas from '$lib/components/mobile/EsqueletoLinhas.svelte';
	import PilulaFiltro from '$lib/components/mobile/PilulaFiltro.svelte';
	import SubpaginaMobile from '$lib/components/mobile/SubpaginaMobile.svelte';
	import InicioFolhaArea from '$lib/components/inicio/InicioFolhaArea.svelte';
	import ConvitesOrfaosMobile from './ConvitesOrfaosMobile.svelte';
	import LinhaUsuario from './LinhaUsuario.svelte';
	import MaisUsuarios from './MaisUsuarios.svelte';

	type Estado = 'carregando' | 'pronto' | 'erro';

	/** Mesma espera da busca do desktop. */
	const ATRASO_DA_BUSCA_MS = 300;
	const FALHA_AO_CARREGAR = 'Falha ao carregar os usuários.';

	const lembrada = listaLembrada();
	let busca = $state(lembrada?.busca ?? '');
	let buscaAplicada = $state(lembrada?.busca ?? '');
	let areaId = $state<number | null>(lembrada?.areaId ?? null);

	let usuarios = $state.raw<AdminUser[]>(lembrada?.usuarios ?? []);
	let pagina = $state(lembrada?.pagina ?? 1);
	let totalDePaginas = $state(lembrada?.totalDePaginas ?? 1);
	let total = $state(lembrada?.total ?? 0);
	/** Total sem filtro, para o "6 de 68 usuários". */
	let totalGeral = $state<number | null>(
		lembrada?.totalGeral ?? peekAdminUsers()?.meta.total ?? null
	);
	let estado = $state<Estado>(lembrada ? 'pronto' : 'carregando');
	let erro = $state('');
	let atualizando = $state(false);
	let falhouMais = $state(false);
	let controle: AbortController | null = null;
	let espera: ReturnType<typeof setTimeout> | undefined;

	let areas = $state.raw(opcoesDeArea(peekOrgaoOptionsForUser() ?? []));
	let folhaDeArea = $state(false);

	const comFiltro = $derived(buscaAplicada !== '' || areaId !== null);
	const grupos = $derived(agruparPorLetra(usuarios));
	const temMais = $derived(pagina < totalDePaginas);
	const rotuloDaArea = $derived(
		areas.find((area) => area.value === areaId)?.sigla ?? ROTULO_TODAS_AS_AREAS
	);

	function consulta(numero: number) {
		return { page: numero, q: buscaAplicada, areaId: areaId ?? undefined };
	}

	/** Páginas 1 a N de uma vez, no lugar do que estava na tela. */
	function mostrar(paginas: AdminUsersListResult[]): void {
		const { meta } = paginas[paginas.length - 1];
		usuarios = juntarPaginas(paginas.map((resultado) => resultado.usuarios));
		pagina = meta.page;
		totalDePaginas = meta.total_pages;
		total = meta.total;
		if (!comFiltro) totalGeral = meta.total;
		estado = 'pronto';
	}

	function lembrar(): void {
		lembrarLista({ busca: buscaAplicada, areaId, usuarios, pagina, totalDePaginas, total, totalGeral });
	}

	/**
	 * Busca as `quantas` primeiras páginas. Todas, e não só a 1ª: quem foi editado
	 * ou excluído na ficha pode estar em qualquer uma das já abertas.
	 */
	async function carregar(quantas: number): Promise<void> {
		controle?.abort();
		const atual = new AbortController();
		controle = atual;
		atualizando = true;
		falhouMais = false;
		erro = '';
		try {
			const numeros = Array.from({ length: quantas }, (_, indice) => indice + 1);
			const paginas = await Promise.all(
				numeros.map((numero) => fetchAdminUsers(consulta(numero), atual.signal))
			);
			if (atual.signal.aborted) return;
			mostrar(paginas);
			lembrar();
		} catch (falha) {
			if (atual.signal.aborted || semSessao(falha)) return;
			erro = mensagemDoErro(falha, FALHA_AO_CARREGAR);
			// Com lista na tela fica a lista, e o erro vai no aviso (como no desktop).
			if (estado === 'pronto') flash.danger(erro);
			else estado = 'erro';
		} finally {
			if (controle === atual) atualizando = false;
		}
	}

	async function carregarMais(): Promise<void> {
		if (atualizando || estado !== 'pronto' || !temMais) return;
		const atual = new AbortController();
		controle = atual;
		atualizando = true;
		falhouMais = false;
		try {
			const resultado = await fetchAdminUsers(consulta(pagina + 1), atual.signal);
			if (atual.signal.aborted) return;
			usuarios = juntarPaginas([usuarios, resultado.usuarios]);
			pagina = resultado.meta.page;
			totalDePaginas = resultado.meta.total_pages;
			total = resultado.meta.total;
			lembrar();
		} catch (falha) {
			if (!atual.signal.aborted && !semSessao(falha)) falhouMais = true;
		} finally {
			if (controle === atual) atualizando = false;
		}
	}

	/** Filtro novo: o que houver no cache aparece já; senão, o esqueleto. */
	function filtrar(): void {
		const doCache = peekAdminUsers(consulta(1));
		if (doCache) mostrar([doCache]);
		else estado = 'carregando';
		if (window.scrollY > 0) window.scrollTo(0, 0);
		void carregar(1);
	}

	function aoDigitar(valor: string): void {
		clearTimeout(espera);
		espera = setTimeout(() => {
			if (valor.trim() === buscaAplicada) return;
			buscaAplicada = valor.trim();
			filtrar();
		}, ATRASO_DA_BUSCA_MS);
	}

	function escolherArea(novaArea: number | null): void {
		folhaDeArea = false;
		if (novaArea === areaId) return;
		areaId = novaArea;
		filtrar();
	}

	function limpar(): void {
		clearTimeout(espera);
		busca = '';
		buscaAplicada = '';
		areaId = null;
		filtrar();
	}

	/** `interno`: a ficha sabe que pode voltar pelo histórico, na mesma rolagem. */
	function abrir(caminho: string): void {
		void goto(caminho, { state: { interno: true } as App.PageState });
	}

	/** Toque comum abre pela SPA; abrir em outra aba segue sendo do navegador. */
	function aoTocarNaLinha(evento: MouseEvent, caminho: string): void {
		if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.button !== 0) return;
		evento.preventDefault();
		abrir(caminho);
	}

	onMount(() => {
		if (!lembrada) {
			const doCache = peekAdminUsers(consulta(1));
			if (doCache) mostrar([doCache]);
		}
		void carregar(pagina);
		fetchOrgaoOptionsForUser()
			.then((opcoes) => (areas = opcoesDeArea(opcoes)))
			.catch(() => {
				// Sem as áreas a folha só oferece "Todas as áreas"; a lista segue.
			});
		return () => {
			controle?.abort();
			clearTimeout(espera);
		};
	});
</script>

<SubpaginaMobile
	titulo="Gerenciar Usuários"
	voltar={{ rotulo: 'Voltar para Administração', href: `${base}/administracao` }}
	criar={{ rotulo: 'Novo Usuário', aoTocar: () => abrir(`${base}/admin/usuarios/novo`) }}
	carregando={estado === 'carregando'}
>
	<div>
		<CampoBuscaMobile
			bind:valor={busca}
			semMargem
			placeholder="Buscar por nome ou login…"
			rotulo="Buscar usuários por nome ou login"
			onDigitar={aoDigitar}
		/>
		<div class="filtros">
			<PilulaFiltro
				rotulo={rotuloDaArea}
				ativa={areaId !== null}
				rotuloAcessivel={`Filtrar por área: ${rotuloDaArea}`}
				onAbrir={() => (folhaDeArea = true)}
			/>
		</div>

		<ConvitesOrfaosMobile />

		{#if estado === 'carregando'}
			<div class="bloco"><EsqueletoLinhas linhas={8} comDetalhe anuncio="Carregando usuários…" /></div>
		{:else if estado === 'erro'}
			<div class="bloco">
				<CartaoErroMobile
					mensagem={erro}
					onTentar={() => {
						estado = 'carregando';
						void carregar(1);
					}}
				/>
			</div>
		{:else if usuarios.length === 0}
			<div class="bloco">
				{#if comFiltro}
					<CartaoVazio
						leve
						icone="busca"
						texto="Nenhum usuário encontrado para os filtros aplicados."
						acao={{ rotulo: 'Limpar filtros', aoTocar: limpar }}
					/>
				{:else}
					<CartaoVazio icone="documento" texto="Nenhum usuário cadastrado" />
				{/if}
			</div>
		{:else}
			<p class="contagem">
				<span role="status">{textoDaContagem(total, totalGeral, comFiltro)}</span>
				{#if comFiltro}
					<span aria-hidden="true">·</span>
					<button type="button" class="limpar" onclick={limpar}>Limpar</button>
				{/if}
			</p>
			{#each grupos as grupo (grupo.letra)}
				<section class="grupo" aria-labelledby={`usuarios-letra-${grupo.letra}`}>
					<h2 id={`usuarios-letra-${grupo.letra}`}>{grupo.letra}</h2>
					<div class="cartao">
						{#each grupo.usuarios as usuario (usuario.id)}
							{@const caminho = `${base}/admin/usuarios/${usuario.id}`}
							<LinhaUsuario
								{usuario}
								href={caminho}
								ehVoce={usuario.id === $auth.user?.id}
								onAbrir={(evento) => aoTocarNaLinha(evento, caminho)}
							/>
						{/each}
					</div>
				</section>
			{/each}
			{#if temMais}
				<MaisUsuarios
					versao={[usuarios, atualizando]}
					falhou={falhouMais}
					onPedir={() => void carregarMais()}
				/>
			{/if}
		{/if}
	</div>
</SubpaginaMobile>

<InicioFolhaArea
	open={folhaDeArea}
	opcoes={areas}
	valor={areaId}
	comBusca
	onEscolher={(opcao) => escolherArea(opcao?.value ?? null)}
	onFechar={() => (folhaDeArea = false)}
/>

<style>
	.filtros {
		display: flex;
		margin-top: 8px;
	}
	.bloco {
		margin-top: 16px;
	}
	.contagem {
		display: flex;
		align-items: center;
		gap: 4px;
		margin: 14px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	/* Alvo de 44 sem afastar a linha: a sobra entra por margem negativa. */
	.limpar {
		min-height: 44px;
		margin: -12px 0;
		padding: 0 8px 0 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
	}
	.limpar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 8px;
	}
	.grupo {
		margin-top: 16px;
	}
	.grupo + .grupo {
		margin-top: 24px;
	}
	h2 {
		margin: 0 0 8px;
		font-size: 20px;
		line-height: 24px;
		font-weight: 700;
	}
</style>
