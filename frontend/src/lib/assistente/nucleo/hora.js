// @ts-nocheck
/* Comandos que agem na hora, sem ida à IBM. Só vale quando TODAS as palavras são conhecidas:
   "desce um pouco" age aqui; "desce a etapa de testes" sobra "testes" e segue para a IA. */
import { MAPA, imediata, palavras, simples } from './mapa.js';
import { entender } from './frases.js';
import { acharDocumento, acharEtapa, acharTarefa, cobreTudo } from './procurar.js';

const conjunto = (s = '') => new Set(s.split(' ').filter(Boolean)), partes = Object.entries(MAPA.partes).map(([id, p]) => ({ id, palavras: conjunto(p.palavras) }));
const REGRAS = MAPA.acoes.flatMap((a) => (a.na_hora || []).map((r) => ({ acao: a, grupos: r.tem.map(conjunto), pode: conjunto(r.pode), resto: r.resto, estrito: !!r.estrito, args: { ...a.args, ...r.args }, peso: r.tem.length * 10 + (r.resto ? 0 : 5) + (r.pesa || 0) })));

function unico(achar, t, nome) { const l = achar(t.join(' ')); return l.length === 1 && cobreTudo(t, nome(l[0])) ? l[0].id : null; }
const ACHAR = {
  parte: (t) => partes.find((p) => t.every((w) => p.palavras.has(w)))?.id,
  etapa: (t) => unico(acharEtapa, t, (x) => x.nome), documento: (t) => unico(acharDocumento, t, (x) => x.nome.replace(/[-_.]/g, ' ')),
  item: (t) => ACHAR.etapa(t) || unico(acharTarefa, t, (x) => x.titulo) || ACHAR.documento(t)
};
const trocar = (v, id) => v === '$' ? id : Array.isArray(v) ? v.map((x) => trocar(x, id)) : v;

function casar(r, ws, soltas) {
  if (r.estrito) { const firmes = ws.filter((w) => !palavras.hesitacao.has(w)); if (firmes.length) ws = firmes; }
  const sobra = [], tem = r.grupos.map(() => false);
  for (const w of ws) { let usada = false; r.grupos.forEach((g, i) => { if (g.has(w)) { tem[i] = true; usada = true; } }); if (!usada && !r.pode.has(w) && (r.estrito || !(palavras.neutras.has(w) || palavras.pouco.has(w) || palavras.muito.has(w)))) sobra.push(w); }
  if (tem.includes(false)) return null;
  if (!r.resto) return sobra.length ? null : { acao: r.acao, args: { ...r.args }, peso: r.peso };
  if (!r.grupos.length && (!soltas || ws.some((w) => /^(mais|uma?|outr[ao]s?)$/.test(w)))) return null; // "mais uma etapa" não é ir às etapas
  if (r.resto && r.resto !== 'parte' && sobra.length && ACHAR.parte(sobra)) return null; // "os documentos" é a parte, não um documento
  const busca = sobra.length && r.resto === 'documento' && ws.includes('tela') ? ['tela', ...sobra] : !sobra.length && r.resto === 'documento' && ws.includes('tela') && ws.some((w) => /^(imagem|foto|documento|arquivo)$/.test(w)) ? ['tela'] : sobra, id = busca.length && ACHAR[r.resto](busca); if (!id) return null;
  return { acao: r.acao, args: Object.fromEntries(Object.entries(r.args).map(([k, v]) => [k, trocar(v, id)])), peso: r.peso, comItem: true };
}
const ROLAR = conjunto('desce sobe leva joga manda passa bota poe coloca fim topo comeco inicio final'), ANDA = conjunto('desce descer desca sobe subir suba rola rolar scrolla vai ir volta voltar mostra mostrar abre abrir fecha fechar esconde esconder expande encolhe copia passa ver leva recolhe');
const VERBO_DE_ROLAR = /^(?:desc|desse|desce|sob|sub|rol|scroll)/, NAO_SOLTO = /^(?:n[ãa]o|ah|opa)\s*,\s*/iu;
/* "Não, muito, lá pra cima": o "não" reclama do quanto andou. Só para rolar, e só com a vírgula: "não desce" não é ordem. */
function um(t, soltas) { const a = umSo(t, soltas); if (a || !NAO_SOLTO.test(t)) return a; const b = umSo(t.replace(NAO_SOLTO, ''), soltas); return b?.acao.funcao === 'tela_rolar' ? b : null; }
function umSo(t, soltas) {
  const ws = simples(t).split(' ').filter(Boolean); if (!ws.length || ws.length > 14 || palavras.perguntas.has(ws[0]) || (!soltas && ws.includes('baixa'))) return null; // "abre a ata e baixa" não é descer a página
  if (/\b(ess[ae]|ela|ele)\b/.test(ws.join(' ')) && !/\b(pagina|tela|parte|secao)\b/.test(ws.join(' ')) && ws.some((w) => ROLAR.has(w))) return null; // "leva essa pro fim" é mudar a etapa de lugar
  if (/^volta/.test(ws[0]) && ws.some((w) => partes.some((p) => p.palavras.has(w))) && !ws.some((w) => ['pra', 'para', 'pro', 'pras', 'pros', 'nas', 'nos', 'na', 'no', 'ate'].includes(w))) return null; // "volta a descrição" é desfazer
  const l = REGRAS.filter((r) => !['sim', 'nao'].includes(r.acao.controle)).map((r) => casar(r, ws, soltas)).filter(Boolean).sort((a, b) => b.peso - a.peso);
  if (!l.length || (l[1] && l[1].peso === l[0].peso && l[1].acao !== l[0].acao)) return null; // "de cima pra baixo": deixa para a IA
  const a = l[0]; if (a.acao.funcao === 'tela_rolar') a.args.quanto = ws.some((w) => palavras.pouco.has(w)) ? 'pouco' : ws.some((w) => palavras.muito.has(w)) || ws.includes('mais') && ws.some((w) => VERBO_DE_ROLAR.test(w)) ? 'muito' : 'normal';
  return a;
}
/* Só navegação e botões: palavras conhecidas, em qualquer ordem. */
function andar(texto, soltas) {
  const inteiro = um(texto, soltas); if (inteiro) return [inteiro];
  const pedacos = texto.split(/\s*(?:,|;|\se depois\s|\sdepois\s|\se aí\s|\se\s)\s*/iu).filter((x) => simples(x)); if (pedacos.length < 2 || pedacos.length > 4) return null;
  const l = pedacos.map((x) => um(x, false)); return l.every((x) => x && !x.acao.controle) ? l : null;
}
const comoPedido = (x) => ({ acao: x.acao, funcao: x.acao.funcao || 'tela_acionar', args: x.acao.acionar ? { botao: x.acao.acionar } : x.args });
const parteDeAndar = (t) => { const ws = simples(t).split(' '), x = ws.some((w) => ANDA.has(w)) && !ws.includes('deixa') && um(t, false); return x && !x.acao.controle && !palavras.perguntas.has(simples(t).split(' ')[0]) ? comoPedido(x) : null; };
/** Lista de ações para fazer já, ou null. soltas: aceita só o nome de uma parte ("etapas"). tela: de telaAgora(); sem ela, só navegação. */
export function naHora(texto, { soltas = true, tela = null } = {}) {
  const nav = andar(texto, soltas); if (!tela || (nav && !nav.some((x) => x.comItem))) return nav;
  return entender(texto, tela, parteDeAndar)?.plano.map((x) => ({ ...x, comItem: true })) || nav; // "leva essa tarefa pra homologação" não é ir até a homologação
}
/** Para a voz, com a fala ainda em andamento: { plano: [{ funcao, args }], completo } ou null. Não muda nada.
    completo: true, pode soltar já; false, o plano vale, mas a pessoa ainda pode dizer algo que o muda. */
export function planejar(texto, tela) {
  if (ehComandoCurto(texto)) { const l = andar(texto, false); return l ? { plano: l.map(comoPedido), completo: true } : null; }
  const r = tela && entender(texto, tela, parteDeAndar); if (r) return { plano: r.plano.map(({ funcao, args }) => ({ funcao, args })), completo: r.completo };
  const nav = andar(texto, false); return nav && { plano: nav.map(comoPedido), completo: !nav.some((x) => x.comItem) };
}
/** A fala inteira é andar pela página? */
export const soRola = (t) => { const l = andar(t, false); return !!l && l.every((x) => x.acao.funcao === 'tela_rolar'); };
const controle = (nome) => { const rs = REGRAS.filter((r) => r.acao.controle === nome); return (t) => { const ws = simples(t).split(' ').filter(Boolean); return ws.length > 0 && rs.some((r) => casar(r, ws)); }; };
export const ehNao = controle('nao'), ehParar = controle('parar'), ehDesfazer = controle('desfazer'), ehRefazer = controle('refazer'), ehCalar = controle('calar');
const parecSim = controle('sim'); export const ehSim = (t) => !ehNao(t) && parecSim(t);
/** Para a voz: dá para soltar logo, sem esperar a pessoa continuar? */
export const ehComandoCurto = (t) => { if (ehParar(t) || ehDesfazer(t) || ehRefazer(t) || ehCalar(t)) return true; const l = naHora(t, { soltas: false }); return !!l && l.every((x) => !x.comItem && x.acao.funcao && imediata(x.acao.funcao)); };
