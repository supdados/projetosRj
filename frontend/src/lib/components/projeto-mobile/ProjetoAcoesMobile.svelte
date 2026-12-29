<script lang="ts">
	/**
	 * Tudo o que sai do "⋯" do detalhe do projeto no celular: a folha de ações
	 * (`ProjetoAcoesFolha`), o "Editar projeto" (`EditarProjetoFolha`, gravado
	 * pelo `/inline` só com o que mudou: tudo certo, fecha com o aviso "Projeto
	 * atualizado"; campo recusado, a folha segue aberta nele), as folhas Compartilhar e Projetos relacionados, as
	 * confirmações de Reabrir e Excluir, o pedido de "Importar modelo" (a folha é
	 * da tela, que também a abre pelo vazio de Etapas) e as chamadas de Concluir,
	 * Reabrir e Excluir, com as MESMAS APIs, regras e textos do desktop.
	 *
	 * Nunca uma folha sobre outra: escolher uma ação fecha a folha de ações e a
	 * próxima (folha ou confirmação) só abre quando ela sumiu (`aoSumir`).
	 * Concluir não pergunta nada (como no desktop): a linha vira "Concluindo..."
	 * e a folha fecha com o resultado, com confete junto do aviso (sem som); a
	 * recusa do backend vem na mensagem dele.
	 * Excluir leva de volta à lista de Projetos. `abrirRelacionados` abre a mesma
	 * folha de Projetos relacionados pela linha do Resumo.
	 *
	 * Exemplo:
	 *   <ProjetoAcoesMobile aberta={acoes} {projetoId} {dados} onFechar={() => (acoes = false)}
	 *     {onRecarregar} {gravarObservacao} onImportarModelo={abrirImportar} />
	 */
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import ConfirmacaoMobile from '$lib/components/mobile/ConfirmacaoMobile.svelte';
	import ProjetoAcoesFolha from './ProjetoAcoesFolha.svelte';
	import EditarProjetoFolha from './EditarProjetoFolha.svelte';
	import CompartilharProjetoFolha from './CompartilharProjetoFolha.svelte';
	import RelacionadosFolha from './RelacionadosFolha.svelte';
	import { concludeProject, updateProjectInline, updateProjectInlineParcial } from '$lib/api/projectDetail';
	import { deleteProject } from '$lib/api/projects';
	import { soltarConfeteDoProjeto } from '$lib/celebration/projetoConcluido';
	import { OBSERVACAO_POR_SALVAR } from '$lib/observacao/documento';
	import { avisoMobile } from '$lib/stores/avisoMobile';
	import { flash } from '$lib/stores/flash';
	import { invalidateAssigneeCandidates } from '$lib/utils/assigneeCandidates';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import { AVISO_PROJETO_ATUALIZADO, FALHA_AO_ATUALIZAR_PROJETO } from '$lib/utils/edicaoProjetoMobile';
	import {
		acoesDoProjeto,
		concluirLiberado,
		confirmacaoDeExcluirProjeto,
		confirmacaoDeReabrirProjeto,
		hrefDoHistorico,
		tomDaRecusaDeConcluir,
		type AcaoDoProjeto
	} from '$lib/utils/acoesProjetoMobile';
	import type {
		ProjectDetailData,
		ProjectInlineParcialResult,
		ProjectInlinePayload
	} from '$lib/types/projectDetail';

	interface Props {
		/** A folha do "⋯" está aberta. */
		aberta: boolean;
		projetoId: number;
		dados: ProjectDetailData;
		onFechar: () => void;
		/** Re-busca o detalhe (status, relacionados) depois de uma mudança. */
		onRecarregar: () => Promise<void>;
		/** Manda o que falta gravar da Observação; `false` se não deu. */
		gravarObservacao: () => Promise<boolean>;
		/** Abre a folha "Importar modelo", depois que a de ações sumiu. */
		onImportarModelo: () => void;
	}

	let { aberta, projetoId, dados, onFechar, onRecarregar, gravarObservacao, onImportarModelo }: Props = $props();

	/** O que abre depois que a folha de ações sumir. */
	type Seguinte = 'editar' | 'importar' | 'compartilhar' | 'relacionados' | 'reabrir' | 'excluir';

	let proxima: Seguinte | null = null;
	let folha = $state<'editar' | 'compartilhar' | 'relacionados' | null>(null);
	let pergunta = $state<'reabrir' | 'excluir' | null>(null);
	let concluindo = $state(false);
	let excluindo = $state(false);
	let salvando = $state(false);
	let erroDaEdicao = $state<string | null>(null);

	const titulo = $derived(dados.project.titulo);
	const acoes = $derived(acoesDoProjeto(dados));
	const confirmacao = $derived(
		pergunta === 'excluir' ? confirmacaoDeExcluirProjeto(titulo) : confirmacaoDeReabrirProjeto(titulo)
	);

	export function abrirRelacionados(): void {
		folha = 'relacionados';
	}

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
		if (seguinte === 'importar') {
			onImportarModelo();
			return;
		}
		if (seguinte === 'editar') erroDaEdicao = null;
		if (seguinte === 'editar' || seguinte === 'compartilhar' || seguinte === 'relacionados') folha = seguinte;
		else if (seguinte) pergunta = seguinte;
	}

	/**
	 * Um pedido só, com o que mudou. Com campo recusado, devolve a resposta (a
	 * folha segue aberta); a recusa do pedido inteiro fica no topo da folha.
	 */
	async function salvarEdicao(corpo: ProjectInlinePayload): Promise<ProjectInlineParcialResult | null> {
		if (salvando) return null;
		salvando = true;
		erroDaEdicao = null;
		try {
			const resposta = await updateProjectInlineParcial(projetoId, corpo);
			if (resposta.recusados.length > 0) {
				// A tela de trás já mostra o que entrou, sem segurar a correção.
				void onRecarregar();
				return resposta;
			}
			folha = null;
			avisoMobile.mostrar({ texto: AVISO_PROJETO_ATUALIZADO });
			await onRecarregar();
		} catch (falha) {
			if (!semSessao(falha)) erroDaEdicao = mensagemDoErro(falha, FALHA_AO_ATUALIZAR_PROJETO);
		} finally {
			salvando = false;
		}
		return null;
	}

	function cancelarEdicao(): void {
		if (!salvando) folha = null;
	}

	async function concluir(): Promise<void> {
		if (concluindo) return;
		concluindo = true;
		try {
			// Projeto finalizado recusa a gravação: o que a pessoa acabou de escrever vai antes.
			if (!(await gravarObservacao())) {
				onFechar();
				flash.warning(OBSERVACAO_POR_SALVAR);
				return;
			}
			await concludeProject(projetoId);
			onFechar();
			// O texto da celebração do desktop vira o aviso do rodapé; do resto, só o confete.
			avisoMobile.mostrar({ texto: 'Objetivo concluído' });
			soltarConfeteDoProjeto();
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
		const nome = titulo;
		try {
			await deleteProject(projetoId);
			pergunta = null;
			await goto(`${base}/projetos`);
			avisoMobile.mostrar({ texto: nome, fim: 'excluído' });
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

{#if acoes.includes('editar')}
	<EditarProjetoFolha
		open={folha === 'editar'}
		projeto={dados.project}
		opcoes={dados.options}
		enviando={salvando}
		erro={erroDaEdicao}
		onCancelar={cancelarEdicao}
		onSalvar={salvarEdicao}
	/>
{/if}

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
