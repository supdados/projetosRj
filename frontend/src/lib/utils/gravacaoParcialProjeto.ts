/**
 * "Salvar" do "Editar projeto" no celular quando o servidor recusa algum campo:
 * o que estava certo já foi gravado (`/inline?parcial=1`) e a folha continua
 * aberta com o que falta. Aqui ficam as duas contas dessa volta:
 *
 * - `depoisDaGravacaoParcial`: o novo ponto de partida (o que está gravado) e o
 *   rascunho, que guarda o recusado e o que a pessoa digitou durante o envio.
 *   É o que faz o próximo "Salvar" mandar só o que falta;
 * - `errosDaEdicao`: a mensagem de cada campo, no lugar dele, enquanto o valor
 *   recusado continuar lá (corrigiu, a mensagem some).
 *
 * Exemplo:
 *   const recusas = recusasDaGravacao(corpo, resposta.recusados);
 *   errosDaEdicao(recusas, corpo, rascunho.personalizados).campos.github_link
 *   // → "URL inválida 'ftp://x': …"
 */

import {
	linksPelaMetade,
	linksParaGravar,
	rascunhoDoProjeto,
	type LinkDoRascunho,
	type RascunhoDoProjeto
} from '$lib/utils/edicaoProjetoMobile';
import type { CampoRecusado, ProjectDetail, ProjectInlinePayload } from '$lib/types/projectDetail';

type ChaveDoRascunho = keyof RascunhoDoProjeto;

/** Campo do servidor → o que ele ocupa no rascunho. */
const CHAVES_DO_CAMPO: Readonly<Record<string, readonly ChaveDoRascunho[]>> = {
	titulo: ['titulo'],
	short_description: ['descricao'],
	status: ['status'],
	prioridade: ['prioridade'],
	delivery_type: ['tipoDeEntrega'],
	special_project: ['projetoEspecial'],
	orgao_id: ['areaId'],
	orgao: ['orgao'],
	sei_processes: ['processosSei'],
	eegd: ['objetivoId', 'resultadoId', 'indicadoresIds'],
	github_link: ['github'],
	documentation_link: ['documentacao'],
	product_link: ['produto'],
	custom_links: ['personalizados'],
	observacao: ['observacao']
};

/** Os que têm onde mostrar a mensagem na folha; a dos outros vai para o topo. */
const CAMPOS_COM_LUGAR = [
	'orgao_id',
	'sei_processes',
	'eegd',
	'github_link',
	'documentation_link',
	'product_link'
] as const;
export type CampoComLugar = (typeof CAMPOS_COM_LUGAR)[number];

const temLugar = (campo: string): campo is CampoComLugar => (CAMPOS_COM_LUGAR as readonly string[]).includes(campo);

/** Recusa com o valor que a causou, para saber quando ele foi corrigido. */
export interface RecusaDaGravacao {
	campo: string;
	mensagem: string;
	valor: string;
	/** A recusa é de um link personalizado, não da lista. */
	doLink: boolean;
}

export interface ErrosDaEdicao {
	campos: Partial<Record<CampoComLugar, string>>;
	/** Um por link personalizado do rascunho, na mesma ordem (`null` = sem erro). */
	personalizados: (string | null)[];
	/** Recusa de campo sem lugar próprio na folha. */
	topo: string | null;
}

/** O valor de um campo no corpo, em texto comparável. */
function valorNoCorpo(campo: string, corpo: ProjectInlinePayload): string {
	if (campo === 'eegd') {
		return JSON.stringify([corpo.objetivo_id, corpo.resultado_esperado_id, corpo.indicadores_ids]);
	}
	return JSON.stringify(corpo[campo] ?? null);
}

/** Junta a cada recusa o valor que foi enviado. */
export function recusasDaGravacao(corpo: ProjectInlinePayload, recusados: readonly CampoRecusado[]): RecusaDaGravacao[] {
	return recusados.map(({ campo, mensagem, indice }) => {
		const link = campo === 'custom_links' && indice !== null ? (corpo.custom_links as unknown[])[indice] : undefined;
		const doLink = link !== undefined;
		return { campo, mensagem, doLink, valor: doLink ? JSON.stringify(link) : valorNoCorpo(campo, corpo) };
	});
}

/**
 * As mensagens que ainda valem. `pendente` é o corpo que o "Salvar" mandaria agora
 * (`mudancasDoProjeto`): o campo corrigido ou desfeito já não tem o valor recusado.
 */
export function errosDaEdicao(
	recusas: readonly RecusaDaGravacao[],
	pendente: ProjectInlinePayload,
	links: readonly LinkDoRascunho[]
): ErrosDaEdicao {
	const erros: ErrosDaEdicao = { campos: {}, personalizados: links.map(() => null), topo: null };
	for (const recusa of recusas) {
		if (recusa.doLink) {
			const indice = links.findIndex((link) => JSON.stringify(linksParaGravar([link])[0]) === recusa.valor);
			if (indice >= 0) erros.personalizados[indice] = recusa.mensagem;
		} else if (recusa.valor === valorNoCorpo(recusa.campo, pendente)) {
			if (temLugar(recusa.campo)) erros.campos[recusa.campo] = recusa.mensagem;
			else erros.topo ??= recusa.mensagem;
		}
	}
	return erros;
}

const igual = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * O estado da folha depois de uma gravação parcial.
 *
 * Exemplo: enviou título e github "ftp://x", e só o github foi recusado →
 *   `original` = o projeto gravado; `rascunho` = ele com o github "ftp://x".
 */
export function depoisDaGravacaoParcial(volta: {
	/** O projeto como o servidor devolveu. */
	gravado: ProjectDetail;
	enviado: RascunhoDoProjeto;
	/** O rascunho no momento da resposta. */
	agora: RascunhoDoProjeto;
	recusados: readonly CampoRecusado[];
}): { original: RascunhoDoProjeto; rascunho: RascunhoDoProjeto } {
	const { gravado, enviado, agora, recusados } = volta;
	const original = rascunhoDoProjeto(gravado);
	const recusadas = new Set(recusados.flatMap(({ campo }) => CHAVES_DO_CAMPO[campo] ?? []));
	const manter = (chave: ChaveDoRascunho): boolean => recusadas.has(chave) || !igual(agora[chave], enviado[chave]);

	const doRascunho = Object.fromEntries(
		(Object.keys(original) as ChaveDoRascunho[]).filter(manter).map((chave) => [chave, agora[chave]])
	) as Partial<RascunhoDoProjeto>;
	const rascunho = { ...rascunhoDoProjeto(gravado), ...doRascunho };
	// O link pela metade não foi enviado nem recusado: some só quando a folha fechar.
	if (!manter('personalizados')) rascunho.personalizados.push(...linksPelaMetade(agora.personalizados));
	return { original, rascunho };
}
