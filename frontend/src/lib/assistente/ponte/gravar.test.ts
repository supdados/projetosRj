import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as R from '../portas/regras';
import { atual, calado, espiar, gravando, idReal, por, porQueNaoVolta, tab, tarefasDe, temVolta, tirar, voltar } from '../portas/loja';
import { AREAS, PESSOAS } from '../portas/dados';
import { gravou } from './gravar';
import type { Mudanca } from './tabelas';
import { documentoFalso, etapaFalsa, PonteFalsa, situacaoNoServidor, tarefaFalsa } from './ponteFalsa';

let p: PonteFalsa;
const comTarefas = (): PonteFalsa =>
	new PonteFalsa(undefined, [
		tarefaFalsa(31, 11, { assignees: [{ id: 2, name: 'Bruno Lima', initials: '', subtitle: 'SUPIM' }] }),
		tarefaFalsa(32, 11, { prioridade: 'alta', tipo_pedido: 'implementacao' })
	]).ligar();
/** O que o servidor tem, para comparar antes e depois. */
const servidor = (): unknown => structuredClone([p.dados.project, p.dados.etapas, p.tarefas.lista?.toSorted((a, b) => a.id - b.id)]);
const fazer = async (f: () => void): Promise<Mudanca[]> => {
	const m = gravando(f);
	expect(await gravou(m)).toEqual([]);
	await p.fila.parada();
	return m;
};

beforeEach(() => {
	p = comTarefas();
});
afterEach(() => p.sair());

describe('espelho', () => {
	it('traz o projeto com os rótulos da tela, e nomes repetidos ganham sobrenome', () => {
		expect(atual()).toMatchObject({ id: 'p1200', titulo: 'Portal', prioridade: 'Média', area: 'SUBDGD', etapas: ['e11', 'e12', 'e13'] });
		expect(tab.etapas.e12).toMatchObject({ numero: '1200.2', status: 'Não iniciada', responsaveis: ['SUPIM'] });
		expect(tarefasDe(tab.etapas.e11).map((t) => [t.titulo, t.prioridade])).toEqual([['Tarefa 32', 'Alta'], ['Tarefa 31', null]]);
		expect(PESSOAS).toEqual(['Ana Souza - SUBDGD', 'Bruno Lima', 'Ana Souza - SUPIM']);
		expect(AREAS).toEqual(['SUBDGD', 'SUPIM', 'ASSCOM - SUBDGD', 'ASSCOM - SUPIM', 'Outras áreas']);
	});
	it('acompanha o clique da pessoa e mantém o que não mudou', () => {
		const outra = tab.etapas.e12;
		p.mudarEtapa(11, { descricao: 'Clicada' });
		p.fila.remontar();
		expect(tab.etapas.e11.nome).toBe('Clicada');
		expect(tab.etapas.e12).toBe(outra);
	});
	it('espiar e o que é só do espelho não gravam', async () => {
		espiar(() => R.mudarEtapa('e11', { nome: 'X' }));
		espiar(() => gravando(() => R.mudarEtapa('e11', { nome: 'X' })));
		calado(() => por('projetos', 'p1200', { titulo: 'Y' }));
		await p.fila.parada();
		expect(p.chamadas).toEqual([]);
		expect(tab.etapas.e11.nome).toBe('Etapa 11');
	});
});

/** Cada mudança: o que se faz, as chamadas, e o Desfazer deixando o servidor como estava. */
const MUDANCAS: [string, () => void, unknown[][]][] = [
	['nome da etapa', () => R.mudarEtapa('e11', { nome: 'Nova' }), [['campoDaEtapa', 11, 'descricao', 'Nova']]],
	['comentário', () => R.mudarEtapa('e11', { comentario: 'Oi' }), [['comentarioDaEtapa', 11, 'Oi']]],
	['início, e o fim acompanha', () => R.mudarEtapa('e11', R.datasNovas(tab.etapas.e11, { inicio: '2027-01-11' })), [['campoDaEtapa', 11, 'data_inicio', '2027-01-11']]],
	['só o início', () => R.mudarEtapa('e11', { inicio: '2027-01-06' }), [['campoDaEtapa', 11, 'data_inicio', '2027-01-06'], ['campoDaEtapa', 11, 'data_fim', '2027-01-08']]],
	['só o fim', () => R.mudarEtapa('e11', { fim: '2027-01-15' }), [['campoDaEtapa', 11, 'data_fim', '2027-01-15']]],
	['sem fim', () => R.mudarEtapa('e11', { fim: null }), [['campoDaEtapa', 11, 'data_fim', null]]],
	['áreas', () => R.mudarEtapa('e11', { responsaveis: ['SUPIM', 'ASSCOM - SUPIM'] }), [['areasDaEtapa', 11, [{ area_id: 11, label: 'SUPIM' }, { area_id: 13, label: 'ASSCOM - SUPIM' }]]]],
	['situação', () => R.statusEtapa('e12', 'Concluída'), [['situacaoDaEtapa', 12, 'Concluída']]],
	['ordem', () => R.moverEtapa('e13', 0), [['ordemDasEtapas', [13, 11, 12]]]],
	['nome e prioridade da tarefa', () => R.mudarTarefa('t31', { titulo: 'Outra', prioridade: 'Urgente' }), [['camposDaTarefa', 31, { descricao: 'Outra', prioridade: 'urgente' }]]],
	['status da tarefa', () => R.mudarTarefa('t31', { status: 'Em andamento' }), [['statusDaTarefa', 31, 'em_andamento']]],
	['pessoas da tarefa', () => R.mudarTarefa('t31', { responsaveis: ['Bruno Lima', 'Ana Souza - SUPIM'] }), [['pessoasDaTarefa', 31, [2, 3]]]],
	['tarefa para outra etapa', () => R.moverTarefa('t31', 'e11', 'e13'), [['moverTarefa', 31, 13]]],
	['campos do projeto num pedido só', () => R.mudarProjeto({ titulo: 'P', descricao: '', prioridade: null, status: 'Suspenso' }), [['projeto', { titulo: 'P', short_description: null, prioridade: null, status: 'Suspenso' }]]],
	['área do projeto', () => R.mudarProjeto({ area: 'SUPIM' }), [['projeto', { orgao_id: 11 }]]],
	['processo SEI', () => R.mudarProjeto({ sei: [...atual().sei, 'SEI-1/2/2026'] }), [['projeto', { sei_processes: ['SEI-430001/000120/2026', 'SEI-1/2/2026'] }]]],
	['links fixos', () => R.mudarProjeto({ links: { produto: 'https://p.example.com' } }), [['projeto', { github_link: null, product_link: 'https://p.example.com' }]]],
	['link personalizado', () => R.mudarProjeto({ personalizados: [] }), [['projeto', { custom_links: [] }]]],
	['EEGD', () => R.mudarProjeto({ objetivo: '1- Governança', resultado: 'Qualificada', indicadores: ['Cidades'] }), [['projeto', { objetivo_id: 1, resultado_esperado_id: 5, indicadores_ids: [8] }]]]
];

describe('gravação', () => {
	it.each(MUDANCAS)('%s: grava pela rota certa e volta ao que era', async (_nome, mudar, chamadas) => {
		const antes = servidor();
		const m = await fazer(mudar);
		expect(p.chamadas).toEqual(chamadas);
		expect(temVolta(m)).toBe(true);
		expect(await gravou(voltar(m))).toEqual([]);
		expect(servidor()).toEqual(antes);
	});
	it('fim de semana volta como estava, pela rota que não o leva para a segunda', async () => {
		p.mudarEtapa(11, { data_inicio: '2027-01-02' });
		p.fila.remontar();
		const m = await fazer(() => R.mudarEtapa('e11', { inicio: '2027-01-05' }));
		await gravou(voltar(m));
		expect(p.etapa(11)).toMatchObject({ data_inicio: '2027-01-02', data_fim: '2027-01-08' });
	});
	it('finaliza as tarefas antes de concluir a etapa', async () => {
		await fazer(() => {
			R.abertas(tab.etapas.e11).forEach((t) => R.mudarTarefa(t.id, { status: 'Finalizada' }));
			R.statusEtapa('e11', 'Concluída');
		});
		expect(p.nomesDasChamadas()).toEqual(['statusDaTarefa', 'statusDaTarefa', 'situacaoDaEtapa']);
	});
	it('reabre a etapa antes de editar', async () => {
		p.mudarEtapa(11, { iniciada: true, done: true });
		p.fila.remontar();
		await fazer(() => {
			R.statusEtapa('e11', 'Iniciada');
			R.mudarEtapa('e11', { nome: 'De novo' });
		});
		expect(p.nomesDasChamadas()).toEqual(['situacaoDaEtapa', 'campoDaEtapa']);
	});
	it('conclui o projeto, desfaz reabrindo e refaz', async () => {
		p.dados.etapas.forEach((e) => p.mudarEtapa(e.id, { iniciada: true, done: true }));
		p.fila.remontar();
		const m = await fazer(() => R.mudarProjeto({ status: 'Finalizado' }));
		expect(() => R.mudarProjeto({ titulo: 'X' })).toThrow('finalizado');
		await gravou(voltar(m));
		expect(p.chamadas).toEqual([['concluir'], ['projeto', { status: 'Vigente' }]]);
	});
	it('exclui documento e o traz de volta', async () => {
		p.dados = { ...p.dados, documentos: [documentoFalso(7)] };
		p.fila.remontar();
		const m = await fazer(() => {
			por('projetos', 'p1200', { documentos: [] });
			tirar('documentos', 'd7');
		});
		await gravou(voltar(m));
		expect(p.nomesDasChamadas()).toEqual(['excluirDocumento', 'restaurarDocumento']);
		expect(atual().documentos).toEqual(['d7']);
	});
});

describe('criar e excluir', () => {
	it('o id provisório vira o de verdade em todo lugar, e quem o guardou acha o item', async () => {
		let etapa = '';
		let tarefa = '';
		const m = await fazer(() => {
			etapa = R.novaEtapa({ nome: 'Carga', inicio: '2027-02-01', fim: '2027-02-05', responsaveis: ['SUPIM'] }, 'e12');
			R.statusEtapa(etapa, 'Iniciada');
			tarefa = R.novaTarefa(etapa, { titulo: 'Rodar', responsaveis: ['Ana Souza - SUPIM'] });
		});
		expect(p.nomesDasChamadas()).toEqual(['criarEtapa', 'criarTarefa', 'ordemDasEtapas']);
		expect(idReal(etapa)).toBe('e5000');
		expect(tab.etapas[etapa]).toBe(tab.etapas.e5000);
		expect(Object.keys(tab.etapas)).toEqual(['e11', 'e5000', 'e12', 'e13']);
		expect(tab.etapas.e5000.tarefas).toEqual([idReal(tarefa)]);
		expect(m.some((x) => x.id === etapa)).toBe(false);
		expect(situacaoNoServidor(p, 5000)).toBe('Iniciada');
	});
	it('muda o que acabou de criar sem esperar o servidor', async () => {
		const criou = gravando(() => R.novaTarefa('e11', { titulo: 'Nova' }));
		const id = criou.find((m) => !m.campo)!.id;
		const mudou = gravando(() => R.mudarTarefa(id, { status: 'Finalizada' }));
		expect(await gravou([...criou, ...mudou])).toEqual([]);
		expect(p.chamadas.at(-1)).toEqual(['statusDaTarefa', 5000, 'finalizada']);
	});
	it('desfaz e refaz a criação', async () => {
		const m = await fazer(() => R.novaEtapa({ nome: 'Carga', responsaveis: ['SUPIM'] }));
		await gravou(voltar(m));
		expect(p.dados.etapas).toHaveLength(3);
		await gravou(voltar(m.map((x) => ({ ...x, antes: x.depois, depois: x.antes })).reverse()));
		expect(p.dados.etapas.at(-1)).toMatchObject({ id: 5001, descricao: 'Carga' });
		expect(m.find((x) => !x.campo)!.id).toBe('e5001');
		expect(atual().etapas).toEqual(['e11', 'e12', 'e13', 'e5001']);
	});
	it('exclusão não tem volta, e a etapa solta as tarefas em vez de excluí-las', async () => {
		const m = await fazer(() => R.excluirEtapa('e11'));
		expect(p.chamadas).toEqual([['excluirEtapa', 11]]);
		expect(temVolta(m)).toBe(false);
		expect(porQueNaoVolta(m)).toBe('Exclusão não tem volta.');
		expect(voltar(m)).toEqual([]);
		expect(atual().etapas).toEqual(['e12', 'e13']);
	});
	it('não desfaz a criação de uma etapa que já ganhou tarefa de outra pessoa', async () => {
		const m = await fazer(() => R.novaEtapa({ nome: 'Carga', responsaveis: ['SUPIM'] }));
		p.tarefas.por(tarefaFalsa(77, 5000));
		p.fila.remontar();
		expect(temVolta(m)).toBe(false);
	});
});

describe('quando não dá certo', () => {
	it('no meio de várias: o que gravou fica, o que não gravou volta, com o motivo do servidor', async () => {
		p.recusar('comentarioDaEtapa', 'Não é possível editar comentários.');
		const m = gravando(() => R.mudarEtapa('e11', { nome: 'Fica', comentario: 'Volta' }));
		expect(tab.etapas.e11).toMatchObject({ nome: 'Fica', comentario: 'Volta' });
		const [falha] = await gravou(m);
		expect(falha.motivo).toBe('Não é possível editar comentários.');
		expect(falha.mudancas.map((x) => x.campo)).toEqual(['comentario']);
		expect(tab.etapas.e11).toMatchObject({ nome: 'Fica', comentario: '' });
	});
	it('criação recusada some do espelho e leva junto o que dependia dela', async () => {
		p.recusar('criarEtapa', 'Sem acesso.');
		const criou = gravando(() => R.novaEtapa({ nome: 'Carga', responsaveis: ['SUPIM'] }));
		const id = criou.find((m) => !m.campo)!.id;
		const tarefa = gravando(() => R.novaTarefa(id, { titulo: 'Rodar' }));
		expect((await gravou([...criou, ...tarefa])).map((f) => f.motivo)).toEqual(['Sem acesso.', 'Sem acesso.']);
		expect(p.nomesDasChamadas()).toEqual(['criarEtapa']);
		expect(tab.etapas[id]).toBeUndefined();
		expect(atual().etapas).toEqual(['e11', 'e12', 'e13']);
	});
	it('uma falha não segura os lotes seguintes', async () => {
		p.recusar('campoDaEtapa', 'Não.');
		const a = gravando(() => R.mudarEtapa('e11', { nome: 'A' }));
		const b = gravando(() => R.mudarEtapa('e12', { nome: 'B' }));
		expect(await gravou(a)).toHaveLength(1);
		expect(await gravou(b)).toEqual([]);
		expect(p.etapa(12).descricao).toBe('B');
	});
	it('recusa no meio da ação não deixa nada mudado', () => {
		p.tarefas.por(tarefaFalsa(33, 11, { permissions: { can_finalize: false } }));
		p.fila.remontar();
		expect(() => gravando(() => R.abertas(tab.etapas.e11).forEach((t) => R.mudarTarefa(t.id, { status: 'Finalizada' })))).toThrow('Apenas o criador da tarefa');
		expect(tab.tarefas.t31.status).toBe('Não iniciada');
		expect(p.chamadas).toEqual([]);
	});
});

describe('com outra gente mexendo', () => {
	it('o que outra pessoa pôs no meio da fila não se perde', async () => {
		p.antesDe.campoDaEtapa = () => {
			p.mudarProjeto({ sei_processes: ['SEI-430001/000120/2026', 'SEI-9/9/2026'] });
			p.mudarEtapa(13, { descricao: 'Clicada' });
		};
		const m = [...gravando(() => R.mudarEtapa('e11', { nome: 'A' })), ...gravando(() => R.mudarProjeto({ sei: [...atual().sei, 'SEI-1/2/2026'] }))];
		expect(await gravou(m)).toEqual([]);
		expect(p.dados.project.sei_processes).toEqual(['SEI-430001/000120/2026', 'SEI-1/2/2026', 'SEI-9/9/2026']);
		expect(tab.etapas.e13.nome).toBe('Clicada');
	});
	it('o Desfazer tira só o que ele pôs', async () => {
		const m = await fazer(() => R.mudarProjeto({ sei: [...atual().sei, 'SEI-1/2/2026'], titulo: 'Dele' }));
		p.mudarProjeto({ sei_processes: [...p.dados.project.sei_processes!, 'SEI-9/9/2026'], titulo: 'De outra pessoa' });
		p.fila.remontar();
		await gravou(voltar(m));
		expect(p.dados.project).toMatchObject({ sei_processes: ['SEI-430001/000120/2026', 'SEI-9/9/2026'], titulo: 'De outra pessoa' });
	});
	it('etapa criada por outra pessoa fica onde estava quando ele reordena', async () => {
		p.antesDe.campoDaEtapa = () => (p.dados = { ...p.dados, etapas: [p.etapa(11), etapaFalsa(99), p.etapa(12), p.etapa(13)] });
		const m = [...gravando(() => R.mudarEtapa('e11', { nome: 'A' })), ...gravando(() => R.moverEtapa('e13', 0))];
		await gravou(m);
		expect(p.chamadas.at(-1)).toEqual(['ordemDasEtapas', [13, 11, 99, 12]]);
	});
	it('trocar de projeto com a fila andando grava no projeto certo e não toca no novo', async () => {
		const velho = p;
		gravando(() => R.novaTarefa('e12', { titulo: 'Do velho' }));
		gravando(() => R.mudarEtapa('e11', { nome: 'Do velho' }));
		velho.sair();
		p = new PonteFalsa([etapaFalsa(21)]).ligar();
		await velho.fila.parada();
		expect(velho.nomesDasChamadas()).toEqual(['criarTarefa', 'campoDaEtapa']);
		expect(p.chamadas).toEqual([]);
		expect(Object.keys(tab.etapas)).toEqual(['e21']);
	});
});
