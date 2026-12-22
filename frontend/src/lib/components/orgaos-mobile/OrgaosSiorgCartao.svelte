<script lang="ts">
	/**
	 * Cartão "Última sincronização com o SIORG" da tela Órgãos no celular: o valor
	 * do status, "Atualizar estrutura" e, logo abaixo, o erro da sincronização
	 * (409, 502, 503 ou rede). O status que não respondeu não impede atualizar: o
	 * POST diz o erro de verdade, como no desktop.
	 */
	import type { SiorgStatusData } from '$lib/types/adminOrgaos';
	import { contagensDaSync } from '$lib/utils/orgaosAdmin';
	import { valorDaUltimaSync } from '$lib/utils/orgaosAdminMobile';
	import CartaoErroMobile from '$lib/components/mobile/CartaoErroMobile.svelte';
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';

	interface Props {
		/** `null` antes da 1ª resposta e quando o status falhou. */
		siorg: SiorgStatusData | null;
		statusIndisponivel: boolean;
		sincronizando: boolean;
		erroDaSync: string;
		onConsultarStatus: () => void;
		onSincronizar: () => void;
	}

	let {
		siorg,
		statusIndisponivel,
		sincronizando,
		erroDaSync,
		onConsultarStatus,
		onSincronizar
	}: Props = $props();

	const semIntegracao = $derived(siorg?.configurado === false);
	const ultima = $derived(siorg?.configurado ? siorg.ultima_sincronizacao : null);

	const valor = $derived.by((): string => {
		if (statusIndisponivel) return 'Status da integração indisponível';
		if (!siorg) return 'Consultando status…';
		if (semIntegracao) return 'Integração SIORG não configurada';
		return ultima ? valorDaUltimaSync(ultima) : 'Nenhuma sincronização registrada ainda.';
	});
</script>

<div class="bloco">
	<div class="cartao">
		<div class="status" aria-live="polite">
			<span class="rotulo">Última sincronização com o SIORG</span>
			<span class="valor">{valor}</span>
			{#if ultima}
				<span class="contagens">{contagensDaSync(ultima)}</span>
				{#if ultima.erro}<span class="erro">{ultima.erro}</span>{/if}
			{/if}
		</div>
		{#if statusIndisponivel}
			<LinhaAcaoMobile rotulo="Tentar novamente" mais={false} fioAcima onAcionar={onConsultarStatus} />
		{/if}
		{#if sincronizando}
			<p class="ocupada" role="status"><span class="giro" aria-hidden="true"></span>Sincronizando…</p>
		{:else}
			<LinhaAcaoMobile
				rotulo="Atualizar estrutura"
				mais={false}
				fioAcima
				desativada={semIntegracao}
				onAcionar={onSincronizar}
			/>
		{/if}
	</div>
	{#if erroDaSync}
		<CartaoErroMobile mensagem={erroDaSync} onTentar={semIntegracao ? undefined : onSincronizar} />
	{/if}
</div>

<style>
	/* O erro fica junto do cartão (12), mais perto que a seção seguinte (24). As
	   mensagens do SIORG trazem URL e corpo da resposta: quebram em qualquer ponto. */
	.bloco {
		display: flex;
		flex-direction: column;
		gap: 12px;
		overflow-wrap: anywhere;
	}
	.status {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 10px 16px 11px;
	}
	.rotulo {
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	.valor {
		font-size: 17px;
		line-height: 22px;
	}
	.contagens,
	.erro {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.erro {
		color: var(--ds-color-danger-600);
	}
	.ocupada {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 50px;
		margin: 0;
		padding: 10px 16px;
		font-size: 17px;
		line-height: 22px;
		color: var(--ds-color-neutral-400);
	}
	.ocupada::before {
		content: '';
		position: absolute;
		top: 0;
		left: 16px;
		right: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: top;
	}
	.giro {
		flex: none;
		width: 18px;
		height: 18px;
		border: 2px solid var(--ds-color-neutral-200);
		border-top-color: var(--ds-color-neutral-500);
		border-radius: 9px;
		animation: girar 0.8s linear infinite;
	}
	@keyframes girar {
		to {
			transform: rotate(360deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.giro {
			animation: none;
		}
	}
</style>
