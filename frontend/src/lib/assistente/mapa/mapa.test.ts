/** O mapa descreve a tela real: nome nenhum se repete, e todo elemento citado existe nos componentes. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import MAPA from './acoes.json';

interface Acao {
	id: string;
	grupo: string;
	funcao?: string;
	acionar?: string;
	antes?: string;
	clique?: string;
	se_ja?: string;
	precisa?: string;
	marca?: string;
	fora?: string;
	sobre_o_que?: string;
	args?: Record<string, unknown>;
	elementos?: string[];
	frases: string[];
}
const acoes = MAPA.acoes as unknown as Acao[];

function fontes(pasta: string): string[] {
	return readdirSync(pasta, { withFileTypes: true }).flatMap((item) => {
		const caminho = join(pasta, item.name);
		if (item.isDirectory()) return item.name === 'mapa' || item.name === 'desenvolvedor' ? [] : fontes(caminho);
		return /\.(svelte|ts|js|css)$/.test(item.name) && !/\.test\./.test(item.name) ? [readFileSync(caminho, 'utf8')] : [];
	});
}
const codigo = fontes('src').join('\n');

const seletores = ({ elementos = [], clique, se_ja, precisa, marca }: Acao): string[] =>
	[...elementos, clique, se_ja, precisa, marca].filter((s): s is string => !!s);

const SEM_CITAR = /^(?:previa|janela|aberta)$/;
/** Os nomes de um seletor: `[data-ref$=".status"]` → "status"; `.eegd-placa` → "eegd-placa". */
function nomes(seletor: string): string[] {
	const atributos = [...seletor.matchAll(/\[([\w-]+)[~^$*]?="?([^"\]]+)"?\]/g)];
	const semAtributos = seletor.replace(/\[[^\]]*\]/g, ' ');
	const dosAtributos = atributos.flatMap(([, nome, valor]) => {
		if (/^(role|type|aria-(?:expanded|pressed|haspopup))$/.test(nome)) return [];
		return [valor.replace(/^projeto\./, '').replace(/^\./, '')];
	});
	const classes = [...semAtributos.matchAll(/[.#]([a-z][\w-]*)/g)].map(([, nome]) => nome);
	return [...dosAtributos, ...classes].filter((nome) => !SEM_CITAR.test(nome));
}

describe('mapa de ações da tela real', () => {
	it('não repete nome de ação nem de botão', () => {
		const ids = acoes.map(({ id }) => id);
		const botoes = acoes.flatMap(({ acionar }) => acionar ?? []);
		expect(ids).toHaveLength(new Set(ids).size);
		expect(botoes).toHaveLength(new Set(botoes).size);
	});

	it('só cita elemento que a tela tem', () => {
		const semDono = acoes.flatMap((acao) =>
			seletores(acao)
				.flatMap(nomes)
				.filter((nome) => !codigo.includes(nome))
				.map((nome) => `${acao.id}: ${nome}`)
		);
		expect(semDono).toEqual([]);
	});

	it('não guarda nada da tela falsa', () => {
		const texto = JSON.stringify(acoes.map((acao) => seletores(acao)));
		expect(texto).not.toMatch(/data-campo|\.linha-etapa|dialog |#concluir|\.docs|\.ficha\[/);
		expect(JSON.stringify(MAPA)).not.toMatch(/neste protótipo|ilustração/);
	});

	it('toda ação tem quem a faça', () => {
		const funcoes = new Set(Object.keys(MAPA.funcoes));
		const orfas = acoes.filter((a) => a.funcao && !funcoes.has(a.funcao)).map(({ id }) => id);
		const vazias = [...funcoes].filter((nome) => nome !== 'tela_acionar' && !acoes.some((a) => a.funcao === nome));
		expect(orfas).toEqual([]);
		expect(vazias).toEqual([]);
	});

	it('o botão que vem antes existe e sabe quando já está aberto', () => {
		for (const { antes } of acoes.filter((a) => a.antes)) {
			const outra = acoes.find(({ id }) => id === antes);
			expect(outra?.acionar, antes).toBeTruthy();
			expect(outra?.se_ja, antes).toBeTruthy();
		}
	});

	it('fora do projeto aberto, responde que só trabalha nele', () => {
		for (const assunto of ['criar_projeto', 'abrir_projeto', 'menu']) {
			const acao = acoes.find(({ id }) => id === `fora.${assunto}`);
			expect(acao?.fora).toMatch(/^Por enquanto, eu só trabalho dentro deste projeto\./);
			expect(acao?.sobre_o_que).toBeTruthy();
		}
	});
});
