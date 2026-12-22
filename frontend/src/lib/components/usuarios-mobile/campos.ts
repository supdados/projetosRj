/**
 * Campos de texto da ficha do usuário no celular: rótulos e exemplos do
 * `UserForm` do desktop, e que teclado cada um pede.
 */

export type NomeDoCampo = 'name' | 'username' | 'orgao' | 'cpf_govbr' | 'password';

export interface CampoDaFicha {
	rotulo: string;
	exemplo: string;
	tipo: 'nome' | 'login' | 'texto' | 'numero' | 'senha';
	obrigatorio: boolean;
}

/** Na edição a senha é opcional (vazia mantém a atual); na criação, obrigatória. */
export function camposDaFicha(criando: boolean): Record<NomeDoCampo, CampoDaFicha> {
	return {
		name: { rotulo: 'Nome Completo', exemplo: 'Ex.: Maria da Silva', tipo: 'nome', obrigatorio: true },
		username: {
			rotulo: 'Nome de Usuário (Login)',
			exemplo: 'Ex.: maria.silva',
			tipo: 'login',
			obrigatorio: true
		},
		orgao: { rotulo: 'Órgão', exemplo: 'Ex.: SEPLAG', tipo: 'texto', obrigatorio: false },
		cpf_govbr: {
			rotulo: 'CPF gov.br',
			exemplo: 'Somente números ou com máscara',
			tipo: 'numero',
			obrigatorio: false
		},
		password: {
			rotulo: 'Senha',
			exemplo: criando ? 'Crie uma senha forte' : 'Nova senha',
			tipo: 'senha',
			obrigatorio: criando
		}
	};
}
