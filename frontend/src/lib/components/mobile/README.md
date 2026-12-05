# Componentes mobile (`$lib/components/mobile`)

Peças do app mobile (≤767px, `$telaMobile`) no desenho aprovado
(`~/Downloads/ref/HANDOFF-design-mobile.md`). Fonte do sistema, tokens `--ds-color-*`,
alvos de toque ≥44px. O desktop não usa nada daqui.

## Shell: como uma tela vira "mobile"

- `utils/rotasMobile.ts` → `usaShellMobile(caminho, base)` é a lista ÚNICA das rotas com
  desenho mobile: `/dashboard`, `/projetos`, `/projetos/<id>`. Tela nova redesenhada = uma
  linha a mais ali.
- Nessas rotas, no celular, `routes/(app)/+layout.svelte` monta `ShellMobile` no lugar de
  AppTopnav + `<main>` rolável + AppFooter. A página rola o **documento**.
- `ShellMobile` põe `html.shell-mobile` (fundo neutral-50 no `body`, `html` sem fundo, fonte
  `-apple-system, "SF Pro Text", system-ui`, `tabular-nums`, `overscroll-behavior-y: none`,
  títulos h1–h6 herdando a fonte), troca o `theme-color` para #f6f7f8 enquanto montado e
  monta o `AvisoMobile`.
- Variáveis herdadas por tudo: `--menu-base` (base da barra de abas, acima da barra do
  Safari; no app instalado `max(22px, env(safe-area-inset-bottom) - 12px)`), `--borda`
  (margem lateral dos fixos, 20px até 480px de largura) e `--fio-mobile` (#d9dde1).
- A tela é responsável por: `{#if $telaMobile}<MinhaTelaMobile/>{:else}…desktop…{/if}`, o
  próprio topo, padding inferior para não ficar sob a barra
  (`calc(var(--menu-base) + 82px)`) e montar a `BarraAbasMobile`.
- Alturas de tela: `alturaVisivelDaTela()` (`actions/encaixeNaAltura.ts`), nunca `100svh`
  direto (passa da área visível no app instalado); refazer só quando a LARGURA muda.
- Nunca um fixo de largura total colado embaixo (o Safari do iOS 26 vira barra sólida).

Camadas (z-index): barra de abas 30 · aviso 35 · véu do menu de criar 40 · "×" do menu
aberto 45 · folhas 1050.

## Componentes

### `BarraAbasMobile`
Pílula branca (Início `/dashboard`, Projetos `/projetos`, Tarefas `/tarefas`) + "+" de 62.

| prop | tipo | |
|---|---|---|
| `ativa` | `'inicio' \| 'projetos' \| 'tarefas'` | aba atual (`aria-current`, ícone cheio) |
| `onMais` | `() => void` | toque no "+" |
| `rotuloMais?` | `string` = `'Criar'` | nome acessível do "+" |
| `maisAberto?` | `boolean` | menu de criar aberto: "+" vira "×" num círculo neutral-900 (`aria-expanded`). Omitido = "+" abre diálogo |
| `maisOcupado?` | `boolean` | desativa o "+" enquanto carrega |
| `oculta?` | `boolean` | não renderiza (ex.: detalhe da tarefa com campo de comentário fixo) |

```svelte
<BarraAbasMobile ativa="projetos" maisAberto={menuCriar} onMais={() => (menuCriar = !menuCriar)} />
{#if menuCriar}<div class="veu-criar"></div>{/if}
<!-- .veu-criar { position: fixed; inset: 0; z-index: 40;
     background: color-mix(in srgb, var(--ds-color-neutral-50) 82%, transparent); backdrop-filter: blur(6px); } -->
```

### `FolhaInferior`
Bottom sheet: branco, raio 20, alça 36×5, "X" em círculo neutral-100 à esquerda, título
centralizado, ação opcional à direita. Véu preto 40%, foco preso, Esc, toque no véu e arrastar
a alça/cabeçalho fecham. Fica acima do teclado. Linhas dentro dela recuam 20 (`--linha-x`).

| prop | tipo | |
|---|---|---|
| `open` | `boolean` | |
| `titulo` | `string` | título visível e nome do diálogo |
| `onFechar` | `() => void` | |
| `acao?` | `{ rotulo; aoTocar; desativada? }` | ex.: "Limpar" (primary-600) |
| `fixoNoTopo?` | `Snippet` | faixa fixa sob o cabeçalho (busca) |
| `rodape?` | `Snippet` | faixa fixa no fim (botão "Mostrar 777 projetos") |
| `children` | `Snippet` | conteúdo; rola sozinho |

```svelte
<FolhaInferior open={filtros} titulo="Filtros" onFechar={() => (filtros = false)}
  acao={{ rotulo: 'Limpar', aoTocar: limpar }}>
  <div role="radiogroup" aria-label="Ordenar por">
    <LinhaLista rotulo="Mais atrasados" marcada={ordem === 'atraso'} onEscolher={() => (ordem = 'atraso')} />
  </div>
  {#snippet rodape()}<button class="…">Mostrar {total} projetos</button>{/snippet}
</FolhaInferior>
```

### `FolhaPagina`
Formulário em folha de página: véu escuro, folha neutral-50 raio 14, "Cancelar" | título
(+ contexto) | ação. A ação fica neutral-400 e desativada até `podeConfirmar`; então
primary-600 semibold. É um `<form>`: Enter num campo confirma. Sobe com o teclado e rola o
campo focado para a vista. Esc cancela.

| prop | tipo | |
|---|---|---|
| `open` | `boolean` | |
| `titulo` | `string` | |
| `contexto?` | `string` | linha 13 sob o título (nome do projeto) |
| `rotuloConfirmar?` | `string` = `'Adicionar'` | |
| `podeConfirmar` | `boolean` | obrigatórios preenchidos |
| `enviando?` | `boolean` | trava a ação |
| `onCancelar` / `onConfirmar` | `() => void` | |
| `children` | `Snippet` | campos (padding 20 já aplicado) |

```svelte
<FolhaPagina open={nova} titulo="Nova etapa" contexto={projeto.titulo}
  podeConfirmar={nome.trim() !== '' && fim !== null} enviando={salvando}
  onCancelar={() => (nova = false)} onConfirmar={salvar}>
  <input class="…" placeholder="Nome da etapa" bind:value={nome} />
</FolhaPagina>
```

### `AvisoMobile` (toast) — store `$lib/stores/avisoMobile`
Já montado pelo `ShellMobile`; a tela só chama o store. neutral-900, raio 14, altura 52,
acima da barra de abas, check verde, texto semibold, ação "Ver" em primary-300. Some em 4s.

```ts
import { avisoMobile } from '$lib/stores/avisoMobile';
avisoMobile.mostrar({ texto: 'Etapa adicionada', acao: { rotulo: 'Ver', aoTocar: () => destacar(id) } });
avisoMobile.mostrar({ texto: 'Tarefa criada', acao: { rotulo: 'Ver', href: `/projetos/${id}` } });
avisoMobile.fechar();
```
`PedidoDeAviso = { texto; acao?: { rotulo; href?; aoTocar? }; duracaoMs? }`. Tela sem barra de
abas: `document.documentElement.style.setProperty('--aviso-base', '…')` enquanto montada.

### `IconeSituacao`
22pt. Decorativo (`aria-hidden`) a menos que receba `rotulo`.

| prop | tipo | |
|---|---|---|
| `tipo` | `'tarefa' \| 'etapa'` | |
| `situacao` | tarefa: status real (`nao_iniciada`, `em_andamento`, `para_validacao`, `para_ajustes`, `finalizada`); etapa: `SituacaoEtapa` | |
| `rotulo?` | `string` | nome acessível quando não há texto ao lado |
| `tamanho?` | `number` = 22 | |

Etapa: `situacaoDaEtapa(etapa, hojeIsoUtc())` em `$lib/utils/situacaoMobile` (concluída >
vencida > em andamento > não iniciada; vencida = `data_fim < hoje` UTC, não `done`, não
reunião — mesma regra de `services/atraso.py`; em andamento = campo `iniciada`, nunca a data de
início). Rótulos: `ROTULOS_SITUACAO_ETAPA`; tarefa:
`STATUS_LABELS` (`utils/taskStatus.ts`).

```svelte
<IconeSituacao tipo="tarefa" situacao={tarefa.status} />
<IconeSituacao tipo="etapa" situacao={situacaoDaEtapa(etapa, hojeIsoUtc())} />
```

### `ControleSegmentado` (genérico em `T extends string`)
Trilho neutral-100 raio 12; escolhido branco raio 9 com sombra; contagem em neutral-400.
Abas acessíveis (setas, Home/End).

Props: `itens: { valor: T; rotulo; contagem? }[]`, `valor: T`, `onEscolher(valor: T)`,
`rotulo` (nome do grupo), `controla?` (prefixo dos ids dos painéis → `aria-controls`).

```svelte
<ControleSegmentado rotulo="Seções do projeto" valor={aba} onEscolher={(v) => (aba = v)}
  itens={[{ valor: 'resumo', rotulo: 'Resumo' }, { valor: 'etapas', rotulo: 'Etapas', contagem: 13 },
          { valor: 'tarefas', rotulo: 'Tarefas', contagem: 9 }]} />
```

### `ChipEscolha`
36 de altura, borda neutral-200; selecionado primary-700 com texto branco; contagem ao lado.
Props: `rotulo`, `selecionado`, `onEscolher()`, `contagem?`, `modo?: 'unico' | 'multiplo'`
(rádio × `aria-pressed`), `desativado?`. O contêiner leva `role="radiogroup"`/`"group"` + `aria-label`.

```svelte
<div role="radiogroup" aria-label="Tarefas" class="flex gap-2">
  <ChipEscolha rotulo="Abertas" contagem={3} selecionado={abertas} onEscolher={() => (abertas = true)} />
</div>
```

### `PilulaFiltro`
32 de altura, raio 16, borda neutral-200, 15 semibold, chevron. Ativa: primary-50/200/700.
Props: `rotulo`, `ativa?`, `onAbrir()`, `rotuloAcessivel?`.

```svelte
<PilulaFiltro rotulo={situacao ?? 'Situação'} ativa={situacao !== null} onAbrir={() => (folha = 'situacao')} />
```

### `LinhaLista`
Rótulo 17, valor 17 neutral-600, chevron 7×12 neutral-400, mínimo 50, fio 0,5px recuado
(some no `:last-child`; ponha as linhas como filhas diretas do cartão). Link com `href`,
botão com `onEscolher`, texto parado sem os dois.

Props: `rotulo`, `valor?`, `tomValor?: 'padrao' | 'perigo' | 'apagado'`, `href?`,
`onEscolher?`, `marcada?` (escolha única: rádio + check), `chevron?`, `desativada?`,
`semFio?`, snippets `icone?` (22), `detalhe?` (2ª linha 15 neutral-600), `fim?` (avatar,
cadeado…). Recuo lateral: `--linha-x` (16 padrão; 20 dentro da `FolhaInferior`).

```svelte
<div class="rounded-2xl bg-white overflow-hidden">
  <LinhaLista rotulo="Prioridade" valor="Alta" tomValor="perigo" />
  <LinhaLista rotulo="Etapa" valor="Nenhuma" onEscolher={abrirEtapas} />
  <LinhaLista rotulo={etapa.descricao} href={`/projetos/${id}?etapa=${etapa.id}`}>
    {#snippet icone()}<IconeSituacao tipo="etapa" situacao={sit} />{/snippet}
    {#snippet detalhe()}<span class="text-danger-600">Venceu em 19/08</span> · SUPIM{/snippet}
  </LinhaLista>
</div>
```

### `BotaoIconeMobile`
Círculo 36 branco, borda neutral-200 (alvo 44). Props: `rotulo` (aria-label), `icone?:
'voltar' | 'estrela' | 'mais' | 'fechar'` ou `children`, `href?`, `onToque?`,
`pressionado?` (`aria-pressed`; estrela cheia), `abre?: 'dialog' | 'menu'`, `desativado?`.

```svelte
<BotaoIconeMobile icone="voltar" rotulo="Voltar" href="/projetos" />
<BotaoIconeMobile icone="estrela" rotulo="Favoritar" pressionado={favorito} onToque={alternarFavorito} />
<BotaoIconeMobile icone="mais" rotulo="Mais ações" abre="menu" onToque={abrirMenu} />
```

### `BarraProgressoEtapas`
6pt, raio 3, trilho neutral-100, preenchimento primary-600; legenda 13 "N de M etapas" e
"N vencidas" (vermelho semibold) ou "No prazo". Conta em `$lib/utils/progressoEtapas`.
Props: `concluidas`, `total`, `vencidas` (`number | null`), `atrasado?` (`boolean | null`).
Sem o número de vencidas (`vencidas={null}`, cartão da lista de Projetos: a API só diz SE o
projeto está atrasado) a direita vem de `atrasado`: "Com atraso" (vermelho), "No prazo" ou
nada (`null`, ainda não se sabe).

```svelte
<BarraProgressoEtapas concluidas={8} total={13} vencidas={4} />
<BarraProgressoEtapas concluidas={6} total={15} vencidas={null} atrasado={true} />
```

## Tipos e utilitários

- `./tipos.ts`: `AbaMobile`, `ItemSegmentado<T>`, `AcaoDaFolha`, `IconeDoBotaoMobile`.
- `$lib/actions/dialogoMobile`: Esc (só a folha de cima) + trava a rolagem do documento.
- `$lib/utils/folhaArrastar`: regra do arrastar para fechar.
- `$lib/utils/inicioMobile`: `hrefProjetosVigentes(base)` → `/projetos`,
  `hrefProjetosComAtraso(base)` → `/projetos?atraso=atrasado` (valores aceitos por
  `GET /api/projetos`: `atrasado` | `no_prazo`).
