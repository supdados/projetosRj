// @ts-nocheck
/* O que falta em mapa/acoes.json para ligar cada ação a um item da página: lugares a mais e quando a ação vale naquele item.
   Tudo por data-ref (portas/tela.ts) ou pelo nome do botão: nada depende de posição. */
const texto = (e) => e.textContent.trim(), ref = (r) => `[data-ref="${r}"]`, campo = (letra, c) => `[data-ref^="${letra}"][data-ref$=".${c}"]`, linha = (letra) => `[data-ref^="${letra}"]:not([data-ref*="."])`;
const METAS = ['objetivo', 'resultado', 'indicadores'].map((c) => ref(`projeto.${c}`)), LINHAS = [linha('e'), linha('t')];
const MENUS = [ref('projeto.area'), ...METAS, campo('e', 'responsaveis'), ...['status', 'prioridade', 'tipo', 'responsaveis'].map((c) => campo('t', c))];
/** Lugares a mais, para ações que não têm seletor no mapa ou têm só parte deles. */
export const LUGARES = {
  'ir.parte': ['main h2', 'main h3'], 'ir.item': LINHAS, 'tela.fechar': ['[role=dialog] [aria-label^=Fechar]', '[role=listbox].z-dropdown', '.date-context-menu'], 'assistente.parar_de_ouvir': ['.ninho'],
  'eegd.apagar': METAS, 'link.tirar': ['[data-ref^="link:"]:not([data-ref="link:novo"])'], 'observacao.reescrever': [ref('projeto.observacao')], 'observacao.apagar': [ref('projeto.observacao')],
  'etapa.deslocar': [linha('e')], 'etapa.concluir': [campo('e', 'status')], 'etapa.reabrir': [campo('e', 'status')],
  'tarefas.esconder': ['[aria-labelledby="stage-quick-add-title"] [aria-label^=Fechar]'], 'tarefa.mover': [linha('t')], 'tarefa.trocar': [campo('t', 'responsaveis')], 'opcoes.abrir': MENUS
};
const VAZIO = /^(?:—|-|\+?\s*(?:não (?:definid|informad)[oa]s?|sem .*|adicionar.*|defina .*|vazio)?)$/i, cheio = (e) => !VAZIO.test(texto(e)), concluida = (e) => /^Conclu[íi]d[ao]$/i.test(texto(e)), nao = (f) => (e) => !f(e);
/* O estado de abrir e fechar fica no botão, que pode ser o próprio item, estar dentro dele ou em volta. */
const aberto = (e) => (e.closest('[aria-expanded]') || e.querySelector('[aria-expanded]'))?.getAttribute('aria-expanded') === 'true';
const ouvindo = (e) => e.getAttribute('aria-pressed') === 'true', reabrir = (e) => /reabrir/i.test(texto(e));
/** Ações do mesmo item que não valem ao mesmo tempo. */
export const VALE = {
  'assistente.escrever': (e) => !e.matches('.com-seta .corpo'), // na mão da pessoa, a seta não é botão
  'projeto.concluir': nao(reabrir), 'projeto.reabrir': reabrir, 'observacao.expandir': nao(aberto), 'observacao.encolher': aberto,
  'etapa.status': nao(concluida), 'etapa.concluir': nao(concluida), 'etapa.reabrir': concluida, 'assistente.falar': nao(ouvindo), 'assistente.parar_de_ouvir': ouvindo,
  'eegd.apagar': cheio, 'link.tirar': cheio, 'link.abrir': cheio, 'observacao.apagar': (e) => !e.querySelector('.quadro.sem')
};
/** Têm botão só às vezes, mas valem sempre, faladas. */
export const GERAIS = new Set(['rolar.descer', 'assistente.parar', 'assistente.desfazer']);
/** Em que grupo da lista o item entra: o primeiro que servir. Antes destes vem a camada aberta; sem nenhum, vale o título mais próximo acima dele. */
export const GRUPOS = [
  ['.carta, .corpo', 'balao', 'Seta do assistente'], ['.app-topnav, .ninho', 'alto', 'Faixa do alto'],
  ['.project-header, .project-compact-header', 'cabecalho', 'Cabeçalho do projeto'], [ref('projeto.observacao'), 'observacao', 'Observação'], [ref('projeto.documentos'), 'documentos', 'Documentos'], ['[data-ref^="link:"]', 'links', 'Links'], ['.rascunho', 'rascunho', 'Rascunho']
];
export const SOLTOS = '.carta, .corpo, .pointer-events-none.z-toast', CAMPOS = {
  titulo: 'Título', descricao: 'Descrição', status: 'Status', prioridade: 'Prioridade', tipo: 'Tipo', especial: 'Projeto especial', datas: 'Datas do projeto', area: 'Área Responsável', orgao: 'Órgão', sei: 'Processo SEI', objetivo: 'Objetivo', resultado: 'Resultado esperado', indicadores: 'Indicadores',
  observacao: 'Texto da observação', documentos: 'Documentos', 'link:github': 'GitHub', 'link:documentacao': 'Documentação', 'link:produto': 'Produto', 'link:novo': 'Adicionar link', nome: 'Descrição', comentario: 'Comentário', responsaveis: 'Responsável', inicio: 'Data Início', fim: 'Data Fim',
  tarefas: 'Tarefas', lixeira: 'Lixeira', comentarios: 'Comentários', 'nova-tarefa': 'Adicionar tarefa', arquivar: 'Arquivar concluídas', nova: 'Adicionar etapa', opcoes: 'Opções', relacionados: 'Projetos Relacionados', importar: 'Importar Modelo', concluir: 'Concluir Projeto'
};
