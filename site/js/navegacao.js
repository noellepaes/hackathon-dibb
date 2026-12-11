:root {
  --floresta: #123D2B;
  --profundo: #183F30;
  --amazonico: #286344;
  --folha: #57945B;
  --suave: #DDEBD5;
  --bege: #F4F1E7;
  --branco: #FFFFFF;
  --grafite: #202820;

  --ink: var(--grafite);
  --muted: #55605a;
  --muted-claro: rgba(244, 241, 231, 0.78);

  --line: rgba(32, 40, 32, 0.12);
  --line-strong: rgba(32, 40, 32, 0.24);
  --line-claro: rgba(221, 235, 213, 0.22);

  --p1: #8a1c1c;
  --p2: #d2522a;
  --p3: #e9a23b;
  --p4: #7d8a84;

  --font-display: "Bricolage Grotesque", "Source Sans 3", system-ui, sans-serif;
  --font-body: "Source Sans 3", system-ui, -apple-system, "Segoe UI", sans-serif;

  --pad-x: clamp(1.1rem, 4vw, 4rem);
  --largo: 1480px;
  --estreito: 1200px;
  --secao-y: clamp(4.5rem, 9vw, 8rem);
  --header-h: 76px;

  --r-sm: 6px;
  --r-md: 12px;
  --r-lg: 22px;

  --sombra: 0 18px 50px -24px rgba(18, 61, 43, 0.45);
  --ease: cubic-bezier(0.2, 0.7, 0.2, 1);
}

*, *::before, *::after { box-sizing: border-box; }

html {
  -webkit-text-size-adjust: 100%;
  scroll-behavior: smooth;
  scroll-padding-top: calc(var(--header-h) + 8px);
}

body {
  margin: 0;
  font-family: var(--font-body);
  font-size: 1.0625rem;
  line-height: 1.6;
  color: var(--ink);
  background: var(--bege);
  -webkit-font-smoothing: antialiased;
}

img { max-width: 100%; display: block; }

h1, h2, h3 {
  font-family: var(--font-display);
  font-weight: 500;
  line-height: 1.08;
  letter-spacing: -0.02em;
  margin: 0;
  text-wrap: balance;
}

h2 { font-size: clamp(2rem, 4.2vw, 3.4rem); }
h3 { font-size: 1.25rem; letter-spacing: -0.01em; }

p { margin: 0 0 1em; }

a { color: var(--amazonico); text-underline-offset: 0.2em; }
a:hover { color: var(--floresta); }

:focus-visible {
  outline: 3px solid var(--folha);
  outline-offset: 3px;
  border-radius: 4px;
}

[tabindex="-1"]:focus { outline: none; }

.sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}

.skip-link {
  position: absolute; top: .75rem; left: -9999px; z-index: 3000;
  padding: .6rem 1rem; background: var(--floresta); color: #fff;
  font-weight: 600; border-radius: var(--r-sm); text-decoration: none;
}
.skip-link:focus { left: .75rem; color: #fff; }

.container,
.container-largo {
  width: 100%;
  margin: 0 auto;
  padding-inline: var(--pad-x);
}
.container { max-width: calc(var(--estreito) + 2 * var(--pad-x)); }
.container-largo { max-width: calc(var(--largo) + 2 * var(--pad-x)); }

.secao { padding-block: var(--secao-y); position: relative; }

.kicker {
  display: inline-flex;
  align-items: center;
  gap: .6rem;
  margin: 0 0 1rem;
  font-weight: 600;
  font-size: 1rem;
  color: var(--amazonico);
}
.kicker::before {
  content: "";
  width: 28px; height: 2px;
  background: currentColor;
  border-radius: 2px;
}
.kicker-claro { color: var(--suave); }

.secao-cabeca {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  gap: 1.5rem 4rem;
  align-items: end;
  margin-bottom: clamp(2rem, 4vw, 3.25rem);
}
.secao-cabeca h2 { max-width: 18ch; }
.secao-intro { margin: 0; max-width: 52ch; color: var(--muted); font-size: 1.125rem; }

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: .5rem;
  padding: .7rem 1.25rem;
  font: 600 1rem/1.2 var(--font-body);
  text-decoration: none;
  border-radius: 999px;
  border: 1.5px solid transparent;
  transition: background-color .2s var(--ease), color .2s var(--ease),
              border-color .2s var(--ease), transform .2s var(--ease);
  cursor: pointer;
}
.btn:active { transform: translateY(1px); }
.btn-lg { padding: 1.05rem 1.85rem; font-size: 1.15rem; }

.btn-leaf { background: var(--folha); color: var(--branco); }
.btn-leaf:hover { background: var(--amazonico); color: var(--branco); }

.btn-ghost { border-color: rgba(255,255,255,.6); color: var(--branco); }
.btn-ghost:hover { background: rgba(255,255,255,.12); border-color: #fff; color: #fff; }

.link-seta {
  font-weight: 600;
  color: var(--amazonico);
  text-decoration: none;
  border-bottom: 1.5px solid currentColor;
  padding-bottom: 1px;
}

.site-header {
  position: fixed;
  inset: 0 0 auto 0;
  z-index: 1500;
  height: var(--header-h);
  color: var(--branco);
  transition: background-color .3s var(--ease), box-shadow .3s var(--ease);
}
.site-header.solido {
  background: rgba(18, 61, 43, 0.96);
  box-shadow: 0 8px 30px -18px rgba(0,0,0,.6);
  backdrop-filter: blur(8px);
}

.header-inner {
  height: 100%;
  max-width: calc(var(--largo) + 2 * var(--pad-x));
  margin: 0 auto;
  padding-inline: var(--pad-x);
  display: flex;
  align-items: center;
  gap: 2rem;
}

.logo {
  display: inline-flex;
  align-items: center;
  gap: .6rem;
  color: inherit;
  text-decoration: none;
  flex-shrink: 0;
}
.logo:hover { color: inherit; }
.logo-mark { width: 42px; height: 42px; color: var(--suave); }
.logo-text {
  font-family: var(--font-display);
  font-size: 1.3rem;
  font-weight: 500;
  letter-spacing: -0.02em;
}
.logo-text b { font-weight: 700; color: var(--suave); }

.main-nav {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.75rem;
}
.main-nav ul {
  display: flex;
  gap: 1.5rem;
  margin: 0; padding: 0;
  list-style: none;
}
.main-nav ul a {
  position: relative;
  color: rgba(255,255,255,.88);
  text-decoration: none;
  font-weight: 600;
  font-size: 1.05rem;
  padding-block: .4rem;
}
.main-nav ul a::after {
  content: "";
  position: absolute; left: 0; right: 0; bottom: 0;
  height: 2px; background: var(--folha);
  transform: scaleX(0); transform-origin: left;
  transition: transform .25s var(--ease);
}
.main-nav ul a:hover,
.main-nav ul a.atual { color: #fff; }
.main-nav ul a:hover::after,
.main-nav ul a.atual::after { transform: scaleX(1); }

.menu-toggle {
  display: none;
  margin-left: auto;
  width: 46px; height: 46px;
  border: 1.5px solid rgba(255,255,255,.4);
  border-radius: 50%;
  background: transparent;
  color: #fff;
  cursor: pointer;
}
.menu-toggle-bars,
.menu-toggle-bars::before,
.menu-toggle-bars::after {
  display: block;
  width: 18px; height: 2px;
  margin: 0 auto;
  background: currentColor;
  border-radius: 2px;
  transition: transform .25s var(--ease), opacity .2s;
  position: relative;
}
.menu-toggle-bars::before,
.menu-toggle-bars::after { content: ""; position: absolute; left: 0; }
.menu-toggle-bars::before { top: -6px; }
.menu-toggle-bars::after { top: 6px; }
.menu-toggle[aria-expanded="true"] .menu-toggle-bars { background: transparent; }
.menu-toggle[aria-expanded="true"] .menu-toggle-bars::before { transform: translateY(6px) rotate(45deg); }
.menu-toggle[aria-expanded="true"] .menu-toggle-bars::after { transform: translateY(-6px) rotate(-45deg); }

.hero {
  position: relative;
  min-height: max(100svh, 680px);
  display: flex;
  flex-direction: column;
  color: var(--branco);
  background: var(--floresta);
  overflow: hidden;
  isolation: isolate;
}

.hero-media {
  position: absolute; inset: -4%;
  z-index: -3;
  background:
    url("https://commons.wikimedia.org/wiki/Special:FilePath/Aerial_view_of_the_Amazon_Rainforest.jpg?width=2400") center 40% / cover no-repeat,
    radial-gradient(1200px 700px at 75% 30%, #2d6b48 0%, transparent 60%),
    linear-gradient(160deg, #1b4a33 0%, #0e2f21 100%);
  animation: entrar-fundo 2.6s var(--ease) both, respirar 28s ease-in-out 2.6s infinite alternate;
}
.hero::before {
  content: "";
  position: absolute; inset: 0; z-index: -2;
  background:
    linear-gradient(90deg, rgba(10,33,23,.88) 0%, rgba(10,33,23,.55) 45%, rgba(10,33,23,.15) 100%),
    linear-gradient(0deg, rgba(10,33,23,.85) 0%, transparent 35%),
    linear-gradient(180deg, rgba(10,33,23,.55) 0%, transparent 22%);
}
.hero-topo {
  position: absolute; inset: 0; z-index: -1;
  background: url("../img/topografia-clara.svg") center / cover no-repeat;
  opacity: .1;
  mix-blend-mode: screen;
  animation: deriva 40s ease-in-out infinite alternate;
}

@keyframes entrar-fundo {
  from { transform: scale(1.16); filter: brightness(.45) saturate(.7); }
  to   { transform: scale(1); filter: none; }
}
@keyframes deriva {
  from { transform: translate(0, 0) scale(1.05); }
  to   { transform: translate(-3%, 2%) scale(1.12); }
}
@keyframes subir {
  from { opacity: 0; transform: translateY(32px); }
  to   { opacity: 1; transform: none; }
}
@keyframes entrar-lado {
  from { opacity: 0; transform: translateX(48px); }
  to   { opacity: 1; transform: none; }
}
@keyframes palavra {
  from { transform: translateY(110%); }
  to   { transform: none; }
}
@keyframes brilho {
  from { transform: translateX(-120%) skewX(-20deg); }
  to   { transform: translateX(320%) skewX(-20deg); }
}

.hero-anim {
  opacity: 0;
  animation: subir 1s var(--ease) var(--d, 0s) forwards;
}
.hero-anim-lado { animation-name: entrar-lado; }

.hero h1.dividido .palavra {
  display: inline-block;
  overflow: hidden;
  padding-bottom: .14em;
  margin-bottom: -.14em;
  vertical-align: top;
}
.hero h1.dividido .palavra > span {
  display: inline-block;
  transform: translateY(110%);
  animation: palavra 1s var(--ease) calc(.35s + var(--i) * .08s) forwards;
}

.hero-acoes .btn { position: relative; overflow: hidden; }
.hero-acoes .btn-leaf::after {
  content: "";
  position: absolute; top: 0; bottom: 0; left: 0;
  width: 40%;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,.35), transparent);
  transform: translateX(-120%) skewX(-20deg);
  animation: brilho 1.2s var(--ease) 2.2s 1;
}
.hero-acoes .btn-leaf:hover::after { animation: brilho .9s var(--ease); }
.hero-acoes .btn:hover { transform: translateY(-2px); }

@keyframes respirar {
  from { transform: scale(1); }
  to   { transform: scale(1.06) translate(-1%, -1%); }
}

.hero-inner {
  flex: 1;
  width: 100%;
  max-width: calc(var(--largo) + 2 * var(--pad-x));
  margin: 0 auto;
  padding: calc(var(--header-h) + clamp(1.5rem, 6vh, 4.5rem)) var(--pad-x) 2.25rem;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 3rem;
}

.hero-local {
  display: inline-flex; align-items: center; gap: .45rem;
  margin-bottom: 1.6rem;
  font-weight: 600;
  font-size: clamp(1.05rem, 1.3vw, 1.25rem);
  color: var(--suave);
}
.hero-local svg { width: 22px; height: 22px; fill: var(--folha); }

.hero h1 {
  font-size: clamp(2.9rem, min(7.6vw, 11.5vh), 7.4rem);
  font-weight: 300;
  line-height: .98;
  letter-spacing: -0.035em;
  max-width: 14ch;
  margin-bottom: 1.6rem;
}

.hero-sub {
  max-width: 52ch;
  font-size: clamp(1.15rem, 1.65vw, 1.5rem);
  line-height: 1.5;
  color: var(--muted-claro);
  margin-bottom: 2.2rem;
}

.hero-acoes { display: flex; flex-wrap: wrap; gap: .85rem; }

.hero-hud {
  width: 340px;
  padding: 1.4rem 1.5rem;
  border: 1px solid var(--line-claro);
  border-radius: var(--r-md);
  background: rgba(10, 33, 23, .5);
  backdrop-filter: blur(10px);
}
.hud-titulo {
  display: flex; align-items: center; gap: .55rem;
  margin: 0 0 .9rem;
  font-family: var(--font-display);
  font-size: 1.25rem;
}
.hud-pulso {
  width: 9px; height: 9px; border-radius: 50%;
  background: var(--folha);
  box-shadow: 0 0 0 0 rgba(87,148,91,.7);
  animation: pulso 2.4s ease-out infinite;
}
@keyframes pulso {
  0% { box-shadow: 0 0 0 0 rgba(87,148,91,.7); }
  100% { box-shadow: 0 0 0 12px rgba(87,148,91,0); }
}
.hero-hud dl { margin: 0; display: grid; gap: .6rem; }
.hero-hud dl div { display: grid; gap: .05rem; }
.hero-hud dt { font-size: .95rem; color: rgba(221,235,213,.7); }
.hero-hud dd { margin: 0; font-weight: 600; font-size: 1.12rem; font-variant-numeric: tabular-nums; }

.hero-faixa {
  width: 100%;
  border-top: 1px solid var(--line-claro);
  background: rgba(10, 33, 23, .55);
  backdrop-filter: blur(6px);
}
.hero-stats {
  max-width: calc(var(--largo) + 2 * var(--pad-x));
  margin: 0 auto;
  padding: 1.4rem var(--pad-x) .4rem;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem 2rem;
}
.hero-stats div { display: grid; gap: .1rem; padding-left: 1rem; border-left: 2px solid var(--folha); }
.hero-stats strong {
  font-family: var(--font-display);
  font-size: clamp(2.2rem, 4vw, 3.5rem);
  font-weight: 500;
  line-height: 1.05;
  font-variant-numeric: tabular-nums;
}
.hero-stats span { color: var(--muted-claro); font-size: 1.1rem; }

.hero-aviso {
  max-width: calc(var(--largo) + 2 * var(--pad-x));
  margin: 0 auto;
  padding: .7rem var(--pad-x) 1.4rem;
  font-size: 1.05rem;
  color: var(--muted-claro);
}
.hero-aviso strong { color: #fff; }

.foto {
  background-color: var(--amazonico);
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
.foto-sobre      { background-image: url("https://commons.wikimedia.org/wiki/Special:FilePath/River_in_the_Amazon_rainforest.jpg?width=1200"),        url("../img/topografia-clara.svg"), linear-gradient(150deg, #286344, #123D2B); }
.foto-acai       { background-image: url("https://commons.wikimedia.org/wiki/Special:FilePath/Euterpe_oleracea_(assai)_marjad_3.jpg?width=1400"),         url("../img/topografia-clara.svg"), linear-gradient(150deg, #3a2a4a, #183F30); }
.foto-castanha   { background-image: url("https://commons.wikimedia.org/wiki/Special:FilePath/Bertholletia_excelsa_fruit_and_seeds.jpg?width=900"),     url("../img/topografia-clara.svg"), linear-gradient(150deg, #6b5235, #183F30); }
.foto-cacau      { background-image: url("https://commons.wikimedia.org/wiki/Special:FilePath/Matadecacao.jpg?width=1000"),        url("../img/topografia-clara.svg"), linear-gradient(150deg, #8a5a2b, #183F30); }
.foto-mandioca   { background-image: url("https://commons.wikimedia.org/wiki/Special:FilePath/Manihot_esculenta_001.jpg?width=1000"),     url("../img/topografia-clara.svg"), linear-gradient(150deg, #9c8458, #286344); }
.foto-pesca      { background-image: url("https://commons.wikimedia.org/wiki/Special:FilePath/Arapaima049.JPG?width=1000"),        url("../img/topografia-clara.svg"), linear-gradient(150deg, #2b5d6b, #183F30); }
.foto-florestais { background-image: url("https://commons.wikimedia.org/wiki/Special:FilePath/Castanheira_de_castanha_do_Brasil.jpg?width=1400"),   url("../img/topografia-clara.svg"), linear-gradient(150deg, #57945B, #123D2B); }
.foto-materia-1  { background-image: url("https://commons.wikimedia.org/wiki/Special:FilePath/Desmatamento_e_Queimdas_2020_(50209434097).jpg?width=1400"),   url("../img/topografia-clara.svg"), linear-gradient(150deg, #6d6a5e, #183F30); }
.foto-materia-2  { background-image: url("https://commons.wikimedia.org/wiki/Special:FilePath/Floresta_Nacional_do_Tapaj%C3%B3s-1.jpg?width=1000"), url("../img/topografia-clara.svg"), linear-gradient(150deg, #286344, #123D2B); }
.foto-materia-3  { background-image: url("https://commons.wikimedia.org/wiki/Special:FilePath/Casa_Ribeirinha_%E2%80%93_Arquitetura_do_Pertencimento.jpg?width=1000"), url("../img/topografia-clara.svg"), linear-gradient(150deg, #2b5d6b, #183F30); }

.sobre {
  background:
    url("../img/topografia-verde.svg") left -10% top 20% / 900px auto no-repeat,
    var(--bege);
  background-blend-mode: normal;
}
.sobre::before {
  content: ""; position: absolute; inset: 0;
  background: var(--bege);
  opacity: .9;
  pointer-events: none;
}
.sobre > * { position: relative; }

.sobre-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: clamp(2.5rem, 6vw, 6rem);
  align-items: center;
}
.sobre h2 { margin-bottom: 1.6rem; max-width: 16ch; }
.sobre-lead { font-size: 1.25rem; line-height: 1.5; color: var(--ink); }
.sobre-texto > p { max-width: 58ch; color: var(--muted); }

.pilares {
  list-style: none;
  margin: 2.25rem 0 0;
  padding: 0;
  display: grid;
  gap: 1.25rem;
}
.pilares li {
  display: grid;
  grid-template-columns: 48px 1fr;
  gap: 1rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--line);
}
.pilares svg {
  width: 44px; height: 44px; padding: 9px;
  border-radius: 50%;
  background: var(--suave);
  fill: none; stroke: var(--amazonico); stroke-width: 1.8;
  stroke-linecap: round; stroke-linejoin: round;
}
.pilares h3 { font-size: 1.15rem; margin-bottom: .2rem; }
.pilares p { margin: 0; color: var(--muted); }

.sobre-foto { margin: 0; }
.foto-sobre {
  aspect-ratio: 4 / 5;
  border-radius: var(--r-lg) var(--r-lg) var(--r-lg) 120px;
  box-shadow: var(--sombra);
}
.sobre-foto figcaption {
  margin-top: .9rem;
  font-size: .95rem;
  color: var(--muted);
}

.monitoramento {
  background: var(--branco);
  border-radius: 48px 48px 0 0;
  margin-top: -48px;
  z-index: 2;
}

.aviso-foco {
  display: flex;
  gap: .9rem;
  align-items: flex-start;
  margin-bottom: 1.25rem;
  padding: 1rem 1.25rem;
  border-radius: var(--r-md);
  background: #fbf3e6;
  border: 1px solid #efd9b4;
}
.aviso-foco svg { flex-shrink: 0; width: 24px; height: 24px; fill: var(--p2); margin-top: .1rem; }
.aviso-foco p { margin: 0; color: #4a3a22; }
.aviso-foco strong { color: #3a2a14; }

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: .85rem 1.25rem;
  margin-bottom: 1rem;
  padding: 1rem 1.25rem;
  background: var(--bege);
  border-radius: var(--r-md);
}
.toolbar label {
  display: grid;
  gap: .3rem;
  font-size: .9rem;
  font-weight: 600;
  color: var(--muted);
}
.toolbar select,
.toolbar input {
  min-width: 12rem;
  padding: .6rem .8rem;
  font: inherit;
  font-size: 1rem;
  font-weight: 400;
  color: var(--ink);
  background-color: #fff;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  transition: border-color .16s var(--ease), box-shadow .16s var(--ease);
}
.toolbar select {
  appearance: none;
  padding-right: 2.25rem;
  cursor: pointer;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%23286344' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right .8rem center;
}
.toolbar select:hover, .toolbar input:hover { border-color: var(--folha); }
.toolbar select:focus, .toolbar input:focus {
  outline: none;
  border-color: var(--amazonico);
  box-shadow: 0 0 0 3px rgba(87,148,91,.25);
}
.toolbar-note {
  margin: 0 0 0 auto;
  align-self: center;
  font-size: .92rem;
  color: var(--muted);
}

.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.75fr) minmax(320px, 1fr);
  gap: 1rem;
}

.mapa-moldura {
  position: relative;
  border-radius: var(--r-lg);
  overflow: hidden;
  border: 1px solid var(--line);
  box-shadow: var(--sombra);
}
#mapa {
  height: clamp(520px, 74vh, 820px);
  background: var(--suave);
}

.mapa-carregando {
  position: absolute; inset: 0; z-index: 900;
  display: flex; align-items: center; justify-content: center; gap: .75rem;
  background: rgba(221,235,213,.85);
  font-weight: 600;
  color: var(--floresta);
  transition: opacity .3s;
}
.mapa-carregando.oculto { opacity: 0; pointer-events: none; }
.spinner {
  width: 22px; height: 22px;
  border-radius: 50%;
  border: 3px solid rgba(40,99,68,.25);
  border-top-color: var(--amazonico);
  animation: girar .8s linear infinite;
}
@keyframes girar { to { transform: rotate(360deg); } }

.legenda {
  position: absolute;
  left: 1rem; bottom: 1.6rem;
  z-index: 800;
  display: flex; flex-wrap: wrap; align-items: center;
  gap: .35rem 1rem;
  max-width: calc(100% - 2rem);
  padding: .6rem .9rem;
  background: rgba(255,255,255,.95);
  border-radius: var(--r-sm);
  box-shadow: 0 4px 18px -8px rgba(0,0,0,.3);
  font-size: .88rem;
}
.legenda span { display: inline-flex; align-items: center; gap: .4rem; }
.legenda-titulo { font-weight: 700; width: 100%; }
.bola {
  width: 12px; height: 12px;
  border-radius: 50%;
  border: 1.5px solid #fff;
  box-shadow: 0 0 0 1px rgba(0,0,0,.2);
}
.bola.P1 { background: var(--p1); }
.bola.P2 { background: var(--p2); }
.bola.P3 { background: var(--p3); }
.bola.P4 { background: var(--p4); }

#painel {
  display: flex;
  flex-direction: column;
  gap: .9rem;
  height: clamp(520px, 74vh, 820px);
  padding: 1.15rem;
  background: var(--bege);
  border-radius: var(--r-lg);
  min-width: 0;
}
.painel-cabeca {
  display: flex; align-items: baseline; justify-content: space-between; gap: 1rem;
  padding-bottom: .6rem;
  border-bottom: 1px solid var(--line);
}
.painel-cabeca h3 { font-size: 1.3rem; }
.painel-contagem { font-size: .9rem; color: var(--muted); font-variant-numeric: tabular-nums; }

#lista-alertas {
  display: grid;
  align-content: start;
  gap: .4rem;
  flex: 0 0 auto;
  max-height: 42%;
  min-height: 120px;
  margin: 0;
  padding: 0 .25rem 0 0;
  overflow: auto;
  list-style: none;
  scrollbar-width: thin;
  scrollbar-color: var(--line-strong) transparent;
}
#lista-alertas button {
  width: 100%;
  display: flex; align-items: center; gap: .1rem;
  padding: .65rem .8rem;
  font: inherit;
  font-size: 1rem;
  text-align: left;
  color: var(--ink);
  background: #fff;
  border: 1px solid transparent;
  border-left: 3px solid transparent;
  border-radius: var(--r-sm);
  cursor: pointer;
  transition: border-color .16s var(--ease), background-color .16s var(--ease);
}
#lista-alertas button:hover { border-color: var(--line-strong); border-left-color: var(--folha); }
#lista-alertas button.ativo {
  border-color: var(--amazonico);
  border-left-color: var(--amazonico);
  background: var(--suave);
}
#lista-alertas .lista-vazia,
#lista-alertas .lista-mais {
  padding: .6rem .75rem;
  font-size: .92rem;
  color: var(--muted);
}
#lista-alertas .lista-vazia {
  text-align: center;
  border: 1px dashed var(--line-strong);
  border-radius: var(--r-sm);
}

.prio {
  display: inline-block;
  margin-right: .45rem;
  padding: .12rem .42rem;
  font-size: .75rem;
  font-weight: 700;
  line-height: 1.35;
  color: #fff;
  border-radius: 4px;
}
.prio.P1 { background: var(--p1); }
.prio.P2 { background: var(--p2); }
.prio.P3 { background: var(--p3); color: #3a2506; }
.prio.P4 { background: var(--p4); }

.ficha {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  padding: 1.1rem;
  background: #fff;
  border-radius: var(--r-md);
}
.ficha.vazia {
  display: grid;
  place-items: center;
  text-align: center;
  color: var(--muted);
  background:
    url("../img/topografia-verde.svg") center / 700px auto no-repeat,
    #fff;
  border: 1px dashed var(--line-strong);
}
.ficha.vazia p {
  margin: 0;
  max-width: 28ch;
  padding: .75rem;
  background: rgba(255,255,255,.9);
  border-radius: var(--r-sm);
}
.ficha:not(.vazia) { animation: abrirFicha .35s var(--ease); }
@keyframes abrirFicha { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }

.ficha h3 { font-size: 1.5rem; margin-bottom: .5rem; }
.ficha dl {
  display: grid;
  grid-template-columns: 10rem 1fr;
  gap: .45rem .9rem;
  margin: 1rem 0;
  font-size: .95rem;
}
.ficha dt { color: var(--muted); }
.ficha dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.ficha .motivos { margin: .4rem 0 0; padding-left: 1.1rem; color: var(--muted); }
.ficha .motivos li + li { margin-top: .2rem; }

.disclaimer {
  margin-top: 1rem;
  padding: .6rem .8rem;
  font-size: .9rem;
  color: var(--muted);
  background: var(--suave);
  border-left: 3px solid var(--amazonico);
  border-radius: 0 var(--r-sm) var(--r-sm) 0;
}

.leaflet-container { font-family: var(--font-body); }
.leaflet-popup-content-wrapper,
.leaflet-tooltip { border-radius: var(--r-sm); }
.leaflet-control-zoom a { color: var(--ink); }

.territorios {
  background: var(--suave);
  overflow: hidden;
}
.territorios::before {
  content: "";
  position: absolute; inset: 0;
  background: url("../img/topografia-verde.svg") right -200px center / 1300px auto no-repeat;
  opacity: .18;
  pointer-events: none;
}
.territorios-grid {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, .9fr) minmax(0, 1.3fr);
  gap: clamp(2rem, 5vw, 5rem);
  align-items: center;
}
.territorios h2 { margin-bottom: 1.25rem; max-width: 14ch; }
.territorios-texto > p { color: #34433a; max-width: 52ch; }

.polos { display: grid; gap: .55rem; margin: 1.75rem 0; }
.polos-vazio { color: var(--muted); font-size: .95rem; }
.polo {
  display: grid;
  grid-template-columns: 14px 1fr auto;
  gap: .75rem;
  align-items: center;
  padding: .75rem 1rem;
  background: rgba(255,255,255,.75);
  border-radius: var(--r-md);
}
.polo i { width: 14px; height: 14px; border-radius: 50%; }
.polo strong { font-family: var(--font-display); font-weight: 500; font-size: 1.08rem; }
.polo span { font-size: .92rem; color: var(--muted); font-variant-numeric: tabular-nums; text-align: right; }

.nota-pendente {
  display: flex; gap: .6rem; align-items: flex-start;
  font-size: .92rem;
  color: var(--muted);
}
.nota-pendente svg {
  flex-shrink: 0; width: 20px; height: 20px; margin-top: .15rem;
  fill: none; stroke: var(--amazonico); stroke-width: 1.8; stroke-linecap: round;
}

.territorio-mapa-moldura {
  position: relative;
  padding: 10px;
  background: #fff;
  border-radius: 40px 40px 40px 140px;
  box-shadow: var(--sombra);
}
#mapa-territorio {
  height: clamp(420px, 66vh, 680px);
  border-radius: 32px 32px 32px 132px;
  overflow: hidden;
  background: var(--bege);
}
.mapa-claro {
  filter: grayscale(1) sepia(.18) hue-rotate(50deg) brightness(1.08) contrast(.82);
}
.territorio-legenda {
  margin: .75rem 1.25rem .4rem 140px;
  text-align: right;
  font-size: .9rem;
  color: var(--muted);
}

.bioeconomia {
  background: var(--profundo);
  color: var(--branco);
}
.bioeconomia .secao-intro { color: var(--muted-claro); }

.bio-grade {
  list-style: none;
  margin: 0; padding: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-auto-rows: 340px;
  gap: 1rem;
}
.bio-card {
  position: relative;
  border-radius: var(--r-lg);
  overflow: hidden;
  isolation: isolate;
}
.bio-grande { grid-column: span 2; }
.bio-card .foto {
  position: absolute; inset: 0; z-index: -2;
  transition: transform .9s var(--ease);
}
.bio-card::after {
  content: "";
  position: absolute; inset: 0; z-index: -1;
  background: linear-gradient(0deg, rgba(10,33,23,.92) 0%, rgba(10,33,23,.35) 50%, transparent 75%);
}
.bio-card:hover .foto { transform: scale(1.05); }
.bio-texto {
  position: absolute; left: 0; right: 0; bottom: 0;
  padding: 1.4rem 1.5rem;
}
.bio-texto h3 { font-size: clamp(1.4rem, 2vw, 1.85rem); margin-bottom: .35rem; }
.bio-texto p { margin: 0; color: var(--muted-claro); max-width: 40ch; }
.bio-texto .bio-dado {
  display: inline-block;
  margin-top: .75rem;
  padding: .25rem .65rem;
  font-size: .88rem;
  font-weight: 600;
  color: var(--floresta);
  background: var(--suave);
  border-radius: 999px;
}
.bio-texto .bio-dado[hidden] { display: none; }
.bio-nota { margin: 1.5rem 0 0; font-size: .92rem; color: var(--muted-claro); max-width: 80ch; }

.indicadores { background: var(--bege); }

.ind-numeros {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-top: 1px solid var(--line-strong);
  margin-bottom: clamp(2.5rem, 5vw, 4rem);
}
.ind-numeros:empty { display: none; }
.ind-num {
  padding: 1.6rem 1.5rem 1.6rem 0;
  border-right: 1px solid var(--line);
}
.ind-num + .ind-num { padding-left: 1.5rem; }
.ind-num:last-child { border-right: 0; }
.ind-num strong {
  display: block;
  font-family: var(--font-display);
  font-size: clamp(2.6rem, 5vw, 4.4rem);
  font-weight: 300;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--floresta);
  font-variant-numeric: tabular-nums;
}
.ind-num span { display: block; margin-top: .6rem; color: var(--muted); max-width: 22ch; }

.ind-graficos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}
.grafico {
  margin: 0;
  padding: 1.5rem;
  background: #fff;
  border-radius: var(--r-lg);
}
.grafico-largo { grid-column: 1 / -1; }
.grafico figcaption { margin-bottom: 1.25rem; }
.grafico figcaption h3 { margin-bottom: .25rem; }
.grafico figcaption p { margin: 0; font-size: .95rem; color: var(--muted); }

.barras { display: grid; gap: .55rem; }
.barra-linha {
  display: grid;
  grid-template-columns: minmax(7rem, 11rem) 1fr 3.5rem;
  align-items: center;
  gap: .75rem;
  font-size: .95rem;
}
.barra-rotulo { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.barra-trilho { height: 18px; position: relative; }
.barra-valor-fill {
  position: absolute; left: 0; top: 0; bottom: 0;
  border-radius: 0 4px 4px 0;
  background: var(--amazonico);
  transform-origin: left;
  transition: transform .9s var(--ease);
}
.barra-num { text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }
.barra-linha:hover .barra-valor-fill { filter: brightness(1.12); }

.colunas {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 220px;
  padding-bottom: 1.6rem;
  position: relative;
  border-bottom: 1px solid var(--line-strong);
}
.coluna {
  flex: 1 1 0;
  min-width: 4px;
  position: relative;
  height: 100%;
  display: flex;
  align-items: flex-end;
}
.coluna-fill {
  width: 100%;
  background: var(--folha);
  border-radius: 4px 4px 0 0;
  transition: height .9s var(--ease), background-color .15s;
}
.coluna:hover .coluna-fill,
.coluna:focus-visible .coluna-fill { background: var(--floresta); }
.coluna-data {
  position: absolute; bottom: -1.6rem; left: 50%;
  transform: translateX(-50%);
  font-size: .78rem; color: var(--muted); white-space: nowrap;
}
.dica {
  position: fixed;
  z-index: 2500;
  pointer-events: none;
  padding: .4rem .65rem;
  font-size: .88rem;
  color: #fff;
  background: var(--grafite);
  border-radius: var(--r-sm);
  white-space: nowrap;
  opacity: 0;
  transition: opacity .12s;
}
.dica.visivel { opacity: 1; }
.grafico-vazio { color: var(--muted); font-size: .95rem; margin: 0; }

.ind-pendente {
  margin: 1.5rem 0 0;
  font-size: .92rem;
  color: var(--muted);
  max-width: 80ch;
}

.conteudos { background: var(--branco); }
.editorial {
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr;
  grid-template-rows: auto auto;
  gap: 1.25rem;
}
.materia {
  display: flex;
  flex-direction: column;
  background: var(--bege);
  border-radius: var(--r-lg);
  overflow: hidden;
}
.materia .foto { aspect-ratio: 16 / 10; transition: transform .9s var(--ease); }
.materia:hover .foto { transform: scale(1.03); }
.materia-texto { padding: 1.4rem 1.5rem 1.6rem; display: flex; flex-direction: column; flex: 1; }
.materia-texto p { color: var(--muted); }
.materia-texto h3 { font-size: 1.4rem; margin-bottom: .75rem; }
.materia-texto .link-seta { margin-top: auto; align-self: flex-start; }
.materia-tema { font-weight: 600; color: var(--amazonico) !important; margin-bottom: .4rem; font-size: .95rem; }

.materia-destaque { grid-row: span 2; }
.materia-destaque .foto { aspect-ratio: auto; flex: 1 1 320px; min-height: 300px; }
.materia-destaque h3 { font-size: clamp(1.6rem, 2.4vw, 2.2rem); }

.materia-status {
  grid-column: span 2;
  background: var(--suave);
}
.status-lista {
  list-style: none;
  margin: .25rem 0 0; padding: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: .5rem 1.5rem;
}
.status-lista li { display: flex; gap: .55rem; align-items: center; }
.status-lista li::before {
  content: "";
  flex-shrink: 0;
  width: 18px; height: 18px;
  border-radius: 50%;
  background-position: center;
  background-repeat: no-repeat;
}
.status-lista .ok::before {
  background-color: var(--amazonico);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 6.2l2.3 2.3 4.7-5' fill='none' stroke='white' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
}
.status-lista .pendente::before { border: 2px dashed var(--muted); }
.status-lista .pendente { color: var(--muted); }

.fontes { background: var(--bege); }
.fontes-grid {
  display: grid;
  grid-template-columns: minmax(0, .8fr) minmax(0, 1.4fr);
  gap: clamp(2rem, 5vw, 5rem);
}
.fontes h2 { font-size: clamp(1.8rem, 3vw, 2.6rem); margin-bottom: 1rem; }
.fontes-intro { color: var(--muted); }
.fontes dl { margin: 0; }
.fontes dl div {
  display: grid;
  grid-template-columns: minmax(10rem, 14rem) 1fr;
  gap: 1rem;
  padding: 1.1rem 0;
  border-top: 1px solid var(--line-strong);
}
.fontes dl div:last-child { border-bottom: 1px solid var(--line-strong); }
.fontes dt { font-weight: 700; }
.fontes dd { margin: 0; color: var(--muted); }

.cta-final {
  position: relative;
  padding-block: clamp(5rem, 11vw, 9rem);
  background: var(--floresta);
  color: var(--branco);
  overflow: hidden;
  text-align: center;
}
.cta-topo {
  position: absolute; inset: 0;
  background: url("../img/topografia-clara.svg") center / cover no-repeat;
  opacity: .12;
}
.cta-inner { position: relative; display: grid; justify-items: center; }
.cta-final h2 {
  font-size: clamp(2.2rem, 5vw, 4.2rem);
  font-weight: 300;
  max-width: 20ch;
  margin-bottom: 1.5rem;
}
.cta-final p { max-width: 56ch; color: var(--muted-claro); font-size: 1.15rem; margin-bottom: 2.25rem; }

.site-footer {
  background: #0d2c1f;
  color: var(--muted-claro);
  padding-top: clamp(3.5rem, 6vw, 5rem);
}
.footer-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) repeat(3, minmax(0, 1fr));
  gap: 2.5rem;
  padding-bottom: 3rem;
}
.site-footer .logo { color: #fff; margin-bottom: 1rem; }
.footer-marca p { max-width: 42ch; }
.site-footer h2 {
  font-size: 1.05rem;
  font-weight: 600;
  color: #fff;
  margin-bottom: 1rem;
}
.site-footer ul { list-style: none; margin: 0; padding: 0; display: grid; gap: .5rem; }
.site-footer a { color: var(--muted-claro); text-decoration: none; }
.site-footer a:hover { color: #fff; text-decoration: underline; }
.footer-base {
  display: flex; flex-wrap: wrap; justify-content: space-between; gap: .5rem 2rem;
  padding-block: 1.5rem 2rem;
  border-top: 1px solid var(--line-claro);
  font-size: .92rem;
}
.footer-base p { margin: 0; }
.footer-base strong { color: #fff; font-family: var(--font-display); font-weight: 500; }

.creditos {
  padding-bottom: 1.5rem;
  font-size: .88rem;
}
.creditos summary {
  cursor: pointer;
  color: #fff;
  font-weight: 600;
  padding: .5rem 0;
}
.creditos p { margin: .25rem 0 .6rem; }
.creditos ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: .35rem 1.5rem;
}
.creditos a { text-decoration: underline; }

.js-revelar .revelar {
  opacity: 0;
  transform: translateY(24px);
  transition: opacity .8s var(--ease), transform .8s var(--ease);
}
.js-revelar .revelar.visivel { opacity: 1; transform: none; }

@media (max-width: 1180px) {
  .main-nav ul { gap: 1.1rem; }
  .header-cta { display: none; }
  .editorial { grid-template-columns: 1fr 1fr; }
  .materia-destaque { grid-row: auto; grid-column: 1 / -1; }
  .materia-status { grid-column: 1 / -1; }
}

@media (max-width: 1024px) {
  .menu-toggle { display: inline-flex; align-items: center; justify-content: center; }
  .main-nav {
    position: fixed;
    top: var(--header-h); left: 0; right: 0;
    flex-direction: column;
    align-items: stretch;
    gap: 1rem;
    padding: 1.25rem var(--pad-x) 1.75rem;
    background: var(--floresta);
    box-shadow: 0 20px 40px -20px rgba(0,0,0,.6);
    transform: translateY(-8px);
    opacity: 0;
    visibility: hidden;
    transition: opacity .2s, transform .2s var(--ease), visibility 0s .2s;
  }
  .main-nav.aberto {
    opacity: 1; visibility: visible; transform: none;
    transition: opacity .2s, transform .2s var(--ease);
  }
  .main-nav ul { flex-direction: column; gap: 0; }
  .main-nav ul a { display: block; padding: .8rem 0; border-bottom: 1px solid var(--line-claro); font-size: 1.1rem; }
  .main-nav ul a::after { display: none; }
  .header-cta { display: inline-flex; }
  .site-header.menu-aberto { background: var(--floresta); }

  .hero-inner { grid-template-columns: 1fr; }
  .hero-hud { width: 100%; max-width: 460px; }
  .hero-hud dl { grid-template-columns: repeat(3, minmax(0, 1fr)); }

  .layout { grid-template-columns: 1fr; }
  #painel { height: auto; }
  #lista-alertas { flex: none; max-height: 260px; }
  .territorio-legenda { margin-left: 1.25rem; text-align: left; }
  .ficha { flex: none; overflow: visible; }
  .ficha.vazia { min-height: 10rem; }

  .sobre-grid,
  .territorios-grid,
  .fontes-grid,
  .secao-cabeca { grid-template-columns: 1fr; }
  .foto-sobre { aspect-ratio: 16 / 11; }

  .bio-grade { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: 300px; }
  .ind-numeros { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ind-num:nth-child(2) { border-right: 0; }
  .ind-num:nth-child(3) { padding-left: 0; }
  .ind-num:nth-child(n+3) { border-top: 1px solid var(--line); }
  .ind-graficos { grid-template-columns: 1fr; }
  .footer-grid { grid-template-columns: 1fr 1fr; }
  .footer-marca { grid-column: 1 / -1; }
}

@media (max-width: 640px) {
  :root { --header-h: 66px; }
  body { font-size: 1rem; }
  .logo-mark { width: 36px; height: 36px; }
  .logo-text { font-size: 1.15rem; }

  .hero-hud dl { grid-template-columns: 1fr; }
  .hero-stats { grid-template-columns: 1fr; gap: .9rem; }
  .hero-acoes .btn { flex: 1 1 100%; }
  .hero h1 { font-size: clamp(2.6rem, 12vw, 3.6rem); }

  .monitoramento { border-radius: 28px 28px 0 0; margin-top: -28px; }
  .toolbar label { flex: 1 1 100%; }
  .toolbar select, .toolbar input { width: 100%; min-width: 0; }
  .toolbar-note { margin-left: 0; flex-basis: 100%; }
  #mapa { height: 62vh; min-height: 380px; }
  .legenda { left: .5rem; bottom: 1.4rem; font-size: .8rem; gap: .25rem .7rem; }
  .ficha dl { grid-template-columns: 1fr; gap: .1rem; }
  .ficha dd { margin-bottom: .5rem; }

  .territorio-mapa-moldura { border-radius: 28px; padding: 6px; }
  #mapa-territorio { height: 420px; border-radius: 22px; }
  .territorio-legenda { margin: .6rem .75rem .3rem; text-align: left; }

  .bio-grade { grid-template-columns: 1fr; grid-auto-rows: 280px; }
  .bio-grande { grid-column: auto; }

  .ind-numeros { grid-template-columns: 1fr; }
  .ind-num, .ind-num + .ind-num { padding: 1.25rem 0; border-right: 0; }
  .ind-num + .ind-num { border-top: 1px solid var(--line); }
  .barra-linha { grid-template-columns: 6.5rem 1fr 3rem; gap: .5rem; font-size: .9rem; }

  .editorial { grid-template-columns: 1fr; }
  .status-lista { grid-template-columns: 1fr; }
  .fontes dl div { grid-template-columns: 1fr; gap: .25rem; }
  .footer-grid { grid-template-columns: 1fr; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    transition-duration: .01ms !important;
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
  }
  .js-revelar .revelar { opacity: 1; transform: none; }
  .hero-anim { opacity: 1; animation: none !important; }
  .hero h1.dividido .palavra > span { transform: none; animation: none !important; }
}

.mapas-abas {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.mapas-abas button,
.rank-toggle button {
  font: inherit;
  font-size: 0.92rem;
  font-weight: 600;
  padding: 0.55rem 1rem;
  border-radius: 999px;
  border: 1px solid var(--line, rgba(18, 61, 43, 0.22));
  background: #fff;
  color: inherit;
  cursor: pointer;
}

.mapas-abas button.ativo,
.rank-toggle button.ativo {
  background: #123D2B;
  color: #fff;
  border-color: #123D2B;
}

.filtros-globais {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1rem;
  padding: 0.85rem 1rem;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid var(--line, rgba(18, 61, 43, 0.14));
  border-radius: 0.75rem;
}

.filtros-globais label {
  display: grid;
  gap: 0.2rem;
  font-size: 0.8rem;
  font-weight: 600;
}

.filtros-globais select {
  font: inherit;
  font-weight: 400;
  padding: 0.45rem 0.7rem;
  border-radius: 0.45rem;
  border: 1px solid var(--line, rgba(18, 61, 43, 0.22));
  background: #fff;
  min-width: 14rem;
}

.mapa-canvas {
  width: 100%;
  min-height: 540px;
  height: 62vh;
  z-index: 1;
}

.resumo-inline {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.25rem;
  align-items: center;
  font-size: 0.88rem;
  margin-left: auto;
}

.resumo-inline strong {
  color: #123D2B;
}

.rank-toggle {
  display: flex;
  gap: 0.4rem;
  align-items: flex-end;
}

.painel-lateral {
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid var(--line, rgba(18, 61, 43, 0.14));
  border-radius: 0.85rem;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-height: 74vh;
}

.lista-lateral {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow: auto;
  max-height: 26vh;
  display: grid;
  gap: 0.35rem;
}

.lista-lateral button {
  width: 100%;
  text-align: left;
  font: inherit;
  font-size: 0.88rem;
  border: 1px solid var(--line, rgba(18, 61, 43, 0.14));
  background: #fff;
  border-radius: 0.45rem;
  padding: 0.5rem 0.65rem;
  cursor: pointer;
}

.lista-lateral button:hover,
.lista-lateral button.ativo {
  border-color: #123D2B;
  background: #f4faf6;
}

.ficha-topo {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.ficha-topo h4 {
  margin: 0;
  font-size: 1.08rem;
}

.ficha-ibge {
  font-size: 0.75rem;
  opacity: 0.75;
}

.prio-dot {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  margin-right: 0.45rem;
}

.prio-pill {
  font-size: 0.75rem;
  font-weight: 700;
  color: #fff;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
}

.serie-linha {
  font-size: 0.82rem;
  opacity: 0.82;
}

.ficha-fontes {
  margin-top: 0.75rem;
  padding-top: 0.65rem;
  border-top: 1px solid var(--line, rgba(18, 61, 43, 0.12));
  font-size: 0.82rem;
}

.ficha-fontes ul {
  margin: 0.3rem 0 0.5rem;
  padding-left: 1.1rem;
}

.ficha-fontes a {
  color: #123D2B;
  text-decoration: underline;
  word-break: break-all;
}

.link-emp {
  background: none;
  border: none;
  padding: 0;
  color: #123D2B;
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  cursor: pointer;
  text-align: left;
}

.link-emp:hover {
  color: #0b291c;
}