/**
 * Põe o assistente na tela de um projeto e devolve como tirá-lo: `const sair = iniciar(ponte); … sair();`
 *
 * O cérebro (nucleo/) guarda estado em módulos, um por página. ciclo.ts prende ouvintes e temporizadores ao projeto aberto e devolve o
 * estado ao começo na saída; por isso uma entrada espera a saída anterior terminar.
 */
import { raiz, mostrarRaiz } from './raiz'; // primeiro: os módulos abaixo procuram o elemento ao carregar
import './assistente.css';
import './seta.css';
import { acabar, comecar, nestaVez, noAlvo, pendentes } from './ciclo';
import type { PonteDoProjeto } from './ponte/tipos';
import { iniciarTela } from './portas/tela';
import { usarProjeto } from './rede';
import * as antecipada from './nucleo/antecipada.js';
import * as barra from './nucleo/barra.js';
import { segurar, soltar } from './nucleo/continuacao.js';
import { paraIA } from './nucleo/conversa.js';
import { AREAS, PESSOAS } from './nucleo/dados.js';
import { iniciarModo } from './nucleo/desenvolvedor/modo.js';
import { lido } from './nucleo/desenvolvedor/painel.js';
import { ditava } from './nucleo/ditado.js';
import { documentosDe, etapasDe, tarefasDe } from './nucleo/loja.js';
import { emUso } from './nucleo/quem-importa.js';
import * as lugar from './nucleo/lugar.js';
import * as maestro from './nucleo/maestro.js';
import { ondeEsta } from './nucleo/ponteiro.js';
import { descarregar } from './nucleo/sessao.js';
import { criarVoz } from './nucleo/voz.js';

/** A escuta: chamar liga e desliga. */
interface Voz {
	(): unknown;
	comando(): void;
	aquecer(): Promise<void>;
}
/* O nucleo/ é JavaScript: os tipos que o compilador tira dos valores padrão dele são estreitos demais. */
const abrirVoz = criarVoz as unknown as (opcoes: Record<string, unknown>) => Voz;

const PREPARANDO = 'Preparando a voz (35 MB). Só na primeira vez; pode falar, eu ouço quando terminar.';
const SEM_DADOS = 'Não consegui carregar os dados do projeto. Clique no lugar da seta para tentar de novo.';
const AREAS_DE_PERTO = 20;
let saindo: Promise<void> = Promise.resolve();

/** O que a voz espera ouvir e sabe corrigir: os nomes que estão na tela. */
function nomesDaTela(): { gente: string[]; itens: string[] } {
	const etapas = etapasDe();
	const tarefas = etapas.flatMap((e) => tarefasDe(e));
	const documentos = documentosDe();
	const semExtensao = (nome: string): string => nome.replace(/\.\w+$/, '').replace(/[-_]/g, ' ');
	return {
		/* A voz espera só parte dos nomes: os do projeto e as áreas de perto vêm antes. */
		gente: [...new Set([...emUso(), ...AREAS.slice(0, AREAS_DE_PERTO), ...PESSOAS, ...AREAS])],
		itens: [
			...etapas.map((e) => e.nome),
			...tarefas.map((t) => t.titulo),
			...documentos.map((d) => semExtensao(d.nome))
		]
	};
}

/** O aviso de que a voz está baixando sai quando ela fica pronta, a não ser que outro recado já tenha tomado o lugar dele. */
function avisoDePreparo(ouvindo: () => boolean): { mudar: (sim: boolean) => void; esquecer: () => void } {
	let mostrando = false;
	const esquecer = (): void => {
		mostrando = false;
	};
	nestaVez(esquecer);
	return {
		esquecer,
		mudar: (sim) => {
			if (sim && !ouvindo()) return; // o microfone foi negado enquanto a voz abria: vale o recado dele
			if (sim) barra.painel({ texto: PREPARANDO, some: false });
			else if (mostrando) barra.painel(null);
			mostrando = sim;
		}
	};
}

function ligarVoz(aoMudar: (ouvindo: boolean) => void): Voz {
	let ouvindo = false;
	const preparo = avisoDePreparo(() => ouvindo);
	return abrirVoz({
		aoPedir: (texto: string, extras: object) => {
			antecipada.fechouPlano();
			soltar();
			return maestro.pedir(texto, { ...extras, origem: 'voz' });
		},
		aoPrever: (texto: string, continua: unknown) =>
			!maestro.ocupado() && antecipada.antecipar(maestro.montarCorpo(texto, continua), maestro.fluxo),
		aoApontar: (plano: unknown) => {
			if (!maestro.ocupado()) antecipada.apontar(plano);
		},
		aoEsquecer: antecipada.esquecerPrevia,
		aoSegurar: segurar,
		aoSoltar: soltar,
		aoParar: () => {
			maestro.parar();
			soltar();
		},
		aoIgnorar: (texto: string) => {
			maestro.faltouOuvir(texto);
			lugar.acabou();
		},
		aoSobrar: maestro.sobrouDaRolagem,
		aoSom: () => {
			lugar.comecou();
			barra.mostrarSom();
		},
		aoCansar: barra.descansar,
		aoMudar: (sim: boolean) => {
			ouvindo = sim;
			aoMudar(sim);
		},
		aoFalhar: (texto: string) => {
			preparo.esquecer();
			barra.descansar(); // o próximo clique na seta tenta de novo, em vez de a mandar embora
			barra.painel({ texto });
		},
		aoPreparar: preparo.mudar,
		entende: maestro.planejarAgora,
		inteira: maestro.emendada,
		lembra: maestro.lembraDisso,
		dirigida: maestro.dirigida,
		manda: maestro.mandaNoFim,
		cancela: maestro.cancelaAgora,
		soVerbo: maestro.soVerboAgora,
		acertar: maestro.acertarOuvido,
		dita: maestro.dita,
		ditava,
		responde: maestro.ehComando,
		esperaSim: maestro.esperaSim,
		ocupado: maestro.ocupado,
		pendente: maestro.temPergunta,
		nomes: nomesDaTela
	});
}

/** Devolve a escuta: chamá-la liga a voz. */
function montar(ponte: PonteDoProjeto): Voz {
	comecar();
	usarProjeto(ponte.projetoId);
	mostrarRaiz();
	nestaVez(descarregar); // o primeiro a entrar é o último a sair: a voz ainda anota ao desligar
	nestaVez(iniciarTela(ponte));
	let ouvindo = false;
	const voz = ligarVoz((sim) => {
		ouvindo = sim;
		barra.mostrarOuvindo(sim);
	});
	/* Digitar: a próxima fala não completa a anterior. */
	const semVoz =
		<A extends unknown[]>(f: (...a: A) => unknown) =>
		(...a: A) => {
			voz.comando();
			return f(...a);
		};
	barra.iniciarBarra({
		pedir: semVoz((texto: string) => maestro.pedir(texto)),
		parar: maestro.parar,
		/* A mão chegou à seta: acorda a IA e, se a voz já está guardada neste navegador, abre o modelo. */
		acordar: () => {
			maestro.acordar();
			void voz.aquecer();
		},
		voz
	});
	noAlvo(raiz, 'input', (e) => lugar.digitou((e.target as HTMLTextAreaElement).value ?? ''), true);
	maestro.aoCalar(() => {
		if (ouvindo) voz();
	});
	nestaVez(() => {
		maestro.parar();
		barra.guardar();
		usarProjeto(null);
	});
	iniciarModo();
	/* Leitura para os testes no navegador automático; não muda nada. */
	if (navigator.webdriver) Object.assign(window, { assistente: { voz, maestro, lido, ondeEsta, pendentes, conversa: paraIA, ouvindo: () => ouvindo } });
	return voz;
}

/** Pessoas, áreas ou tarefas não chegaram: a seta fica no lugar, e ligá-la busca de novo. A página segue como está. */
function montarSemDados(tentar: () => void): void {
	comecar();
	mostrarRaiz();
	barra.iniciarBarra({ pedir: tentar, parar: () => false, acordar: () => undefined, voz: tentar });
	nestaVez(barra.guardar);
}

export function iniciar(ponte: PonteDoProjeto): () => void {
	let fora = false;
	let montado = false;
	let tentando = false;
	const entrar = async (montagem: () => void): Promise<void> => {
		if (montado) saindo = acabar();
		montado = false;
		await saindo;
		if (fora || !ponte.valendo()) return;
		montado = true;
		montagem();
	};
	const tentar = async (): Promise<void> => {
		if (tentando) return;
		tentando = true;
		barra.painel({ texto: 'Carregando os dados do projeto…', some: false });
		try {
			await ponte.tentarDeNovo();
			await entrar(() => montar(ponte)());
		} catch {
			if (!fora) barra.painel({ texto: SEM_DADOS });
		} finally {
			tentando = false;
		}
	};
	ponte.pronta
		.then(
			() => entrar(() => void montar(ponte)),
			() => entrar(() => montarSemDados(() => void tentar()))
		)
		.catch((erro: unknown) => console.error('O assistente não abriu:', erro));
	return () => {
		if (fora) return;
		fora = true;
		if (montado) saindo = acabar();
	};
}
