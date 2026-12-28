/**
 * Nome comprido seguido de um dado que não pode sumir ("Plano de Ação TCE: …
 * SUPIM", em Pendentes no celular). O `line-clamp` do CSS cortaria o fim do
 * texto, que é justo o dado; aqui quem encolhe é o nome.
 *
 * Quem mede na tela é `actions/cortarNome`.
 */

/** Pontuação solta antes do "…" ("Reuniões -…" vira "Reuniões…"). */
const SOBRA_NO_FIM = /[\s\-–—|:;,./(]+$/u;

/** O nome cortado depois de cada palavra, do menor para o maior. */
function comecosDoNome(nome: string): string[] {
	const fins = [...nome.matchAll(/\S+/gu)].map((palavra) => palavra.index + palavra[0].length);
	return fins.slice(0, -1).map((fim) => `${nome.slice(0, fim).replace(SOBRA_NO_FIM, '')}…`);
}

/**
 * O nome inteiro, se couber; senão, o maior começo dele em palavras inteiras,
 * com "…". Se nem a primeira palavra cabe, fica ela.
 *
 * Exemplo: `nomeQueCabe('Painel de Dados Abertos', (t) => t.length <= 16)`
 *          → `'Painel de Dados…'`
 */
export function nomeQueCabe(nome: string, cabe: (texto: string) => boolean): string {
	if (cabe(nome)) return nome;
	const comecos = comecosDoNome(nome);
	if (comecos.length === 0) return nome;
	let menor = 0;
	let maior = comecos.length - 1;
	while (menor < maior) {
		const meio = Math.ceil((menor + maior) / 2);
		if (cabe(comecos[meio])) menor = meio;
		else maior = meio - 1;
	}
	return comecos[menor];
}
