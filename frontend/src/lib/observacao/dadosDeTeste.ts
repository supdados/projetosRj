/** Projeto fictício para os testes da Observação. */

import type { DocumentoDoProjeto } from '$lib/documentos/tipos';
import type { EtapaDetail, ProjectDetailData } from '$lib/types/projectDetail';
import type { DocObservacao, NoObservacao, RefDaMencao } from './tipos';

export const documentoDeTeste = (extra: Partial<DocumentoDoProjeto> = {}): DocumentoDoProjeto => ({
	id: 7,
	nome: 'ata-exemplo.docx',
	tamanho: 18234,
	enviado_por: 'Ana Exemplo',
	enviado_por_mim: true,
	enviado_em: '2026-12-29T18:00:00Z',
	url: '/api/documentos/7',
	url_miniatura: null,
	pode_excluir: true,
	...extra
});

const etapa = (id: number, descricao: string, extra: Partial<EtapaDetail> = {}): EtapaDetail =>
	({
		id,
		descricao,
		data_inicio: null,
		data_fim: null,
		responsavel: null,
		responsaveis: [],
		...extra
	}) as EtapaDetail;

export const DADOS = {
	project: {
		id: 999,
		orgao_sigla: 'ÁREA EXEMPLO',
		orgao: 'Órgão Exemplo',
		sei_processes: ['SEI-430001/000123/2026', 'SEI-120001/000789/2026'],
		github_link: null,
		documentation_link: 'https://docs.example.com/projeto',
		product_link: ' ',
		custom_links: [{ label: 'Painel', url: 'https://painel.example.com' }]
	},
	etapas: [
		etapa(31, 'Levantamento de requisitos', {
			data_inicio: '2026-10-01',
			responsaveis: [{ area_id: 5, label: 'EQUIPE A' }]
		}),
		etapa(12, 'Protótipo das telas', {
			data_fim: '2026-12-18',
			responsaveis: [
				{ area_id: 5, label: 'EQUIPE A' },
				{ area_id: null, label: 'Outras áreas' }
			]
		}),
		etapa(40, 'Entrega', { responsavel: 'EQUIPE LEGADA' })
	],
	derived: { data_inicio_projeto: '2026-10-01', data_fim_projeto: '2027-04-30' },
	documentos: [documentoDeTeste()],
	tarefas_para_mencao: [
		{ id: 101, nome: 'Desenhar a  tela\ninicial', etapa_id: 12, arquivada: false },
		{ id: 102, nome: 'Desenhar o cadastro', etapa_id: 12, arquivada: true },
		{ id: 103, nome: 'Tarefa solta', etapa_id: null, arquivada: false }
	]
} as unknown as ProjectDetailData;

export const texto = (text: string, ...marcas: NonNullable<NoObservacao['marks']>): NoObservacao => ({
	type: 'text',
	text,
	...(marcas.length > 0 && { marks: marcas })
});
export const mencao = (tipo: RefDaMencao['tipo'], id: string, nome: string): NoObservacao => ({
	type: 'mencao',
	attrs: { tipo, id, nome }
});
export const p = (...nos: (string | NoObservacao)[]): NoObservacao => ({
	type: 'paragraph',
	...(nos.length > 0 && { content: nos.map((no) => (typeof no === 'string' ? texto(no) : no)) })
});
export const caixinha = (checked: boolean, ...content: NoObservacao[]): NoObservacao => ({
	type: 'taskItem',
	attrs: { checked },
	content
});
export const celula = (tipo: 'tableCell' | 'tableHeader', ...nos: (string | NoObservacao)[]): NoObservacao => ({
	type: tipo,
	content: [p(...nos)]
});
/** A primeira linha é a de títulos: `tabela(['Etapa', 'Prazo'], ['Entrega', 'dia 1'])` */
export const tabela = (...linhas: string[][]): NoObservacao => ({
	type: 'table',
	content: linhas.map((textos, i) => ({
		type: 'tableRow',
		content: textos.map((t) => celula(i === 0 ? 'tableHeader' : 'tableCell', ...(t ? [t] : [])))
	}))
});
export const doc = (...content: NoObservacao[]): DocObservacao => ({ type: 'doc', content });
