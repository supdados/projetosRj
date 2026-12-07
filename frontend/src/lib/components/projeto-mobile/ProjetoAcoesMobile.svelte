<script lang="ts">
	/**
	 * Tudo o que sai do "⋯" do detalhe do projeto no celular: a folha de ações
	 * (`ProjetoAcoesFolha`), as folhas Compartilhar e Projetos relacionados, as
	 * confirmações de Reabrir e Excluir e as chamadas de Concluir, Reabrir e
	 * Excluir, com as MESMAS APIs, regras e textos do desktop.
	 *
	 * Nunca uma folha sobre outra: escolher uma ação fecha a folha de ações e a
	 * próxima (folha ou confirmação) só abre quando ela sumiu (`aoSumir`).
	 * Concluir não pergunta nada (como no desktop): a linha vira "Concluindo..."
	 * e a folha fecha com o resultado; a recusa do backend vem na mensagem dele.
	 * Excluir leva de volta à lista de Projetos.
	 *
	 * Exemplo:
	 *   <ProjetoAcoesMobile aberta={acoes} {projetoId} {dados} onFechar={() => (acoes = false)} {onRecarregar} />
	 */
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import ConfirmacaoMobile from '$lib/components/mobile/ConfirmacaoMobile.svelte';
	import ProjetoAcoesFolha from './ProjetoAcoesFolha.svelte';
	import CompartilharProjetoFolha from './CompartilharProjetoFolha.svelte';
	import RelacionadosFolha from './RelacionadosFolha.svelte';
	import { concludeProject, updateProjectInline } from '$lib/api/projectDetail';
	import { deleteProject } from '$lib/api/projects';
	import { avisoMobile } from '$lib/stores/avisoMobile';
	import { flash } from '$lib/stores/flash';
	import { invalidateAssigneeCandidates } from '$lib/utils/assigneeCandidates';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import {
		acoesDoProjeto,
		concluirLiberado,
		confirmacaoDeExcluirProjeto,
		confirmacaoDeReabrirProjeto,
		hrefDoHistorico,
		tomDaRecusaDeConcluir,
		type AcaoDoProjeto
	} from '$lib/utils/acoesProjetoMobile';
	import type { ProjectDetailData } from '$lib/types/projectDetail';

	interface Props {
		/** A folha do "⋯" está aberta. */
		aberta: boolean;
		projetoId: number;
		dados: ProjectDetailData;
		onFechar: () => void;
		/** Re-busca o detalhe (status, relacionados) depois de uma mudança. */
		onRecarregar: () => Promise<void>;
	}

	let { aberta, projetoId, dados, onFechar, onRecarregar }: Props = $props();

	/** O que abre depois que a folha de ações sumir. */
	type Seguinte = 'compartilhar' | 'relacionados' | 'reabrir' | 'excluir';

	let proxima: Seguinte | null = null;
	let folha = $state<'compartilhar' | 'relacionados' | null>(null);
	let pergunta = $state<'reabrir' | 'excluir' | null>(null);
	let concluindo = $state(false);
	let excluindo = $state(false);

	const titulo = $derived(dados.project.titulo);
	const acoes = $derived(acoesDoProjeto(dados));
	const confirmacao = $derived(
		pergunta === 'excluir' ? confirmacaoDeExcluirProjeto(titulo) : confirmacaoDeReabrirProjeto(titulo)
	);

	function escolher(acao: AcaoDoProjeto): void {
		if (acao === 'concluir') {
			void concluir();
			return;
		}
		if (acao === 'historico') return;
		proxima = acao;
		onFechar();
	}

	function abrirProxima(): void {
		const seguinte = proxima;
		proxima = null;
		if (seguinte === 'compartilhar' || seguinte === 'relacionados') folha = seguinte;
		else if (seguinte) pergunta = seguinte;
	}

	async function concluir(): Promise<void> {
		if (concluindo) return;
		concluindo = true;
		try {
			await concludeProject(projetoId);
			onFechar();
			// O desktop celebra com "Objetivo concluído"; aqui vira o aviso do rodapé.
			avisoMobile.mostrar({ texto: 'Objetivo concluído' });
			await onRecarregar();
		} catch (falha) {
			onFechar();
			if (!semSessao(falha)) {
				flash.show(mensagemDoErro(falha, 'Não foi possível concluir o projeto.'), tomDaRecusaDeConcluir(falha));
			}
		} finally {
			concluindo = false;
		}
	}

	async function reabrir(): Promise<void> {
		pergunta = null;
		try {
			await updateProjectInline(projetoId, { status: 'Vigente' });
			avisoMobile.mostrar({ texto: 'Projeto reaberto: status Vigente.' });
			await onRecarregar();
		} catch (falha) {
			if (!semSessao(falha)) flash.danger(mensagemDoErro(falha, 'Não foi possível reabrir o projeto.'));
		}
	}

	/** A pergunta fica aberta com "Excluindo…" até o backend responder (como no desktop). */
	async function excluir(): Promise<void> {
		if (excluindo) return;
		excluindo = true;
		try {
			await deleteProject(projetoId);
			pergunta = null;
			await goto(`${base}/projetos`);
			avisoMobile.mostrar({ texto: 'Projeto excluído' });
		} catch (falha) {
			pergunta = null;
			if (!semSessao(falha)) flash.danger(mensagemDoErro(falha, 'Não foi possível concluir a ação.'));
		} finally {
			excluindo = false;
		}
	}

	function confirmar(): void {
		if (pergunta === 'excluir') void excluir();
		else void reabrir();
	}

	function cancelar(): void {
		if (!excluindo) pergunta = null;
	}

	function fecharCompartilhar(): void {
		folha = null;
		// Novos convidados entram na lista de responsáveis (mesmo cuidado do desktop).
		invalidateAssigneeCandidates();
	}
</script>

<ProjetoAcoesFolha
	open={aberta}
	{titulo}
	{acoes}
	hrefHistorico={hrefDoHistorico(base, projetoId)}
	concluirLiberado={concluirLiberado(dados)}
	{concluindo}
	onEscolher={escolher}
	{onFechar}
	aoSumir={abrirProxima}
/>

{#if acoes.includes('compartilhar')}
	<CompartilharProjetoFolha open={folha === 'compartilhar'} {projetoId} onFechar={fecharCompartilhar} />
{/if}

<RelacionadosFolha
	open={folha === 'relacionados'}
	{projetoId}
	relacionados={dados.relacionados ?? []}
	podeEditar={dados.permissions.can_edit}
	onMudou={onRecarregar}
	onFechar={() => (folha = null)}
/>

<ConfirmacaoMobile
	open={pergunta !== null}
	titulo={confirmacao.titulo}
	mensagem={confirmacao.mensagem}
	rotuloConfirmar={excluindo ? 'Excluindo…' : confirmacao.rotuloConfirmar}
	rotuloCancelar={confirmacao.rotuloCancelar}
	perigo={pergunta === 'excluir'}
	onConfirmar={confirmar}
	onCancelar={cancelar}
/>
