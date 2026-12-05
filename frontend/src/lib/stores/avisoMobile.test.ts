import { get } from 'svelte/store';
import { describe, expect, it } from 'vitest';
import { DURACAO_AVISO_MS, criarAvisoMobile, type RelogioDoAviso } from './avisoMobile';

/** Relógio falso: guarda os agendamentos e só dispara quando o teste manda. */
class RelogioFalso implements RelogioDoAviso {
	pendentes = new Map<number, { funcao: () => void; ms: number }>();
	private proximo = 1;

	agendar = (funcao: () => void, ms: number): number => {
		const id = this.proximo++;
		this.pendentes.set(id, { funcao, ms });
		return id;
	};

	cancelar = (agendamento: unknown): void => {
		this.pendentes.delete(agendamento as number);
	};

	dispararTodos(): void {
		const agora = [...this.pendentes.values()];
		this.pendentes.clear();
		agora.forEach((pendente) => pendente.funcao());
	}
}

describe('avisoMobile', () => {
	it('mostra o aviso com a ação e some no tempo padrão', () => {
		const relogio = new RelogioFalso();
		const aviso = criarAvisoMobile(relogio);
		aviso.mostrar({ texto: 'Etapa adicionada', acao: { rotulo: 'Ver', href: '/projetos/1' } });
		expect(get(aviso)).toEqual({
			id: 1,
			texto: 'Etapa adicionada',
			acao: { rotulo: 'Ver', href: '/projetos/1' }
		});
		expect([...relogio.pendentes.values()][0].ms).toBe(DURACAO_AVISO_MS);
		relogio.dispararTodos();
		expect(get(aviso)).toBeNull();
	});

	it('um aviso novo troca o anterior e reinicia o tempo', () => {
		const relogio = new RelogioFalso();
		const aviso = criarAvisoMobile(relogio);
		aviso.mostrar({ texto: 'Primeiro' });
		aviso.mostrar({ texto: 'Segundo', duracaoMs: 2000 });
		expect(relogio.pendentes.size).toBe(1);
		expect([...relogio.pendentes.values()][0].ms).toBe(2000);
		expect(get(aviso)).toEqual({ id: 2, texto: 'Segundo', acao: null });
	});

	it('fechar tira o aviso e cancela a saída agendada', () => {
		const relogio = new RelogioFalso();
		const aviso = criarAvisoMobile(relogio);
		aviso.mostrar({ texto: 'Tarefa criada' });
		aviso.fechar();
		expect(get(aviso)).toBeNull();
		expect(relogio.pendentes.size).toBe(0);
	});
});
