/** O que o assistente abre, fecha e mede: tudo pelos controles que a página já tem. */
import { tick } from 'svelte';
import type { AcessoDaPagina, TelaDoProjeto } from './tipos';

/** A entrada da gaveta e o pedido das tarefas; passado isto, segue com o que houver. */
const ESPERA_MS = 4000;

export function criarTela(acesso: AcessoDaPagina): TelaDoProjeto {
	const observacao = () => acesso.observacao();
	return {
		async abrirGaveta(etapaId) {
			if (acesso.etapaDaGaveta() !== etapaId) acesso.abrirGaveta(etapaId);
			await tick();
			const pronta = acesso.gaveta()?.listada();
			await Promise.race([pronta, new Promise((ok) => setTimeout(ok, ESPERA_MS))]);
			await tick();
		},
		fecharGaveta: () => {
			if (acesso.etapaDaGaveta() !== null) acesso.fecharGaveta();
		},
		gavetaAberta: () => acesso.etapaDaGaveta(),
		observacao: {
			expandir: async () => observacao()?.porExpandida(true),
			encolher: async () => observacao()?.porExpandida(false),
			expandida: () => observacao()?.estaExpandida() ?? false,
			editor: () => observacao()?.editorAberto() ?? null,
			abrirEditor: async () => (await observacao()?.abrirSemFocar()) ?? null,
			texto: () => observacao()?.texto() ?? null
		},
		documentos: {
			abrir: async (id) => acesso.documentos()?.abrir(id),
			fechar: () => acesso.documentos()?.fechar(),
			aberto: () => acesso.documentos()?.aberto() ?? null
		},
		get rolagem() {
			return document.querySelector('main') ?? document.documentElement;
		}
	};
}
