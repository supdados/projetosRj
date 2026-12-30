/** O mesmo POST do `fetch`, com o andamento do envio: o `fetch` não conta o que já subiu. */

interface Envio {
	url: string;
	method: string;
	headers: Record<string, string>;
	body: FormData;
	signal?: AbortSignal;
}

/** De 0 a 1. */
export type AoProgredir = (parte: number) => void;

/** Resolve com a `Response`; sem rede, rejeita com `TypeError`, como o `fetch`. */
export function enviarComProgresso(envio: Envio, aoProgredir: AoProgredir): Promise<Response> {
	return new Promise((pronto, falhou) => {
		const pedido = new XMLHttpRequest();
		pedido.open(envio.method, envio.url);
		pedido.withCredentials = true;
		for (const [nome, valor] of Object.entries(envio.headers)) pedido.setRequestHeader(nome, valor);
		pedido.upload.onprogress = ({ loaded, total, lengthComputable }) => {
			if (lengthComputable && total > 0) aoProgredir(loaded / total);
		};
		pedido.onload = () => pronto(new Response(pedido.responseText, { status: pedido.status }));
		pedido.onerror = () => falhou(new TypeError('Envio interrompido: sem conexão.'));
		pedido.onabort = () => falhou(new DOMException('Envio cancelado.', 'AbortError'));
		envio.signal?.addEventListener('abort', () => pedido.abort(), { once: true });
		pedido.send(envio.body);
	});
}
