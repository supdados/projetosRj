/** O que o editor aceita: o mesmo esquema que o servidor valida (services/observacao_documento.py). */

import type { Extensions } from '@tiptap/core';
import { Bold } from '@tiptap/extension-bold';
import { HardBreak } from '@tiptap/extension-hard-break';
import { BulletList, ListItem, ListKeymap, TaskItem, TaskList } from '@tiptap/extension-list';
import { Paragraph } from '@tiptap/extension-paragraph';
import { Text } from '@tiptap/extension-text';
import { UndoRedo } from '@tiptap/extensions/undo-redo';
import { textoDoItem } from '../documento';
import type { ItemDeMencao, NoObservacao } from '../tipos';
import { Coluna, Colunas, ComportamentoColunas, Documento } from './colunas';
import { formatos } from './formatos';
import { Mencao, Sugestao, type OpcoesDaMencao, type OpcoesDaSugestao } from './mencao';
import { Celula, CelulaDeTitulo, ComportamentoTabela, LinhaDaTabela, Tabela } from './tabela';

export interface OpcoesDasExtensoes {
	itens: () => readonly ItemDeMencao[];
	expandida: () => boolean;
	mencao: Pick<OpcoesDaMencao, 'aoClicar' | 'desenhos'>;
	sugestao: Partial<Omit<OpcoesDaSugestao, 'itens'>>;
}

export function extensoes({ itens, expandida, mencao, sugestao }: OpcoesDasExtensoes): Extensions {
	return [
		Documento,
		Colunas,
		Coluna,
		ComportamentoColunas.configure({ expandida }),
		Tabela,
		LinhaDaTabela,
		Celula,
		CelulaDeTitulo,
		ComportamentoTabela.configure({ expandida, celular: sugestao.celular ?? false }),
		Paragraph,
		Text,
		Bold,
		HardBreak,
		...formatos,
		BulletList,
		ListItem,
		ListKeymap,
		TaskList,
		TaskItem.configure({
			nested: true,
			a11y: { checkboxLabel: (no) => textoDoItem(no.toJSON() as NoObservacao, itens()) }
		}),
		UndoRedo,
		Mencao.configure({ itens, ...mencao }),
		Sugestao.configure({ itens, ...sugestao })
	];
}
