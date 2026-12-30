import { describe, expect, it } from 'vitest';
import { guardarTarefas } from './tarefasGuardadas';

/** Servidor falso: cada pedido fica aberto até o teste responder. */
class ServidorFalso {
	pedidos: { etapaId: number; responder: (v: string) => void; falhar: () => void }[] = [];
	pedir = (etapaId: number): Promise<string> =>
		new Promise((responder, rejeitar) => {
			this.pedidos.push({ etapaId, responder, falhar: () => rejeitar(new Error('fora do ar')) });
		});
}
const assentar = (): Promise<void> => new Promise((r) => setTimeout(r));

function montar() {
	const servidor = new ServidorFalso();
	const relogio = { ms: 0 };
	return { servidor, relogio, guardadas: guardarTarefas(servidor.pedir, () => relogio.ms) };
}

describe('tarefas guardadas', () => {
	it('o clique aproveita o pedido feito quando o mouse chegou', async () => {
		const { servidor, guardadas } = montar();
		guardadas.antecipar(1);
		guardadas.antecipar(1);
		const aberta = guardadas.obter(1);
		expect(servidor.pedidos).toHaveLength(1);
		servidor.pedidos[0].responder('a');
		expect(await aberta).toBe('a');
		expect(guardadas.ler(1)).toBe('a');
	});

	it('se a busca antecipada já chegou, abrir não pede de novo; reabrir confere', async () => {
		const { servidor, guardadas } = montar();
		guardadas.antecipar(1);
		servidor.pedidos[0].responder('a');
		await assentar();
		expect(await guardadas.obter(1)).toBe('a');
		expect(servidor.pedidos).toHaveLength(1);
		void guardadas.obter(1);
		expect(servidor.pedidos).toHaveLength(2);
		expect(guardadas.ler(1)).toBe('a');
	});

	it('busca antecipada antiga é refeita', async () => {
		const { servidor, relogio, guardadas } = montar();
		guardadas.antecipar(1);
		servidor.pedidos[0].responder('a');
		await assentar();
		relogio.ms = 6000;
		guardadas.antecipar(1);
		expect(servidor.pedidos).toHaveLength(2);
	});

	it('resposta atrasada não apaga a mais nova', async () => {
		const { servidor, guardadas } = montar();
		guardadas.antecipar(1);
		void guardadas.buscar(1);
		servidor.pedidos[1].responder('nova');
		await assentar();
		servidor.pedidos[0].responder('velha');
		await assentar();
		expect(guardadas.ler(1)).toBe('nova');
	});

	it('falha antecipada não guarda nada e a abertura tenta outra vez', async () => {
		const { servidor, guardadas } = montar();
		guardadas.antecipar(1);
		servidor.pedidos[0].falhar();
		await assentar();
		expect(guardadas.ler(1)).toBeUndefined();
		const aberta = guardadas.obter(1);
		servidor.pedidos[1].falhar();
		await expect(aberta).rejects.toThrow('fora do ar');
	});

	it('trocar de projeto descarta o guardado e o que ainda vinha', async () => {
		const { servidor, guardadas } = montar();
		guardadas.antecipar(1);
		guardadas.esquecer();
		servidor.pedidos[0].responder('a');
		await assentar();
		expect(guardadas.ler(1)).toBeUndefined();
	});
});
