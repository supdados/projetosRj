# Componentes mobile (`$lib/components/mobile`)

Peças do app mobile (≤767px, `$telaMobile`) no desenho aprovado
(`~/Downloads/projetosrj-mobile/CONHECIMENTO.md`). Fonte do sistema, tokens `--ds-color-*`,
alvos de toque ≥44px. O desktop não usa nada daqui.
Os nomes das prioridades moram só em `$lib/utils/taskLabels` (`PRIORIDADE_LABEL`, `SEM_PRIORIDADE`,
`OPCOES_DE_PRIORIDADE`), comum ao desktop.

## Shell: como uma tela vira "mobile"

- `utils/rotasMobile.ts` → `usaShellMobile(caminho, base)` é a lista ÚNICA das rotas com
  desenho mobile: `/dashboard`, `/projetos`, `/projetos/<id>`, `/projetos/pendentes`, `/colecoes`, `/colecoes/<id>`, `/tarefas`, `/busca`, `/notificacoes`,
  `/conta/ajustes`, `/administracao` e `/admin/*`. Tela nova redesenhada = uma
  linha a mais ali.
- Nessas rotas, no celular, `routes/(app)/+layout.svelte` monta `ShellMobile` no lugar de
  AppTopnav + `<main>` rolável + AppFooter. A página rola o **documento**.
- `ShellMobile` põe `html.shell-mobile` (fundo `--fundo-mobile` no `body`, `html` sem fundo,
  fonte `-apple-system, "SF Pro Text", system-ui`, `tabular-nums`, `overscroll-behavior-y: none`,
  títulos h1–h6 herdando a fonte), troca o `theme-color` para a cor do fundo enquanto montado
  (lida já resolvida em `#rrggbb` por `corEmHexadecimal`, `$lib/utils/corResolvida`: o fundo é
  `color-mix()`) e monta o `AvisoMobile`.
- Variáveis herdadas por tudo: `--menu-base` (base da barra de abas, acima da barra do
  Safari; no app instalado `max(22px, env(safe-area-inset-bottom) - 12px)`), `--borda`
  (margem lateral dos fixos, 20px até 480px de largura), `--topo-titulo-mobile` (abaixo) e as
  do tema claro (mais abaixo).
- **Topo da tela (22/12/2026):** toda tela fora do Início tem a seta de voltar e o título NA MESMA LINHA,
  com as ações à direita: `TopoMobile`. A seta nunca fica sozinha. Título de página em 28; nome escrito por
  alguém (projeto, coleção, usuário) em 22, até 3 linhas (`nome`). No projeto, com o ID antes, em cinza
  ("3 - Painel DEGASE", `codigo`), preso à 1ª palavra para nunca ficar sozinho numa linha. Com `codigo`, a
  letra é a maior entre 22, 20 e 18 (até 359px: 18, 17 e 16) que não parte palavra e mostra o nome inteiro;
  se nenhum tamanho evita o "…", fica o maior que não parte palavra. Hífen só na palavra que não cabe nem no
  menor (`utils/tituloDoTopo`, medido por `actions/ajustarTitulo` antes da primeira pintura). `titulo` nulo =
  carregando: `linhasCinza` faixas na altura das linhas do nome (padrão 1). Na Busca, o campo faz o papel do título.
  A tela usa `padding-top: var(--topo-titulo-mobile)` (= área segura + 24). O Safari do iOS 26 desenha sob
  a barra de status uma borda suave (desfoque) que avança ~20px página adentro mesmo parada; com
  o título a 10–12px o alto das letras ficava embaçado (07/12). Topo
  sticky (Início, Busca) não sofre: o Safari pinta a barra de status com a cor dele.
- A tela é responsável por: `{#if $telaMobile}<MinhaTelaMobile/>{:else}…desktop…{/if}`, o
  próprio topo, padding inferior para não ficar sob a barra
  (`calc(var(--menu-base) + 82px)`) e montar a `BarraAbasMobile`.
- Alturas de tela: `alturaVisivelDaTela()` (`actions/encaixeNaAltura.ts`), nunca `100svh`
  direto (passa da área visível no app instalado); refazer só quando a LARGURA muda.
- Nunca um fixo de largura total colado embaixo (o Safari do iOS 26 vira barra sólida).

Camadas (z-index): barra de abas 30 · aviso 35 · véu do menu de criar 40 · "×" do menu
aberto 45 · Observação em tela cheia 1040 · folhas 1050.

### Tema claro: superfícies, fios e sombras

Proposta A do estudo de cores de 2026-12-06 ("agrupado nítido",
`~/Downloads/projetosrj-mobile/referencias/estudo-cores-mobile-2026-12-06/`). Regra: **a elevação é degrau de claridade;
sombra só no que flutua.** O cartão é branco e PLANO (sem sombra nem contorno) e descola do
fundo só pelo tom; o bloco dentro do cartão fica num degrau entre os dois. Todas as cores são
misturas da régua `neutral`/`primary` (sem hex novo) e valem só no celular: os tokens
`--ds-color-*` e o desktop não mudam. Componente mobile usa estas variáveis, nunca o degrau
`neutral-*` direto, para fundo, bloco, campo, fio, seleção e sombra de flutuante.

| Variável | Valor | Papel |
|---|---|---|
| `--fundo-mobile` | `#eff1f3` = `color-mix(in oklab, neutral-50 40%, neutral-100)` | fundo da tela: `body`, faixa da barra de status, `theme-color`, topos fixos (Início, Busca), folhas de página (`FolhaPagina`, Novo projeto), véu do menu de criar (a 82%) |
| cartão | `#ffffff` (`--ds-color-neutral-0`) | cartões e listas; sem sombra |
| `--bloco-mobile` | `#f6f7f8` = `neutral-50` | bloco dentro do cartão ("Total"/"Com atraso" do Início) |
| `--campo-mobile` | `#e4e7ea` = `color-mix(in oklab, neutral-100 70%, neutral-200)` | campo de busca, trilho do `ControleSegmentado`, selo de contagem |
| `--fio-mobile` | `#c7cdd2` = `color-mix(in oklab, neutral-200 50%, neutral-300)` | fio entre linhas, sempre com **1 pixel físico** |
| `--selecao-mobile` | `#e6f4ff` = `color-mix(in srgb, primary-100 75%, neutral-0)` | aba ativa da `BarraAbasMobile` |
| `--texto-suave-mobile` | `#61676e` = `color-mix(in oklab, neutral-500 30%, neutral-600)` | texto claro: IDs, contagens, placeholder, valor de campo vazio, caminho da área |
| `--sombra-flutuante-mobile` | aresta `0 0 0 .5px` 6% + `0 1px 2px` 6% + `0 8px 24px` 10%, em `neutral-900` | a ÚNICA sombra do que flutua: barra de abas e "+" (sem halo azul), círculos do menu de criar, `AvisoMobile`, `BotaoAcaoRodape`, erro do rodapé da tarefa |

- **Texto claro (28/12/2026):** `--texto-suave-mobile` passa em 4,5:1 em todas as superfícies (4,61 no campo, a mais
  escura; 5,05 no fundo; 5,72 no cartão). neutral-400 e neutral-500 reprovam: no celular ficam só em seta, ícone, traço
  e item desativado, e `textoSuave.test.ts` recusa a volta deles em texto. A cor é definida no `app.css`, e não no
  `ShellMobile`, porque o login do celular também usa. Input novo precisa da regra `::placeholder`.
- Estados `:active` seguem em `neutral-50`/`neutral-100`; esqueletos de carregamento sobre o
  cartão branco seguem em `neutral-100`.
- Outras sombras, todas em `neutral-900` (nunca preto puro nem azul): contato do item
  escolhido do `ControleSegmentado` e do botão do `InterruptorMobile` (`0 1px 3px` 10% +
  aresta 4%), a da `FolhaInferior` para cima (`0 -8px 32px` 12%) e a do topo do Início e da
  Busca quando a página rola (fio + `0 6px 16px` 6%).
- **Fio de 1 pixel físico:** `--fio-escala` (1 · 0,5 · 0,3334 conforme a densidade da tela) e
  `--fio-largura` (1px ÷ densidade). Borda ou caixa de 0,5px não servem (o Chrome engrossa
  borda < 1px para 1px CSS; a caixa oscila entre 1 e 2 pixels físicos). Em pseudo-elemento:
  `height: 1px; background: var(--fio-mobile); transform: scaleY(var(--fio-escala));
  transform-origin: bottom` (ou `top`, conforme a borda em que o fio encosta). No próprio
  elemento: `box-shadow: inset 0 var(--fio-largura) 0 var(--fio-mobile)` (fio em cima; com
  `calc(-1 * var(--fio-largura))`, embaixo).

## Componentes

### `BarraAbasMobile`
Pílula branca (Início `/dashboard`, Projetos `/projetos`, Tarefas `/tarefas`) + "+" de 62.

| prop | tipo | |
|---|---|---|
| `ativa` | `'inicio' \| 'projetos' \| 'tarefas'` | aba atual (`aria-current`, ícone cheio) |
| `onMais` | `() => void` (opcional) | toque no "+"; sem ele o "+" não é desenhado e a pílula vai de borda a borda (20 px), como no projeto só de leitura ou finalizado |
| `rotuloMais?` | `string` = `'Criar'` | nome acessível do "+" |
| `maisAberto?` | `boolean` | menu de criar aberto: "+" vira "×" num círculo neutral-900 (`aria-expanded`). Omitido = "+" abre diálogo |
| `maisOcupado?` | `boolean` | desativa o "+" enquanto carrega |
| `oculta?` | `boolean` | não renderiza (ex.: detalhes da etapa e da tarefa, com o próximo passo no rodapé) |

```svelte
<BarraAbasMobile ativa="projetos" maisAberto={menuCriar} onMais={() => (menuCriar = !menuCriar)} />
{#if menuCriar}<div class="veu-criar"></div>{/if}
<!-- .veu-criar { position: fixed; inset: 0; z-index: 40;
     background: color-mix(in srgb, var(--fundo-mobile) 82%, transparent); backdrop-filter: blur(6px); } -->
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
| `aoSumir?` | `() => void` | depois que fechou de vez (foco devolvido): abrir outro diálogo sem empilhar |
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
Formulário em folha de página: véu escuro, folha `--fundo-mobile` raio 14, "Cancelar" | título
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

### `ConfirmacaoMobile`
Folha de ação do iOS para confirmar algo que perde dados: véu 40%, cartão no pé com a pergunta e
a explicação (13, centradas) e a ação (20, vermelha com `perigo`); embaixo, num cartão separado,
o "ficar" em semibold (recebe o foco). Véu e Esc cancelam. z-index 1070 (acima das folhas).

Props: `open`, `titulo`, `mensagem?`, `rotuloConfirmar`, `rotuloCancelar`, `perigo?`,
`onConfirmar`, `onCancelar`.

```svelte
<ConfirmacaoMobile open={pergunta} titulo="Descartar o cadastro?"
  mensagem="As informações preenchidas serão perdidas e o projeto não será criado."
  rotuloConfirmar="Descartar cadastro" rotuloCancelar="Continuar editando" perigo
  onConfirmar={descartar} onCancelar={() => (pergunta = false)} />
```

### Novo projeto (`$lib/components/novo-projeto-mobile/`)
`NovoProjetoMobile` substitui o `CriarProjetoModal` no celular (mesmas props; a página troca um
pelo outro com `$telaMobile`) e segue o MESMO fluxo e os MESMOS textos do desktop: 3 passos que
criam (Nome → Descrição → Prioridade e responsável), "Projeto criado!" e as 4 seções
complementares. Peças: `FluxoCadastroMobile` (folha com "‹ Voltar" | "Passo N de 3" |
"Cancelar"/"Fechar", segmentos, título 24 e rodapé acima do teclado com o botão largo + até duas
ações de texto), `CampoDoCadastro` (rótulo em caixa alta + cartão + nota/aviso/erro; classes
`entrada`, `entrada grande`, `texto-longo`, `fio`), `LinhaDoCadastro` (linha que quebra o texto
inteiro, com número, check ou caixa), `FolhaEscolhaLista` (escolha única com busca e "Limpar").
A área usa a `InicioFolhaArea` (`titulo="Área responsável"`, `comTodas={false}`). Regras
compartilhadas com o desktop: `$lib/utils/cadastroProjeto`; cascata EEGD: `$lib/utils/cascataEegd`.

Nas 4 seções o rodapé tem um botão só: "Continuar" salva e abre a próxima pendente ("Concluir" na
última). "‹ Voltar", "Fechar" e Esc salvam o que mudou desde a última gravação e saem; seção
intocada não chama a API nem conta como salva. Etapas é a exceção: só o botão azul importa o modelo.
Se a gravação falha ao sair, o erro fica na seção e a `ConfirmacaoMobile` pergunta "Sair sem salvar?".
Número SEI inteiro sem "Adicionar" entra na lista ao salvar; SEI ou link pela metade avisa no
"Continuar" e pergunta "Sair desta seção?" ao sair. Regras em `$lib/utils/secoesDoCadastro`.
O desktop segue com "Salvar e continuar" / "Salvar e fechar".

### `AvisoMobile` (toast) — store `$lib/stores/avisoMobile`
Já montado pelo `ShellMobile`; a tela só chama o store. neutral-900, raio 14, altura 52,
acima da barra de abas, check verde, texto semibold, ação "Ver" em primary-300. Some em 4s.

```ts
import { avisoMobile } from '$lib/stores/avisoMobile';
avisoMobile.mostrar({ texto: 'Etapa adicionada', acao: { rotulo: 'Ver', aoTocar: () => destacar(id) } });
avisoMobile.mostrar({ texto: 'Tarefa criada', acao: { rotulo: 'Ver', href: `/projetos/${id}` } });
avisoMobile.fechar();
```
`PedidoDeAviso = { texto; fim?; acao?: { rotulo; href?; aoTocar? }; duracaoMs?; quebra? }`. `fim` é o
fim da frase que nunca é cortado: quem encolhe é o `texto` ("Portal de Transpar… excluído"). Nenhum aviso do
celular termina com ponto: ele sai ao mostrar (`utils/pontoFinal`, também no `FlashToasts`), não na origem. Tela sem barra de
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
Trilho `--campo-mobile` raio 12; escolhido branco raio 9 com sombra de contato; contagem em `--texto-suave-mobile`.
Abas acessíveis (setas, Home/End).

Props: `itens: { valor: T; rotulo; contagem? }[]`, `valor: T`, `onEscolher(valor: T)`,
`rotulo` (nome do grupo), `controla?` (prefixo dos ids dos painéis → `aria-controls`).

```svelte
<ControleSegmentado rotulo="Seções do projeto" valor={aba} onEscolher={(v) => (aba = v)}
  itens={[{ valor: 'resumo', rotulo: 'Resumo' }, { valor: 'etapas', rotulo: 'Etapas', contagem: 13 },
          { valor: 'tarefas', rotulo: 'Tarefas', contagem: 9 }]} />
```

### `AbasDeslizantes` (genérico em `T extends string`)
O conteúdo das abas de um `ControleSegmentado`, que também troca deslizando para os lados, como as
páginas do iOS (28/12/2026). Usado no projeto (Resumo | Etapas | Tarefas) e na coleção (Resumo |
Projetos): **toda tela do celular em que um controle de abas troca o painel usa esta peça.** Opção de
filtro ou de formulário ("Agrupar por", "Convidar por", Vigentes | Todos) não é painel e não desliza.

Nada na tela diz que desliza: sem seta, bolinha, dica nem borda da vizinha. Parado, é só o painel da
aba no fluxo da página. Tocar na aba segue instantâneo.

| prop | tipo | |
|---|---|---|
| `abas` | `{ valor: T; rotulo: string }[]` | na ordem do controle; `rotulo` = nome do painel |
| `valor` / `onEscolher` | `T` / `(valor: T) => void \| Promise<void>` | os mesmos do controle; a tela não espera a promessa (aba na URL) |
| `controla` | `string` | o mesmo prefixo de id do controle (`${controla}-${valor}`) |
| `painel` | `Snippet<[aba: T, montada: boolean]>` | conteúdo; `montada` = à vista ou entrando com o gesto |

```svelte
<AbasDeslizantes controla="projeto-aba" abas={ABAS} valor={vista.aba} onEscolher={escolherAba}>
  {#snippet painel(aba, montada)}
    {#if aba === 'tarefas'}<ProjetoTarefasAba />{:else if montada}…{/if}
  {/snippet}
</AbasDeslizantes>
```

- **Gesto** (`utils/deslizeDeAbas`, lido por `actions/deslizeHorizontal`): decide aos 8px; horizontal só
  com 1,5× o vertical (até ~34°), senão a página rola. Troca com metade da tela ou peteleco (0,3 px/ms e
  16px); peteleco contrário desiste. Uma aba por deslize; na ponta cede de leve. Assento de 200 a 360ms.
- **De fora:** os 28px da esquerda (o "voltar" do iPhone), campos, o que rola na horizontal (fileira de
  pílulas), folhas e menus por cima, página ampliada. Vale também no vazio abaixo de um conteúdo curto.
- **Rolagem:** com o começo do conteúdo à vista, a página fica onde está; já rolada, a aba entra pelo
  começo, no alto da tela. Se ela for curta, a página guarda a altura até a pessoa rolar de volta.
- **Interrompido** (segundo dedo, toque tomado pelo sistema, tela girada, aba trocada por fora): termina
  numa aba inteira. Com movimento reduzido, segue o dedo e assenta sem animação.
- Margem de cima do primeiro filho do painel não conta com a do controle: comece o conteúdo em 0.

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
Props: `rotulo`, `ativa?`, `onAbrir()`, `rotuloAcessivel?`, `pressionada?` (definido = pílula
rápida liga/desliga: sem chevron, `aria-pressed`, ativa = `pressionada`).

```svelte
<PilulaFiltro rotulo={situacao ?? 'Situação'} ativa={situacao !== null} onAbrir={() => (folha = 'situacao')} />
<PilulaFiltro rotulo="Minhas" pressionada={minhas} onAbrir={alternarMinhas} />
```

### `BotaoAjustesFiltro`
Botão 40×32 que abre a folha "Filtros", com selo azul contando os campos filtrados (nome
acessível "Filtros, 2 ativos"). Props: `selo`, `onAbrir()`. Primeiro item das fileiras de
filtro (Projetos, aba Tarefas do projeto).

```svelte
<BotaoAjustesFiltro selo={2} onAbrir={() => (folha = true)} />
```

### `LinhaAcaoMobile`
Linha de ação no fim de um cartão ("Nova etapa +", "Nova tarefa +", "Limpar filtros"): 17
primary-600, "+" de 20 à direita, mínimo 50. Props: `rotulo`, `onAcionar()`, `mais?` (= true),
`fioAcima?` (fio recuado 16, quando a linha de cima não traz o dela), `abreDialogo?`.

```svelte
<div class="cartao">…linhas…<LinhaAcaoMobile rotulo="Nova etapa" abreDialogo onAcionar={nova} /></div>
```

### `CartaoVazio`
Vazio dentro do cartão da lista (desenho 3C). Cheio: ícone 40 neutral-400 + frase 15
neutral-600 centralizados (mín. 164) e, abaixo do fio, a ação com "+". `leve`: uma linha (ícone
22 + frase) e a ação sem "+". Props: `texto`, `icone: 'documento' | 'etapas' | 'check' |
'filtro' | 'busca' | 'sino'` (sino = o de traço do topo do Início, vazio de Notificações), `leve?`, `acao?: { rotulo; aoTocar; abreDialogo? }` (sem `acao` = só a frase),
`titulo?` (só no cheio: frase 17 semibold acima do texto, ex.: os vazios da Busca),
`acaoPrincipal?` (só no cheio: o `BotaoMostrarFolha` embaixo da frase, com a `acao` de 2ª opção
na linha, ex.: o vazio de Etapas).

```svelte
<CartaoVazio icone="documento" texto="Nenhuma tarefa neste projeto."
  acao={{ rotulo: 'Nova tarefa', aoTocar: nova, abreDialogo: true }} />
<CartaoVazio leve icone="check" texto="Nenhuma tarefa finalizada."
  acao={{ rotulo: 'Limpar filtros', aoTocar: limpar }} />
```

### `TituloDoGrupo`
Título de grupo 20 bold com selo de contagem ("Vencidas 4" com `perigo`; "Concluídas 8 ›"
com `recolher: { aberto; controla; onAlternar }`, que gira a seta). Props: `id`, `rotulo`,
`contagem?` (sem ela, só o título: "EEGD"), `perigo?`, `recolher?`.

```svelte
<TituloDoGrupo id="g-c" rotulo="Concluídas" contagem={8}
  recolher={{ aberto, controla: 'g-c-lista', onAlternar: () => (aberto = !aberto) }} />
```

### `LinhaLista`
Rótulo 17, valor 17 neutral-600, chevron 7×12 neutral-400, mínimo 50, fio de 1 pixel físico recuado
(some no `:last-child`; ponha as linhas como filhas diretas do cartão). Link com `href`,
botão com `onEscolher`, texto parado sem os dois.

Props: `rotulo`, `codigo?` (na mesma linha do rótulo, "3.19 - Nome", em `--texto-suave-mobile`), `valor?`,
`tomValor?: 'padrao' | 'perigo' | 'apagado'`, `href?`,
`onEscolher?`, `marcada?` (escolha única: rádio + check), `multipla?` (com `marcada`:
`role="checkbox"`, contêiner `role="group"`), `chevron?`, `desativada?`,
`semFio?`, snippets `icone?` (22), `detalhe?` (2ª linha 15 neutral-600), `fim?` (avatar,
cadeado…). Recuo lateral: `--linha-x` (16 padrão; 20 dentro da `FolhaInferior`).
Lado do ícone: `--linha-icone` (22 padrão; 52 na lista de Coleções).

```svelte
<div class="rounded-2xl bg-white overflow-hidden">
  <LinhaLista rotulo="Prioridade" valor="Alta" tomValor="perigo" />
  <LinhaLista rotulo="Etapa" valor="Nenhuma" onEscolher={abrirEtapas} />
  <LinhaLista rotulo={etapa.descricao} href={`/projetos/${id}?etapa=${etapa.id}`}>
    {#snippet icone()}<IconeSituacao tipo="etapa" situacao={sit} />{/snippet}
    {#snippet detalhe()}<span class="text-danger-600">Venceu há 12 dias</span> · SUPIM{/snippet}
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

### `CampoBuscaMobile`
Busca do topo das listas (desenho de Projetos): 40 de altura, raio 12, `--campo-mobile`, lupa e "×"
para limpar; Enter fecha o teclado. `bind:valor`, `placeholder`, `rotulo?`. Quem usa filtra.
Para busca no servidor: `onDigitar?(valor)` (cada mudança, inclusive o "×"), `onEnviar?` (Enter),
`bind:campo` (o `<input>`, para focar), `descritoPor?` (`aria-describedby`) e `semMargem?`
(campo numa linha com outros controles, ex.: ao lado do "Cancelar").

```svelte
<CampoBuscaMobile bind:valor={busca} placeholder="Buscar tarefa ou projeto" />
```

### `InterruptorMobile`
Linha 50 com rótulo 17 e interruptor 51×31 (`role="switch"`, a linha toda é o alvo). Props:
`rotulo`, `ligado`, `onAlternar`, `fio?` (fio embaixo, recuado 20 dos dois lados).

### `BotaoMostrarFolha`
Botão largo do rodapé das folhas de filtro ("Mostrar 38 tarefas"): 50, pílula primary-600.
Props: `rotulo`, `onAcionar`. Vai no snippet `rodape` da `FolhaInferior`.

Seções das folhas de filtro de TAREFAS (aba do projeto e página Tarefas) ficam em
`$lib/components/tarefas-mobile/`: `SecaoDoFiltro` (cabeçalho em caixa alta + espaço de 22),
`FiltroSituacaoTarefas`, `FiltroChipsTarefas`, `FiltroResponsavelTarefas`.

### Busca (`$lib/components/busca-mobile/`)
`BuscaMobile` é a `/busca` no celular (rota `/busca` no shell), aberta pela lupa do topo do Início
(as Novidades saíram do topo para a folha da conta, `inicio/InicioFolhaConta`, e o avatar leva o
ponto laranja quando há novidade não vista). Mesmo comportamento e textos do desktop (espera de
300ms, cancela o pedido anterior, 2 caracteres, escopo `?orgao=`, SWR, `?q=`/`?types=` na URL),
na forma de busca do iOS: campo + "Cancelar" no topo fixo, SEM barra de abas, pílula "Todos os
tipos" (folha `BuscaFolhaTipos`, escolha múltipla que nunca zera) com "N referências" ao lado,
grupos `TituloDoGrupo` + cartões (`BuscaResultadosMobile`) e rolagem infinita no lugar das
páginas. Projeto → `/projetos/<id>`; etapa → `?aba=etapas&etapa=<id>`; tarefa → pergunta o
projeto à API e abre `hrefDaTarefa`; evento → o `url` da API (como o desktop). Etapa e tarefa
abrem com `interno` (o voltar do detalhe cai na busca). Chegando sem termo, o campo vem focado e
o teclado já de pé (`$lib/actions/tecladoAntecipado`: o iPhone só abre o teclado com foco nascido
no toque — a lupa foca uma isca e a busca passa o foco ao campo real).

### Pendentes (`$lib/components/pendentes-mobile/`)
`PendentesMobile` é a `/projetos/pendentes` no celular (atalho "Pendentes N ›" do Início; voltar →
Início, barra de abas em Início, "+" = Novo projeto). MESMA API (`/api/projetos-pendentes`, SWR) e
MESMOS textos do desktop: "Ordenar por: …" (pílula com prefixo e folha `PendentesFolhaOrdem`; as
4 ordens de `$lib/utils/pendentesOrdem`: ID do projeto, Mais atrasados (a padrão), Etapas vencidas
e Prioridade; lembrada na sessão, fora do selo e do "Limpar"), janela (pílula "Atrasados"/"Próximos 7 Dias", folha
`PendentesFolhaPeriodo` com "Projetos Atrasados"…), Área (= escopo do app), Responsável
(`FolhaEscolhaLista` com "Todos os responsáveis") e Prioridade; folha `PendentesFolhaFiltros` em
rascunho com "Mostrar N projetos" e "Limpar". Saíram em 07/12/2026, a pedido do usuário: a linha
"N projetos no foco" (com o "· Limpar") e o "Maior atraso: N dias" do cabeçalho do projeto (o
atraso já está em cada etapa). Sem resultado com filtro ou busca, o vazio é o leve com "Limpar
filtros"; sem filtro, os dois textos do desktop. Lista = um grupo por projeto na ordem do backend
(`PendentesProjetoMobile`: "3 - Painel DEGASE" 20 bold com o ID em `--texto-suave-mobile` e a sigla da área em cinza no fim do nome, link
ao projeto), etapas da janela com ícone de situação, "114.3 - Nome da etapa" (`codigo` da
`LinhaLista`: na coluna `numero` os ids de 4 dígitos espremiam o nome) e, embaixo, "Venceu há 12
dias · SUPIM", e "+ N etapas fora do
escopo" / "− Recolher" (mesma memória do desktop, `pendingExpandedProjects`). Etapa abre
`/projetos/<id>?etapa=<id>` com `interno`; rolagem infinita de 15 em 15.

O atalho do Início mostra "Pendentes N", N = quantos projetos a tela lista (o
`summary_counts.total_projects`: os grupos da lista até o fim da rolagem), SEM chamar
`/api/projetos-pendentes` (consulta pesada): na janela padrão (Atrasados, sem filtro nem busca) é
o `projetos_em_atraso` do `/api/dashboard` que o Início já recebe (mesmo critério de
`services/atraso.py`; a igualdade é travada em
`tests/routes/test_inicio_pendentes_contagem_contract.py`); com outra janela ou filtro lembrado
na sessão, o total que a tela deixou no cache SWR. Painel carregando (ou de outra área) e sem
cache: fica só "Pendentes ›".

## Tipos e utilitários

- `./tipos.ts`: `AbaMobile`, `ItemSegmentado<T>`, `AcaoDaFolha`, `IconeDoBotaoMobile`.
- `$lib/actions/deslizeHorizontal`: lê o deslize horizontal de um dedo sobre um conteúdo que rola na
  vertical, sem atrapalhar rolagem, pinça, toque e o "voltar" (regras em `$lib/utils/deslizeDeAbas`).
- `$lib/actions/dialogoMobile`: Esc (só a folha de cima) + trava a rolagem do documento enquanto houver
  folha montada (conta as folhas; nunca guarde e devolva `overflow` por conta própria: uma folha abre com a
  outra ainda saindo). O `ShellMobile` confere a trava a cada toque.
- `$lib/utils/folhaArrastar`: regra do arrastar para fechar.
- `$lib/utils/inicioMobile`: `hrefProjetosVigentes(base)` → `/projetos`,
  `hrefProjetosComAtraso(base)` → `/projetos?atraso=atrasado` (valores aceitos por
  `GET /api/projetos`: `atrasado` | `no_prazo`); `contagemDePendentes` → o número do atalho
  "Pendentes N ›" (ver Pendentes, acima). "Minhas tarefas N" conta pela pessoa (`responsavel_id`), com a regra da
  lista que o atalho abre (`contarMinhasAbertas`).
- `$lib/utils/filtrosTarefasMobile`: estado único dos filtros da aba Tarefas do projeto
  (`FiltrosDeTarefas`), pílulas rápidas (`alternarMinhas`, `alternarAltaPrioridade` = Urgente +
  Alta, `alternarCriadasPorMim`; a fileira `TarefasFiltrosLinha` não tem linha de contagem), `filtrarTarefas`, selo (`contarCamposAtivos`), contagens da
  folha e memória por projeto (`lembrarFiltros`/`filtrosLembrados`, zera ao recarregar).
- `$lib/utils/tarefasPaginaMobile`: página Tarefas (`/tarefas` no celular) sobre o MESMO
  `FiltrosDeTarefas` (+ `projeto` do escopo): `tarefasDoHub` (hub de `?todas=1` achatado, com
  `projeto_titulo` e `projeto_orgao_sigla`), `buscarTarefas`, memória do agrupamento junto dos filtros
  (`lembrarAgrupamentoDaPagina`), pílula "Para eu validar" (`alternarParaEuValidar`),
  contagem só das abertas (`contarParaOResultado`), links (`hrefDaTarefa`, `filtrosDoLink`,
  `tarefaEmFocoDoLink`) e a escolha de projeto da Nova tarefa (`projetosParaNovaTarefa`).
- `$lib/utils/agrupamentoTarefasPagina`: agrupamento da lista da página Tarefas —
  `agruparTarefasDaPagina(tarefas, 'situacao' | 'projeto')`: por situação
  (`agruparPorSituacao`: Para validação, Para ajustes, Em andamento, Não iniciada) ou por projeto
  (`agruparPorProjeto`: mais abertas primeiro, empate pelo nome; dentro, situação e prioridade);
  as finalizadas sempre à parte ("Concluídas N ›"). A escolha fica na 1ª seção da folha Filtros
  da página (`ControleSegmentado` com `ITENS_DO_AGRUPAMENTO`): preferência de exibição, fora do
  selo e do "Limpar", aplicada no "Mostrar N tarefas" como o resto do rascunho.
- `$lib/utils/resumoColecaoMobile`: aba Resumo da coleção (`colecoes-mobile/ColecaoResumoMobile`) —
  `faixasDoAndamento` (concluídas · vigentes · atrasadas · não iniciadas, cores da capa),
  `percentualConcluido`, `etapasAtrasadasDaColecao` / `proximosPrazosDaColecao` (do cronograma da
  coleção), `prazoDaEtapaDoResumo` ("venceu há 12 dias" em vermelho / "até 15/12") e a aba lembrada
  por coleção (`abaLembradaDaColecao`). O `codigo` da etapa ("3.19") usa a `posicao` que o servidor
  manda, a mesma da aba Etapas; nunca o lugar na lista, que não tem reuniões nem etapas sem data.
- `$lib/utils/etapasMobile` → `textoDoVencimento(fimIso, hojeIso)`: "Venceu há 12 dias", o texto ÚNICO de
  prazo vencido no celular (Etapas, Resumo, detalhe da etapa, Pendentes e coleção; 28/12/2026). Nunca
  "Venceu em dd/mm".
- `$lib/utils/etapasMobile` → `codigosDasEtapas(projetoId, etapas)`: o código "projeto.posição" da
  tabela de etapas do desktop (contando TODAS as etapas), mostrado na coluna `numero` da `LinhaLista`
  nas folhas que escolhem etapa; `larguraDosCodigos` alinha os nomes (`--numero-largura`).
- `$lib/utils/buscaGlobal`: regras da Busca comuns ao desktop e ao celular (termo mínimo, tipos e
  rótulos, `tiposDoParametro`, `alternarTipoDaBusca`, `rotuloDosTiposEscolhidos`, `segmentosDaMeta`,
  `textoDeReferencias`); `$lib/utils/buscaMobile`: `destinoDoResultado(item, base)`,
  `juntarPaginasDaBusca`, `temMaisResultados`, `hrefDaBusca`. A tarefa abre direto: o `project_id` vem na busca (sem
  projeto, abre o `url` do servidor).
- `$lib/utils/pendentesMobile`: Pendentes no celular — filtros (`FiltrosDePendentes`,
  `consultaDePendentes`, `contarFiltrosDePendentes`, escolhas e ordem lembradas na sessão), rótulos do
  backend com reserva (`opcoesDosPendentes`), `projetosDaPagina` (linhas prontas: código, situação,
  `prazoDaEtapaPendente` — "Venceu há N dias" em vermelho ou a marca do desktop, "Termina em 5
  dias", "Começa amanhã") e a memória de "fora do escopo" aberta (`lerProjetosExpandidos`).

## Projetos: filtros do desktop na lista do celular

Filtros que chegam pela URL sem controle no celular (`FiltrosDeFora`: Apenas a área, Status,
Tipo de entrega, Coleção, Objetivo EEGD, Projeto especial, Indicador ABEP) aparecem na pílula
ativa "+N filtros", logo após o botão de ajustes da fileira (no fim ela sairia da tela). Ela
abre a folha "Mais filtros" (`projetos-mobile/ProjetosFolhaMaisFiltros`): uma `LinhaLista` por
filtro, rótulo do desktop e valor na 2ª linha, e "Limpar" que tira só esses (Área, Situação e
Prioridade ficam). Regras em `$lib/utils/projetosFiltrosDeFora` (`contarFiltrosDeFora`,
`semFiltrosDeFora`, `linhasDosFiltrosDeFora`): `status=Vigente` é o padrão da API e não conta;
`apenas_orgao` só conta com área escolhida. O cartão de projeto mostra a sigla da área
responsável (`siglaDaAreaDoCartao`, como a coluna do desktop).

## Histórico do projeto (`$lib/components/historico-mobile/`)

`HistoricoMobile` é a `/projetos/<id>/historico` no celular (rota no shell). No desktop a rota
continua redirecionando para o drawer (`?historico=1`); no celular ela É a tela, com o conteúdo
e os textos do `ProjectHistoryDrawer`: voltar (histórico do navegador quando veio do detalhe do
mesmo projeto; senão troca a URL por `/projetos/<id>`), nome do projeto 15 + "Histórico do
projeto" 28, busca "Buscar no histórico…", pílulas "Tipo de evento" e "Período" (folha
`HistoricoFolhaEscolha` com as opções dos selects: Todos/Projeto/Etapas/Sistema e Todo
período/7/30/90 dias) e "N eventos". Lista por dia (`HistoricoListaMobile`: "Hoje", "Ontem",
dd/mm/aaaa em 20 bold + um cartão por dia); cada evento (`HistoricoEventoMobile`) tem o rótulo
do tipo 13 e a hora, a descrição 17, "por …" e o bloco `--bloco-mobile` com "Antes"/"Depois"
numa coluna à esquerda. Sem o ponto colorido da linha do tempo e sem barra de abas. A API
manda tudo de uma vez; a lista cresce de 40 em 40 ao rolar. Regras (rótulos copiados do
drawer, filtros, dias, `voltaPeloHistorico`, `erroDoHistorico`) em `$lib/utils/historicoMobile`.

## Topo do detalhe da tarefa e da etapa ("5 + 7 + 6", aprovado em 07/12/2026)

Proposta em `~/Downloads/detalhe-tarefa-etapa-v2-2026-12-07/` (`recomendacao-5-7-6.html` e os PNG
`recomendada-*`); ajustes do mesmo dia em `~/Downloads/detalhe-ajustes-2026-12-07/`. Tarefa e
etapa têm o MESMO topo: voltar e "⋯" (36, sem contexto na barra); o aviso de atraso, quando há
(só a etapa tem: "Venceu há N dias. O prazo era …"), é o PRIMEIRO item, entre a barra e o cartão;
depois o cabeçalho em cartão `TopoDoDetalheMobile` e os campos em grade. A grade também está no Resumo do
projeto (28/12); o resto do app segue em linhas (`LinhaLista`).

- **`TopoDoDetalheMobile`** (cartão branco raio 16, padding 14 16 0): 1ª linha de 28 (a altura da
  pílula) com o código em 13 bold maiúsculas neutral-600, SEM ícone (ajuste de 07/12: tarefa e
  etapa iguais; alinha à esquerda com o nome), e, à direita, o snippet `pilula`. Depois o texto,
  em dois modos (`textoDoTopo`): ETAPA (padrão) com o chapéu (13 maiúsculas), o nome 17/24
  semibold SEMPRE inteiro e o resto do texto 17/24 neutral-700 em até 3 linhas; TAREFA
  (`comNome={false}`, pedido do usuário de 07/12: a 1ª frase em negrito "não faz sentido") com o
  texto como foi gravado (todos os sinais e quebras de linha, sem nome nem chapéu), todo em 17/24
  regular neutral-900, em até 4 linhas (texto curto aparece inteiro e não parece rodapé). Só
  quando passa do corte (medido com `ResizeObserver`) ele esmaece e aparece "Ler mais". O toque abre o texto inteiro NO PRÓPRIO CARTÃO (sem esmaecido, quebras de linha de quem
  escreveu) e o botão vira "Ler menos" (`aria-expanded`), o mesmo par do Resumo do projeto
  (`ProjetoResumo`). O topo do cartão não sai do lugar (`rolagemAoAlternarTexto`: desfaz o ajuste
  automático de rolagem); "Ler menos" lido lá embaixo, com o topo acima da tela, traz o topo de
  volta até o `scroll-margin-top` (safe area + 12). O estado aberto é do componente: outra tarefa
  (`{#key detalhe.id}` no `TarefaCabecalho`) ou outra etapa (`{#key}` do `ProjetoMobile`, setas
  inclusive) remonta o cartão recolhido. Desde 07/12 não há leitor em tela cheia: editar o texto
  é pelo "⋯" ("Editar descrição" / "Editar etapa"). Pé com fio: pasta +
  projeto (corta no fim) e o chip do código da etapa (`codigoNoPe`, "3.19") ou a posição
  (`posicaoNoPe`, "10 de 14"). `onPe` faz do pé um botão com chevron; `setas` desenha as setas ‹ ›
  (círculo 32 com borda, alvo 44, nome acessível "Etapa 2404.9"; apagada na ponta). Sem nome
  (texto sem corte natural), o texto inteiro é o corpo e o h1 (`tituloId`) vira o código, oculto.
- **`PilulaSituacao`**: situação em pílula de 28 (raio 14, 15 semibold, padding 12; 10 do lado do
  chevron), SÓ texto (sem ícone desde 07/12), na cor do chip de situação do desktop — fundo 100,
  borda 1px 200, texto 600 da régua: cinza `neutral` (não iniciada), azul `primary` (em andamento),
  amarelo `warning` (para validação), laranja `attention` (para ajustes), verde `success`
  (finalizada/concluída). Regra pura: `corDaPilulaDaTarefa(status)` (= `statusTone` + `chipClass`
  de `utils/taskLabels.ts`, conferido no vitest) e `corDaPilulaDaEtapa(fluxo)` (= `.etapa-status-toggle`
  idle/started/done de `styles/stage-chips.css`). A etapa pinta pelo FLUXO (`fluxoDaEtapa`, o que a
  pílula escreve): o atraso NUNCA muda a cor; quem avisa é a faixa "Venceu há…". Com `onEscolher` é
  botão com chevron ("Situação: <rótulo>").
- **`GradeDeCampos` + `CelulaDaGrade`**: cartão em 2 colunas, rótulo 13 neutral-600 em cima do valor
  17 (uma linha, corta no fim; `linhas={2}` quebra e só corta no fim da 2ª; `linhas="todas"` não
  corta). `posicao` larga/esquerda/direita, `fio` = fio embaixo (16 recuado de fora), fio vertical entre as colunas;
  `onEscolher` vira botão e abre a MESMA folha da linha; `linkExterno` vira link em nova aba (valor em
  primary-600); `conteudo` troca o valor (avatares, ícone
  + texto); `tom` padrão/perigo/apagado (neutral-600). Com o rótulo em cima, o rótulo nunca corta.
- **Tarefa** (`tarefa-mobile/TarefaCabecalho` + `TarefaCartaoDetalhes`): "Tarefa #N" (o título do
  drawer do desktop); a descrição como foi gravada, sem nome derivado (`comNome={false}`); a pílula abre a folha de situação para quem edita o projeto; pé
  "projeto · 3.19 ›" abre a etapa da tarefa ou, sem etapa, o Resumo do projeto. Sem aviso de
  atraso (a tarefa não tem prazo). Grade (ajuste de 07/12): Etapa na largura toda (nome em até 2
  linhas; "Nenhuma" sem etapa), Prioridade | Tipo (com o ícone), Responsável(is) | Criada em.
  Responsáveis mostra SÓ os avatares (`TarefaResponsaveisResumo pilha`: até 3 de 24 empilhados e
  "+N" para o resto, `responsaveisDaGrade`; nome acessível com todos os nomes; sem ninguém,
  "Adicionar" para quem edita, "Nenhum" para os outros). Mesmas folhas e travas de antes
  (`can_edit`; Etapa só abre "ligar etapa" quando a tarefa não tem etapa). Arquivada, "Arquivada em" na última linha.
- **Quem pode o quê na tarefa**: `$lib/utils/permissaoDaTarefa`, sobre duas permissões independentes do servidor:
  `can_edit` (autor ou admin) e `can_edit_project` (edita o projeto da tarefa). Situação e "Adicionar anexo" pedem a
  segunda; ligar etapa e desarquivar, as duas. Sem ela, a situação é texto parado e o rodapé não aparece.
- **Etapa** (`projeto-mobile/EtapaMobile`): o aviso de vencida (danger-50, raio 12) logo abaixo da
  barra, acima do cartão; no cartão, "Etapa P.N" e a pílula (botão só para quem pode mudar a
  situação); pé "projeto · 10 de 14" com as setas ‹ › para a etapa de fluxo vizinha (sem trilha
  nem deslize; a seta TROCA a entrada do histórico, então o voltar sai das etapas de uma vez).
  Depois a grade Início | Fim (vermelho se vencida), Responsável.
- Regras puras: `$lib/utils/mancheteDoTexto` (nome e chapéu da etapa, regra abaixo) e
  `$lib/utils/topoDoDetalheMobile` (`textoDoTopo`, `codigoDaTarefa`, `codigoDaEtapa`,
  `codigoDaEtapaNoProjeto` — TODAS as etapas por `ordem`, nulo = 0, depois `id` —, `corDaPilulaDaTarefa`,
  `corDaPilulaDaEtapa`, `rolagemAoAlternarTexto`, `etapasVizinhas`, `responsaveisDaGrade`).
- **Nome derivado — SÓ NA ETAPA desde 07/12 (só exibição; o texto gravado e a edição não mudam)**:
  sem espaços nem "|" nas
  pontas; tudo antes do último " | " é chapéu (trechos com " · "); o nome vai até o primeiro ":",
  ";", ".", "?" ou "!" seguido de espaço/fim, ou quebra de linha, se couber em 120 caracteres
  ("?" e "!" ficam no nome); senão o texto de até 120 vira nome inteiro; senão corta na 1ª vírgula
  que deixe 30 a 120 caracteres; sem corte, tudo é corpo. Nas 237 tarefas abertas do banco de
  dev: 144 inteiras, 27 na pontuação, 36 na vírgula, 30 sem corte, 129 chapéus (a conta da
  proposta, feita quando a regra valia também para a tarefa).
- `LinhaLista` ganhou `rotuloInteiro` (o rótulo não encolhe; encolhe o valor/`fim`): usado na
  linha "Responsáveis" da Nova tarefa.

## "⋯" dos detalhes da etapa e da tarefa

Mesmo padrão do "⋯" da coleção: `BotaoIconeMobile icone="mais" rotulo="Mais ações"` no topo, só
quando a pessoa tem alguma ação, abrindo `projeto-mobile/AcoesDoDetalheFolha` (o nome no título,
uma linha de texto por ação, Excluir por último em vermelho). A ação escolhida só abre quando a
folha terminou de sair (`aoSumir`): nunca uma folha sobre outra. Quem vê o quê, rótulos e textos
de confirmação do desktop: `$lib/utils/acoesDoDetalheMobile` (`acoesDaEtapa`, `acoesDaTarefa`,
`confirmacaoDeExcluirEtapa`, `CONFIRMACAO_DE_EXCLUIR_TAREFA`, `saidaDaEtapaExcluida`).

- **Etapa** (`projeto-mobile/EtapaAcoesMobile`): quem edita o projeto (fora de Finalizado), fora
  de reunião Google. "Editar etapa" (some na concluída) reabre a `NovaEtapaFolha` em modo
  `edicao` (nome, Início/Fim, Responsável, Posição; o comentário fica na linha do detalhe) com
  "Salvar"; grava só o que mudou pelos endpoints da tabela do desktop
  (`$lib/utils/edicaoEtapaMobile`: `update-field`, `responsaveis`, `etapas/reordenar`) e, se o
  início andou, oferece a cascata do desktop ("Atualizar datas subsequentes?"). Mudar o início leva o fim junto,
  pelos mesmos dias úteis (`fimComInicioNovo`), e o fim ainda pode ser ajustado. "Excluir etapa"
  confirma com o texto do desktop (código "114.3", tarefas que ficam sem etapa) e cai na aba
  Etapas (volta pelo histórico quando veio dela; senão troca a entrada).
- **Tarefa** (`tarefa-mobile/TarefaAcoesMobile`, "⋯" pelo `onAcoes` do `TarefaCabecalho`):
  "Editar descrição" com `can_edit` abre `TarefaDescricaoFolha` ("Descrição" | "Salvar",
  `/campos`); "Excluir tarefa" com `can_delete`
  confirma com o texto do drawer e volta para a tela de origem (`onVoltar`).
- **Comentário e anexo** (`tarefa-mobile/TarefaItensAcoes`, regras em
  `$lib/utils/acoesComentarioAnexoMobile`): comentário com `can_edit`/`can_delete` e, para quem
  edita a tarefa, anexo viram botão com um "⋯" discreto; o toque abre a mesma folha ("Editar
  comentário" reabre a `TarefaComentarioFolha` com `valorInicial` e "Salvar"; "Abrir em nova
  aba" abre no próprio toque; "Excluir comentário"/"Excluir anexo" confirmam com o texto do
  desktop). Sem ação, o comentário fica parado e o anexo abre o arquivo.
- Excluir e editar avisam: "Etapa excluída", "Tarefa excluída", "Etapa atualizada", "Tarefa atualizada".
- **Áreas da etapa**: Nova etapa e Editar etapa aceitam várias áreas (`EscolherAreaFolha` em
  escolha múltipla com caixa, "OK" apagado sem nenhuma, as marcadas ao abrir no topo; regras em
  `$lib/utils/areasDaEtapaMobile`). A `AcoesDoDetalheFolha` recebe `itens` (`itensDaFolha`).

## Resumo do projeto (`projeto-mobile/ProjetoResumo`)

Proposta D, "EEGD primeiro", escolhida em 28/12/2026 (só no celular), em cima da "Objeto" do mesmo
dia. Aparece igual para quem só lê e em projeto Finalizado (menos o que está em "Observação e Documentos", abaixo): antes, a EEGD, a observação e o status só
existiam em "Editar projeto". No topo, embaixo do nome, vai a sigla da área responsável
(`siglaDaAreaDoCartao`, a do cartão da lista), não o texto antigo de órgão. Regras em
`$lib/utils/resumoProjetoMobile` (etapas) e `$lib/utils/fichaDoProjeto` (o resto). De cima para baixo:

- `ProjetoAndamento`: "18 de 22" (44 + 22), "Etapas concluídas" e o objeto 3D de 108 do tipo de
  entrega (`objetoDoProjeto`: Sistema = Serviço digital, Painel = Dados, Fluxo Processual =
  Tramitação, Norma = Processos, Instrumento de parceria = Integração; "Outro" ou sem tipo = a
  pasta de `static/img/projetos`). Embaixo, um tijolo por etapa na ordem do projeto (azul
  concluída, vermelho vencida, cinza o resto); acima de 30 etapas, a barra contínua, uma faixa por
  situação (`pecasDoProgresso`). Sem etapas: `CartaoVazio` com o objeto, nunca "0 de 0".
- `ProjetoEegd`: Objetivo 05, Resultado esperado e Indicadores (até 4) ligados por uma trilha, só o
  que está preenchido (`trilhaDaEegd`). Os pontos são desenho, não situação: nada de verde ou check.
  Sem nada preenchido, a seção não aparece.
- Etapas que pedem ação (`secaoDoResumo`): "Vencidas"; sem elas, "Em andamento"; sem elas, "A
  fazer"; tudo concluído, sem a seção. Prazo mais antigo primeiro, até 3 linhas "3.19 - Nome" e
  "Venceu há 160 dias · SUPDADOS"; "Ver todas (N)" abre a aba Etapas do alto (o mesmo grupo é o
  primeiro de lá).
- Dados em `GradeDeCampos` (`camposDaFicha`): Status | Prioridade, Tipo de entrega | Órgão, Processo
  SEI (o primeiro e "+N") e Período. Órgão e Projeto especial só quando preenchidos; sem EEGD, entra
  "EEGD: Não definido". Os curtos vão dois a dois e o que sobra ocupa a linha inteira; órgão com mais
  de 23 letras ou quebra de linha também, sem corte.
- Descrição: `CartaoDeTexto`, 3 linhas e "Ler mais".
- Links (`linksDoProjeto`), quando houver: rótulos do desktop e o site ("docs.google.com"), em nova
  aba. O que não é endereço http(s) aparece como texto; dois endereços no mesmo campo, dois links.
- Observação e Documentos, nessa ordem depois de Links: seção abaixo.
- "Projetos relacionados N ›", quando houver: a folha do "⋯" (`ProjetoAcoesMobile.abrirRelacionados`).
- Carregando: `ProjetoEsqueleto`, com o topo, o controle e, no Resumo, blocos cinza nas medidas das peças reais. Vindo
  da lista ou de uma coleção, o nome e a área já são os de verdade (`cabecalhoConhecido`); senão, 3 faixas
  (`linhasCinza`). URL que abre direto numa etapa ou tarefa mostra só o topo (`telaSemDados`).

## Observação e Documentos do projeto (`projeto-mobile/`)

O que é comum ao computador mora em `$lib/observacao` e `$lib/documentos`; aqui ficam só as telas.
`ProjetoMobile` cria um `ObservacaoViva` e um `DocumentosDoProjeto` por projeto e entrega o que foi gravado à página
(`onObservacaoSalva`, `onDocumentosMudaram`).

- **`ObservacaoCartao`**: o texto formatado, até 200px, com degradê quando há mais. O toque no cartão ou o botão ao lado
  do título abre a tela cheia. Vazia: "Nenhuma observação registrada." para quem edita; para os outros a seção some.
- **`ObservacaoTelaCheia`** (z-index 1040, fora de `AbasDeslizantes`: o `transform` das abas prende o fixo): "Desfazer",
  "Refazer" e "Concluir" no alto, o texto, a faixa do SEI ou a lista do "@", e `ObservacaoComandosMobile` colada ao teclado.
  "Tabela" na barra abre a grade do tamanho (`GradeDaTabela`); com o cursor numa tabela, abre o painel de incluir e apagar, como o de "Cor".
  Quem só lê vê o texto e "Concluir". Texto pronto abre para ler; em branco, já com o teclado. O editor só é baixado
  aqui, depois do toque: `anteciparTeclado()` no toque e `entregarFocoAoCampo()` quando ele chega. A altura segue o
  `visualViewport`, e a página de trás sai do layout (`hidden`) enquanto a tela a cobre.
- **`DocumentosSecao`**: desenhos de 56px numa fileira que rola para o lado; "Adicionar" ou, sem nenhum, "Adicionar
  documento". **`DocumentoFolha`**: `FolhaInferior` com a prévia, "Excluir" (`pode_excluir`), "Abrir em nova aba" e
  "Baixar". Excluir dá 7 segundos de "Desfazer" no `AvisoMobile`; recusa ou falha vai no `flash`.
- **Voltar fecha a camada:** a tela cheia e o documento entram no histórico com a mesma URL (`pushState` com
  `{ ...page.state, camada }`, que preserva `interno`) e fecham sempre por `fecharCamada()` (`history.back()`), que
  resolve com a página de volta na tela e na rolagem de antes.
- **Toque numa menção** (`irParaMencao`): documento abre a folha; tarefa e etapa, a tela delas; data e responsável de
  etapa, a etapa; SEI, área, órgão, período e links são destacados no Resumo. O lugar é marcado com
  `data-mencao={ancora(…)}`: prop `mencao` da `CelulaDaGrade`, preenchida por `camposDaFicha` e `linksDoProjeto`.

## "⋯" do detalhe do projeto (`projeto-mobile/ProjetoAcoesMobile`)

O `ProjetoCabecalho` ganhou o "⋯" (`onAcoes`) ao lado da estrela, a 12 dela. `ProjetoAcoesMobile`
reúne a folha de ações (`ProjetoAcoesFolha`: título do projeto, uma linha por ação, Excluir por
último em vermelho), as folhas seguintes e as confirmações; a próxima só abre quando a folha de
ações sumiu (`aoSumir`). Quem vê o quê, rótulos e textos do desktop: `$lib/utils/acoesProjetoMobile`.

| Ação | Quem vê (detalhe `permissions`) | O que faz |
|---|---|---|
| Importar modelo | quem edita, fora de Finalizado (`projetoEditavel`) | `ImportarModeloFolha`, a mesma do vazio de Etapas |
| Compartilhar | `can_manage_members` | `CompartilharProjetoFolha` |
| Projetos relacionados | todos (vincular: `can_edit`) | `RelacionadosFolha` |
| Ver histórico | todos | link `/projetos/<id>/historico` |
| Concluir projeto | `can_edit` + Vigente; apagado sem todas as etapas concluídas | `POST …/concluir`, sem pergunta, com confete (`soltarConfeteDoProjeto`); a recusa traz a mensagem do backend |
| Reabrir projeto | `can_edit` + Finalizado | pergunta e `POST …/inline {status: 'Vigente'}` |
| Excluir projeto | `can_manage` (o backend exige gestor) | pergunta e `DELETE /api/projetos/<id>`; volta à lista |

- **Compartilhar** (`CompartilharProjetoFolha`, regras em `$lib/utils/compartilharMobile`): o modal
  do desktop em três telas na MESMA folha. Convite (`CompartilharConvite`): "Convidar por" Área |
  Usuário, busca, "como Leitor ⌄ | por 30 dias ⌄ · até …" com `<select>` nativos e "Convidar" no
  cabeçalho; embaixo o recibo/erro e a linha "Gerenciar acesso" com o resumo. Gerenciar acesso
  (`CompartilharAcessos`): filtro fixo no topo, concessões e "N revogados" recolhidos. Concessão
  (`CompartilharConcessao`): papel Editor | Leitor e as ações do status (Revogar pede confirmação).
- **Projetos relacionados** (`RelacionadosFolha`): busca fixa só para quem edita; buscando, só os
  candidatos ("Vincular"); sem busca, "Vinculados (N)" com a lixeira (editor) ou o chevron (leitor).
  Nas duas listas, "114 - Nome do projeto" (até 3 linhas) e, embaixo, "Vigente · SUPIM".
- `FolhaInferior` aceita `voltar?: AcaoDaFolha`: troca o "X" por "‹" (folha com telas); Esc, véu e
  arrastar seguem fechando a folha inteira.
- O voltar do detalhe ignora as subpáginas do próprio projeto (`origemDoVoltar` em
  `$lib/utils/projetoMobileVista`): vindo do Histórico, vale a origem lembrada do projeto
  (`lembrarOrigemDoVoltar`/`origemLembradaDoVoltar`), nunca o Histórico (evita o laço).

## Notificações (`$lib/components/notificacoes-mobile/`)

`NotificacoesMobile` é a `/notificacoes` no celular (rota no shell; opção A de 06/12/2026,
`~/Downloads/notificacoes-mobile-2026-12-06/`). O sino do topo do Início deixou de abrir o menu
suspenso do desktop: `NotificationBell` com `aparencia="clara"` e `href` vira um LINK para a
página, com o mesmo polling, o mesmo ponto (sem número) e o mesmo toast de convite. No desktop o
sino e o menu não mudam, e quem abre `/notificacoes` numa tela larga vai ao Início
(`goto('/dashboard', { replaceState: true })`, o padrão do Histórico).

- Topo: `BotaoIconeMobile` voltar ("Voltar para o Início", `/dashboard`) e o título
  "Notificações" 28 bold NA MESMA LINHA (pedido do usuário). A linha começa em
  `--topo-titulo-mobile` (o título fica abaixo do desfoque da barra de status), então o círculo
  fica 14px abaixo do de Pendentes.
  Barra de abas com Início ativo; o "+" é o Novo projeto (a página monta o `NovoProjetoMobile`).
- 1ª linha: os convites de coleção pendentes, um cartão com uma `LinhaLista` ("1 convite
  aguardando resposta" + "Responder" em primary-600, ícone `convite`), como no desktop.
- Lista: MESMA API e MESMA regra do desktop (`GET /api/notificacoes`, as 20 mais recentes, sem
  paginação; abrir marca todas como lidas com o `POST …/marcar-lidas` que já existe). As que eram
  novas ficam em "Não lidas N" (com o ponto azul na margem) enquanto a página está aberta; as
  demais em "Lidas N" (`TituloDoGrupo`). Sem novas (a volta seguinte), um cartão só, sem título.
  Depois de marcar, a página pede o resumo (`GET …/resumo`): o sino que o consulta mora no Início.
- Linha (`NotificacaoLinhaMobile`): ícone do tipo (`notificationIcon`, 22, primary-600), título
  17 semibold (até 2 linhas), "ator + mensagem" 15 com o ator em 500 neutral-900, e o tempo
  relativo 13 na 3ª linha. O toque abre o `target_url`, como no desktop. Sem deslizar a linha.
- Estados: `NotificacoesEsqueleto` (quatro linhas cinza; "Carregando notificações…" para o
  leitor de tela), erro "Não foi possível carregar as notificações." com "Tentar de novo", vazio
  `CartaoVazio icone="sino"` com "Nenhuma notificação no momento." (textos do desktop).
- Regras comuns ao sino do desktop e à página: `$lib/utils/notificacoesLista` —
  `abrirNotificacoes` (listar → `aoListar` → marcar; erro ao marcar não perde a lista),
  `textoDaNotificacao` (o nome do ator UMA vez: as notificações de tarefa e de coleção gravam a
  frase com o nome E o ator; defeito 41), `tituloDaNotificacao` ("Atualização" de reserva),
  `tempoRelativoDaNotificacao`, `rotuloDosConvites`, `hrefDosConvites`. Grupos da página:
  `secoesDasNotificacoes` em `$lib/utils/notificacoesMobile`.

## Arquivar tarefas finalizadas

O fluxo do card "Arquivar concluídas" do desktop (`ArchiveFinalizadasDialog`), com os mesmos
textos, a mesma consulta prévia e o mesmo lote (`$lib/utils/taskArchive`).

- **Entrada:** "Arquivar concluídas" à direita do título "Concluídas N" (página Tarefas e aba
  Tarefas do projeto) e de "Tarefas N" (detalhe da etapa), só quando há finalizadas não
  arquivadas. Escopo = as finalizadas que a tela mostra (`task_ids`) + a área (página) ou o
  projeto (aba e etapa); o servidor revalida situação e permissão.
- **`ArquivarConcluidasMobile`** (`tarefas-mobile/`): consulta (`abrir(escopo)` via `bind:this`,
  `bind:consultando` apaga a entrada), aviso do desktop quando não há o que a pessoa possa
  arquivar (`flash.info`), erro no `flash`, sucesso "N tarefas arquivadas" no `AvisoMobile` e
  `onArquivadas` para a tela buscar a lista de novo.
- **`ArquivarConcluidasConfirmacao`**: a revisão na `ConfirmacaoMobile` — pergunta "Arquivar N
  tarefas concluídas?", barra "N de M selecionadas · Revisar ⌄"; aberta, "Desmarcar todas" /
  "Selecionar todas" e as linhas (`LinhaLista multipla`, projeto na 2ª linha quando o lote
  mistura projetos); "Arquivar"/"Arquivando…" e "Cancelar".
- **Kit:** `AcaoDoTitulo` (ação de texto 15 medium primary-600 à direita de um título, alvo 44,
  a receita do "✎ Editar"); `TituloDoGrupo` ganhou `acao?: AcaoNoTitulo` (fora do h2);
  `ConfirmacaoMobile` ganhou `conteudo?` (snippet entre a pergunta e a ação),
  `confirmarDesativado?` e `ocupado?`.
- **Desarquivar:** ver arquivadas continua no "Mostrar arquivadas" da folha Filtros; no detalhe
  de uma tarefa arquivada, o "⋯" traz "Desarquivar tarefa" só para quem o servidor aceita
  (`podeDesarquivar`: autor ou admin que edite o projeto; o botão da gaveta do desktop segue para todos),
  sem pergunta, com "Tarefa desarquivada" no aviso (`acoesDaTarefa(permissoes, arquivada)`).
- Regras e textos: `$lib/utils/arquivarConcluidasMobile` (o teste confere cada texto nos fontes
  do desktop) e `$lib/utils/acoesDoDetalheMobile` (`AcaoDaTarefa`, `AVISO_DE_DESARQUIVADA`).

## Editar projeto e importar modelo no detalhe

- **Editar projeto** — 1ª linha do "⋯" do projeto (`acoesDoProjeto` → `'editar'`), só com
  `can_edit` e fora de Finalizado (`projetoEditavel`). Abre `projeto-mobile/EditarProjetoFolha`
  ("Cancelar | Editar projeto | Salvar") com os campos que o detalhe do desktop edita no lugar, na
  ordem e com os textos de lá: título e descrição; Status, Prioridade, Tipo de entrega e Projeto
  especial (folhas em `EditarProjetoEscolhas`, com a 1ª linha "Sem prioridade"/"Sem tipo"/"Sem
  categoria" do menu do desktop; Status sem "Finalizado"); "Informações Adicionais" (Área
  responsável na `InicioFolhaArea`, Órgão, Processo SEI); "EEGD - Estratégia Estadual de Governo
  Digital" (`SecaoObjetivosMobile` com `podeRemover={false}`, cascata restaurada por
  `CascataEegd.restaurar`); "Links" (`SecaoLinksMobile` com
  `TEXTOS_DOS_LINKS_DO_DETALHE`). A Observação não entra: tem formatação e tela própria. O período não aparece (é derivado). `ProjetoAcoesMobile` grava
  um `POST /inline?parcial=1` só com o que mudou e mostra "Projeto atualizado". **Gravação parcial** (só o celular
  pede; `$lib/utils/gravacaoParcialProjeto`): o que está certo entra, a EEGD inteira ou nada dela, e a folha segue
  aberta com o erro em cada campo recusado; o próximo "Salvar" manda só o que falta. "Cancelar" pergunta
  "Descartar alterações?" só com algo não salvo. Enter num campo de uma linha só fecha o teclado.
- Regras: `$lib/utils/edicaoProjetoMobile` (`rascunhoDoProjeto`, `mudancasDoProjeto` — texto
  aparado e vazio = `null`, EEGD inteira quando um nível muda, link sem endereço sai e nome vazio
  mantém o gravado —, `podeSalvarProjeto`, `opcoesDeStatus`, `areasDoProjeto`, `siglaDaArea`).
- **Importar modelo** — 2ª linha do "⋯" do projeto, em qualquer aba (saiu do fim da lista de etapas
  em 28/12/2026); no projeto sem etapas, também o botão do vazio (`CartaoVazio` com
  `acaoPrincipal`), com "Nova etapa +" embaixo. Só para quem cria etapas; ao importar, vai para a
  aba Etapas. Abre
  `projeto-mobile/ImportarModeloFolha` ("Cancelar | Importar modelo | Importar"): Modelo
  (`FolhaEscolhaLista` com busca e `obrigatoria`), Data de início (`LinhaDataDoCadastro`, hoje por
  padrão), prévia "Etapas do modelo", numerada a partir de 1, com datas estimadas e total, sem a nota
  das datas do desktop; `POST …/importar-modelo`; aviso "N etapas importadas do modelo". A conta da prévia é a do
  desktop, agora comum: `$lib/utils/previaImportarModelo` (o `ImportModelModal` usa a mesma).
- Peças do kit que ganharam opção: `FolhaEscolhaLista` (`opcaoVazia`, `obrigatoria`),
  `CartaoVazio` (`outraAcao`), `SecaoLinksMobile` (`textos`), `SecaoObjetivosMobile`
  (`podeRemover`); novas: `LinhaDataDoCadastro` (também na seção Etapas do Novo projeto) e a action
  `$lib/actions/crescerComTexto`.

## Ajustes e Administração (22/12/2026)

Opções aprovadas: Ajustes A, Entrada B, Usuários A, Órgãos A, Modelos B, Novidades A.

**Sem subtexto (decisão do usuário, vale para toda tela do celular):** nada de frase sob título, ajuda
sob campo ou interruptor, nem nota no pé do cartão, mesmo quando o desktop tem. Ficam rótulo, valor,
placeholder curto, ação, dado, erro e a pergunta de confirmação. Ação que a pessoa não pode fazer some.

- **`SubpaginaMobile`**: moldura das subpáginas abertas pela folha da conta: voltar + título 28 na mesma
  linha (`tituloAbaixo` para nome longo), conteúdo com 24 entre cartões e barra de abas em Início. O "+" é o
  Novo projeto, que mora aqui; `criar` troca a ação; `rodape` substitui a barra.
- **`CartaoErroMobile`** (`mensagem`, `onTentar?`) e **`EsqueletoLinhas`** (`linhas`, `comDetalhe`, `anuncio`).
- Opções novas no kit: `FolhaPagina.voltar` (folha com telas), `ConfirmacaoMobile.comCampo` (sobe com o
  teclado), `PilulaFiltro.prefixo`, `LinhaLista.rotuloApagado`, `LinhaAcaoMobile.desativada`,
  `InterruptorMobile.desativado`/`rotuloAcessivel`, `CartaoVazio.iconeProprio`, `avisoMobile.mostrar({ quebra })`.
- **Folha da conta** (`inicio/InicioFolhaConta`): Novidades, Ajustes, Administração (só admin), Sair.
- **`/administracao`** (`admin-mobile/AdministracaoMobile`): índice com a contagem de cada área. Só no celular: tela
  larga vai para Usuários e quem não é admin, para o Início. Não é `/admin`, que responde 404 de propósito.
- **Ajustes** (`conta-mobile/`): nome de exibição e senha, cada um na própria folha. O bloco do gov.br segue fora
  do celular; a página do desktop já vincula entrando no gov.br, sem CPF digitado (`AJUSTES_ENABLED`, no menu, segue
  desligado).
- **Usuários** (`usuarios-mobile/`, regras em `$lib/utils/usuariosMobile` e, comum ao desktop,
  `$lib/utils/formularioUsuario`): lista por letra com rolagem infinita; ficha com uma linha por campo, cada uma na
  sua folha. O "OK" da folha muda só o rascunho; "Salvar Alterações" grava tudo. Sair com mudança pergunta
  (`PerguntaAoSair`, inclusive no voltar do navegador). CPF gravado nunca aparece com dígitos.
- **Modelos de Etapas** (`modelos-mobile/`, regras em `$lib/utils/modelosMobile`): folha com duas telas, visão geral e
  etapa. A ordem muda por "Posição: Depois de …", sem arrastar. Girar o aparelho cruza os 768px e troca a página pela
  do desktop (e vice-versa): a edição aberta passa pela memória da aba (`guardarEdicaoDeModelo`/`retomarEdicaoDeModelo`,
  entregue uma vez), inclusive a gravação que já estava a caminho.
- **Órgãos** (`orgaos-mobile/`; `$lib/utils/orgaosAdmin`, `orgaosAdminMobile`) e **Novidades** (`novidades-admin-mobile/`;
  `$lib/utils/novidadesAdmin`): carga e gravação na página, comuns ao desktop; o componente do celular só apresenta.

## Início: palco, atalhos e coleções (22/12/2026)

- **`inicio/InicioPalco`** (dentro do cartão "Projetos", `InicioVigentes`): um objeto do painel do desktop por vez
  (`components/micro`: pasta amarela, ampulheta, prancheta, pasta azul) com o número ao lado: Vigentes, Em atraso,
  Concluídos, Todos. Troca deslizando (rolagem nativa com encaixe) ou tocando na beirada; as setas só desenham e
  atendem o teclado, para o deslize poder começar em cima delas. O movimento sai de `--pos`, gravada a cada quadro.
  A ampulheta do celular só treme (`jorro={false}`). Medidas e regra das setas: `$lib/utils/palcoDoInicio`.
- **Altura: não mexer sem medir.** O Início fecha exato na tela (`encaixeNaAltura`), então o respiro do palco sai dos VÃOS
  entre os blocos, nunca da página. Cartão, atalhos e coleções dividem 60% da sobra (`--e`): os primeiros 47px vão para a
  cena (`--cresce`) e só o resto (`--resto`, a mesma conta em `InicioVigentes`, `InicioAtalhos` e `InicioColecoes`) abre os
  vãos. Mudou um número, muda nos três e a soma tem de continuar 0,6 × `--e`; senão a página desce para baixo da barra.
- **Objetos no toque**: `.objeto-vivo` no ancestral + `abrirObjeto`/`fecharObjeto` (`$lib/utils/objetoVivo`). O hover do
  desktop continua igual.
- **`NumeroVivo`**: conta do último valor mostrado até o novo. **`toqueVivo`** (action): o ícone do atalho e o da coleção
  respondem uma vez ao toque, sem segurar a navegação.
- **`ColecaoIcone3d`**: o ícone 3D da coleção na cor dela (`static/img/colecoes/<icone>-<cor>.webp`, 192 px, até 64 na tela; acima disso, `grande/` de 384),
  no celular e no computador. `marcaDagua` (as capas do desktop) usa a de 192 em qualquer tamanho, para não baixar a grande apagada.
  A cor se escolhe em `ColecaoCorPalco` (Nova e Editar coleção): deslizar o ícone grande ou tocar na bolinha.
  É a única peça que leva a cor da coleção no celular. Tema novo: a imagem nas seis cores, o id em
  `catalogs/collection_identity.py`, em `CollectionIconId` e em `COLECAO_ICONE_3D_OPTIONS`; o teste confere os três.
