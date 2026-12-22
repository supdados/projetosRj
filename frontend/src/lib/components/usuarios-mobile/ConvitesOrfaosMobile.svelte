<script lang="ts">
	/**
	 * Convites órfãos (o `GrantsOrfaosPanel` do desktop) no celular: um cartão por
	 * convite, com as colunas da tabela em pares rótulo/valor. Sem convites não
	 * ocupa nada; se o relatório falha, avisa sem travar a lista.
	 *
	 * Exemplo: `<ConvitesOrfaosMobile />`
	 */
	import { onMount } from 'svelte';
	import { fetchGrantsOrfaos } from '$lib/api/adminReports';
	import type { GrantOrfao, GrantOrfaoMotivo } from '$lib/types/adminReports';
	import { formatIsoDateBR } from '$lib/utils/dateFormat';
	import { semSessao } from '$lib/utils/erroMobile';
	import CartaoErroMobile from '$lib/components/mobile/CartaoErroMobile.svelte';
	import EtiquetaMobile from './EtiquetaMobile.svelte';

	/** Mesmos rótulos do painel do desktop. */
	const ROTULO_DO_MOTIVO: Record<GrantOrfaoMotivo, string> = {
		concedente_removido: 'Concedente removido',
		concedente_sem_gestao: 'Concedente sem gestão'
	};

	let convites = $state.raw<GrantOrfao[]>([]);
	let falhou = $state(false);
	let controle: AbortController | null = null;

	async function carregar(): Promise<void> {
		controle?.abort();
		const atual = new AbortController();
		controle = atual;
		falhou = false;
		try {
			const lista = await fetchGrantsOrfaos(atual.signal);
			if (!atual.signal.aborted) convites = lista;
		} catch (erro) {
			if (!atual.signal.aborted && !semSessao(erro)) falhou = true;
		}
	}

	onMount(() => {
		void carregar();
		return () => controle?.abort();
	});
</script>

{#if falhou}
	<div class="bloco">
		<CartaoErroMobile
			mensagem="Não foi possível carregar os convites órfãos"
			onTentar={() => void carregar()}
		/>
	</div>
{:else if convites.length > 0}
	<section class="bloco" aria-labelledby="convites-orfaos-titulo">
		<h2 id="convites-orfaos-titulo">Convites órfãos ({convites.length})</h2>
		<div class="cartoes">
			{#each convites as convite (convite.member_id)}
				<div class="cartao convite">
					<h3>{convite.project_titulo}</h3>
					<dl>
						<dt>Convidado</dt>
						<dd>{convite.user_name}</dd>
						<dt>Concedente</dt>
						<dd>{convite.granted_by_name ?? 'Removido'}</dd>
						<dt>Motivo</dt>
						<dd><EtiquetaMobile texto={ROTULO_DO_MOTIVO[convite.motivo]} /></dd>
						<dt>Criado em</dt>
						<dd>{formatIsoDateBR(convite.created_at, '—')}</dd>
						<dt>Expira em</dt>
						<dd>{formatIsoDateBR(convite.expires_at, '—')}</dd>
					</dl>
				</div>
			{/each}
		</div>
	</section>
{/if}

<style>
	.bloco {
		margin-top: 24px;
	}
	h2 {
		margin: 0 0 12px;
		font-size: 20px;
		line-height: 24px;
		font-weight: 700;
	}
	.cartoes {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.convite {
		padding: 12px 16px 14px;
	}
	h3 {
		margin: 0;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	dl {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		gap: 4px 12px;
		margin: 8px 0 0;
		font-size: 15px;
		line-height: 20px;
	}
	dt {
		color: var(--ds-color-neutral-600);
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
</style>
