import { describe, expect, it } from 'vitest';
import {
	MAX_LINKS_PERSONALIZADOS,
	PRIORIDADES_DO_PROJETO,
	SECOES_DO_CADASTRO,
	fichaDoCadastro,
	previaDoModelo,
	projetosEspeciaisDaCriacao,
	resumoDosLinks,
	rotuloDaPrioridade,
	semNumeroInicial
} from './cadastroProjeto';

const etapa = (name: string, duration: number, order = 1) => ({ name, duration, order });

describe('constantes do cadastro', () => {
	it('mantém as 4 prioridades e as 4 seções na ordem do desktop', () => {
		expect(PRIORIDADES_DO_PROJETO.map((p) => p.label)).toEqual(['Baixa', 'Média', 'Alta', 'Urgente']);
		expect(SECOES_DO_CADASTRO.map((s) => s.title)).toEqual([
			'Objetivos e indicadores da Estratégia Estadual de Governo Digital',
			'Detalhes',
			'Links',
			'Etapas'
		]);
	});
});

describe('projetosEspeciaisDaCriacao', () => {
	it('tira o Inventário, com ou sem maiúsculas', () => {
		expect(projetosEspeciaisDaCriacao(['ABEP', 'INVENTÁRIO', 'TCE'])).toEqual(['ABEP', 'TCE']);
	});

	it('usa a lista padrão sem opções do servidor', () => {
		expect(projetosEspeciaisDaCriacao(null)).toEqual(['ABEP', 'TCE', 'Fórum de simplificação']);
	});
});

describe('semNumeroInicial', () => {
	it('remove a numeração do começo', () => {
		expect(semNumeroInicial('5- Utilizar dados')).toBe('Utilizar dados');
		expect(semNumeroInicial('10. Ampliar')).toBe('Ampliar');
	});

	it('mantém texto sem número', () => {
		expect(semNumeroInicial('Utilizar dados')).toBe('Utilizar dados');
	});
});

describe('rotuloDaPrioridade', () => {
	it('traduz o valor e cai em Baixa quando desconhecido', () => {
		expect(rotuloDaPrioridade('urgente')).toBe('Urgente');
		expect(rotuloDaPrioridade('x')).toBe('Baixa');
	});
});

describe('previaDoModelo', () => {
	it('conta dias úteis a partir do 1º dia útil (sábado vira segunda)', () => {
		const previa = previaDoModelo([etapa('A', 7), etapa('B', 7, 2)], '2026-12-05');
		expect(previa.inicio).toBe('07/12/2026');
		expect(previa.etapas.map((e) => e.startText)).toEqual(['início 07 dez', 'início 16 dez']);
		expect(previa.termino).toBe('24/12/2026');
		expect(previa.totalDias).toBe(14);
	});

	it('sem data, mostra as etapas sem início e sem término', () => {
		const previa = previaDoModelo([etapa('A', 3)], '');
		expect(previa.etapas).toEqual([{ name: 'A', startText: '', duration: 3 }]);
		expect(previa.inicio).toBeNull();
		expect(previa.termino).toBeNull();
	});

	it('duração inválida conta como 1 dia', () => {
		expect(previaDoModelo([etapa('A', 0)], '2026-12-07').etapas[0].duration).toBe(1);
	});
});

describe('resumoDosLinks', () => {
	it('fica vazio sem nada preenchido', () => {
		expect(resumoDosLinks(0, 3, 0)).toBe('');
	});

	it('conta os preenchidos e avisa o limite de personalizados', () => {
		expect(resumoDosLinks(2, 4, 1)).toBe('2 de 4 itens preenchidos.');
		expect(resumoDosLinks(4, 6, MAX_LINKS_PERSONALIZADOS)).toBe(
			'4 de 6 itens preenchidos. Limite de 3 links personalizados atingido.'
		);
	});
});

describe('fichaDoCadastro', () => {
	const vazio = {
		area: 'SUPDADOS',
		prioridade: 'Alta',
		objetivo: null,
		tipoDeEntrega: '',
		processosSei: [],
		projetoEspecial: '',
		links: 0,
		etapas: null
	};

	it('mostra só o que foi preenchido', () => {
		expect(fichaDoCadastro(vazio)).toEqual([
			{ rotulo: 'Área responsável', valor: 'SUPDADOS' },
			{ rotulo: 'Prioridade', valor: 'Alta' }
		]);
	});

	it('resume vários processos SEI e conta links e etapas', () => {
		const ficha = fichaDoCadastro({
			...vazio,
			objetivo: '05',
			processosSei: ['SEI-1', 'SEI-2', 'SEI-3'],
			links: 2,
			etapas: 5
		});
		expect(ficha.map((linha) => `${linha.rotulo}=${linha.valor}`)).toEqual([
			'Área responsável=SUPDADOS',
			'Prioridade=Alta',
			'Objetivo=05',
			'Processo SEI-RJ=SEI-1 +2',
			'Links=2',
			'Etapas=5'
		]);
		expect(ficha.find((linha) => linha.rotulo === 'Processo SEI-RJ')?.longo).toBe(true);
	});
});
