import { expect, it } from 'vitest';
import { documentoDeTeste } from '$lib/observacao/dadosDeTeste';
import { combina, cortarNome, duasLinhas } from './nomes';

/** Uma letra, 7 px. */
const medir = (texto: string): number => texto.length * 7;

it('cortarNome corta no meio e deixa a última palavra e a extensão', () => {
	expect(cortarNome('ata.docx', 100, medir)).toBe('ata.docx');
	expect(cortarNome('Termo_de_Referencia_v3_final_assinado.pdf', 170, medir)).toBe('Termo_de…_assinado.pdf');
	expect(cortarNome('relatorioanualcompletissimo.pdf', 120, medir)).toBe('relato…issimo.pdf');
});

it.each([
	['ata-exemplo.docx', ['ata-exemplo.docx']],
	['cronograma-e-orcamento.xlsx', ['cronograma-e-', 'orcamento.xlsx']],
	['relatorioanualcompletissimo.pdf', ['relatorioanualcomple', 'tissimo.pdf']]
])('duasLinhas(%s)', (nome, esperado) => {
	expect(duasLinhas(nome, 140, medir)).toEqual(esperado);
});

it('busca por nome sem acento, por tipo, por pessoa e por data', () => {
	const d = documentoDeTeste({ nome: 'Ata_da_reunião.docx', enviado_por: 'Ana Souza', enviado_por_mim: false });
	for (const busca of ['reuniao', 'ata da', 'WORD', 'souza', '29/12', 'word ana', ' ']) {
		expect(combina(d, busca), busca).toBe(true);
	}
	expect(combina(d, 'planilha')).toBe(false);
});
