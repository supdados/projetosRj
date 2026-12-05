<script lang="ts">
	/**
	 * Convite pendente de coleção no celular (desenho 11-B): cartão branco com
	 * o ícone da coleção em primary, o nome, "Fulano convidou você para editar"
	 * e o par Recusar | Aceitar de largura igual.
	 *
	 * Roda o MESMO fluxo do desktop (`utils/conviteColecao.ts`: a recusa pede
	 * confirmação; 404 = o convite sumiu), tira o convite do sino e devolve o
	 * desfecho a quem chamou — que decide o resto (recarregar a lista, abrir a
	 * coleção, voltar). Os dois botões travam juntos (aceitar e recusar ao mesmo
	 * tempo daria 404 no segundo).
	 *
	 * Exemplo:
	 *   <ConviteColecaoCartao {convite} onRespondido={(d) => aoResponder(convite, d)} />
	 */
	import ColecaoIconeSvg from '$lib/components/ColecaoIconeSvg.svelte';
	import { avisoMobile } from '$lib/stores/avisoMobile';
	import { flash } from '$lib/stores/flash';
	import { notificationSummary } from '$lib/stores/notificationSummary';
	import {
		aceitarConviteColecao,
		avisoDoDesfecho,
		recusarConviteColecao,
		type DesfechoConvite
	} from '$lib/utils/conviteColecao';
	import { fraseDoConvite } from '$lib/utils/colecoesMobile';
	import type { ConviteColecao } from '$lib/types/collections';

	interface Props {
		convite: ConviteColecao;
		onRespondido: (desfecho: DesfechoConvite) => void;
	}

	let { convite, onRespondido }: Props = $props();

	let ocupado = $state<'aceitar' | 'recusar' | null>(null);

	/** Sucesso vira o aviso escuro do app; o resto (sumiu, falhou) o flash. */
	function avisar(desfecho: DesfechoConvite): void {
		const aviso = avisoDoDesfecho(desfecho, convite.nome);
		if (!aviso) return;
		if (aviso.categoria === 'success') avisoMobile.mostrar({ texto: aviso.texto });
		else flash.show(aviso.texto, aviso.categoria);
	}

	async function responder(acao: 'aceitar' | 'recusar'): Promise<void> {
		if (ocupado) return;
		if (acao === 'aceitar') ocupado = 'aceitar';
		const desfecho =
			acao === 'aceitar'
				? await aceitarConviteColecao(convite)
				: await recusarConviteColecao(convite, undefined, {
						aoConfirmar: () => (ocupado = 'recusar')
					});
		ocupado = null;
		avisar(desfecho);
		if (desfecho.tipo !== 'cancelado' && desfecho.tipo !== 'erro') {
			notificationSummary.removerConvite(convite.id);
			notificationSummary.atualizar();
		}
		onRespondido(desfecho);
	}
</script>

<div class="convite">
	<div class="topo">
		<ColecaoIconeSvg icone={convite.icone} size={24} class="icone" />
		<div class="textos">
			<p class="nome">{convite.nome}</p>
			<p class="frase">{fraseDoConvite(convite)}</p>
		</div>
	</div>
	<div class="botoes">
		<button
			type="button"
			class="secundario"
			disabled={ocupado !== null}
			aria-label={`Recusar o convite para ${convite.nome}`}
			onclick={() => void responder('recusar')}
		>
			{ocupado === 'recusar' ? 'Recusando…' : 'Recusar'}
		</button>
		<button
			type="button"
			class="primario"
			disabled={ocupado !== null}
			aria-label={`Aceitar o convite para ${convite.nome}`}
			onclick={() => void responder('aceitar')}
		>
			{ocupado === 'aceitar' ? 'Aceitando…' : 'Aceitar'}
		</button>
	</div>
</div>

<style>
	.convite {
		padding: 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	.topo {
		display: flex;
		align-items: flex-start;
		gap: 12px;
	}
	.topo :global(.icone) {
		flex: none;
		color: var(--ds-color-primary-600);
	}
	.textos {
		flex: 1;
		min-width: 0;
	}
	.nome {
		margin: 0;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.frase {
		margin: 2px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.botoes {
		display: flex;
		gap: 10px;
		margin-top: 14px;
	}
	.botoes button {
		flex: 1;
		height: 44px;
		border-radius: 22px;
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
	}
	.botoes button:disabled {
		opacity: 0.6;
	}
	.secundario {
		border: 1px solid var(--ds-color-neutral-200);
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
	}
	.secundario:active {
		background: var(--ds-color-neutral-100);
	}
	.primario {
		border: 0;
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
	}
	.primario:active {
		background: var(--ds-color-primary-700);
	}
	.botoes button:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
</style>
