/**
 * Tipos compartilhados pelos componentes de `components/mobile/` (e pelas
 * telas que os usam). Guia de uso: `README.md` desta pasta.
 */

/** Abas da barra inferior (`BarraAbasMobile`). */
export type AbaMobile = 'inicio' | 'projetos' | 'tarefas';

/** Item do `ControleSegmentado` (ex.: Resumo | Etapas 13 | Tarefas 9). */
export interface ItemSegmentado<T extends string> {
	valor: T;
	rotulo: string;
	/** Número ao lado do rótulo, em tom mais claro; `null`/ausente = sem número. */
	contagem?: number | null;
}

/** Ação do lado direito do cabeçalho da `FolhaInferior` (ex.: "Limpar"). */
export interface AcaoDaFolha {
	rotulo: string;
	aoTocar: () => void;
	desativada?: boolean;
}

/** Ícones prontos do `BotaoIconeMobile`. */
export type IconeDoBotaoMobile = 'voltar' | 'estrela' | 'mais' | 'fechar';
