/**
 * Contrato de `GET /api/login/contexto` (`routes/api/login_context.py`): dados
 * PÚBLICOS da tela de login, iguais para logado e anônimo.
 */

/** Contadores do hero do login (cache de `services/login_public_stats.py`). */
export interface LoginEstatisticas {
	/** Órgãos/unidades ativos. */
	areas: number;
	/** Projetos com status "Vigente". */
	projetos_vigentes: number;
	/** Projetos com status "Finalizado" (rótulo "Concluídos" na tela). */
	projetos_finalizados: number;
	/** Total de tarefas. */
	tarefas: number;
}

/** `data` do envelope de `GET /api/login/contexto`. */
export interface LoginContexto {
	/** Login Gov.br (OIDC) configurado: mostra o botão e recolhe o formulário local. */
	govbr_habilitado: boolean;
	estatisticas: LoginEstatisticas;
}
