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

/** Ação de texto à direita do título de grupo (`TituloDoGrupo`, ex.: "Arquivar concluídas"). */
export interface AcaoNoTitulo {
	rotulo: string;
	aoTocar: () => void;
	desativada?: boolean;
	/** A ação abre um diálogo (`aria-haspopup="dialog"`). */
	abreDialogo?: boolean;
}

/** Ícones prontos do `BotaoIconeMobile`. */
export type IconeDoBotaoMobile = 'voltar' | 'estrela' | 'mais' | 'fechar';

/** Ícones do `CartaoVazio` (traços do kit): documento = aba Tarefas; busca = tela Busca; sino = Notificações. */
export type IconeDoVazio = 'documento' | 'etapas' | 'check' | 'filtro' | 'busca' | 'sino';

/** Linha de ação do `CartaoVazio` ("Nova tarefa +", "Limpar filtros"). */
export interface AcaoDoVazio {
	rotulo: string;
	aoTocar: () => void;
	/** A ação abre uma folha (`aria-haspopup="dialog"`). */
	abreDialogo?: boolean;
}
