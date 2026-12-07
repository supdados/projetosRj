import { describe, expect, it } from 'vitest';
import { LIMITE_DO_NOME, mancheteDoTexto } from './mancheteDoTexto';

/** Texto falso de `n` caracteres sem pontuação nem vírgula ("aaaa aaaa …"). */
function textoCorrido(n: number): string {
	return `${'palavra '.repeat(n).slice(0, n - 1)}x`;
}

describe('mancheteDoTexto — dados reais da proposta', () => {
	it('tarefa 561 "Testeee": texto de 1 palavra vira o nome inteiro', () => {
		expect(mancheteDoTexto('Testeee')).toEqual({ chapeu: null, nome: 'Testeee', corpo: '', corte: 'inteiro' });
	});

	it('tarefa 233: corta no ":" e o resto vira corpo, sem repetir o nome', () => {
		const texto =
			'Avaliação dos PEDTICs Submetidos via SEI: Recebimento dos Planos Estratégicos e Diretores de Tecnologia da Informação e Comunicação (PEDTICs) encaminhados pelos órgãos.';
		const manchete = mancheteDoTexto(texto);
		expect(manchete.nome).toBe('Avaliação dos PEDTICs Submetidos via SEI');
		expect(manchete.corpo.startsWith('Recebimento dos Planos')).toBe(true);
		expect(manchete.corte).toBe('pontuacao');
	});

	it('etapa 4988: sem pontuação nos 120 primeiros, corta na vírgula (corpo em minúscula)', () => {
		const texto =
			'Incluir para os Pedidos o status Complementação Cidadão, sem suspensão do prazo, com a possibilidade da ouvidoria solicitar mais de uma vez, e a partir da segunda solicitação de complementação, o cidadão deverá responder em 5 (cinco) dias úteis. Não respondido neste período, a manifestação será concluída.';
		const manchete = mancheteDoTexto(texto);
		expect(manchete.nome).toBe('Incluir para os Pedidos o status Complementação Cidadão');
		expect(manchete.corpo.startsWith('sem suspensão do prazo, com a')).toBe(true);
		expect(manchete.corte).toBe('virgula');
	});

	it('tarefa 430: o que vem antes do último " | " vira chapéu, com " · " entre os trechos', () => {
		const manchete = mancheteDoTexto(
			'Gestão de Incidentes | Ação Secundária | Disponibilização e divulgação de canal para recebimento de suspeitas de incidentes de segurança'
		);
		expect(manchete.chapeu).toBe('Gestão de Incidentes · Ação Secundária');
		expect(manchete.nome).toBe(
			'Disponibilização e divulgação de canal para recebimento de suspeitas de incidentes de segurança'
		);
		expect(manchete.corpo).toBe('');
	});
});

describe('mancheteDoTexto — casos de borda', () => {
	it('texto vazio, só espaços ou nulo: sem chapéu, sem nome, sem corpo', () => {
		const vazio = { chapeu: null, nome: null, corpo: '', corte: 'vazio' };
		expect(mancheteDoTexto('')).toEqual(vazio);
		expect(mancheteDoTexto('   \n ')).toEqual(vazio);
		expect(mancheteDoTexto(null)).toEqual(vazio);
		expect(mancheteDoTexto(undefined)).toEqual(vazio);
	});

	it('só chapéu: "|" solto no fim sai e o trecho vira o nome, sem chapéu', () => {
		expect(mancheteDoTexto('Gestão de Incidentes |')).toMatchObject({ chapeu: null, nome: 'Gestão de Incidentes' });
		expect(mancheteDoTexto('Gestão | ')).toMatchObject({ chapeu: null, nome: 'Gestão' });
		expect(mancheteDoTexto('A | B |')).toMatchObject({ chapeu: 'A', nome: 'B' });
		expect(mancheteDoTexto('| Algo')).toMatchObject({ chapeu: null, nome: 'Algo' });
		expect(mancheteDoTexto(' | ')).toMatchObject({ nome: null, corte: 'vazio' });
	});

	it('":" no fim: o nome é o texto sem o sinal e não sobra corpo', () => {
		expect(mancheteDoTexto('Reunião com a equipe:')).toEqual({
			chapeu: null,
			nome: 'Reunião com a equipe',
			corpo: '',
			corte: 'pontuacao'
		});
	});

	it('URL: ":" e "." colados no endereço não cortam; o ". " depois dele corta', () => {
		expect(mancheteDoTexto('Publicar em https://www.rj.gov.br/servicos?id=3 hoje')).toMatchObject({
			nome: 'Publicar em https://www.rj.gov.br/servicos?id=3 hoje',
			corte: 'inteiro'
		});
		expect(mancheteDoTexto('Ver www.proderj.rj.gov.br. Depois enviar')).toMatchObject({
			nome: 'Ver www.proderj.rj.gov.br',
			corpo: 'Depois enviar'
		});
	});

	it('número com ponto ("v1.2", "10:30") não corta', () => {
		expect(mancheteDoTexto('Publicar a v1.2 do painel')).toMatchObject({ nome: 'Publicar a v1.2 do painel', corpo: '' });
		expect(mancheteDoTexto('Reunião às 10:30 com a SETD')).toMatchObject({ nome: 'Reunião às 10:30 com a SETD' });
		expect(mancheteDoTexto('Publicar a v1.2. Avisar a equipe')).toMatchObject({
			nome: 'Publicar a v1.2',
			corpo: 'Avisar a equipe'
		});
	});

	it('quebra de linha logo no início é ignorada; a seguinte corta', () => {
		expect(mancheteDoTexto('\n\nTítulo da tarefa\nDetalhe na segunda linha')).toMatchObject({
			nome: 'Título da tarefa',
			corpo: 'Detalhe na segunda linha',
			corte: 'pontuacao'
		});
		expect(mancheteDoTexto('Título\r\nCorpo')).toMatchObject({ nome: 'Título', corpo: 'Corpo' });
	});

	it('sinal solto no começo sai; o "." do começo fica (".NET")', () => {
		expect(mancheteDoTexto(': Ajustar o filtro. Depois testar')).toMatchObject({
			nome: 'Ajustar o filtro',
			corpo: 'Depois testar'
		});
		expect(mancheteDoTexto('.NET 8 no servidor')).toMatchObject({ nome: '.NET 8 no servidor' });
	});

	it('sinal que deixaria o nome vazio passa para o próximo corte', () => {
		expect(mancheteDoTexto('... Ajustar o filtro. Depois testar')).toMatchObject({
			nome: 'Ajustar o filtro',
			corpo: 'Depois testar'
		});
	});

	it('"?" e "!" ficam no nome; reticências saem inteiras', () => {
		expect(mancheteDoTexto('Como integrar o SEI? Precisamos do token')).toMatchObject({
			nome: 'Como integrar o SEI?',
			corpo: 'Precisamos do token'
		});
		expect(mancheteDoTexto('Urgente!! Corrigir o login')).toMatchObject({ nome: 'Urgente!!', corpo: 'Corrigir o login' });
		expect(mancheteDoTexto('Aguardando... retorno da área')).toMatchObject({
			nome: 'Aguardando',
			corpo: 'retorno da área'
		});
	});

	it('";" corta como ":"', () => {
		expect(mancheteDoTexto('Incluir kpi de demandas; demandas finalizadas')).toMatchObject({
			nome: 'Incluir kpi de demandas',
			corpo: 'demandas finalizadas'
		});
	});
});

describe('mancheteDoTexto — limites de 120 e 30 caracteres', () => {
	it('texto de exatamente 120 caracteres vira nome inteiro; 121 já não', () => {
		expect(mancheteDoTexto(textoCorrido(LIMITE_DO_NOME))).toMatchObject({ corte: 'inteiro' });
		expect(mancheteDoTexto(textoCorrido(LIMITE_DO_NOME + 1))).toMatchObject({
			nome: null,
			corte: 'sem_corte'
		});
	});

	it('pontuação depois do 120º caractere não vira nome', () => {
		const texto = `${textoCorrido(130)}: resto do texto`;
		expect(mancheteDoTexto(texto)).toMatchObject({ nome: null, corpo: texto, corte: 'sem_corte' });
	});

	it('pontuação que deixa um nome de 120 caracteres ainda corta', () => {
		const nome = textoCorrido(LIMITE_DO_NOME);
		expect(mancheteDoTexto(`${nome}. ${textoCorrido(40)}`)).toMatchObject({ nome, corte: 'pontuacao' });
	});

	it('vírgula antes do 30º caractere não corta; a próxima, dentro do limite, sim', () => {
		const texto = `Curto, ${textoCorrido(40)}, ${textoCorrido(150)}`;
		const manchete = mancheteDoTexto(texto);
		expect(manchete.corte).toBe('virgula');
		expect(manchete.nome).toBe(`Curto, ${textoCorrido(40)}`);
	});

	it('vírgula que deixaria nome de mais de 120 caracteres não corta', () => {
		const texto = `${textoCorrido(125)}, ${textoCorrido(60)}`;
		expect(mancheteDoTexto(texto)).toMatchObject({ nome: null, corte: 'sem_corte' });
	});

	it('o chapéu não conta nos 120 caracteres do nome', () => {
		const nome = textoCorrido(110);
		expect(mancheteDoTexto(`${textoCorrido(60)} | ${nome}`)).toMatchObject({ nome, corte: 'inteiro' });
	});
});
