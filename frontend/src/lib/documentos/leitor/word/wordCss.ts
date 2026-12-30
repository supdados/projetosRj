/** Depois do que a biblioteca escreve: o papel e a sombra são do leitor. */
export const WORD_CSS = `
.docx-wrapper{display:block;padding:0;background:none}
.docx-wrapper section.docx{margin:0;background:#fff;box-shadow:none}
/* Seção sem papel nem margem (o conversor do Mac faz assim): A4 com 2,5 cm. */
section.docx{width:794px;min-height:1123px;padding:94px}
/* O Word só separa sílabas quando a pessoa liga isso. */
.docx{hyphens:manual}
a[href],[data-ancora]{cursor:pointer}a[href]:hover{text-decoration:underline}
img{max-width:100%}`;
