import { expect, it } from 'vitest';
import { LeitorDeXml, atributo, lerXml } from './xml';

const XML = `<?xml version="1.0"?><!-- <x> --><w:a r="1 > 0"><b/>t&#233;xto &amp; &lt;b&gt;<![CDATA[<cru>]]></w:a>`;

function passos(xml: string, corte = xml.length): string[] {
	const saida: string[] = [];
	const leitor = new LeitorDeXml({
		abre: (nome, atributos) => saida.push(`<${nome}${atributos}`),
		fecha: (nome) => saida.push(`/${nome}`),
		texto: (texto) => saida.push(texto)
	});
	for (let i = 0; i < xml.length; i += corte) leitor.escrever(xml.slice(i, i + corte));
	return saida;
}

it('lê marcas, texto, entidades e CDATA', () => {
	expect(passos(XML)).toEqual(['<a r="1 > 0"', '<b', '/b', 'téxto & <b>', '<cru>', '/a']);
});

it.each([1, 2, 3, 7])('dá no mesmo em pedaços de %i', (corte) => {
	expect(passos(XML, corte)).toEqual(passos(XML));
});

it('entidade desconhecida fica como está, mesmo com nome de método do JavaScript', () => {
	expect(passos('<a>&constructor;&toString;&amp;</a>')).toEqual(['<a', '&constructor;&toString;&', '/a']);
});

it('recusa DOCTYPE, por onde entram as entidades que se multiplicam', () => {
	const bomba = '<!DOCTYPE x [<!ENTITY a "aa"><!ENTITY b "&a;&a;">]><x>&b;</x>';
	expect(() => lerXml(bomba, {})).toThrow(expect.objectContaining({ motivo: 'corrompido' }));
});

it('atributo não confunde nomes parecidos', () => {
	const texto = ` r:id="rId1" id='2' name="a &amp; b"`;
	expect([atributo(texto, 'id'), atributo(texto, 'r:id'), atributo(texto, 'name')]).toEqual(['2', 'rId1', 'a & b']);
	expect(atributo(texto, 'nada')).toBeNull();
});
