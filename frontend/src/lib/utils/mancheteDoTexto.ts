/**
 * Nome e chapéu tirados do PRÓPRIO texto da etapa, para o topo do detalhe no
 * celular (direção 7 da proposta "5 + 7 + 6", aprovada em 07/12/2026). As
 * pessoas já escrevem "Nome: conteúdo" e "Categoria | Nome"; aqui isso vira
 * manchete. É SÓ exibição: o texto gravado nunca muda, e editar continua
 * editando o texto inteiro. A TAREFA deixou de usar esta regra no mesmo dia
 * (pedido do usuário: a 1ª frase em negrito "não faz sentido"); ela mostra o
 * texto como foi gravado (`textoDoTopo` em `topoDoDetalheMobile`).
 *
 * A regra, sobre o texto sem espaços nem "|" soltos nas pontas (e sem ":", ";"
 * ou "," solto no começo):
 * 1. Chapéu: com " | ", tudo antes do ÚLTIMO " | " vira chapéu (os trechos
 *    juntados por " · "); o nome sai do que vem depois.
 * 2. Pontuação: o nome vai até o primeiro ":", ";", ".", "?" ou "!" seguido de
 *    espaço ou no fim do texto, ou até a primeira quebra de linha — se o nome
 *    tiver até 120 caracteres. "?" e "!" ficam no nome; os outros sinais saem.
 *    Sinal colado no que vem depois não corta ("https://", "10:30", "v1.2",
 *    "rj.gov.br").
 * 3. O que sobrou (depois do chapéu) com até 120 caracteres vira nome inteiro.
 * 4. Senão, o nome vai até a primeira vírgula que deixe um nome de 30 a 120
 *    caracteres.
 * 5. Sem corte natural: não há nome e o texto inteiro fica como corpo.
 * O corpo é o resto depois do corte, sem repetir o nome.
 *
 * Medida nas 237 tarefas abertas do banco de dev (a mesma da proposta): 144
 * nomes inteiros, 27 cortados na pontuação, 36 na vírgula, 30 sem corte e 129
 * chapéus.
 *
 * Exemplo:
 *   mancheteDoTexto('Avaliação dos PEDTICs Submetidos via SEI: Recebimento dos Planos…')
 *   // → { chapeu: null, nome: 'Avaliação dos PEDTICs Submetidos via SEI',
 *   //     corpo: 'Recebimento dos Planos…', corte: 'pontuacao' }
 *   mancheteDoTexto('Gestão de Incidentes | Ação Secundária | Disponibilização de canal')
 *   // → { chapeu: 'Gestão de Incidentes · Ação Secundária', nome: 'Disponibilização de canal', … }
 */

/** Como o nome saiu do texto (para teste e leitura do código). */
export type CorteDaManchete = 'inteiro' | 'pontuacao' | 'virgula' | 'sem_corte' | 'vazio';

export interface MancheteDoTexto {
	/** Trechos antes do último " | ", juntados por " · "; `null` sem " | ". */
	chapeu: string | null;
	/** O nome (sempre inteiro na tela); `null` quando o texto não tem corte natural. */
	nome: string | null;
	/** O resto do texto depois do nome (vazio quando o nome é o texto todo). */
	corpo: string;
	corte: CorteDaManchete;
}

/** Tamanho máximo do nome, em caracteres. */
export const LIMITE_DO_NOME = 120;
/** Tamanho mínimo do nome quando o corte é na vírgula. */
export const MINIMO_DO_NOME_NA_VIRGULA = 30;

const SEPARADOR_DO_CHAPEU = ' | ';
/** Sinal (ou sequência, como "..." e "?!") seguido de espaço ou do fim, ou quebra de linha. */
const PONTUACAO_DO_NOME = /[:;.?!]+(?=\s|$)|\r?\n/g;
/** Espaço, "|" e sinal solto no começo (": Ajustar…"); espaço e "|" no fim. "." fica (".NET"). */
const SOBRA_NAS_PONTAS = /^[\s|:;,]+|[\s|]+$/g;

interface Corte {
	nome: string;
	corpo: string;
}

/** Texto sem espaços nem "|" solto nas pontas ("Gestão |" → "Gestão"). */
function limpar(texto: string): string {
	return texto.replace(SOBRA_NAS_PONTAS, '');
}

/** Divide no último " | ": o chapéu (trechos com " · ") e o resto. */
function separarChapeu(texto: string): { chapeu: string | null; resto: string } {
	const indice = texto.lastIndexOf(SEPARADOR_DO_CHAPEU);
	if (indice < 0) return { chapeu: null, resto: texto };
	const trechos = texto
		.slice(0, indice)
		.split(SEPARADOR_DO_CHAPEU)
		.map((trecho) => trecho.trim())
		.filter(Boolean);
	const resto = texto.slice(indice + SEPARADOR_DO_CHAPEU.length).trim();
	return { chapeu: trechos.length ? trechos.join(' · ') : null, resto };
}

/** Nome que é só sinal ("?", "...") não vale como nome. */
function temLetraOuNumero(nome: string): boolean {
	return /[\p{L}\p{N}]/u.test(nome);
}

/**
 * Regra 2: primeiro sinal que deixa um nome de até 120 caracteres. Sinal que
 * deixaria o nome sem letra ("... Ajustar") é pulado e o nome começa depois dele.
 */
function cortarNaPontuacao(texto: string): Corte | null {
	let inicioDoNome = 0;
	for (const sinal of texto.matchAll(PONTUACAO_DO_NOME)) {
		const inicio = sinal.index ?? 0;
		const fimDoSinal = inicio + sinal[0].length;
		const ficaNoNome = /[?!]/.test(sinal[0]);
		const nome = texto.slice(inicioDoNome, ficaNoNome ? fimDoSinal : inicio).trim();
		if (nome.length > LIMITE_DO_NOME) return null;
		if (temLetraOuNumero(nome)) return { nome, corpo: texto.slice(fimDoSinal).trim() };
		inicioDoNome = fimDoSinal;
	}
	return null;
}

/** Regra 4: primeira vírgula que deixa um nome de 30 a 120 caracteres. */
function cortarNaVirgula(texto: string): Corte | null {
	let indice = texto.indexOf(',', MINIMO_DO_NOME_NA_VIRGULA);
	while (indice >= 0 && indice <= LIMITE_DO_NOME) {
		const nome = texto.slice(0, indice).trim();
		if (nome.length >= MINIMO_DO_NOME_NA_VIRGULA) {
			return { nome, corpo: texto.slice(indice + 1).trim() };
		}
		indice = texto.indexOf(',', indice + 1);
	}
	return null;
}

/** O nome e o resto do texto (sem o chapéu), pelas regras 2 a 5. */
function nomeECorpo(resto: string): Pick<MancheteDoTexto, 'nome' | 'corpo' | 'corte'> {
	const pontuacao = cortarNaPontuacao(resto);
	if (pontuacao) return { ...pontuacao, corte: 'pontuacao' };
	if (resto.length <= LIMITE_DO_NOME) return { nome: resto, corpo: '', corte: 'inteiro' };
	const virgula = cortarNaVirgula(resto);
	if (virgula) return { ...virgula, corte: 'virgula' };
	return { nome: null, corpo: resto, corte: 'sem_corte' };
}

/** Chapéu, nome e corpo do texto de uma tarefa ou etapa (ver a regra no topo). */
export function mancheteDoTexto(texto: string | null | undefined): MancheteDoTexto {
	const limpo = limpar(texto ?? '');
	if (!limpo) return { chapeu: null, nome: null, corpo: '', corte: 'vazio' };
	const { chapeu, resto } = separarChapeu(limpo);
	if (!resto) return { chapeu: null, ...nomeECorpo(limpo) };
	return { chapeu, ...nomeECorpo(resto) };
}
