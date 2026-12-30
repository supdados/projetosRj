/**
 * Até onde a prévia vai. O arquivo é de outra pessoa: passar daqui mostra o estado sem prévia (ou
 * só o começo, na planilha e no PDF), e a aba continua respondendo.
 */

/** Pacote do Office (ZIP), já descomprimido. */
export const ENTRADAS_DO_PACOTE = 3000;
export const BYTES_DO_PACOTE = 80 * 1024 * 1024;
export const BYTES_DE_UM_XML = 12 * 1024 * 1024;

/** Word, no arquivo. */
export const ELEMENTOS_DO_WORD = 220_000;
export const NIVEIS_DO_WORD = 120;
export const TABELAS_UMA_NA_OUTRA = 6;

/**
 * Word, no desenho: é outra conta, porque um cabeçalho se repete em cada página e uma nota em cada
 * citação. O worker conta enquanto desenha e para aqui; a página só recebe o que coube.
 */
export const PECAS_DO_DESENHO = 80_000;
export const LETRAS_DO_DESENHO = 2_000_000;
export const LETRAS_DO_CSS = 2_000_000;
/** Regras de estilo × peças: é o que o navegador confere para pintar. */
export const CONFERENCIAS_DE_ESTILO = 30_000_000;
/** Peças de cabeçalho e rodapé que a paginação pode repetir. */
export const PECAS_REPETIDAS = 20_000;

/** Planilha: de cada aba. */
export const LINHAS_DA_ABA = 5000;
export const COLUNAS_DA_ABA = 200;
export const CELULAS_DA_ABA = 120_000;
export const LETRAS_DA_ABA = 4_000_000;
/** O Excel para perto disto. */
export const ESTILOS_DA_PLANILHA = 65_000;
/** Somadas todas as mesclas. */
export const CELULAS_MESCLADAS = 100_000;
export const ABAS = 60;
export const TEXTOS_DA_PLANILHA = 300_000;

export const PAGINAS_DO_PDF = 1000;
/** Pedaços de texto numa página do PDF; acima disto ela fica só como desenho, sem seleção. */
export const TEXTOS_DA_PAGINA = 20_000;

/** Um PNG de poucos KB pode abrir em bilhões de pixels. */
export const PIXELS_DA_IMAGEM = 60_000_000;
/** Todas as imagens de um Word, juntas. */
export const PIXELS_DO_WORD = 250_000_000;

/** Letras de um TXT. */
export const LETRAS_DO_TEXTO = 200_000;

/** O trabalho pesado roda fora da página e é encerrado depois disto. */
export const ESPERA_MS = 20_000;
/** Traços e letras de uma página de PDF. Uma planta de engenharia pesada tem algumas centenas de milhares. */
export const COMANDOS_DA_PAGINA = 1_000_000;
/** Uma página de PDF; menor que a espera da miniatura, para não sobrar desenho rodando à toa. */
export const DESENHO_MS = 10_000;
