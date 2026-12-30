<script lang="ts">
	/**
	 * A Observação desenhada sem o editor, com o mesmo HTML dele. Texto da pessoa só entra como
	 * texto; `{@html}` leva apenas o ícone fixo de cada tipo de menção.
	 *
	 * As tags ficam coladas de propósito: o texto preserva espaços (`white-space: break-spaces`), e
	 * um espaço do código apareceria na tela.
	 */
	import './observacao.css';
	import {
		caixinhasDo,
		emTrechos,
		inicioDaLista,
		nomeDaMencao,
		primeiraPalavra,
		refDaMencao,
		textoDoItem
	} from './documento';
	import { iconeDaMencao } from './icones';
	import { acharItem } from './itens';
	import type { DocObservacao, ItemDeMencao, NoObservacao, RefDaMencao } from './tipos';

	interface Props {
		doc: DocObservacao | null;
		itens: readonly ItemDeMencao[];
		/** Ausente: a menção tem ícone e cor, sem toque. */
		aoClicarMencao?: (ref: RefDaMencao) => void;
		/** Ausente: a caixinha é só leitura. */
		aoMarcar?: (indice: number, marcada: boolean) => void;
		/** Id do título da seção, para o leitor de tela. */
		idDoRotulo?: string;
	}

	let { doc, itens, aoClicarMencao, aoMarcar, idDoRotulo }: Props = $props();

	const caixinhas = $derived(new Map(caixinhasDo(doc).map((no, indice) => [no, indice])));

	function clicarMencao(evento: Event, ref: RefDaMencao): void {
		evento.stopPropagation();
		aoClicarMencao?.(ref);
	}

	function teclarMencao(evento: KeyboardEvent, ref: RefDaMencao): void {
		if (evento.key !== 'Enter') return;
		evento.preventDefault();
		clicarMencao(evento, ref);
	}

	function marcar(evento: Event & { currentTarget: HTMLInputElement }, no: NoObservacao): void {
		aoMarcar?.(caixinhas.get(no) ?? -1, evento.currentTarget.checked);
	}

	/** Data e área mostram só o valor; o que ele é vai na dica. */
	const dica = (item: ItemDeMencao): string | undefined =>
		item.tipo === 'data' || item.tipo === 'area' ? item.detalhe : undefined;

	const terminaEmQuebra = (nos: readonly NoObservacao[]): boolean =>
		nos.length === 0 || nos[nos.length - 1].type === 'hardBreak';
</script>

<div
	class="obs-rica"
	class:sem-marcar={!aoMarcar}
	role={idDoRotulo ? 'group' : undefined}
	aria-labelledby={idDoRotulo}
>{@render blocos(doc?.content ?? [])}</div>

{#snippet blocos(nos: readonly NoObservacao[])}{#each nos as no}{@render bloco(no)}{/each}{/snippet}

{#snippet bloco(no: NoObservacao)}{#if no.type === 'paragraph'}<p>{@render linha(no)}</p>{:else if no.type === 'heading'}<h4>{@render linha(no)}</h4>{:else if no.type === 'bulletList'}<ul>{@render blocos(no.content ?? [])}</ul>{:else if no.type === 'orderedList'}<ol start={inicioDaLista(no.attrs?.start)}>{@render blocos(no.content ?? [])}</ol>{:else if no.type === 'taskList'}<ul data-type="taskList">{@render blocos(no.content ?? [])}</ul>{:else if no.type === 'listItem'}<li>{@render blocos(no.content ?? [])}</li>{:else if no.type === 'taskItem'}{@render caixinha(no)}{:else if no.type === 'table'}<div class="tabela"><table><tbody>{@render blocos(no.content ?? [])}</tbody></table></div>{:else if no.type === 'tableRow'}<tr>{@render blocos(no.content ?? [])}</tr>{:else if no.type === 'tableHeader'}<th scope="col">{@render blocos(no.content ?? [])}</th>{:else if no.type === 'tableCell'}<td>{@render blocos(no.content ?? [])}</td>{:else if no.type === 'colunas'}<div class="colunas">{@render blocos(no.content ?? [])}</div>{:else if no.type === 'coluna'}<div class="coluna">{@render blocos(no.content ?? [])}</div>{/if}{/snippet}

{#snippet caixinha(no: NoObservacao)}<li data-type="taskItem" data-checked={no.attrs?.checked === true}><!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions --><label onclick={(e) => aoMarcar && e.stopPropagation()}><input type="checkbox" checked={no.attrs?.checked === true} aria-label={textoDoItem(no, itens)} aria-disabled={!aoMarcar} tabindex={aoMarcar ? undefined : -1} onclick={(e) => !aoMarcar && e.preventDefault()} onchange={(e) => marcar(e, no)} /></label><div>{@render blocos(no.content ?? [])}</div></li>{/snippet}

<!-- A quebra final segura a altura da linha vazia, como no editor. -->
{#snippet linha(no: NoObservacao)}{@const nos = no.content ?? []}{@render trechos(nos, 0)}{#if terminaEmQuebra(nos)}<br />{/if}{/snippet}

{#snippet trechos(nos: readonly NoObservacao[], nivel: number)}{#each emTrechos(nos, nivel) as { marca, nos: dentro }}{#if !marca}{#each dentro as no}{@render solto(no)}{/each}{:else if marca.type === 'bold'}<strong>{@render trechos(dentro, nivel + 1)}</strong>{:else if marca.type === 'italic'}<em>{@render trechos(dentro, nivel + 1)}</em>{:else if marca.type === 'corTexto'}<span data-cor={marca.attrs?.cor}>{@render trechos(dentro, nivel + 1)}</span>{:else if marca.type === 'marcaTexto'}<mark data-marca={marca.attrs?.cor}>{@render trechos(dentro, nivel + 1)}</mark>{:else}{@render trechos(dentro, nivel + 1)}{/if}{/each}{/snippet}

{#snippet solto(no: NoObservacao)}{#if no.type === 'text'}{no.text}{:else if no.type === 'hardBreak'}<br />{:else if no.type === 'mencao'}{@render mencao(no)}{/if}{/snippet}

{#snippet mencao(no: NoObservacao)}{@const ref = refDaMencao(no)}{@const item = acharItem(itens, ref)}{@const nome = nomeDaMencao(no, itens)}{#if !item}<span data-tipo={ref.tipo} data-id={ref.id} data-nome={nome}>{nome}</span>{:else if aoClicarMencao}<span class="mencao" role="link" tabindex="0" title={dica(item)} data-tipo={ref.tipo} data-id={ref.id} data-nome={nome} onmousedown={(e) => e.preventDefault()} onclick={(e) => clicarMencao(e, ref)} onkeydown={(e) => teclarMencao(e, ref)}>{@render rosto(item)}</span>{:else}<span class="mencao" title={dica(item)} data-tipo={ref.tipo} data-id={ref.id} data-nome={nome}>{@render rosto(item)}</span>{/if}{/snippet}

{#snippet rosto(item: ItemDeMencao)}{@const [primeira, resto] = primeiraPalavra(item.nome)}<span class="junto">{@html iconeDaMencao(item)}{primeira}</span>{resto}{/snippet}
