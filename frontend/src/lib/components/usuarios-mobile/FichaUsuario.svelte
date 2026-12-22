<script lang="ts">
	/**
	 * Miolo da ficha do usuário no celular, igual na criação e na edição: uma linha
	 * por campo nas seções do `UserForm` do desktop. Cada toque abre a folha do
	 * campo, que só muda o `rascunho`; quem grava é o rodapé da página.
	 *
	 * O que a pessoa não pode fazer não aparece: o interruptor Administrador é só de
	 * quem pode concedê-lo (os demais veem "Sim" quando a conta é de administrador).
	 *
	 * Exemplo:
	 *   <FichaUsuario bind:rascunho usuario={null} {opcoes} {erro} salvando={false} alternaAdmin />
	 */
	import InterruptorMobile from '$lib/components/mobile/InterruptorMobile.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import type { AdminOrgaoOption, AdminUser } from '$lib/types/adminUsers';
	import type { ValoresDoUsuario } from '$lib/utils/formularioUsuario';
	import {
		cpfDepoisDeEditar,
		cpfParaEditar,
		erroDaSenha,
		textoDoCpf
	} from '$lib/utils/usuariosMobile';
	import { camposDaFicha, type NomeDoCampo } from './campos';
	import FolhaCampoTexto from './FolhaCampoTexto.svelte';
	import LinhaCampo from './LinhaCampo.svelte';
	import LinhaPerigo from './LinhaPerigo.svelte';
	import SecaoVinculos from './SecaoVinculos.svelte';

	interface Props {
		rascunho: ValoresDoUsuario;
		/** `null` na criação. */
		usuario: AdminUser | null;
		opcoes: AdminOrgaoOption[];
		/** Recusa do servidor, na faixa do topo. */
		erro: string;
		salvando: boolean;
		alternaAdmin: boolean;
		onRetirarCpf?: () => void;
		/** Ausente = não pode excluir, e a linha não aparece. */
		onExcluir?: () => void;
	}

	let {
		rascunho = $bindable(),
		usuario,
		opcoes,
		erro,
		salvando,
		alternaAdmin,
		onRetirarCpf,
		onExcluir
	}: Props = $props();

	/** Pontos fixos: não revelam o tamanho da senha digitada. */
	const SENHA_PREENCHIDA = '••••••••';

	let folhaAberta = $state(false);
	// Fica com o último campo enquanto a folha sai da tela.
	let nomeDoCampo = $state<NomeDoCampo>('name');

	const criando = $derived(usuario === null);
	const campos = $derived(camposDaFicha(criando));
	const cpfGravado = $derived(usuario?.cpf_govbr ?? '');
	const cpfTravado = $derived(usuario?.govbr_link_locked ?? false);
	const mostraAdmin = $derived(alternaAdmin || rascunho.is_admin);

	// O erro fica no topo da ficha; quem salvou estava no fim dela.
	$effect(() => {
		if (erro) window.scrollTo({ top: 0 });
	});

	function editar(nome: NomeDoCampo): void {
		nomeDoCampo = nome;
		folhaAberta = true;
	}

	function valorParaEditar(nome: NomeDoCampo): string {
		return nome === 'cpf_govbr' ? cpfParaEditar(cpfGravado, rascunho.cpf_govbr) : rascunho[nome];
	}

	function aplicar(valor: string): void {
		rascunho[nomeDoCampo] =
			nomeDoCampo === 'cpf_govbr' ? cpfDepoisDeEditar(cpfGravado, valor) : valor;
	}
</script>

<div class="ficha" inert={salvando}>
	{#if erro}<p class="erro" role="alert">{erro}</p>{/if}

	<section aria-labelledby="ficha-identificacao">
		<h2 id="ficha-identificacao">Identificação</h2>
		<div class="cartao">
			<LinhaCampo
				rotulo={campos.name.rotulo}
				valor={rascunho.name}
				obrigatorio
				onEditar={() => editar('name')}
			/>
			<LinhaCampo
				rotulo={campos.username.rotulo}
				valor={rascunho.username}
				obrigatorio={criando}
				travado={!criando}
				onEditar={() => editar('username')}
			/>
			<LinhaCampo
				rotulo={campos.orgao.rotulo}
				valor={rascunho.orgao}
				onEditar={() => editar('orgao')}
			/>
			<LinhaCampo
				rotulo={campos.cpf_govbr.rotulo}
				valor={textoDoCpf(cpfGravado, rascunho.cpf_govbr, cpfTravado)}
				travado={cpfTravado}
				onEditar={() => editar('cpf_govbr')}
			/>
			{#if cpfGravado && onRetirarCpf}
				<LinhaPerigo rotulo="Retirar CPF" onAcionar={onRetirarCpf} />
			{/if}
		</div>
	</section>

	<section aria-labelledby="ficha-credenciais">
		<h2 id="ficha-credenciais">Credenciais</h2>
		<div class="cartao">
			<LinhaCampo
				rotulo={campos.password.rotulo}
				valor={rascunho.password ? SENHA_PREENCHIDA : ''}
				obrigatorio={criando}
				onEditar={() => editar('password')}
			/>
		</div>
	</section>

	{#if mostraAdmin}
		<section aria-labelledby="ficha-permissoes">
			<h2 id="ficha-permissoes">Vínculo e Permissões</h2>
			<div class="cartao administrador">
				{#if alternaAdmin}
					<InterruptorMobile
						rotulo="Administrador"
						ligado={rascunho.is_admin}
						onAlternar={() => (rascunho.is_admin = !rascunho.is_admin)}
					/>
				{:else}
					<LinhaLista rotulo="Administrador" valor="Sim" />
				{/if}
			</div>
		</section>
	{/if}

	<SecaoVinculos
		{opcoes}
		vinculos={rascunho.orgaos}
		onMudar={(vinculos) => (rascunho.orgaos = vinculos)}
	/>

	{#if onExcluir}
		<div class="cartao"><LinhaPerigo rotulo="Excluir usuário" onAcionar={onExcluir} /></div>
	{/if}
</div>

<FolhaCampoTexto
	open={folhaAberta}
	campo={campos[nomeDoCampo]}
	valor={valorParaEditar(nomeDoCampo)}
	validar={nomeDoCampo === 'password' ? erroDaSenha : undefined}
	onConfirmar={aplicar}
	onFechar={() => (folhaAberta = false)}
/>

<style>
	.ficha {
		display: flex;
		flex-direction: column;
		gap: 24px;
	}
	h2 {
		margin: 0 16px 8px;
		font-size: 13px;
		line-height: 18px;
		font-weight: 400;
		text-transform: uppercase;
		color: var(--ds-color-neutral-600);
	}
	.erro {
		margin: 0;
		padding: 12px 16px;
		border-radius: 12px;
		background: var(--ds-color-danger-50);
		color: var(--ds-color-danger-700);
		font-size: 15px;
		line-height: 20px;
	}
	/* O interruptor recua 20 (margem das folhas); no cartão o recuo é 16. */
	.administrador :global(.interruptor) {
		padding-left: 16px;
		padding-right: 16px;
	}
</style>
