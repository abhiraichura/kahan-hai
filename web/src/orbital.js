// Zero-Gravity Orbital Ring — Global Light-Mode Spatial Glass Theme for all Kahan Hai screens.
const CSS = `
:root {
  --orb-bg: #F6F8FC;
  --orb-ink: #16192C;
  --orb-ink2: #646D85;
  --orb-glass: rgba(255, 255, 255, 0.78);
  --orb-glass-strong: rgba(255, 255, 255, 0.90);
  --orb-ring: rgba(124, 140, 186, 0.17);
  --orb-spec: rgba(255, 255, 255, 0.98);
  --orb-shadow: 0 12px 34px rgba(26, 36, 74, 0.065), 0 2px 8px rgba(26, 36, 74, 0.03);
  --orb-ac: #5B6CF6;
  --orb-ac2: #8B6BF5;
  --orb-mint: #10B981;
  --orb-rose: #F43F5E;
  --orb-amber: #F59E0B;
  --orb-sky: #38BDF8;
}

@keyframes khOrbBreathe {
  0%, 100% { transform: scale(1); opacity: 0.94; }
  50% { transform: scale(1.035); opacity: 1; }
}
@keyframes khOrbSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@keyframes khOrbFloat {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-2.5px); }
}
@keyframes khOrbPulseRing {
  0% { transform: scale(0.96); opacity: 0.55; }
  70% { transform: scale(1.12); opacity: 0; }
  100% { transform: scale(1.12); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .kh-orb-breathe, .kh-orb-spin, .kh-orb-float, .kh-orb-pulse { animation: none !important; }
}

/* Luminous Zero-Gravity Daylight Canvas across all routes & variants */
html, body {
  background:
    radial-gradient(68% 42% at 14% 4%, rgba(255, 224, 198, 0.42) 0%, rgba(255, 255, 255, 0) 70%),
    radial-gradient(62% 45% at 88% 8%, rgba(206, 228, 255, 0.50) 0%, rgba(255, 255, 255, 0) 72%),
    radial-gradient(75% 48% at 50% 96%, rgba(226, 218, 255, 0.42) 0%, rgba(255, 255, 255, 0) 72%),
    #F7F9FD !important;
  color: var(--orb-ink);
  -webkit-font-smoothing: antialiased;
}
[data-variant="care"], .v-care {
  background:
    radial-gradient(65% 40% at 88% 6%, rgba(196, 245, 229, 0.42) 0%, rgba(255, 255, 255, 0) 72%),
    radial-gradient(60% 42% at 10% 10%, rgba(254, 232, 210, 0.40) 0%, rgba(255, 255, 255, 0) 70%),
    radial-gradient(70% 44% at 50% 96%, rgba(214, 226, 255, 0.36) 0%, rgba(255, 255, 255, 0) 72%),
    #F7F9FD !important;
}
[data-variant="fam"], .v-fam {
  background:
    radial-gradient(65% 42% at 16% 6%, rgba(204, 232, 255, 0.48) 0%, rgba(255, 255, 255, 0) 72%),
    radial-gradient(62% 44% at 88% 12%, rgba(236, 220, 255, 0.45) 0%, rgba(255, 255, 255, 0) 72%),
    radial-gradient(70% 44% at 50% 96%, rgba(208, 246, 234, 0.34) 0%, rgba(255, 255, 255, 0) 72%),
    #F7F9FD !important;
}
[data-variant="bed"], .v-bed {
  background:
    radial-gradient(65% 42% at 82% 8%, rgba(252, 226, 212, 0.44) 0%, rgba(255, 255, 255, 0) 70%),
    radial-gradient(62% 42% at 14% 12%, rgba(220, 226, 255, 0.45) 0%, rgba(255, 255, 255, 0) 70%),
    #F7F9FD !important;
}

/* Frosted Zero-Gravity Glass Surfaces */
.gl {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.88) 0%, rgba(255, 255, 255, 0.72) 100%) !important;
  backdrop-filter: blur(24px) saturate(165%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(165%) !important;
  border: 0 !important;
  box-shadow: var(--orb-shadow), inset 0 1px 0 var(--orb-spec), inset 0 0 0 1px var(--orb-ring) !important;
}
.gl.gs {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.94) 0%, rgba(255, 255, 255, 0.80) 100%) !important;
}
.card {
  border-radius: 26px !important;
  transition: transform 0.2s cubic-bezier(.22,1,.36,1), box-shadow 0.2s ease;
}
.card.s {
  border-radius: 22px !important;
}
.fcard {
  border-radius: 24px !important;
  padding: 15px 14px !important;
  transition: transform 0.18s cubic-bezier(.22,1,.36,1), box-shadow 0.2s ease;
}
.fcard:active, .thing:active, .btn:active, .chip:active, .gb:active {
  transform: scale(0.975);
}
.thing, .row-item {
  border-radius: 20px !important;
}
.stat {
  border-radius: 20px !important;
}

/* Typography & Headers */
.h1, .h1.s {
  color: var(--orb-ink);
  letter-spacing: -0.03em;
}
.t1, .t2 {
  color: var(--orb-ink);
  letter-spacing: -0.018em;
}
.cp, .sub, .lbl {
  color: var(--orb-ink2);
}
.hm {
  background: rgba(255, 255, 255, 0.82) !important;
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: 0 4px 14px rgba(26, 36, 74, 0.06), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(124, 140, 186, 0.18) !important;
  border-radius: 999px !important;
  padding: 6px 13px !important;
}

/* Circular Glass Icon Buttons & Luminous Icon Halos */
.gb {
  border-radius: 50% !important;
  background: linear-gradient(180deg, rgba(255,255,255,.94), rgba(246,248,254,.82)) !important;
  box-shadow: 0 6px 18px rgba(26,36,74,.07), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(124,140,186,.18) !important;
}
.ib {
  border-radius: 15px !important;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.9), 0 4px 12px rgba(26,36,74,.05);
}
.ib.rose  { background: radial-gradient(circle at 30% 25%, #FFE8EE, #FFD4DF) !important; color: #D92652 !important; }
.ib.amber { background: radial-gradient(circle at 30% 25%, #FFF4DB, #FDE2B4) !important; color: #C26B08 !important; }
.ib.green { background: radial-gradient(circle at 30% 25%, #E3FAF0, #C4F2DD) !important; color: #058057 !important; }
.ib.teal  { background: radial-gradient(circle at 30% 25%, #E0F9F6, #BCEEE8) !important; color: #0E746D !important; }
.ib.lav   { background: radial-gradient(circle at 30% 25%, #EFEAFF, #DCD2FF) !important; color: #5845D8 !important; }

/* Floating Search & Voice Ask Capsule */
.sr {
  border-radius: 999px !important;
  padding: 6px 8px 6px 16px !important;
  background: linear-gradient(180deg, rgba(255,255,255,.94), rgba(250,252,255,.84)) !important;
  box-shadow: 0 10px 28px rgba(26, 36, 74, 0.065), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(124, 140, 186, 0.20) !important;
}
.sr .mk {
  background: radial-gradient(circle at 30% 25%, #B8E6FF 0%, #9E8CFC 52%, #F6B2D1 100%) !important;
  color: #fff !important;
  box-shadow: 0 6px 16px rgba(114, 108, 245, 0.34), inset 0 1px 1px rgba(255,255,255,.7) !important;
  border-radius: 50% !important;
}

/* Segmented Controls & Chips */
.seg {
  background: rgba(235, 240, 250, 0.78) !important;
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border-radius: 999px !important;
  padding: 4px !important;
  box-shadow: inset 0 1px 3px rgba(26,36,74,.06), inset 0 0 0 1px rgba(255,255,255,.75) !important;
}
.seg button, .seg .on {
  border-radius: 999px !important;
}
.seg .on {
  background: linear-gradient(180deg, #FFFFFF, #F8FAFF) !important;
  color: var(--orb-ink) !important;
  box-shadow: 0 4px 12px rgba(26,36,74,.09), inset 0 1px 0 #fff !important;
}
.chip {
  border-radius: 999px !important;
  background: rgba(255, 255, 255, 0.80) !important;
  box-shadow: 0 3px 10px rgba(26,36,74,.045), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(124,140,186,.18) !important;
  border: 0 !important;
}
.chip.on {
  background: linear-gradient(135deg, #5F72F8, #8A6BF6) !important;
  color: #fff !important;
  box-shadow: 0 6px 16px rgba(95, 114, 248, 0.30), inset 0 1px 0 rgba(255,255,255,.35) !important;
}

/* Tactile Pill Buttons */
.btn {
  border-radius: 999px !important;
  font-weight: 700 !important;
  transition: transform 0.16s ease, box-shadow 0.2s ease, opacity 0.2s ease;
}
.btn.ac, .btn:not(.g):not(.warn):not(.mg) {
  background: linear-gradient(135deg, #5A6EF8 0%, #8668F6 100%) !important;
  color: #fff !important;
  box-shadow: 0 7px 18px rgba(96, 108, 246, 0.28), inset 0 1px 0 rgba(255,255,255,.35) !important;
  border: 0 !important;
}
.btn.g {
  background: linear-gradient(180deg, rgba(255,255,255,.94), rgba(247,249,254,.84)) !important;
  color: var(--orb-ink) !important;
  box-shadow: 0 4px 12px rgba(26,36,74,.055), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(124,140,186,.20) !important;
  border: 0 !important;
}
.btn.warn {
  background: linear-gradient(180deg, #FFF1F3, #FFE1E7) !important;
  color: #C81E47 !important;
  box-shadow: inset 0 0 0 1px rgba(244,63,94,.24) !important;
  border: 0 !important;
}

/* Pills & Badges */
.pill {
  border-radius: 999px !important;
  background: rgba(240, 244, 252, 0.9) !important;
  box-shadow: inset 0 0 0 1px rgba(124,140,186,.16);
}
.pill.ok { background: rgba(16, 185, 129, 0.13) !important; color: #047857 !important; box-shadow: inset 0 0 0 1px rgba(16,185,129,.25) !important; }
.pill.bad { background: rgba(244, 63, 94, 0.12) !important; color: #BE123C !important; box-shadow: inset 0 0 0 1px rgba(244,63,94,.24) !important; }
.pill.mg { background: rgba(245, 158, 11, 0.14) !important; color: #B45309 !important; box-shadow: inset 0 0 0 1px rgba(245,158,11,.26) !important; }
.pill.ac { background: rgba(91, 108, 246, 0.12) !important; color: #4338CA !important; box-shadow: inset 0 0 0 1px rgba(91,108,246,.22) !important; }

/* Inputs & Sheets */
.inp, textarea.inp, select.inp {
  border-radius: 16px !important;
  background: rgba(246, 248, 253, 0.92) !important;
  border: 1px solid rgba(124, 140, 186, 0.22) !important;
  box-shadow: inset 0 1px 2px rgba(26,36,74,.04) !important;
}
.inp:focus {
  border-color: rgba(91, 108, 246, 0.55) !important;
  box-shadow: 0 0 0 4px rgba(91, 108, 246, 0.12) !important;
}
.sheet {
  background: linear-gradient(180deg, rgba(255,255,255,.97), rgba(247,249,254,.95)) !important;
  backdrop-filter: blur(28px) saturate(170%) !important;
  -webkit-backdrop-filter: blur(28px) saturate(170%) !important;
  border-radius: 32px 32px 0 0 !important;
  box-shadow: 0 -16px 48px rgba(22, 28, 56, 0.14), inset 0 1px 0 #fff !important;
}

/* Floating Orbital Bottom Navigation Dock + Iridescent Pearl Voice Orb */
.nav, nav.nav, .bnav {
  background: linear-gradient(180deg, rgba(255,255,255,.90), rgba(246,249,255,.84)) !important;
  backdrop-filter: blur(26px) saturate(180%) !important;
  -webkit-backdrop-filter: blur(26px) saturate(180%) !important;
  border-radius: 999px !important;
  box-shadow: 0 14px 36px rgba(24, 34, 72, 0.12), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(130, 145, 190, 0.20) !important;
}
.nav .mic, .nav .ask, .nav .orb-btn, .bnav .mic, .orb {
  background:
    radial-gradient(circle at 30% 25%, #FFFFFF 0%, #D9F2FF 28%, #C6B7FF 62%, #F9C6DE 100%) !important;
  color: #3E3A7A !important;
  box-shadow:
    0 10px 26px rgba(124, 118, 242, 0.34),
    0 0 0 5px rgba(255, 255, 255, 0.72),
    inset 0 2px 4px rgba(255, 255, 255, 0.95) !important;
}

/* Zero-Gravity Orbital Ring Component Classes */
.kh-orb-stage {
  position: relative;
  width: 100%;
  max-width: 348px;
  height: 256px;
  margin: 4px auto 0;
  user-select: none;
}
.kh-orb-core {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 118px;
  height: 118px;
  margin: -59px 0 0 -59px;
  border-radius: 50%;
  background:
    radial-gradient(circle at 32% 24%, rgba(255, 255, 255, 0.98) 0%, rgba(255, 232, 206, 0.85) 38%, rgba(232, 214, 255, 0.86) 72%, rgba(202, 229, 255, 0.90) 100%);
  box-shadow:
    0 14px 36px rgba(138, 114, 235, 0.20),
    0 0 28px rgba(255, 206, 168, 0.36),
    inset 0 2px 5px rgba(255, 255, 255, 0.98),
    inset 0 -6px 14px rgba(162, 146, 238, 0.22),
    0 0 0 1px rgba(255, 255, 255, 0.92);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 8px;
  z-index: 4;
  animation: khOrbBreathe 6.5s ease-in-out infinite;
  cursor: pointer;
}
.kh-orb-core:active {
  transform: scale(0.96);
}
.kh-orb-sat {
  position: absolute;
  transform: translate(-50%, -50%);
  z-index: 5;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  cursor: pointer;
  background: none;
  border: 0;
  padding: 0;
}
.kh-orb-av {
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 800;
  border: 2.5px solid rgba(255, 255, 255, 0.96);
  box-shadow: 0 8px 20px rgba(24, 34, 72, 0.14), 0 0 0 1px rgba(124, 140, 186, 0.20);
}
.kh-orb-dot {
  position: absolute;
  right: -1px;
  top: -1px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 2px solid #fff;
}
.kh-orb-tag {
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: var(--orb-ink);
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1.15;
  padding: 3px 8px;
  border-radius: 999px;
  white-space: nowrap;
  max-width: 116px;
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: 0 4px 12px rgba(24, 34, 72, 0.08), inset 0 0 0 1px rgba(124, 140, 186, 0.18);
}
.kh-orb-deck {
  display: flex;
  gap: 11px;
  overflow-x: auto;
  padding: 6px 22px 10px;
  scroll-snap-type: x mandatory;
  scroll-padding-left: 22px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}
.kh-orb-deck::-webkit-scrollbar { display: none; }
.kh-sat-card {
  flex: 0 0 74%;
  max-width: 264px;
  scroll-snap-align: start;
  border-radius: 24px;
  padding: 13px 14px 12px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  backdrop-filter: blur(22px) saturate(165%);
  -webkit-backdrop-filter: blur(22px) saturate(165%);
  transition: transform 0.18s cubic-bezier(.22,1,.36,1);
}
.kh-sat-card.single {
  flex: 0 0 100%;
  max-width: 100%;
}
.kh-sat-card:active {
  transform: scale(0.985);
}
.kh-orb-arc-wrap {
  margin: 4px 22px 0;
  padding: 2px 0 4px;
  text-align: center;
}
.kh-orb-mini {
  display: flex;
  align-items: center;
  gap: 14px;
  margin: 12px 22px 0;
  padding: 14px 16px;
  border-radius: 26px;
}
.kh-orb-gauge {
  position: relative;
  width: 68px;
  height: 68px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.kh-orb-gauge svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}
.kh-orb-gauge-val {
  position: relative;
  z-index: 1;
  font-size: 14px;
  font-weight: 800;
  color: var(--orb-ink);
  letter-spacing: -0.02em;
}
`;

export function mountOrbitalTheme() {
  if (typeof document === 'undefined') return;
  let el = document.getElementById('kh-orbital-theme');
  if (!el) {
    el = document.createElement('style');
    el.id = 'kh-orbital-theme';
    document.head.appendChild(el);
  }
  el.textContent = CSS;
}

mountOrbitalTheme();
