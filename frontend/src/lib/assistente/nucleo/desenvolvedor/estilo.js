// @ts-nocheck
/* O que muda na página enquanto o painel está aberto, e a folha do painel, que mora numa sombra: nenhuma das duas alcança a outra. */
export const PAINEL = 392, VAO = 34, FAIXA = 56, LARGA = 1160;
const LADO = PAINEL + VAO;
/** A página cabe ao lado do painel. O body vira a moldura do que é fixo (gavetas, janelas e avisos se encaixam nele sozinhos) e o respiro dos lados
    diminui; só abaixo de LARGA o conteúdo também encolhe. As listas do app se põem na tela pela medida da janela: a escala delas é desfeita. */
export const daPagina = (escala) => `
html{overflow:hidden}
body{width:calc(100vw - ${LADO}px);height:calc(100vh - ${FAIXA}px);min-height:0;overflow:hidden;contain:layout}
.app-shell{height:100%}
.assistente-modos{display:none}
.app-topnav nav a{padding-left:8px;padding-right:8px}
.app-shell .app-topnav .app-global-search{width:210px}
${innerWidth < 1000 ? '.app-topnav nav a span{display:none}.app-shell .app-topnav .app-global-search{width:170px;min-width:0}' : ''}
main .project-compact-header .project-compact-inner{width:85%}
main [role=dialog]{max-width:100%}
main>div:first-child{padding-left:24px;padding-right:24px;zoom:${escala}}
main>div:first-child :is([popover],.fixed.z-dropdown,.date-context-menu){zoom:${(1 / escala).toFixed(4)}}`;
/** Sem o zoom que mede em pontos da tela (navegador antigo), a página só fica mais justa. */
export const SEM_ZOOM = '';

/* A aparência do mapa da tela (trabalho/proxima-sessao/mapa-da-tela/src/mapa.css). */
export const DO_PAINEL = `
aside,.palavras{pointer-events:auto}
:host{--maxima:#a5003f;--alta:#b04a00;--media:#00695c;--baixa:#5f6670;--fio:#c9ced4;--tinta:#16191d;--cinza:#4a5058;all:initial;color:#16191d;font:12px/16px -apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif;font-variant-numeric:tabular-nums}
*{box-sizing:border-box}
h2,h3,p,ul,ol,dl,dd{margin:0;padding:0}
button{font:inherit;color:inherit;cursor:pointer}
button:focus-visible{outline:2px solid #0b6397;outline-offset:1px}
[hidden]{display:none!important}
.camada{position:fixed;inset:0;z-index:75;pointer-events:none}
.camada div:not(.m){position:absolute;inset:0}
.linhas{position:fixed;inset:0;z-index:91;width:100%;height:100%;pointer-events:none}

/* A espessura e o traço dizem a prioridade sem depender da cor. */
.m{position:absolute;border:1px solid;border-radius:3px}
.m b{position:absolute;left:-1px;top:-11px;padding:0 3px;border:1px solid;border-radius:2px;background:#fff;font-size:9.5px;line-height:10px;font-weight:600;white-space:nowrap}
.m.dentro b{top:-1px}
.m.linha b{top:auto;bottom:0}
.m.junto b{left:auto;right:-1px}
.m u{position:absolute;right:-1px;top:-13px;padding:0 4px;background:var(--tinta);color:#fff;font-size:10px;line-height:13px;text-decoration:none;white-space:nowrap}
.maxima{--c:var(--maxima)}.alta{--c:var(--alta)}.media{--c:var(--media)}.baixa{--c:var(--baixa)}
.m,.m b{border-color:var(--c)}.m b{color:var(--c)}
.m.maxima{border-width:3px;z-index:3;box-shadow:0 0 0 1px #fff}
.m.alta{border-width:2px;z-index:2;box-shadow:0 0 0 1px #fff}
.m.maxima b,.m.alta b{background:var(--c);color:#fff}
.m.media{border-color:color-mix(in srgb,var(--c) 60%,#fff)}
.m.baixa{border-style:dashed}
.m.olhado{outline:2px solid var(--tinta);outline-offset:1px;z-index:4}
.linhas path{fill:none;stroke:var(--c);stroke-width:1}
.linhas .alta,.linhas .maxima{stroke-width:1.5}
.linhas .forte{stroke-width:3}
.linhas .baixa{stroke-dasharray:3 2}
.linhas circle{fill:var(--c)}

/* As palavras: duas linhas curtas, sempre no mesmo lugar. */
.palavras{position:fixed;left:0;right:0;bottom:0;z-index:90;display:grid;grid-template-columns:225fr 295fr 335fr 335fr 280fr;height:${FAIXA}px;border-top:1px solid var(--tinta);background:#fff;cursor:default}
.palavras>div{min-width:0;padding:7px 9px}
.palavras>div+div{border-left:1px solid var(--fio)}
.palavras p{display:flex;align-items:center;gap:6px;height:20px;white-space:nowrap}
.palavras p+p{gap:4px;color:var(--cinza);font-size:11.5px}
.palavras strong,.palavras span{min-width:0;overflow:hidden;font-weight:600;text-overflow:ellipsis}
.palavras span{font-weight:400}
.palavras .p{flex:none;font-size:14px;font-weight:700}
.palavras i{flex:none;font-style:normal}
.palavras em{flex:none;margin-left:3px}
.palavras .ia{color:var(--tinta)}
b{display:inline-block;min-width:22px;padding:0 3px;border:1px solid var(--tinta);border-radius:2px;font-size:11px;line-height:14px;font-weight:600;text-align:center}
.palavras b{flex:none}
em{color:var(--maxima);font-style:normal;font-weight:600}

aside{position:fixed;right:0;top:0;bottom:${FAIXA}px;z-index:90;width:${LADO}px;padding-left:${VAO}px;cursor:default}
.caixa{display:flex;flex-direction:column;height:100%;border-left:1px solid var(--tinta);background:#fff}
.modos{display:flex;margin:10px 12px 4px;border:1px solid #9aa1a9;border-radius:4px;overflow:hidden}
.modos button{flex:1;height:24px;padding:0;border:0;background:#fff}
.modos button:hover{background:#eef0f2}
.modos button[aria-pressed=true]{background:var(--tinta);color:#fff;font-weight:600}
.estado{padding:4px 12px 6px;border-bottom:1px solid var(--fio)}
.estado div{display:flex;height:21px;align-items:center}
dt{flex:none;width:80px;color:var(--cinza)}
.estado dd{flex:1;min-width:0;overflow:hidden;font-weight:600;text-overflow:ellipsis;white-space:nowrap}
.legenda{display:flex;justify-content:space-between;padding:6px 12px;border-bottom:1px solid var(--fio)}
.legenda span{display:flex;align-items:center;gap:6px}
.amostra{flex:none;width:14px;height:10px;border:1px solid var(--c);border-radius:2px}
.amostra.maxima{border-width:3px;background:var(--c)}.amostra.alta{border-width:2px;background:color-mix(in srgb,var(--c) 35%,#fff)}.amostra.baixa{border-style:dashed}

.falas{flex:0 1 auto;max-height:52%;min-height:0;overflow-y:auto;overscroll-behavior:contain;border-bottom:1px solid var(--tinta)}
.falas header{position:sticky;top:0;z-index:1;display:flex;align-items:center;gap:4px;padding:6px 12px 4px;background:#fff}
.falas h2{flex:1;min-width:0;overflow:hidden;font-size:13px;line-height:18px;font-weight:700;text-overflow:ellipsis;white-space:nowrap}
.falas header button{width:22px;height:20px;padding:0;border:1px solid #9aa1a9;border-radius:3px;background:#fff;line-height:16px}
.falas header button:hover:not(:disabled){background:#eef0f2}
.falas header button:disabled{border-color:var(--fio);color:#9aa1a9;cursor:default}
.falas header span{min-width:44px;text-align:center}
.falas dl{padding:0 12px 8px}
.falas dl>div{display:flex;padding:2px 0}
.falas dd{flex:1;min-width:0;overflow-wrap:anywhere}
.falas dd strong{font-weight:600}
.falas dd small{display:block;color:var(--cinza);font-size:11.5px;line-height:15px}
.falas ul{list-style:none}
.falas .c{display:grid;grid-template-columns:14px 1fr auto;align-items:baseline;column-gap:7px}
.falas .c small{grid-column:2/-1}
.falas .c.ganhou>span{font-weight:700}
.falas .linhas-ia{white-space:pre-wrap}

.lista{flex:1 1 0;min-height:120px;overflow-y:auto;overscroll-behavior:contain;padding-bottom:16px}
.lista h2{padding:9px 12px 3px;font-size:12px;line-height:16px;font-weight:700}
.g{display:flex;align-items:center;gap:7px;width:100%;height:22px;padding:0 12px;border:0;background:none;text-align:left}
.g:hover,.i:hover{background:#eef0f2}
.g strong{flex:0 1 auto;max-width:62%;overflow:hidden;font-weight:600;text-overflow:ellipsis;white-space:nowrap}
.g small{flex:1;min-width:0;overflow:hidden;color:var(--cinza);font-size:11.5px;text-overflow:ellipsis;white-space:nowrap}
.g span,.i p span{font-weight:600}
.i{padding:3px 12px 4px 32px}
.i p{display:flex;align-items:center;gap:7px}
.i strong{flex:1;overflow:hidden;font-weight:600;text-overflow:ellipsis;white-space:nowrap}
.i ul{margin-left:21px}
.lista li{display:flex;align-items:baseline;list-style:none;line-height:18px}
.lista li b{flex:none;margin-right:6px}
.lista li span{flex:1}
.lista li i{display:block;color:var(--cinza);font-size:11px;font-style:normal;line-height:14px}
.lista li em{margin-left:8px;font-size:11px;white-space:nowrap}
.soltas{padding:2px 12px 6px 33px}
.soltas li{padding:2px 0}
`;
