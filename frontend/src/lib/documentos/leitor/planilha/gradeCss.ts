/** Aparência da grade, dentro da raiz isolada. As réguas ficam presas ao rolar. */
export const GRADE_CSS = `
:host{display:block}
.grade{width:max-content;font:13px/1.31 Arial,Helvetica,sans-serif;color:#1c1e21}
table{border-collapse:separate;border-spacing:0;table-layout:fixed;background:#fff}
td{position:relative;padding:0 7px;border-right:1px solid #e6e9eb;border-bottom:1px solid #e6e9eb;overflow:hidden;white-space:nowrap;vertical-align:middle}
td.vaza{overflow:visible;z-index:1}
td.coberta{border-right-color:transparent}
td.quebra{white-space:pre-wrap;overflow-wrap:break-word}
td.num{text-align:right;font-variant-numeric:tabular-nums;text-overflow:ellipsis}
td>div{overflow:hidden}
.folga td{padding:0;border:0}
thead th{position:sticky;top:0;z-index:4;box-sizing:border-box;height:24px;padding:0;border-right:1px solid #d5dade;border-bottom:1px solid #c9ced2;background:#f6f7f8;color:#686f76;font-size:11.5px;font-weight:400}
tbody th{position:sticky;left:0;z-index:3;box-sizing:border-box;padding:0;border-right:1px solid #c9ced2;border-bottom:1px solid #d5dade;background:#f6f7f8;color:#686f76;font-size:11.5px;font-weight:400}
thead th:first-child{left:0;z-index:6}
.fixa td{position:sticky;top:var(--topo);z-index:2;background-color:#fff}
.fixa td.vaza{z-index:3}
.fixa th{top:var(--topo);z-index:5}
td.presa{position:sticky;left:var(--lado);z-index:2;background-color:#fff}
.fixa td.presa{z-index:4}
thead th.presa{left:var(--lado);z-index:5}
/* A miniatura não rola, e sem as réguas o deslocamento delas empurraria o que está preso. */
.sem-regua .fixa td,.sem-regua td.presa{position:relative;top:auto;left:auto}
.sem-regua thead,.sem-regua tbody th,.sem-regua .col-regua{display:none}
::selection{background:#b7dfff}`;
