<script lang="ts">
	/**
	 * Fundo decorativo da tela de login: 10 motivos de "planta" de gestão de
	 * projetos (barras, kanban, rede, timeline, burndown, EAP, matriz de riscos,
	 * checklist, donut, fluxograma). Portado de templates/auth/login.html:12-165 e
	 * static/css/auth/login.css:14-74.
	 *
	 * Puramente decorativo (`aria-hidden`), sem clique, e só a partir de 960px —
	 * abaixo disso o painel ocupa a tela inteira e cobriria os motivos de todo
	 * jeito. A cor vem de `currentColor` = primary-600 da régua.
	 */
</script>

<div
	class="lp-bg-layer pointer-events-none fixed inset-0 z-0 hidden overflow-hidden min-[960px]:block"
	aria-hidden="true"
>
	<svg class="lp-bg-svg lp-bg-svg-1" viewBox="0 0 340 200" fill="none" xmlns="http://www.w3.org/2000/svg">
		<rect x="10" y="20" width="180" height="12" rx="3" fill="currentColor" opacity="0.18" />
		<rect x="10" y="20" width="120" height="12" rx="3" fill="currentColor" opacity="0.12" />
		<rect x="30" y="44" width="200" height="12" rx="3" fill="currentColor" opacity="0.16" />
		<rect x="30" y="44" width="90" height="12" rx="3" fill="currentColor" opacity="0.10" />
		<rect x="60" y="68" width="160" height="12" rx="3" fill="currentColor" opacity="0.14" />
		<rect x="20" y="92" width="240" height="12" rx="3" fill="currentColor" opacity="0.16" />
		<rect x="20" y="92" width="60" height="12" rx="3" fill="currentColor" opacity="0.10" />
		<rect x="50" y="116" width="180" height="12" rx="3" fill="currentColor" opacity="0.12" />
		<line x1="150" y1="0" x2="150" y2="200" stroke="currentColor" stroke-width="0.5" stroke-dasharray="4 4" opacity="0.15" />
		<line x1="220" y1="0" x2="220" y2="200" stroke="currentColor" stroke-width="0.5" stroke-dasharray="4 4" opacity="0.15" />
	</svg>
	<svg class="lp-bg-svg lp-bg-svg-2" viewBox="0 0 280 220" fill="none" xmlns="http://www.w3.org/2000/svg">
		<rect x="5" y="5" width="80" height="210" rx="6" stroke="currentColor" stroke-width="1" fill="none" opacity="0.14" />
		<rect x="100" y="5" width="80" height="210" rx="6" stroke="currentColor" stroke-width="1" fill="none" opacity="0.14" />
		<rect x="195" y="5" width="80" height="210" rx="6" stroke="currentColor" stroke-width="1" fill="none" opacity="0.14" />
		<rect x="14" y="30" width="62" height="40" rx="4" fill="currentColor" opacity="0.12" />
		<rect x="14" y="80" width="62" height="55" rx="4" fill="currentColor" opacity="0.09" />
		<rect x="109" y="30" width="62" height="50" rx="4" fill="currentColor" opacity="0.09" />
		<rect x="109" y="90" width="62" height="40" rx="4" fill="currentColor" opacity="0.07" />
		<rect x="204" y="30" width="62" height="35" rx="4" fill="currentColor" opacity="0.07" />
	</svg>
	<svg class="lp-bg-svg lp-bg-svg-3" viewBox="0 0 260 200" fill="none" xmlns="http://www.w3.org/2000/svg">
		<circle cx="130" cy="100" r="14" stroke="currentColor" stroke-width="1.5" fill="none" opacity="0.18" />
		<circle cx="50" cy="50" r="10" stroke="currentColor" stroke-width="1" fill="none" opacity="0.14" />
		<circle cx="210" cy="60" r="10" stroke="currentColor" stroke-width="1" fill="none" opacity="0.14" />
		<circle cx="60" cy="160" r="8" stroke="currentColor" stroke-width="1" fill="none" opacity="0.12" />
		<circle cx="200" cy="155" r="12" stroke="currentColor" stroke-width="1" fill="none" opacity="0.14" />
		<line x1="130" y1="100" x2="50" y2="50" stroke="currentColor" stroke-width="0.8" opacity="0.12" />
		<line x1="130" y1="100" x2="210" y2="60" stroke="currentColor" stroke-width="0.8" opacity="0.12" />
		<line x1="130" y1="100" x2="60" y2="160" stroke="currentColor" stroke-width="0.8" opacity="0.10" />
		<line x1="130" y1="100" x2="200" y2="155" stroke="currentColor" stroke-width="0.8" opacity="0.12" />
	</svg>
	<!-- Timeline -->
	<svg class="lp-bg-svg lp-bg-svg-4" viewBox="0 0 220 300" fill="none" xmlns="http://www.w3.org/2000/svg">
		<line x1="40" y1="10" x2="40" y2="290" stroke="currentColor" stroke-width="1.5" opacity="0.14" />
		<circle cx="40" cy="40" r="6" fill="currentColor" opacity="0.18" />
		<circle cx="40" cy="100" r="6" fill="currentColor" opacity="0.14" />
		<circle cx="40" cy="160" r="6" fill="currentColor" opacity="0.12" />
		<circle cx="40" cy="230" r="6" fill="currentColor" opacity="0.10" />
		<rect x="60" y="28" width="120" height="24" rx="4" fill="currentColor" opacity="0.10" />
		<rect x="60" y="88" width="140" height="24" rx="4" fill="currentColor" opacity="0.09" />
		<rect x="60" y="148" width="100" height="24" rx="4" fill="currentColor" opacity="0.08" />
		<rect x="60" y="218" width="130" height="24" rx="4" fill="currentColor" opacity="0.08" />
	</svg>

	<!-- Burndown / gráfico de progresso -->
	<svg class="lp-bg-svg lp-bg-svg-5" viewBox="0 0 260 180" fill="none" xmlns="http://www.w3.org/2000/svg">
		<rect x="1" y="1" width="258" height="178" rx="6" stroke="currentColor" stroke-width="0.8" opacity="0.12" />
		<line x1="30" y1="20" x2="30" y2="155" stroke="currentColor" stroke-width="0.8" opacity="0.14" />
		<line x1="30" y1="155" x2="248" y2="155" stroke="currentColor" stroke-width="0.8" opacity="0.14" />
		<polyline
			points="30,30 65,55 100,70 135,95 170,108 205,130 240,148"
			stroke="currentColor"
			stroke-width="1.5"
			fill="none"
			opacity="0.20"
			stroke-dasharray="4 2"
		/>
		<polyline
			points="30,30 65,42 100,58 135,72 170,92 205,115 240,155"
			stroke="currentColor"
			stroke-width="1"
			fill="none"
			opacity="0.13"
		/>
		<circle cx="65" cy="55" r="3" fill="currentColor" opacity="0.16" />
		<circle cx="135" cy="95" r="3" fill="currentColor" opacity="0.14" />
		<circle cx="205" cy="130" r="3" fill="currentColor" opacity="0.12" />
		<rect x="36" y="148" width="8" height="7" rx="1" fill="currentColor" opacity="0.10" />
		<rect x="60" y="138" width="8" height="17" rx="1" fill="currentColor" opacity="0.10" />
		<rect x="84" y="128" width="8" height="27" rx="1" fill="currentColor" opacity="0.10" />
		<rect x="108" y="118" width="8" height="37" rx="1" fill="currentColor" opacity="0.10" />
		<rect x="132" y="108" width="8" height="47" rx="1" fill="currentColor" opacity="0.10" />
	</svg>

	<!-- EAP (estrutura analítica do projeto, hierarquia) -->
	<svg class="lp-bg-svg lp-bg-svg-6" viewBox="0 0 220 200" fill="none" xmlns="http://www.w3.org/2000/svg">
		<rect x="80" y="5" width="60" height="28" rx="4" stroke="currentColor" stroke-width="1" fill="none" opacity="0.16" />
		<line x1="110" y1="33" x2="110" y2="60" stroke="currentColor" stroke-width="0.8" opacity="0.14" />
		<line x1="35" y1="60" x2="185" y2="60" stroke="currentColor" stroke-width="0.8" opacity="0.12" />
		<line x1="35" y1="60" x2="35" y2="75" stroke="currentColor" stroke-width="0.8" opacity="0.12" />
		<line x1="110" y1="60" x2="110" y2="75" stroke="currentColor" stroke-width="0.8" opacity="0.12" />
		<line x1="185" y1="60" x2="185" y2="75" stroke="currentColor" stroke-width="0.8" opacity="0.12" />
		<rect x="8" y="75" width="54" height="24" rx="4" stroke="currentColor" stroke-width="0.8" fill="none" opacity="0.14" />
		<rect x="83" y="75" width="54" height="24" rx="4" stroke="currentColor" stroke-width="0.8" fill="none" opacity="0.14" />
		<rect x="158" y="75" width="54" height="24" rx="4" stroke="currentColor" stroke-width="0.8" fill="none" opacity="0.14" />
		<line x1="35" y1="99" x2="35" y2="118" stroke="currentColor" stroke-width="0.8" opacity="0.10" />
		<line x1="185" y1="99" x2="185" y2="118" stroke="currentColor" stroke-width="0.8" opacity="0.10" />
		<rect x="8" y="118" width="54" height="20" rx="3" fill="currentColor" opacity="0.08" />
		<rect x="83" y="118" width="54" height="20" rx="3" fill="currentColor" opacity="0.07" />
		<rect x="158" y="118" width="54" height="20" rx="3" fill="currentColor" opacity="0.08" />
		<rect x="8" y="148" width="54" height="20" rx="3" fill="currentColor" opacity="0.06" />
		<rect x="158" y="148" width="54" height="20" rx="3" fill="currentColor" opacity="0.06" />
	</svg>

	<!-- Matriz de riscos (grade) -->
	<svg class="lp-bg-svg lp-bg-svg-7" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
		<rect x="2" y="2" width="196" height="196" rx="5" stroke="currentColor" stroke-width="0.8" opacity="0.12" />
		<line x1="2" y1="68" x2="198" y2="68" stroke="currentColor" stroke-width="0.6" opacity="0.10" />
		<line x1="2" y1="134" x2="198" y2="134" stroke="currentColor" stroke-width="0.6" opacity="0.10" />
		<line x1="68" y1="2" x2="68" y2="198" stroke="currentColor" stroke-width="0.6" opacity="0.10" />
		<line x1="134" y1="2" x2="134" y2="198" stroke="currentColor" stroke-width="0.6" opacity="0.10" />
		<rect x="8" y="8" width="54" height="54" rx="3" fill="currentColor" opacity="0.06" />
		<rect x="74" y="8" width="54" height="54" rx="3" fill="currentColor" opacity="0.10" />
		<rect x="140" y="8" width="54" height="54" rx="3" fill="currentColor" opacity="0.14" />
		<rect x="8" y="74" width="54" height="54" rx="3" fill="currentColor" opacity="0.10" />
		<rect x="74" y="74" width="54" height="54" rx="3" fill="currentColor" opacity="0.13" />
		<rect x="140" y="74" width="54" height="54" rx="3" fill="currentColor" opacity="0.08" />
		<rect x="8" y="140" width="54" height="54" rx="3" fill="currentColor" opacity="0.14" />
		<rect x="74" y="140" width="54" height="54" rx="3" fill="currentColor" opacity="0.08" />
		<rect x="140" y="140" width="54" height="54" rx="3" fill="currentColor" opacity="0.05" />
		<circle cx="35" cy="35" r="5" fill="currentColor" opacity="0.12" />
		<circle cx="101" cy="35" r="5" fill="currentColor" opacity="0.16" />
		<circle cx="167" cy="35" r="7" fill="currentColor" opacity="0.20" />
		<circle cx="101" cy="101" r="6" fill="currentColor" opacity="0.18" />
		<circle cx="35" cy="167" r="7" fill="currentColor" opacity="0.20" />
	</svg>

	<!-- Checklist de tarefas -->
	<svg class="lp-bg-svg lp-bg-svg-8" viewBox="0 0 180 240" fill="none" xmlns="http://www.w3.org/2000/svg">
		<rect x="1" y="1" width="178" height="238" rx="8" stroke="currentColor" stroke-width="0.8" opacity="0.12" />
		<rect x="14" y="20" width="152" height="14" rx="3" fill="currentColor" opacity="0.12" />
		<rect x="14" y="48" width="16" height="16" rx="3" stroke="currentColor" stroke-width="1" fill="none" opacity="0.16" />
		<polyline points="17,56 21,60 29,50" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.20" />
		<rect x="40" y="51" width="110" height="10" rx="2" fill="currentColor" opacity="0.10" />
		<rect x="14" y="78" width="16" height="16" rx="3" stroke="currentColor" stroke-width="1" fill="none" opacity="0.14" />
		<polyline points="17,86 21,90 29,80" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.18" />
		<rect x="40" y="81" width="90" height="10" rx="2" fill="currentColor" opacity="0.09" />
		<rect x="14" y="108" width="16" height="16" rx="3" stroke="currentColor" stroke-width="1" fill="none" opacity="0.12" />
		<rect x="40" y="111" width="120" height="10" rx="2" fill="currentColor" opacity="0.08" />
		<rect x="14" y="138" width="16" height="16" rx="3" stroke="currentColor" stroke-width="1" fill="none" opacity="0.12" />
		<rect x="40" y="141" width="80" height="10" rx="2" fill="currentColor" opacity="0.08" />
		<rect x="14" y="168" width="16" height="16" rx="3" stroke="currentColor" stroke-width="1" fill="none" opacity="0.10" />
		<rect x="40" y="171" width="100" height="10" rx="2" fill="currentColor" opacity="0.07" />
		<rect x="14" y="200" width="152" height="28" rx="4" fill="currentColor" opacity="0.08" />
	</svg>

	<!-- Donut / indicadores -->
	<svg class="lp-bg-svg lp-bg-svg-9" viewBox="0 0 180 180" fill="none" xmlns="http://www.w3.org/2000/svg">
		<circle cx="90" cy="90" r="65" stroke="currentColor" stroke-width="14" fill="none" opacity="0.08" stroke-dasharray="120 289" />
		<circle cx="90" cy="90" r="65" stroke="currentColor" stroke-width="14" fill="none" opacity="0.13" stroke-dasharray="80 329" stroke-dashoffset="-120" />
		<circle cx="90" cy="90" r="65" stroke="currentColor" stroke-width="14" fill="none" opacity="0.10" stroke-dasharray="60 349" stroke-dashoffset="-200" />
		<circle cx="90" cy="90" r="65" stroke="currentColor" stroke-width="14" fill="none" opacity="0.07" stroke-dasharray="49 360" stroke-dashoffset="-260" />
		<circle cx="90" cy="90" r="38" stroke="currentColor" stroke-width="0.6" fill="none" opacity="0.10" />
		<rect x="72" y="80" width="36" height="10" rx="2" fill="currentColor" opacity="0.10" />
		<rect x="78" y="95" width="24" height="8" rx="2" fill="currentColor" opacity="0.08" />
	</svg>

	<!-- Fluxograma de processo -->
	<svg class="lp-bg-svg lp-bg-svg-10" viewBox="0 0 200 260" fill="none" xmlns="http://www.w3.org/2000/svg">
		<rect x="60" y="10" width="80" height="34" rx="6" stroke="currentColor" stroke-width="1" fill="none" opacity="0.14" />
		<line x1="100" y1="44" x2="100" y2="70" stroke="currentColor" stroke-width="0.8" opacity="0.12" />
		<polygon points="100,70 60,100 100,130 140,100" stroke="currentColor" stroke-width="1" fill="none" opacity="0.14" />
		<line x1="60" y1="100" x2="20" y2="100" stroke="currentColor" stroke-width="0.8" opacity="0.10" />
		<line x1="140" y1="100" x2="180" y2="100" stroke="currentColor" stroke-width="0.8" opacity="0.10" />
		<rect x="0" y="86" width="40" height="28" rx="4" stroke="currentColor" stroke-width="0.8" fill="none" opacity="0.12" />
		<rect x="160" y="86" width="40" height="28" rx="4" stroke="currentColor" stroke-width="0.8" fill="none" opacity="0.12" />
		<line x1="100" y1="130" x2="100" y2="158" stroke="currentColor" stroke-width="0.8" opacity="0.10" />
		<rect x="60" y="158" width="80" height="30" rx="4" stroke="currentColor" stroke-width="0.8" fill="none" opacity="0.12" />
		<line x1="100" y1="188" x2="100" y2="210" stroke="currentColor" stroke-width="0.8" opacity="0.10" />
		<rect x="60" y="210" width="80" height="34" rx="17" stroke="currentColor" stroke-width="0.8" fill="none" opacity="0.10" />
	</svg>
</div>

<style>
	.lp-bg-layer {
		color: var(--ds-color-primary-600);
	}

	/* Os motivos vivem em DUAS FAIXAS presas às bordas (topo e rodapé), nunca na
	   faixa central: o título e os números ficam centrados verticalmente na coluna
	   esquerda e antes passavam por cima deles. `max-height` em vh é o que garante
	   a regra em qualquer altura de viewport — sem ele o SVG cresce pela proporção
	   do viewBox e invade o miolo em telas baixas. */
	.lp-bg-svg {
		position: absolute;
		opacity: 0;
		animation:
			lp-svg-float 20s ease-in-out infinite,
			lp-svg-in 1.6s ease forwards;
	}

	/* Faixa superior — teto em 22vh + o `top` mantém tudo acima de ~25% da tela. */
	.lp-bg-svg-1,
	.lp-bg-svg-3,
	.lp-bg-svg-7,
	.lp-bg-svg-6,
	.lp-bg-svg-9 {
		max-height: 22vh;
	}

	/* Faixa inferior — ancorada por `bottom`, cresce para cima até ~28%. */
	.lp-bg-svg-4,
	.lp-bg-svg-2,
	.lp-bg-svg-5,
	.lp-bg-svg-8,
	.lp-bg-svg-10 {
		max-height: 24vh;
	}

	.lp-bg-svg-1 { top: 3%; left: 1%; width: 240px; animation-delay: 0s, 0.3s; }
	.lp-bg-svg-3 { top: 2%; left: 20%; width: 190px; animation-delay: 6s, 0.9s; }
	.lp-bg-svg-7 { top: 4%; left: 36%; width: 170px; animation-delay: 5s, 0.8s; }
	.lp-bg-svg-6 { top: 2%; left: 48%; width: 160px; animation-delay: 7s, 1s; }
	.lp-bg-svg-9 { top: 5%; left: 58%; width: 150px; animation-delay: 2s, 0.5s; }

	.lp-bg-svg-4 { bottom: 3%; left: 2%; width: 180px; animation-delay: 9s, 1.2s; }
	.lp-bg-svg-2 { bottom: 6%; left: 16%; width: 220px; animation-delay: 3s, 0.6s; }
	.lp-bg-svg-5 { bottom: 2%; left: 32%; width: 200px; animation-delay: 4s, 0.7s; }
	.lp-bg-svg-8 { bottom: 7%; left: 46%; width: 165px; animation-delay: 11s, 1.4s; }
	.lp-bg-svg-10 { bottom: 2%; left: 58%; width: 155px; animation-delay: 8s, 1.1s; }

	@keyframes lp-svg-float {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		25% {
			transform: translateY(-10px) rotate(0.4deg);
		}
		50% {
			transform: translateY(5px) rotate(-0.3deg);
		}
		75% {
			transform: translateY(-7px) rotate(0.2deg);
		}
	}

	@keyframes lp-svg-in {
		to {
			opacity: 1;
		}
	}

	/* Movimento reduzido: motivos parados e já visíveis (estado final). */
	@media (prefers-reduced-motion: reduce) {
		.lp-bg-svg {
			animation: none;
			opacity: 1;
		}
	}
</style>
