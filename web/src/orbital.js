// Loci — Soft-Look Daylight Design System (v9)
// Soft lavender-periwinkle to warm peach-cream daylight canvas, crisp white rounded cards,
// vibrant #5A52F2 periwinkle-violet primary pills, #ECEBFF soft lavender secondary pills,
// pastel semantic pills (#FCE4DF rose, #DCF3EE mint, #FBF0D9 cream), and floating pill bottom dock.
const CSS = `
:root {
  --kh-bg: #F4F3FC;
  --kh-ink: #181A2A;
  --kh-ink2: #6A6F85;
  --kh-ink3: #9499B0;
  --kh-glass: rgba(255, 255, 255, 0.92);
  --kh-glass-hi: #FFFFFF;
  --kh-ring: rgba(90, 82, 242, 0.09);
  --kh-spec: #FFFFFF;
  --kh-shadow: 0 14px 34px rgba(34, 38, 86, 0.075), 0 3px 10px rgba(34, 38, 86, 0.035), 0 1px 2px rgba(34, 38, 86, 0.02);
  --kh-shadow-lg: 0 20px 46px rgba(34, 38, 86, 0.105), 0 5px 14px rgba(34, 38, 86, 0.045);
  --kh-ac: #5A52F2;
  --kh-ac2: #726AF8;
  --kh-ac-soft: #ECEBFF;
  --kh-mint: #10B981;
  --kh-mint-soft: #DCF3EE;
  --kh-mint-ink: #166B58;
  --kh-teal: #187562;
  --kh-rose: #E11D48;
  --kh-rose-soft: #FCE4DF;
  --kh-rose-ink: #C44536;
  --kh-amber: #D97706;
  --kh-amber-soft: #FBF0D9;
  --kh-amber-ink: #A86410;
  --kh-sky: #0284C7;
  --ink: #181A2A;
  --ink2: #6A6F85;
  --hair: rgba(90, 82, 242, 0.09);
  --ac: #5A52F2;
  --ac-i: #4B43E2;
}

/* ===== Soft Periwinkle-Lavender to Warm Peach Daylight Canvas across EVERY screen ===== */
.pg { padding-bottom: calc(108px + env(safe-area-inset-bottom, 0px)) !important; }
html, body, #root, .app, .pg {
  background-color: #F4F3FC;
  color: var(--kh-ink);
  -webkit-font-smoothing: antialiased;
}
body {
  background: #F4F3FC !important;
  position: relative;
}
body::before {
  content: "";
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  transform: translateZ(0);
  background:
    radial-gradient(85% 46% at 50% 0%, #E7E6FF 0%, rgba(231, 230, 255, 0) 72%),
    radial-gradient(75% 44% at 18% 96%, #FCEEE6 0%, rgba(252, 238, 230, 0) 72%),
    radial-gradient(75% 44% at 88% 94%, #F9ECE8 0%, rgba(249, 236, 232, 0) 72%),
    linear-gradient(180deg, #ECEBFF 0%, #F5F3FC 48%, #FBF5F1 100%);
}
[data-variant="care"], .v-care, .pg.care {
  background:
    radial-gradient(80% 44% at 80% 2%, #E2F5F0 0%, rgba(226, 245, 240, 0) 72%),
    radial-gradient(80% 44% at 15% 4%, #EAE9FF 0%, rgba(234, 233, 255, 0) 72%),
    linear-gradient(180deg, #ECEBFF 0%, #F5F4FC 50%, #FBF6F1 100%) !important;
}
[data-variant="fam"], .v-fam, .pg.fam {
  background:
    radial-gradient(85% 46% at 50% 0%, #E6E6FF 0%, rgba(230, 230, 255, 0) 72%),
    radial-gradient(80% 44% at 50% 98%, #FBF1EA 0%, rgba(251, 241, 234, 0) 72%),
    linear-gradient(180deg, #ECEBFF 0%, #F5F3FC 50%, #FBF5F1 100%) !important;
}
[data-variant="bed"], .v-bed, .pg.bed {
  background:
    radial-gradient(85% 46% at 50% 0%, #E6E6FF 0%, rgba(230, 230, 255, 0) 72%),
    radial-gradient(85% 48% at 50% 62%, #FBECE3 0%, rgba(251, 236, 227, 0) 72%),
    linear-gradient(180deg, #ECEBFF 0%, #F7F2F7 52%, #FCF5F0 100%) !important;
}
[data-variant="chat"], .v-chat, .pg.chat, [data-variant="mem"], .v-mem {
  background:
    radial-gradient(85% 44% at 50% 0%, #E8E7FF 0%, rgba(232, 231, 255, 0) 72%),
    linear-gradient(180deg, #EEEDFF 0%, #F6F5FC 52%, #FAF5F2 100%) !important;
}

/* ===== Crisp Pure-White Soft Cards ===== */
.gl {
  background: #FFFFFF !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  border: 0 !important;
  box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(90, 82, 242, 0.08) !important;
}
.gl.gs {
  background: #FFFFFF !important;
  box-shadow: var(--kh-shadow-lg), inset 0 1px 0 #FFFFFF, inset 0 0 0 1px rgba(90, 82, 242, 0.10) !important;
}
.card { border-radius: 26px !important; transition: transform 0.18s cubic-bezier(.22,1,.36,1), box-shadow 0.2s ease; }
.card.s { border-radius: 22px !important; }
.fcard {
  border-radius: 24px !important;
  padding: 15px 14px !important;
  position: relative;
  overflow: hidden;
  transition: transform 0.18s cubic-bezier(.22,1,.36,1), box-shadow 0.2s ease;
}
.fcard:active, .thing:active, .btn:active, .chip:active, .gb:active, .kh-pill-stat:active, .kh-soft-pill:active {
  transform: scale(0.975);
}
.thing, .row-item { border-radius: 22px !important; }
.pcard { border-radius: 24px !important; }
.stat { border-radius: 20px !important; padding: 12px 10px !important; }
.hr { background: rgba(90, 82, 242, 0.09) !important; }
.empty {
  background: rgba(255, 255, 255, 0.94);
  border-radius: 26px !important;
  padding: 26px 20px !important;
  box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(90, 82, 242, 0.08);
}

/* ===== Crisp Editorial Typography ===== */
.h1, .h1.s { color: var(--kh-ink); letter-spacing: -0.032em; font-weight: 800; }
.t1, .t2 { color: var(--kh-ink); letter-spacing: -0.02em; }
.cp, .sub, .lbl { color: var(--kh-ink2); }
.lbl { font-size: 11px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; }
.sec { margin-top: 18px !important; margin-bottom: 8px !important; }
.hm {
  background: #FFFFFF !important;
  box-shadow: 0 6px 18px rgba(28, 32, 68, 0.06), inset 0 0 0 1px rgba(90, 82, 242, 0.10) !important;
  border-radius: 999px !important;
  padding: 6px 13px !important;
  font-weight: 700;
}

/* ===== Circular White Icon Buttons & Soft Pastel Halos ===== */
.gb {
  border-radius: 50% !important;
  background: #FFFFFF !important;
  box-shadow: 0 6px 18px rgba(28, 32, 68, 0.07), inset 0 0 0 1px rgba(90, 82, 242, 0.09) !important;
  color: var(--kh-ink) !important;
}
.ib {
  border-radius: 15px !important;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.8);
}
.ib.rose  { background: var(--kh-rose-soft) !important; color: var(--kh-rose-ink) !important; }
.ib.amber { background: var(--kh-amber-soft) !important; color: var(--kh-amber-ink) !important; }
.ib.green { background: var(--kh-mint-soft) !important; color: var(--kh-mint-ink) !important; }
.ib.teal  { background: var(--kh-mint-soft) !important; color: var(--kh-teal) !important; }
.ib.lav   { background: var(--kh-ac-soft) !important; color: var(--kh-ac) !important; }

/* ===== Crisp White Search Pill Capsule ===== */
.sr {
  border-radius: 999px !important;
  padding: 7px 10px 7px 16px !important;
  background: #FFFFFF !important;
  box-shadow: 0 10px 26px rgba(28, 32, 68, 0.065), inset 0 0 0 1px rgba(90, 82, 242, 0.09) !important;
}
.sr .mk {
  background: var(--kh-ac) !important;
  color: #FFFFFF !important;
  box-shadow: 0 6px 14px rgba(90, 82, 242, 0.28) !important;
  border-radius: 50% !important;
}

/* ===== Segmented Controls & Filter Chips ===== */
.seg {
  background: rgba(255, 255, 255, 0.72) !important;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-radius: 999px !important;
  padding: 4px !important;
  box-shadow: inset 0 0 0 1px rgba(90, 82, 242, 0.09) !important;
}
.seg button, .seg .on { border-radius: 999px !important; font-weight: 700 !important; }
.seg .on {
  background: var(--kh-ac-soft) !important;
  color: var(--kh-ac) !important;
  box-shadow: 0 3px 10px rgba(90, 82, 242, 0.12) !important;
}
.chip {
  border-radius: 999px !important;
  background: #FFFFFF !important;
  box-shadow: 0 4px 12px rgba(28, 32, 68, 0.045), inset 0 0 0 1px rgba(90, 82, 242, 0.10) !important;
  border: 0 !important;
  font-weight: 600;
  color: var(--kh-ink);
}
.chip.on {
  background: var(--kh-ac) !important;
  color: #FFFFFF !important;
  box-shadow: 0 6px 16px rgba(90, 82, 242, 0.28) !important;
}

/* ===== Vibrant Periwinkle-Violet Primary & Soft Lavender Secondary Pill Buttons ===== */
.btn { border-radius: 999px !important; font-weight: 700 !important; transition: transform 0.15s ease, box-shadow 0.2s ease; }
.btn.ac, .btn:not(.g):not(.warn):not(.mg) {
  background: linear-gradient(180deg, #655DF7 0%, #564EEB 100%) !important;
  color: #FFFFFF !important;
  box-shadow: 0 8px 20px rgba(90, 82, 242, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.24) !important;
  border: 0 !important;
}
.btn.g {
  background: var(--kh-ac-soft) !important;
  color: var(--kh-ac) !important;
  box-shadow: none !important;
  border: 0 !important;
}
.btn.warn {
  background: var(--kh-rose-soft) !important;
  color: var(--kh-rose-ink) !important;
  box-shadow: none !important;
  border: 0 !important;
}

/* ===== Pastel Semantic Pills, Inputs, Toggles & Sheets ===== */
.pill { border-radius: 999px !important; background: #F1F2FA !important; color: var(--kh-ink2); box-shadow: none !important; font-weight: 700; }
.pill.ok { background: var(--kh-mint-soft) !important; color: var(--kh-mint-ink) !important; }
.pill.bad { background: var(--kh-rose-soft) !important; color: var(--kh-rose-ink) !important; }
.pill.mg { background: var(--kh-amber-soft) !important; color: var(--kh-amber-ink) !important; }
.pill.ac { background: var(--kh-ac-soft) !important; color: var(--kh-ac) !important; }

.inp, textarea.inp, select.inp {
  border-radius: 18px !important;
  background: #F6F6FD !important;
  border: 1px solid rgba(90, 82, 242, 0.14) !important;
  box-shadow: none !important;
  color: var(--kh-ink) !important;
}
.inp:focus {
  background: #FFFFFF !important;
  border-color: var(--kh-ac) !important;
  box-shadow: 0 0 0 4px rgba(90, 82, 242, 0.12) !important;
}
.tgl { background: var(--kh-ac) !important; }
.tgl.off { background: rgba(148, 153, 176, 0.35) !important; }
.tick { border-radius: 50% !important; box-shadow: inset 0 0 0 1.6px rgba(90, 82, 242, 0.30); }
.tick.on { background: #10B981 !important; border-color: transparent !important; box-shadow: 0 4px 12px rgba(16, 185, 129, 0.28) !important; }
.sheet {
  background: #FFFFFF !important;
  border-radius: 32px 32px 0 0 !important;
  box-shadow: 0 -18px 48px rgba(24, 26, 42, 0.14) !important;
}
.backdrop, .mask {
  background: rgba(24, 26, 42, 0.26) !important;
  backdrop-filter: blur(6px) !important;
  -webkit-backdrop-filter: blur(6px) !important;
}

/* ===== Floating White Pill Bottom Navigation Bar with Color-Morphing Expanding Active Pill ===== */
.nav, nav.nav, .bnav {
  position: fixed !important;
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 4px !important;
  background: rgba(255, 255, 255, 0.96) !important;
  backdrop-filter: blur(26px) saturate(165%) !important;
  -webkit-backdrop-filter: blur(26px) saturate(165%) !important;
  border-radius: 999px !important;
  padding: 6px 7px !important;
  box-shadow: 0 16px 40px rgba(34, 38, 86, 0.12), 0 3px 10px rgba(34, 38, 86, 0.045), inset 0 1px 0 #FFFFFF, inset 0 0 0 1px rgba(90, 82, 242, 0.09) !important;
  overflow: visible !important;
}
.kh-nav-glider {
  position: absolute;
  top: 6px;
  bottom: 6px;
  left: 7px;
  width: 86px;
  border-radius: 999px;
  z-index: 0;
  pointer-events: none;
  will-change: transform, width, left;
}
.nav.kh-nav-morph > button, .nav.kh-nav-morph > a,
nav.nav.kh-nav-morph > button, nav.nav.kh-nav-morph > a,
.bnav.kh-nav-morph > button, .bnav.kh-nav-morph > a {
  position: relative !important;
  z-index: 1 !important;
  flex: 0 0 auto !important;
  display: inline-flex !important;
  flex-direction: row !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 0px !important;
  height: 44px !important;
  min-width: 44px !important;
  padding: 0 12px !important;
  margin: 0 !important;
  border: 0 !important;
  border-radius: 999px !important;
  background: transparent !important;
  box-shadow: none !important;
  color: #6B7088 !important;
  transition: color 0.18s ease !important;
}
.nav.kh-nav-morph > button svg, .nav.kh-nav-morph > a svg,
nav.nav.kh-nav-morph > button svg, nav.nav.kh-nav-morph > a svg {
  flex-shrink: 0 !important;
  width: 20px !important;
  height: 20px !important;
}
.nav.kh-nav-morph .kh-nav-lbl {
  display: none !important;
  white-space: nowrap !important;
  font-size: 13.5px !important;
  font-weight: 800 !important;
  letter-spacing: -0.01em !important;
}
.nav.kh-nav-morph > .kh-nav-active {
  gap: 7px !important;
  padding: 0 17px !important;
  color: var(--nav-fg, #5A52F2) !important;
  background: transparent !important;
}
.nav.kh-nav-morph > .kh-nav-active .kh-nav-lbl {
  display: inline-block !important;
}
.nav.kh-nav-morph > .kh-nav-item:active svg {
  transform: scale(0.88) !important;
}
/* Keep standalone Ask voice orb outside nav styled cleanly */
.orb {
  background: linear-gradient(135deg, #655DF7, #5A52F2) !important;
  color: #FFFFFF !important;
  box-shadow: 0 12px 28px rgba(90, 82, 242, 0.32), 0 0 0 6px rgba(236, 235, 255, 0.90) !important;
}

/* ===== Screen 1: Soft-Look Home Pastel Pills, Concentric Radar & Bottom Action Card ===== */
.kh-soft-pills {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 12px 22px 2px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.kh-soft-pills::-webkit-scrollbar { display: none; }
.kh-soft-pill {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 13px;
  border-radius: 999px;
  border: 0;
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}
.kh-soft-pill.rose  { background: var(--kh-rose-soft);  color: var(--kh-rose-ink); }
.kh-soft-pill.mint  { background: var(--kh-mint-soft);  color: var(--kh-mint-ink); }
.kh-soft-pill.amber { background: var(--kh-amber-soft); color: var(--kh-amber-ink); }
.kh-soft-pill.lav   { background: var(--kh-ac-soft);    color: var(--kh-ac); }

.kh-soft-radar {
  position: relative;
  width: 100%;
  max-width: 360px;
  height: 264px;
  margin: 2px auto 0;
  user-select: none;
}
.kh-soft-house-btn {
  position: absolute;
  left: 50%;
  top: 52%;
  width: 226px;
  height: 164px;
  transform: translate(-50%, -50%);
  background: none;
  border: 0;
  padding: 0;
  cursor: pointer;
  z-index: 3;
  transition: transform 0.2s cubic-bezier(.22,1,.36,1);
}
.kh-soft-house-btn:active { transform: translate(-50%, -50%) scale(0.97); }
.kh-ring-lbl {
  position: absolute;
  transform: translate(-50%, -50%);
  background: #FFFFFF;
  color: var(--kh-ink2);
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  box-shadow: 0 3px 10px rgba(28, 32, 68, 0.08);
  z-index: 2;
  pointer-events: none;
}
.kh-soft-sat {
  position: absolute;
  transform: translate(-50%, -50%);
  z-index: 5;
  background: none;
  border: 0;
  padding: 0;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}
.kh-soft-sat-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #FFFFFF;
  color: var(--kh-ink);
  font-size: 12px;
  padding: 5px 11px;
  border-radius: 999px;
  white-space: nowrap;
  box-shadow: 0 8px 20px rgba(28, 32, 68, 0.11), inset 0 0 0 1px rgba(90, 82, 242, 0.08);
}
.kh-soft-sat-pill i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}
.kh-soft-sat-pill b { font-weight: 800; color: var(--kh-ink); }
.kh-soft-sat-pill span { font-weight: 600; color: var(--kh-ink2); }
.kh-map-pin {
  width: 24px;
  height: 24px;
  border-radius: 50% 50% 50% 4px;
  transform: rotate(-45deg);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 14px rgba(16, 185, 129, 0.32);
}
.kh-map-pin i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #FFFFFF;
}

.kh-soft-action-card {
  margin: 4px 20px 0;
  padding: 15px 16px;
  border-radius: 26px;
  background: #FFFFFF;
  box-shadow: 0 14px 36px rgba(28, 32, 68, 0.075), inset 0 0 0 1px rgba(90, 82, 242, 0.07);
}
.kh-soft-av-circle {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  font-weight: 800;
  flex-shrink: 0;
}

/* ===== Screen 2: Find / Isometric Shelf Showcase ===== */
.kh-find-stage {
  position: relative;
  width: 100%;
  max-width: 356px;
  height: 248px;
  margin: 4px auto 0;
}
.kh-find-callout {
  position: absolute;
  right: 18px;
  top: 28px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #FFFFFF;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 12.5px;
  box-shadow: 0 8px 22px rgba(28, 32, 68, 0.11), inset 0 0 0 1px rgba(90, 82, 242, 0.10);
  z-index: 4;
}
.kh-find-callout i { width: 7px; height: 7px; border-radius: 50%; }
.kh-find-callout b { font-weight: 800; color: var(--kh-ink); }
.kh-find-callout span { font-weight: 600; color: var(--kh-ink2); }

/* ===== Sub-Page Hero Cards, Strips & Bento Tiles ===== */
.kh-hero {
  margin: 12px 22px 0;
  padding: 16px;
  border-radius: 26px;
  background: #FFFFFF;
  box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(90, 82, 242, 0.08);
}
.kh-hero-rose  { background: radial-gradient(110% 90% at 0% 0%, rgba(252, 228, 223, 0.65) 0%, #FFFFFF 65%) !important; }
.kh-hero-amber { background: radial-gradient(110% 90% at 0% 0%, rgba(251, 240, 217, 0.70) 0%, #FFFFFF 65%) !important; }
.kh-hero-green { background: radial-gradient(110% 90% at 0% 0%, rgba(220, 243, 238, 0.70) 0%, #FFFFFF 65%) !important; }
.kh-hero-teal  { background: radial-gradient(110% 90% at 0% 0%, rgba(220, 243, 238, 0.70) 0%, #FFFFFF 65%) !important; }
.kh-hero-lav   { background: radial-gradient(110% 90% at 0% 0%, rgba(236, 235, 255, 0.75) 0%, #FFFFFF 65%) !important; }

.kh-bar { width: 100%; height: 7px; border-radius: 999px; background: #ECEBFF; overflow: hidden; margin-top: 10px; }
.kh-bar-fill { height: 100%; border-radius: 999px; transition: width 0.35s cubic-bezier(.22,1,.36,1); }
.kh-pill-strip { display: flex; gap: 8px; overflow-x: auto; padding: 10px 22px 2px; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
.kh-pill-strip::-webkit-scrollbar { display: none; }
.kh-pill-stat {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 13px;
  border-radius: 999px;
  background: #FFFFFF;
  box-shadow: 0 4px 12px rgba(28, 32, 68, 0.05), inset 0 0 0 1px rgba(90, 82, 242, 0.09);
  font-size: 13px;
  font-weight: 700;
  color: var(--kh-ink);
  cursor: pointer;
  border: 0;
}
.kh-bento-rose  { background: radial-gradient(90% 80% at 0% 0%, rgba(252, 228, 223, 0.55) 0%, #FFFFFF 68%) !important; }
.kh-bento-amber { background: radial-gradient(90% 80% at 0% 0%, rgba(251, 240, 217, 0.60) 0%, #FFFFFF 68%) !important; }
.kh-bento-green { background: radial-gradient(90% 80% at 0% 0%, rgba(220, 243, 238, 0.58) 0%, #FFFFFF 68%) !important; }
.kh-bento-teal  { background: radial-gradient(90% 80% at 0% 0%, rgba(220, 243, 238, 0.58) 0%, #FFFFFF 68%) !important; }
.kh-bento-lav   { background: radial-gradient(90% 80% at 0% 0%, rgba(236, 235, 255, 0.65) 0%, #FFFFFF 68%) !important; }

/* ===== Compact Live Activity Strips ===== */
.kh-live-deck { display: flex; gap: 10px; overflow-x: auto; padding: 6px 22px 6px; scroll-snap-type: x mandatory; scroll-padding-left: 22px; scrollbar-width: none; }
.kh-live-deck::-webkit-scrollbar { display: none; }
.kh-live-card {
  position: relative; flex: 0 0 88%; max-width: 344px; scroll-snap-align: start; border-radius: 22px; padding: 11px 13px 10px;
  background: #FFFFFF; box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(90, 82, 242, 0.10);
}
.kh-live-card.single { flex: 0 0 100%; max-width: 100%; }
.kh-live-ey { font-size: 10.5px; font-weight: 800; color: var(--la-txt, #5A52F2); letter-spacing: 0.02em; text-transform: uppercase; }
.kh-live-title { font-size: 14px; font-weight: 800; color: var(--kh-ink); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kh-live-sub { font-size: 11.5px; color: var(--kh-ink2); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kh-live-track { width: 100%; height: 4px; border-radius: 999px; background: #ECEBFF; margin-top: 8px; position: relative; }
.kh-live-fill { height: 100%; border-radius: 999px; background: var(--la-ac, #5A52F2); position: relative; }
.kh-live-knob { position: absolute; right: -3px; top: 50%; width: 8px; height: 8px; margin-top: -4px; border-radius: 50%; background: #fff; border: 2px solid var(--la-ac, #5A52F2); }
.kh-live-btn-pri { height: 30px; padding: 0 12px; border: 0; border-radius: 999px; background: var(--kh-ac); color: #fff; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }
.kh-live-btn-sec { height: 30px; padding: 0 10px; border: 0; border-radius: 999px; background: var(--kh-ac-soft); color: var(--kh-ac); font-size: 11.5px; font-weight: 700; cursor: pointer; }
.kh-island-pill { margin: 8px 22px 0; width: calc(100% - 44px); height: 36px; padding: 0 13px; border: 0; border-radius: 999px; background: #FFFFFF; color: var(--kh-ink); display: flex; align-items: center; gap: 8px; box-shadow: 0 6px 18px rgba(28, 32, 68, 0.06), inset 0 0 0 1px rgba(90, 82, 242, 0.10); cursor: pointer; }
.kh-island-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.kh-island-txt { flex: 1; text-align: left; font-size: 12.5px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kh-island-tag { background: var(--kh-ac-soft); color: var(--kh-ac); font-size: 10.5px; font-weight: 800; padding: 2px 8px; border-radius: 999px; }

/* ===== Live SOS & Check-In ===== */
@keyframes khSosPulse {
  0%, 100% { box-shadow: 0 10px 26px rgba(225, 29, 72, 0.22), inset 0 0 0 1.5px rgba(225, 29, 72, 0.42); }
  50% { box-shadow: 0 12px 32px rgba(225, 29, 72, 0.38), inset 0 0 0 2px rgba(225, 29, 72, 0.76); }
}
.kh-sos-bar { margin: 8px 22px 0; padding: 12px 14px; border-radius: 22px; background: radial-gradient(110% 100% at 0% 0%, #FCE4DF 0%, #FFFFFF 68%); animation: khSosPulse 2.2s ease-in-out infinite; }
.kh-ci-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
.kh-ci-opt { padding: 11px 12px; border-radius: 18px; text-align: left; border: 0; background: #F6F6FD; cursor: pointer; display: flex; flex-direction: column; gap: 2px; }

/* ===== Family Journey Leg Rail ===== */
.kh-leg-rail { display: flex; align-items: center; gap: 5px; overflow-x: auto; padding: 9px 0 2px; scrollbar-width: none; }
.kh-leg-rail::-webkit-scrollbar { display: none; }
.kh-leg-arr { color: var(--kh-ink3); font-size: 12px; font-weight: 700; flex-shrink: 0; }
.kh-leg-chip { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 4px; padding: 5px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 700; background: #F4F4FB; color: var(--kh-ink); }
.kh-leg-chip.cur { background: var(--kh-ac); color: #FFFFFF; }
.kh-leg-chip.done { background: var(--kh-mint-soft); color: var(--kh-mint-ink); }
.kh-leg-chip.bad { background: var(--kh-rose-soft); color: var(--kh-rose-ink); }

/* ===== Universal Link-to-Button Pills ===== */
.kh-url-btn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; margin: 6px 6px 2px 0; padding: 7px 13px; border-radius: 999px; border: 0; font: inherit; font-size: 12.5px; font-weight: 700; text-decoration: none !important; cursor: pointer; background: var(--kh-ac-soft); color: var(--kh-ac) !important; }
.kh-url-btn.kh-url-map { background: var(--kh-mint-soft); color: var(--kh-mint-ink) !important; }
.kh-url-btn.kh-url-live { background: var(--kh-ac); color: #FFFFFF !important; }
.kh-url-btn.kh-url-sos { background: var(--kh-rose-soft); color: var(--kh-rose-ink) !important; }
.me .kh-url-btn, .bubble.me .kh-url-btn, .kh-c-bub.me .kh-url-btn { background: rgba(255, 255, 255, 0.96) !important; color: var(--kh-ac) !important; }

/* ===== Screen 3: Soft-Look Family Chat (Matches Soft_look_three_screens.png) ===== */
.kh-chat-shell {
  display: flex;
  flex-direction: column;
  height: calc(100dvh - 82px - env(safe-area-inset-bottom, 0px));
  min-height: 480px;
  position: relative;
  overflow: hidden;
}
.kh-chat-hdr {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 18px 6px;
  flex-shrink: 0;
  z-index: 4;
}
.kh-av-stack {
  display: inline-flex;
  align-items: center;
}
.kh-av-stack span {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 800;
  border: 2px solid #FFFFFF;
  margin-left: -7px;
  box-shadow: 0 3px 10px rgba(28, 32, 68, 0.10);
}
.kh-av-stack span:first-child { margin-left: 0; }
.kh-th-on {
  background: var(--kh-ac) !important;
  color: #FFFFFF !important;
  box-shadow: 0 6px 16px rgba(90, 82, 242, 0.26) !important;
}
.kh-c-badge { background: #E11D48; color: #FFFFFF; font-size: 10px; font-weight: 800; padding: 1px 6px; border-radius: 999px; }
.kh-pin-bar { display: flex; align-items: center; gap: 8px; margin: 6px 18px 0; padding: 8px 13px; border-radius: 18px; flex-shrink: 0; z-index: 3; }
.kh-chat-feed { flex: 1; overflow-y: auto; padding: 6px 16px 14px; display: flex; flex-direction: column; gap: 8px; -webkit-overflow-scrolling: touch; }
.kh-c-day { text-align: center; margin: 6px 0 2px; }
.kh-c-day span { display: inline-block; padding: 3px 10px; font-size: 12px; font-weight: 600; color: var(--kh-ink2); }
.kh-c-row { display: flex; align-items: flex-end; gap: 8px; max-width: 100%; }
.kh-c-row.me { justify-content: flex-end; }
.kh-c-row.grp { margin-top: -3px; }
.kh-c-row.hit .kh-c-bub { box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.55) !important; }
.kh-c-row.hit-hi .kh-c-bub { box-shadow: 0 0 0 2.5px var(--kh-ac), 0 8px 24px rgba(90, 82, 242, 0.25) !important; }
.kh-c-miniav { width: 30px; height: 30px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; flex-shrink: 0; box-shadow: 0 3px 10px rgba(28, 32, 68, 0.08); }
.kh-c-avsp { width: 30px; flex-shrink: 0; }
.kh-c-col { display: flex; flex-direction: column; max-width: 82%; min-width: 0; }
.kh-c-row.me .kh-c-col { align-items: flex-end; }
.kh-c-sname { font-size: 12px; font-weight: 600; color: var(--kh-ink2); margin: 0 0 3px 4px; }
.kh-c-bub {
  padding: 11px 14px 9px;
  border-radius: 20px;
  font-size: 14.5px;
  line-height: 1.38;
  word-wrap: break-word;
  overflow-wrap: anywhere;
  cursor: pointer;
  position: relative;
}
.kh-c-bub.them {
  background: #FFFFFF;
  color: var(--kh-ink);
  border-bottom-left-radius: 6px;
  box-shadow: 0 6px 20px rgba(28, 32, 68, 0.055), inset 0 0 0 1px rgba(90, 82, 242, 0.07);
}
.kh-c-bub.me {
  background: var(--kh-ac);
  color: #FFFFFF;
  border-bottom-right-radius: 6px;
  box-shadow: 0 8px 22px rgba(90, 82, 242, 0.24);
}
.kh-c-bub.stk { background: transparent !important; box-shadow: none !important; padding: 2px 0; }
.kh-c-fwd { font-size: 11px; font-style: italic; opacity: 0.78; margin-bottom: 3px; }
.kh-c-quote { display: block; width: 100%; text-align: left; border: 0; border-left: 3px solid var(--kh-ac); border-radius: 10px; padding: 5px 8px; margin-bottom: 6px; background: var(--kh-ac-soft); cursor: pointer; }
.kh-c-bub.me .kh-c-quote { border-left-color: #FFFFFF; background: rgba(255, 255, 255, 0.18); color: #FFFFFF; }
.kh-c-qwho { font-size: 11px; font-weight: 800; }
.kh-c-qtxt { font-size: 12px; opacity: 0.84; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kh-c-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; padding: 1px 5px; border-radius: 6px; background: rgba(24, 26, 42, 0.07); }
.kh-c-bub.me .kh-c-code { background: rgba(255, 255, 255, 0.22); }
.kh-c-mention { font-weight: 800; padding: 0 4px; border-radius: 6px; background: var(--kh-ac-soft); color: var(--kh-ac); }
.kh-c-bub.me .kh-c-mention { background: rgba(255, 255, 255, 0.22); color: #FFFFFF; }
.kh-c-del { font-style: italic; font-size: 13px; opacity: 0.72; }
.kh-c-out-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 3px;
  padding: 0 4px;
  font-size: 11px;
  color: var(--kh-ink2);
}
.kh-tick { font-size: 11.5px; font-weight: 800; letter-spacing: -1.5px; }
.kh-tick.read { color: var(--kh-ac); }
.kh-rx-bar { display: flex; gap: 4px; flex-wrap: wrap; margin-top: -6px; padding: 0 6px; z-index: 2; }
.kh-rx-bar.me { justify-content: flex-end; }
.kh-rx-pill { border: 0; border-radius: 999px; padding: 2px 7px; font-size: 12px; background: #FFFFFF; color: var(--kh-ink); box-shadow: 0 3px 10px rgba(28, 32, 68, 0.09); cursor: pointer; }
.kh-rx-pill.on { box-shadow: 0 3px 10px rgba(90, 82, 242, 0.22), inset 0 0 0 1.5px var(--kh-ac); }
.kh-rx-pick { display: flex; justify-content: space-between; gap: 6px; margin-top: 12px; padding: 8px 10px; border-radius: 999px; background: #F4F4FB; }
.kh-rx-big { border: 0; background: none; font-size: 25px; cursor: pointer; padding: 2px 4px; }
.kh-c-imgwrap { display: block; border: 0; padding: 0; background: none; cursor: pointer; }
.kh-c-img { width: 100%; max-width: 240px; max-height: 240px; object-fit: cover; border-radius: 14px; display: block; }
.kh-c-vo { border: 0; border-radius: 14px; padding: 8px 12px; font: inherit; font-size: 13.5px; font-weight: 700; background: rgba(255, 255, 255, 0.22); color: inherit; cursor: pointer; }
.kh-c-bub.them .kh-c-vo { background: var(--kh-ac-soft); color: var(--kh-ac); }
.kh-c-vo.opened { opacity: 0.65; cursor: default; }
.kh-c-voice { display: flex; align-items: center; gap: 10px; min-width: 205px; }
.kh-vplay { width: 34px; height: 34px; border-radius: 50%; border: 0; background: rgba(255, 255, 255, 0.26); color: inherit; font-size: 13px; font-weight: 800; cursor: pointer; flex-shrink: 0; }
.kh-c-bub.them .kh-vplay { background: var(--kh-ac); color: #FFFFFF; }
.kh-vbars { display: flex; align-items: center; gap: 2.5px; height: 24px; }
.kh-vbars i { flex: 1; border-radius: 999px; min-height: 4px; display: block; }
.kh-vspd { border: 0; border-radius: 999px; padding: 1px 6px; font-size: 10px; font-weight: 800; background: rgba(255, 255, 255, 0.24); color: inherit; cursor: pointer; }
.kh-c-bub.them .kh-vspd { background: var(--kh-ac-soft); color: var(--kh-ac); }
.kh-c-file { display: flex; align-items: center; gap: 10px; width: 100%; min-width: 195px; border: 0; border-radius: 14px; padding: 8px 10px; background: rgba(255, 255, 255, 0.18); color: inherit; cursor: pointer; }
.kh-c-bub.them .kh-c-file { background: #F5F5FC; }
.kh-fext { width: 34px; height: 34px; border-radius: 10px; background: var(--kh-ac); color: #FFFFFF; font-size: 10px; font-weight: 900; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.kh-c-poll { min-width: 215px; }
.kh-cpoll-opt { position: relative; display: block; width: 100%; text-align: left; border: 0; border-radius: 12px; padding: 7px 10px; margin-bottom: 5px; font: inherit; font-size: 13px; font-weight: 600; background: rgba(255, 255, 255, 0.18); color: inherit; overflow: hidden; cursor: pointer; }
.kh-c-bub.them .kh-cpoll-opt { background: #F5F5FC; }
.kh-cpoll-opt.on { box-shadow: inset 0 0 0 1.5px currentColor; }
.kh-cpoll-bar { position: absolute; left: 0; top: 0; bottom: 0; background: rgba(255, 255, 255, 0.22); pointer-events: none; }
.kh-c-bub.them .kh-cpoll-bar { background: rgba(90, 82, 242, 0.15); }
.kh-c-card { min-width: 190px; }
.kh-c-sticker { padding: 14px 18px; border-radius: 22px; text-align: center; box-shadow: 0 10px 24px rgba(28, 32, 68, 0.10); }

/* Embedded Smart Assistant Action Card & Mint Confirmation Banner inside Chat (Screen 3) */
.kh-chat-assist {
  margin: 4px 0 4px 38px;
  padding: 15px 16px;
  border-radius: 24px;
  background: #FFFFFF;
  box-shadow: 0 12px 30px rgba(28, 32, 68, 0.065), inset 0 0 0 1px rgba(90, 82, 242, 0.08);
}
.kh-chat-confirm {
  margin: 4px 0 4px 38px;
  padding: 10px 14px;
  border-radius: 16px;
  background: var(--kh-mint-soft);
  color: var(--kh-mint-ink);
  font-size: 13px;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 8px;
}

.kh-chat-dock { flex-shrink: 0; padding: 6px 16px 10px; display: flex; flex-direction: column; gap: 6px; z-index: 5; }
.kh-c-mentions { display: flex; gap: 6px; overflow-x: auto; padding: 6px 10px; border-radius: 18px; }
.kh-c-ctx { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 18px; border-left: 3.5px solid var(--kh-ac) !important; }
.kh-c-etray { padding: 10px 12px; border-radius: 22px; }
.kh-em-btn { border: 0; background: none; font-size: 22px; padding: 4px; cursor: pointer; border-radius: 10px; }
.kh-stk-btn { border: 0; border-radius: 16px; padding: 8px 4px; display: flex; flex-direction: column; align-items: center; cursor: pointer; }
.kh-c-comp-row { display: flex; align-items: center; gap: 8px; }
.kh-c-pill-inp {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 6px 5px 14px;
  border-radius: 999px;
  background: #FFFFFF;
  box-shadow: 0 8px 22px rgba(28, 32, 68, 0.06), inset 0 0 0 1px rgba(90, 82, 242, 0.10);
}
.kh-c-send { width: 40px; height: 40px; border-radius: 50%; border: 0; background: var(--kh-ac); color: #FFFFFF; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; box-shadow: 0 6px 16px rgba(90, 82, 242, 0.30); }
.kh-rec-dot { width: 10px; height: 10px; border-radius: 50%; background: #E11D48; box-shadow: 0 0 10px rgba(225, 29, 72, 0.7); }
.kh-lb { position: fixed; inset: 0; z-index: 999; background: rgba(16, 18, 34, 0.92); backdrop-filter: blur(16px); display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 20px; }
.kh-lb-top { position: absolute; top: max(18px, env(safe-area-inset-top, 18px)); left: 18px; right: 18px; display: flex; justify-content: space-between; align-items: center; }

/* ===== Complete App-Wide Soft Daylight Cohesion (Calendars, Timelines, Cupboards, Auth, Memory, Staff, Plans) ===== */
.kh-soft-confirm {
  margin: 12px 22px 0;
  padding: 12px 15px;
  border-radius: 20px;
  background: var(--kh-mint-soft);
  color: var(--kh-mint-ink);
  font-size: 13.5px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.kh-soft-warn-card {
  margin: 12px 22px 0;
  padding: 13px 15px;
  border-radius: 22px;
  background: radial-gradient(110% 100% at 0% 0%, #FCE4DF 0%, #FFFFFF 68%);
  box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(196, 69, 54, 0.16);
}
.kh-soft-subhdr {
  padding: 6px 22px 0;
}
.kh-soft-subhdr .ey {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--kh-ink2);
}
.kh-soft-subhdr .h1 {
  font-size: 27px;
  line-height: 1.14;
  margin-top: 3px;
}

/* Soft Daylight Calendar (Helpers Attendance & Deliveries) */
.cal7 { gap: 6px !important; }
.calh { color: var(--kh-ink2) !important; font-weight: 700 !important; font-size: 11px !important; }
.cald {
  border-radius: 14px !important;
  background: #F6F6FD !important;
  color: var(--kh-ink) !important;
  border: 0 !important;
  font-weight: 700 !important;
}
.cald.tod { box-shadow: inset 0 0 0 2px var(--kh-ac) !important; background: var(--kh-ac-soft) !important; color: var(--kh-ac) !important; }
.cald.ok, .cald.p { background: var(--kh-mint-soft) !important; color: var(--kh-mint-ink) !important; }
.cald.bad, .cald.a { background: var(--kh-rose-soft) !important; color: var(--kh-rose-ink) !important; }
.cald.mg, .cald.h { background: var(--kh-amber-soft) !important; color: var(--kh-amber-ink) !important; }

/* Soft Daylight Timelines & Trail Stops (Whole Day, Rooms, Thing History) */
.tl .rail, .rail2::before { background: rgba(90, 82, 242, 0.15) !important; }
.tl .dt, .stop i { background: var(--kh-ac) !important; border-color: #FFFFFF !important; box-shadow: 0 0 0 3px var(--kh-ac-soft) !important; }
.tl .now .ln { background: var(--kh-ac) !important; }
.tl .need { background: #FFFFFF !important; border-radius: 20px !important; padding: 12px 14px !important; box-shadow: var(--kh-shadow) !important; }

/* Soft Daylight Sticky Notes, Memory Bank Cards & Plan Cards */
.note {
  border-radius: 18px !important;
  background: #F6F6FD !important;
  border: 0 !important;
  box-shadow: inset 0 0 0 1px rgba(90, 82, 242, 0.09) !important;
}
.fgrid { gap: 11px !important; }
.fcard {
  background: #FFFFFF !important;
  box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(90, 82, 242, 0.07) !important;
}
.fcard .fb {
  background: var(--kh-rose-soft) !important;
  color: var(--kh-rose-ink) !important;
  border-radius: 999px !important;
  box-shadow: none !important;
}
.fcard .ft { color: var(--kh-ink) !important; font-weight: 800 !important; }
.fcard .fs { color: var(--kh-ink2) !important; }
.stat b { color: var(--kh-ink) !important; font-weight: 800 !important; }
.stat span { color: var(--kh-ink2) !important; font-weight: 600 !important; }

/* Soft Daylight Toast Bar */
.toast {
  background: #181A2A !important;
  color: #FFFFFF !important;
  border-radius: 999px !important;
  box-shadow: 0 14px 36px rgba(24, 26, 42, 0.24) !important;
}
.toast button { color: #C5C2FF !important; font-weight: 800 !important; }


/* ===== Soft Daylight Quick & Pending Reminder Deck on Home (Fixes broken/unstyled cards!) ===== */
.kh-orb-deck {
  display: flex;
  gap: 11px;
  overflow-x: auto;
  padding: 6px 20px 14px;
  scroll-snap-type: x mandatory;
  scroll-padding-left: 20px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}
.kh-orb-deck::-webkit-scrollbar { display: none; }
.kh-sat-wrap {
  flex: 0 0 80%;
  max-width: 286px;
  scroll-snap-align: start;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.kh-sat-wrap.single {
  flex: 0 0 100%;
  max-width: 100%;
}
.kh-sat-card {
  width: 100%;
  flex: 1;
  border-radius: 24px;
  padding: 14px 15px 13px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: #FFFFFF;
  box-shadow: var(--kh-shadow), inset 0 1px 0 #FFFFFF, inset 0 0 0 1px rgba(90, 82, 242, 0.08);
  transition: transform 0.22s cubic-bezier(.34, 1.56, .64, 1), box-shadow 0.22s ease;
}
.kh-sat-card:active {
  transform: scale(0.975);
}
.kh-sat-snooze {
  margin-top: -9px;
  z-index: 3;
  background: #FFFFFF;
  color: var(--kh-ink2);
  font-size: 11.5px;
  font-weight: 700;
  padding: 5px 13px;
  border-radius: 999px;
  border: 0;
  box-shadow: 0 6px 16px rgba(34, 38, 86, 0.10), inset 0 0 0 1px rgba(90, 82, 242, 0.12);
  cursor: pointer;
  transition: transform 0.18s cubic-bezier(.34, 1.56, .64, 1), background 0.18s ease;
}
.kh-sat-snooze:active {
  transform: scale(0.94);
  background: var(--kh-ac-soft);
}

/* ===== Subtle Fluid Motion & Spatial Depth System ===== */
@keyframes khPageFwd {
  from { opacity: 0; transform: translate3d(0, 12px, 0) scale(0.99); }
  to   { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes khPageBack {
  from { opacity: 0; transform: translate3d(-10px, 0, 0); }
  to   { opacity: 1; transform: translate3d(0, 0, 0); }
}
@keyframes khPageTab {
  from { opacity: 0.25; transform: translate3d(0, 7px, 0); }
  to   { opacity: 1; transform: translate3d(0, 0, 0); }
}
@keyframes khTabSwap {
  from { opacity: 0.4; transform: translate3d(0, 5px, 0); }
  to   { opacity: 1; transform: translate3d(0, 0, 0); }
}
@keyframes khStaggerIn {
  from { opacity: 0; transform: translate3d(0, 10px, 0) scale(0.985); }
  to   { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes khSheetIn {
  from { opacity: 0.6; transform: translate3d(0, 42px, 0); }
  to   { opacity: 1; transform: translate3d(0, 0, 0); }
}
@keyframes khBdIn {
  from { opacity: 0; }
  to   { opacity: 1; }
}
@keyframes khHouseFloat {
  0%, 100% { transform: translate(-50%, -50%) translateY(0px); }
  50%      { transform: translate(-50%, -50%) translateY(-4px); }
}
@keyframes khSatFloatA {
  0%, 100% { transform: translate(-50%, -50%) translateY(0px); }
  50%      { transform: translate(-50%, -50%) translateY(-3px); }
}
@keyframes khSatFloatB {
  0%, 100% { transform: translate(-50%, -50%) translateY(-2px); }
  50%      { transform: translate(-50%, -50%) translateY(2.5px); }
}
@keyframes khRadarPulse {
  0%, 100% { opacity: 0.68; }
  50%      { opacity: 1; }
}
@keyframes khDotLive {
  0%   { box-shadow: 0 0 0 0 currentColor; }
  70%  { box-shadow: 0 0 0 6px transparent; }
  100% { box-shadow: 0 0 0 0 transparent; }
}
@keyframes khTargetPulse {
  0%, 100% { transform: scale(1); opacity: 0.92; }
  50%      { transform: scale(1.07); opacity: 1; }
}
@keyframes khTickPop {
  0%   { transform: scale(0.75); }
  55%  { transform: scale(1.16); }
  100% { transform: scale(1); }
}
@keyframes khBubbleIn {
  from { opacity: 0; transform: translate3d(0, 8px, 0) scale(0.97); }
  to   { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes khTypingBounce {
  0%, 80%, 100% { transform: translateY(0); opacity: 0.45; }
  40%           { transform: translateY(-3.5px); opacity: 1; }
}
@keyframes khBarSheen {
  0%   { transform: translateX(-120%); }
  100% { transform: translateX(260%); }
}

.kh-enter-fwd  { animation: khPageFwd 0.28s cubic-bezier(.22, 1, .36, 1) both; }
.kh-enter-back { animation: khPageBack 0.24s cubic-bezier(.22, 1, .36, 1) both; }
.kh-enter-tab  { animation: khPageTab 0.24s cubic-bezier(.22, 1, .36, 1) both; }
.kh-tab-swap   { animation: khTabSwap 0.20s cubic-bezier(.22, 1, .36, 1) both; }
.kh-stagger    { animation: khStaggerIn 0.34s cubic-bezier(.22, 1, .36, 1) var(--kh-d, 0ms) both; }
.kh-sheet-in   { animation: khSheetIn 0.30s cubic-bezier(.18, .92, .28, 1) both; }
.kh-bd-in      { animation: khBdIn 0.20s ease both; }

.kh-house-float   { animation: khHouseFloat 5.6s ease-in-out infinite; will-change: transform; }
.kh-sat-float-a   { animation: khSatFloatA 4.4s ease-in-out infinite; will-change: transform; }
.kh-sat-float-b   { animation: khSatFloatB 5.0s ease-in-out infinite; will-change: transform; }
.kh-find-callout.kh-sat-float-a { animation: none; }
.kh-radar-ring    { animation: khRadarPulse 4.6s ease-in-out infinite; }
.kh-dot-live      { animation: khDotLive 2.6s ease-out infinite; }
.kh-target-pulse  { animation: khTargetPulse 2.6s ease-in-out infinite; }

.tick.on { animation: khTickPop 0.26s cubic-bezier(.34, 1.56, .64, 1); }
.kh-c-row:last-child { animation: khBubbleIn 0.22s cubic-bezier(.22, 1, .36, 1) both; }

/* Subtle sheen on active live progress bars */
.kh-live-fill, .kh-bar-fill { position: relative; overflow: hidden; }
.kh-live-fill::after {
  content: "";
  position: absolute;
  inset: 0;
  width: 40%;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,.45), transparent);
  animation: none;
}

/* Live typing dots in Family Chat */
.kh-typing-dots { display: inline-flex; align-items: center; gap: 3px; margin-left: 5px; vertical-align: middle; }
.kh-typing-dots i { width: 4.5px; height: 4.5px; border-radius: 50%; background: #166B58; display: inline-block; animation: khTypingBounce 1.2s ease-in-out infinite; }
.kh-typing-dots i:nth-child(2) { animation-delay: 0.16s; }
.kh-typing-dots i:nth-child(3) { animation-delay: 0.32s; }

/* Tactile spring interactions across all tappable elements */
.btn, .chip, .gb, .fcard, .kh-soft-pill, .kh-pill-stat, .kh-url-btn, .kh-ci-opt {
  transition: transform 0.18s cubic-bezier(.34, 1.56, .64, 1), box-shadow 0.20s ease, background 0.18s ease !important;
}
.btn:active, .chip:active, .gb:active, .kh-soft-pill:active, .kh-url-btn:active {
  transform: scale(0.955) !important;
}
.fcard:active, .kh-soft-action-card:active {
  transform: scale(0.982);
}

@media (prefers-reduced-motion: reduce) {
  .kh-enter-fwd, .kh-enter-back, .kh-enter-tab, .kh-tab-swap, .kh-stagger,
  .kh-sheet-in, .kh-bd-in, .kh-house-float, .kh-sat-float-a, .kh-sat-float-b,
  .kh-radar-ring, .kh-dot-live, .kh-target-pulse, .tick.on, .kh-c-row:last-child,
  .kh-live-fill::after, .kh-typing-dots i {
    animation: none !important;
    transition: none !important;
  }
}


@keyframes khBellChime {
  0%, 78%, 100% { transform: rotate(0deg); }
  82% { transform: rotate(12deg); }
  86% { transform: rotate(-10deg); }
  90% { transform: rotate(7deg); }
  94% { transform: rotate(-4deg); }
}
.gb.dot svg, .gb[data-dot="1"] svg, .gb:has(.dot) svg {
  transform-origin: 50% 18%;
  animation: khBellChime 4.8s ease-in-out infinite;
}
.seg { position: relative; }
.seg .on { will-change: transform; }


/* ===== Daily Planner ("Where we are · What's next") Card on Home ===== */
.kh-planner-card {
  display: block;
  width: calc(100% - 40px);
  margin: 12px 20px 0;
  padding: 13px 15px 12px;
  border: 0;
  border-radius: 24px;
  text-align: left;
  cursor: pointer;
  background: #FFFFFF;
  box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(90, 82, 242, 0.08);
  transition: transform 0.18s cubic-bezier(.22, 1, .36, 1);
}
.kh-planner-card:active { transform: scale(0.985); }
.kh-day-rail {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 11px;
}
.kh-day-lbl {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--kh-ink3);
  flex-shrink: 0;
}
.kh-day-track {
  position: relative;
  flex: 1;
  height: 6px;
  border-radius: 999px;
  background: #ECEBFF;
}
.kh-day-past {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  border-radius: 999px;
  background: linear-gradient(90deg, #A5A1FC, #5A52F2);
}
.kh-day-now {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  margin: -6px 0 0 -6px;
  border-radius: 50%;
  background: #5A52F2;
  border: 2.5px solid #FFFFFF;
  box-shadow: 0 0 0 3px rgba(90, 82, 242, 0.22);
  z-index: 3;
}
.kh-day-dot {
  position: absolute;
  top: 50%;
  width: 7px;
  height: 7px;
  margin: -3.5px 0 0 -3.5px;
  border-radius: 50%;
  border: 1.5px solid #FFFFFF;
  z-index: 2;
}
.kh-day-next-row {
  display: flex;
  gap: 10px;
  margin-top: 9px;
  padding-top: 8px;
  border-top: 1px solid rgba(90, 82, 242, 0.08);
  font-size: 11.5px;
  color: var(--kh-ink2);
  overflow: hidden;
}
.kh-day-next-row span {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.kh-day-next-row b {
  color: var(--kh-ink);
  font-weight: 800;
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
