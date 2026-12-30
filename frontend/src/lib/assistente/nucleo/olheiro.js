// @ts-nocheck
import { aoSair } from '../ciclo';
/* O que o assistente vai decidindo, contado a quem quiser olhar: o modo Desenvolvedor (desenvolvedor/). Ninguém olhando, contar não faz nada.
   Quem olha não responde: nada do que acontece lá volta para cá. */
let ver = null;
export const olhar = (f) => { ver = f; };
/** contar('decidiu', { quem }) ou contar('bloco', () => ({ … })), quando montar os dados custa algo. */
export function contar(q, dados) { if (!ver) return; try { ver(q, typeof dados === 'function' ? dados() : dados); } catch (e) { console.error(e); } }

/* Ao sair do projeto, volta ao começo (gerado por no-app/ciclo.mjs). */
aoSair(() => { ver = null; });
