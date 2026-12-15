// Loci — Pure Orange, White & Black Light Design System (v15) with Outfit Typography
// Strictly Orange (#FF5A1F + matching warm gradient), White (#FFFFFF / #FFFBF7) & Black (#111111 / neutral grays).
const CSS = `
:root {
  --kh-bg: #FFFBF7;
  --kh-ink: #111111;
  --kh-ink2: #5C5C5C;
  --kh-ink3: #8E8E93;
  --kh-glass: #FFFFFF;
  --kh-glass-hi: #FFFFFF;
  --kh-ring: rgba(17, 17, 17, 0.08);
  --kh-spec: #FFFFFF;
  --kh-shadow: 0 12px 30px rgba(17, 17, 17, 0.06), 0 2px 8px rgba(17, 17, 17, 0.03);
  --kh-shadow-lg: 0 18px 42px rgba(17, 17, 17, 0.09), 0 4px 12px rgba(17, 17, 17, 0.04);
  --kh-ac: #FF5A1F;
  --kh-ac2: #FF8238;
  --kh-ac-dark: #E0440D;
  --kh-ac-grad: linear-gradient(135deg, #FF5A1F 0%, #FF8238 100%);
  --kh-ac-soft: #FFF1E6;
  --kh-ac-tint: #FFE2CC;
  --kh-ac-ring: rgba(255, 90, 31, 0.18);
  --kh-ink-soft: #F3F3F4;
  --ink: #111111;
  --ink2: #5C5C5C;
  --hair: rgba(17, 17, 17, 0.08);
  --ac: #FF5A1F;
  --ac-i: #E0440D;
}

/* ===== Outfit Typography & Blended Light Orange Gradient Background Everywhere ===== */
html {
  background: #FFEBD9 !important;
  background-image: none !important;
}
html, body, button, input, select, textarea, #root, .app, .pg {
  font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif !important;
  color: var(--kh-ink);
  -webkit-font-smoothing: antialiased;
}
body {
  background: transparent !important;
  background-image: none !important;
  position: relative;
  min-height: 100dvh;
}
body::before, body::after,
html::before, html::after,
#root::before, #root::after,
.app::before, .app::after,
.pg::before, .pg::after {
  background: none !important;
  background-image: none !important;
  content: none !important;
}
/* Dedicated GPU-composited warm Orange light gradient backdrop — never hidden, zero purple */
#kh-orange-bg {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  transform: translateZ(0);
  background:
    radial-gradient(96% 52% at 12% 0%, rgba(255, 130, 56, 0.30) 0%, rgba(255, 130, 56, 0) 68%),
    radial-gradient(88% 46% at 92% 6%, rgba(255, 90, 31, 0.22) 0%, rgba(255, 90, 31, 0) 64%),
    radial-gradient(88% 48% at 50% 100%, rgba(255, 162, 92, 0.24) 0%, rgba(255, 162, 92, 0) 70%),
    linear-gradient(180deg, #FFEBD9 0%, #FFF4EA 42%, #FFFBF7 76%, #FFFFFF 100%);
}
#root, .app {
  position: relative;
  z-index: 1;
  background: transparent !important;
  background-image: none !important;
}
.pg, [data-variant],
[data-variant=""], [data-variant="home"], .v-home, .pg.home,
[data-variant="care"], .v-care, .pg.care,
[data-variant="fam"], .v-fam, .pg.fam,
[data-variant="bed"], .v-bed, .pg.bed,
[data-variant="chat"], .v-chat, .pg.chat,
[data-variant="mem"], .v-mem, .pg.mem,
[data-variant="auth"], .v-auth, .pg.auth, .auth, .splash, .bg, .wash {
  background: transparent !important;
  background-image: none !important;
}
.pg { padding-bottom: calc(108px + env(safe-area-inset-bottom, 0px)) !important; }
/* Neutralize any legacy theme CSS variables from app.css so zero purple/teal leaks anywhere */
:root {
  --bg: #FFF5EC !important;
  --bg2: #FFFBF7 !important;
  --lav: #FF5A1F !important;
  --purple: #FF5A1F !important;
  --accent: #FF5A1F !important;
  --primary: #FF5A1F !important;
  --mint: #FF5A1F !important;
  --teal: #FF5A1F !important;
  --rose: #111111 !important;
  --amber: #FF5A1F !important;
  --mg: #FF5A1F !important;
  --ok: #FF5A1F !important;
  --bad: #111111 !important;
}

/* ===== Bigger, Bolder Headings ===== */
.h1 { font-size: 32px !important; font-weight: 800 !important; letter-spacing: -0.032em !important; line-height: 1.1 !important; color: var(--kh-ink) !important; }
.h1.s { font-size: 30px !important; font-weight: 800 !important; letter-spacing: -0.03em !important; line-height: 1.12 !important; color: var(--kh-ink) !important; }
.t1 { font-size: 21px !important; font-weight: 800 !important; letter-spacing: -0.022em !important; color: var(--kh-ink) !important; }
.t2 { font-size: 16px !important; font-weight: 700 !important; letter-spacing: -0.015em !important; color: var(--kh-ink) !important; }
.sec { margin-top: 20px !important; margin-bottom: 9px !important; }
.sec .t2 { font-size: 17.5px !important; font-weight: 800 !important; letter-spacing: -0.02em !important; }
.cp, .sub, .lbl { color: var(--kh-ink2) !important; }
.lbl { font-size: 11px !important; font-weight: 800 !important; letter-spacing: 0.05em !important; text-transform: uppercase; }

/* ===== Crisp White Cards & Surfaces (Zero Blur Lag) ===== */
.gl {
  background: #FFFFFF !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  border: 0 !important;
  box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(17, 17, 17, 0.06) !important;
}
.gl.gs {
  background: #FFFFFF !important;
  box-shadow: var(--kh-shadow-lg), inset 0 0 0 1px rgba(255, 90, 31, 0.14) !important;
}
.card { border-radius: 24px !important; }
.card.s { border-radius: 20px !important; }
.thing, .row-item { border-radius: 20px !important; }
.pcard { border-radius: 22px !important; }
.stat { border-radius: 20px !important; padding: 13px 10px !important; }
.stat b { color: var(--kh-ink) !important; font-weight: 800 !important; font-size: 18px !important; }
.stat span { color: var(--kh-ink2) !important; font-weight: 600 !important; }
.hr { background: rgba(17, 17, 17, 0.07) !important; }
.empty {
  background: #FFFFFF !important;
  border-radius: 24px !important;
  padding: 26px 20px !important;
  box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(17, 17, 17, 0.06);
}
.hm {
  background: #FFFFFF !important;
  box-shadow: 0 4px 14px rgba(17, 17, 17, 0.06), inset 0 0 0 1px rgba(17, 17, 17, 0.08) !important;
  border-radius: 999px !important;
  padding: 6px 14px !important;
  font-weight: 700;
}

/* ===== Circular White Icon Buttons & Pure Orange/Black Halos ===== */
.gb {
  border-radius: 50% !important;
  background: #FFFFFF !important;
  box-shadow: 0 5px 16px rgba(17, 17, 17, 0.07), inset 0 0 0 1px rgba(17, 17, 17, 0.07) !important;
  color: var(--kh-ink) !important;
}
.ib, .ib.rose, .ib.amber, .ib.green, .ib.teal, .ib.lav {
  border-radius: 14px !important;
  background: var(--kh-ac-soft) !important;
  color: var(--kh-ac) !important;
  box-shadow: none !important;
}
.ib.dark {
  background: #111111 !important;
  color: #FFFFFF !important;
}

/* ===== Search Capsule ===== */
.sr {
  border-radius: 999px !important;
  padding: 7px 9px 7px 16px !important;
  background: #FFFFFF !important;
  box-shadow: 0 12px 30px rgba(17, 17, 17, 0.11), inset 0 0 0 1px rgba(17, 17, 17, 0.07) !important;
}
.sr .mk {
  background: var(--kh-ac-grad) !important;
  color: #FFFFFF !important;
  box-shadow: 0 5px 14px rgba(255, 90, 31, 0.30) !important;
  border-radius: 50% !important;
}

/* ===== Segmented Controls, Chips, Buttons & Pills (STRICTLY Orange / White / Black) ===== */
.seg {
  position: relative;
  background: #F3F1EF !important;
  border-radius: 999px !important;
  padding: 4px !important;
  box-shadow: inset 0 0 0 1px rgba(17, 17, 17, 0.05) !important;
}
.seg button, .seg .on { border-radius: 999px !important; font-weight: 700 !important; color: var(--kh-ink2) !important; }
.seg .on {
  background: #FFFFFF !important;
  color: var(--kh-ac) !important;
  box-shadow: 0 4px 12px rgba(17, 17, 17, 0.08) !important;
  will-change: transform;
}
.chip {
  border-radius: 999px !important;
  background: #FFFFFF !important;
  box-shadow: 0 3px 10px rgba(17, 17, 17, 0.05), inset 0 0 0 1px rgba(17, 17, 17, 0.09) !important;
  border: 0 !important;
  font-weight: 700;
  color: var(--kh-ink) !important;
}
.chip.on {
  background: var(--kh-ac-grad) !important;
  color: #FFFFFF !important;
  box-shadow: 0 6px 16px rgba(255, 90, 31, 0.28) !important;
}
.btn { border-radius: 999px !important; font-weight: 700 !important; }
.btn.ac, .btn:not(.g):not(.warn):not(.mg) {
  background: var(--kh-ac-grad) !important;
  color: #FFFFFF !important;
  box-shadow: 0 8px 20px rgba(255, 90, 31, 0.28) !important;
  border: 0 !important;
}
.btn.g {
  background: var(--kh-ac-soft) !important;
  color: var(--kh-ac-dark) !important;
  box-shadow: none !important;
  border: 0 !important;
}
.btn.warn {
  background: #111111 !important;
  color: #FFFFFF !important;
  box-shadow: 0 6px 16px rgba(17, 17, 17, 0.20) !important;
  border: 0 !important;
}
.pill, .pill.ok, .pill.mg, .pill.ac {
  border-radius: 999px !important;
  background: var(--kh-ac-soft) !important;
  color: var(--kh-ac-dark) !important;
  box-shadow: none !important;
  font-weight: 700 !important;
}
.pill.bad {
  background: #111111 !important;
  color: #FFFFFF !important;
}

/* ===== Inputs, Toggles, Checkboxes & Bottom Sheets ===== */
.inp, textarea.inp, select.inp {
  border-radius: 16px !important;
  background: #F7F5F3 !important;
  border: 1px solid rgba(17, 17, 17, 0.10) !important;
  box-shadow: none !important;
  color: var(--kh-ink) !important;
}
.inp:focus {
  background: #FFFFFF !important;
  border-color: var(--kh-ac) !important;
  box-shadow: 0 0 0 3px rgba(255, 90, 31, 0.14) !important;
}
.tgl { background: var(--kh-ac) !important; }
.tgl.off { background: rgba(17, 17, 17, 0.18) !important; }
.tick { border-radius: 50% !important; box-shadow: inset 0 0 0 1.8px rgba(17, 17, 17, 0.26); }
.tick.on { background: var(--kh-ac) !important; border-color: transparent !important; box-shadow: 0 4px 12px rgba(255, 90, 31, 0.30) !important; }
.sheet {
  background: #FFFFFF !important;
  border-radius: 30px 30px 0 0 !important;
  box-shadow: 0 -18px 48px rgba(17, 17, 17, 0.15) !important;
}
.backdrop, .mask {
  background: rgba(17, 17, 17, 0.34) !important;
  backdrop-filter: blur(5px) !important;
  -webkit-backdrop-filter: blur(5px) !important;
}
body .toast, #root .toast, .app .toast, .toast, .toast.gl, .toast.gl.gs {
  background: #111111 !important;
  color: #FFFFFF !important;
  border-radius: 999px !important;
  padding: 11px 18px !important;
  font-size: 13.5px !important;
  font-weight: 700 !important;
  line-height: 1.3 !important;
  box-shadow: 0 14px 36px rgba(17, 17, 17, 0.30), inset 0 0 0 1.5px rgba(255, 90, 31, 0.55) !important;
  z-index: 99999 !important;
}
body .toast *, #root .toast *, .toast *, .toast.gl *, .toast.gl.gs * {
  color: #FFFFFF !important;
}
body .toast button, #root .toast button, .toast button, .toast.gl button, .toast.gl.gs button {
  color: #FF8238 !important;
  font-weight: 800 !important;
}
.kh-island-pill {
  margin: 8px 20px 0;
  width: calc(100% - 40px);
  height: 38px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: #111111 !important;
  color: #FFFFFF !important;
  display: flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 8px 22px rgba(17, 17, 17, 0.16);
  cursor: pointer;
}
.kh-island-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; background: #FF5A1F !important; }
.kh-island-txt { flex: 1; text-align: left; font-size: 12.5px; font-weight: 700; color: #FFFFFF !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kh-island-tag { background: #FF5A1F !important; color: #FFFFFF !important; font-size: 10.5px; font-weight: 800; padding: 2px 9px; border-radius: 999px; }

/* ===== Floating White Pill Bottom Navigation Bar — Compact Centered Dock with Even Tight Spacing ===== */
.nav, nav.nav, .bnav {
  position: fixed !important;
  left: 50% !important;
  right: auto !important;
  transform: translateX(-50%) !important;
  width: min(312px, calc(100vw - 28px)) !important;
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 2px !important;
  height: 58px !important;
  min-height: 58px !important;
  max-height: 58px !important;
  background: rgba(255, 255, 255, 0.98) !important;
  backdrop-filter: blur(22px) !important;
  -webkit-backdrop-filter: blur(22px) !important;
  border-radius: 999px !important;
  padding: 6px 8px !important;
  box-sizing: border-box !important;
  box-shadow: 0 16px 40px rgba(17, 17, 17, 0.13), inset 0 0 0 1px rgba(17, 17, 17, 0.08) !important;
  overflow: visible !important;
}
.kh-nav-glider {
  position: absolute !important;
  top: 7px !important;
  bottom: 7px !important;
  height: 44px !important;
  left: 8px;
  width: 108px;
  border-radius: 999px !important;
  background: var(--kh-ac-grad) !important;
  box-shadow: 0 6px 18px rgba(255, 90, 31, 0.34) !important;
  z-index: 0 !important;
  pointer-events: none !important;
  will-change: left, width, transform;
}
.nav.kh-nav-morph > button, .nav.kh-nav-morph > a,
nav.nav.kh-nav-morph > button, nav.nav.kh-nav-morph > a,
.bnav.kh-nav-morph > button, .bnav.kh-nav-morph > a {
  position: relative !important;
  z-index: 1 !important;
  flex: 0 0 40px !important;
  width: 40px !important;
  min-width: 40px !important;
  max-width: 40px !important;
  height: 44px !important;
  min-height: 44px !important;
  max-height: 44px !important;
  top: auto !important;
  bottom: auto !important;
  display: inline-flex !important;
  flex-direction: row !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 0px !important;
  padding: 0 !important;
  margin: 0 !important;
  border: 0 !important;
  border-radius: 999px !important;
  background: transparent !important;
  box-shadow: none !important;
  color: #111111 !important;
  opacity: 0.60 !important;
  overflow: visible !important;
  will-change: transform;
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
  font-size: 14px !important;
  font-weight: 800 !important;
  letter-spacing: -0.01em !important;
  line-height: 1 !important;
}
.nav.kh-nav-morph > .kh-nav-active,
.nav.kh-nav-morph > .kh-nav-active.on,
.nav.kh-nav-morph > .kh-nav-active.mic,
.nav.kh-nav-morph > .kh-nav-active.ask,
.nav.kh-nav-morph > .kh-nav-active.orb-btn {
  flex: 0 0 auto !important;
  width: auto !important;
  min-width: 104px !important;
  max-width: 146px !important;
  height: 44px !important;
  padding: 0 18px !important;
  gap: 7px !important;
  margin: 0 !important;
  color: #FFFFFF !important;
  opacity: 1 !important;
  background: transparent !important;
  box-shadow: none !important;
  border-radius: 999px !important;
  overflow: visible !important;
}
.nav.kh-nav-morph > .kh-nav-active .kh-nav-lbl {
  display: inline-block !important;
}
.orb {
  background: var(--kh-ac-grad) !important;
  color: #FFFFFF !important;
  box-shadow: 0 12px 28px rgba(255, 90, 31, 0.34), 0 0 0 6px var(--kh-ac-soft) !important;
}

/* ===== Family Stories Compact Strip (Small Instagram-style circles at top of Home) ===== */
.kh-stories-strip {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  overflow-x: auto;
  padding: 10px 20px 2px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.kh-stories-strip::-webkit-scrollbar { display: none; }
.kh-story-item {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 54px;
  background: none;
  border: 0;
  padding: 0;
  cursor: pointer;
}
.kh-story-ring {
  position: relative;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  padding: 2.5px;
  background: rgba(17, 17, 17, 0.14);
  display: flex;
  align-items: center;
  justify-content: center;
}
.kh-story-ring.unseen {
  background: linear-gradient(135deg, #FF5A1F 0%, #FF964F 100%);
}
.kh-story-ring.add {
  background: var(--kh-ac-soft);
  box-shadow: inset 0 0 0 1.5px rgba(255, 90, 31, 0.35);
}
.kh-story-av {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  border: 2px solid #FFFFFF;
  background: #111111;
  color: #FFFFFF;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 800;
  overflow: hidden;
}
.kh-story-av img { width: 100%; height: 100%; object-fit: cover; display: block; }
.kh-story-plus {
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--kh-ac);
  color: #FFFFFF;
  border: 2px solid #FFFFFF;
  display: flex;
  align-items: center;
  justify-content: center;
}
.kh-story-name {
  font-size: 11px;
  font-weight: 700;
  color: var(--kh-ink);
  max-width: 54px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Fullscreen Story Viewer */
.kh-sv-wrap {
  position: fixed;
  inset: 0;
  z-index: 999;
  background: #111111;
  color: #FFFFFF;
  display: flex;
  flex-direction: column;
}
.kh-sv-bars {
  display: flex;
  gap: 5px;
  padding: max(14px, env(safe-area-inset-top, 14px)) 14px 8px;
}
.kh-sv-bar { flex: 1; height: 3px; border-radius: 999px; background: rgba(255, 255, 255, 0.28); overflow: hidden; }
.kh-sv-bar i { display: block; height: 100%; background: #FF5A1F; width: 0; }
.kh-sv-bar.done i, .kh-sv-bar.cur i { width: 100%; }

/* ===== Family Home Photo Hero Card + Floating Search Bar Overlaid at Bottom ===== */
.kh-home-photo-wrap {
  position: relative;
  margin: 12px 20px 26px;
}
.kh-home-photo-card {
  position: relative;
  width: 100%;
  height: 196px;
  border-radius: 26px;
  overflow: hidden;
  background: linear-gradient(135deg, #FFF1E6 0%, #FFE0C7 55%, #FFCFB0 100%);
  box-shadow: var(--kh-shadow-lg), inset 0 0 0 1px rgba(255, 90, 31, 0.14);
}
.kh-home-photo-card img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.kh-home-photo-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(17, 17, 17, 0.08) 0%, rgba(17, 17, 17, 0.02) 45%, rgba(17, 17, 17, 0.52) 100%);
  pointer-events: none;
}
.kh-home-photo-meta {
  position: absolute;
  left: 16px;
  right: 16px;
  top: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.kh-home-photo-tag {
  background: rgba(255, 255, 255, 0.92);
  color: #111111;
  font-size: 11.5px;
  font-weight: 800;
  padding: 5px 11px;
  border-radius: 999px;
}
.kh-home-photo-search {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: -22px;
  z-index: 4;
}

/* ===== Compact 4-Column Custom SVG Grid in Care Tab ===== */
.kh-care-grid4 {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px 8px;
  padding: 0 20px;
}
.kh-care-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 6px;
  padding: 12px 4px 10px;
  border-radius: 20px;
  border: 0;
  background: #FFFFFF;
  box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(17, 17, 17, 0.06);
  cursor: pointer;
  text-align: center;
}
.kh-care-tile:active { transform: scale(0.95); }
.kh-care-tile-ic {
  width: 40px;
  height: 40px;
  border-radius: 14px;
  background: var(--kh-ac-soft);
  color: var(--kh-ac);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.kh-care-tile-lbl {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--kh-ink);
  line-height: 1.18;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.kh-care-tile-dot {
  position: absolute;
  right: 7px;
  top: 7px;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--kh-ac);
  color: #FFFFFF;
  font-size: 10px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* ===== Home Quick Pills, Radar, Action Card & Daily Planner (Orange/White/Black) ===== */
.kh-soft-pills {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 10px 20px 2px;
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
  background: #FFFFFF;
  color: var(--kh-ink);
  box-shadow: 0 4px 12px rgba(17, 17, 17, 0.05), inset 0 0 0 1px rgba(17, 17, 17, 0.08);
}
.kh-soft-pill.ac, .kh-soft-pill.rose, .kh-soft-pill.amber, .kh-soft-pill.lav {
  background: var(--kh-ac-soft);
  color: var(--kh-ac-dark);
  box-shadow: inset 0 0 0 1px rgba(255, 90, 31, 0.16);
}
.kh-soft-pill.mint, .kh-soft-pill.dark {
  background: #111111;
  color: #FFFFFF;
  box-shadow: none;
}

.kh-soft-radar { position: relative; width: 100%; max-width: 360px; height: 256px; margin: 2px auto 0; user-select: none; }
.kh-soft-house-btn { position: absolute; left: 50%; top: 52%; width: 222px; height: 160px; transform: translate(-50%, -50%); background: none; border: 0; padding: 0; cursor: pointer; z-index: 3; }
.kh-ring-lbl { position: absolute; transform: translate(-50%, -50%); background: #FFFFFF; color: var(--kh-ink2); font-size: 10.5px; font-weight: 700; padding: 2px 8px; border-radius: 999px; box-shadow: 0 3px 10px rgba(17, 17, 17, 0.08); z-index: 2; pointer-events: none; }
.kh-soft-sat { position: absolute; transform: translate(-50%, -50%); z-index: 5; background: none; border: 0; padding: 0; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 3px; }
.kh-soft-sat-pill { display: inline-flex; align-items: center; gap: 6px; background: #FFFFFF; color: var(--kh-ink); font-size: 12px; padding: 5px 11px; border-radius: 999px; white-space: nowrap; box-shadow: 0 8px 20px rgba(17, 17, 17, 0.10), inset 0 0 0 1px rgba(17, 17, 17, 0.08); }
.kh-soft-sat-pill i { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; background: var(--kh-ac) !important; }
.kh-soft-sat-pill b { font-weight: 800; color: var(--kh-ink); }
.kh-soft-sat-pill span { font-weight: 600; color: var(--kh-ink2); }
.kh-map-pin { width: 24px; height: 24px; border-radius: 50% 50% 50% 4px; transform: rotate(-45deg); display: inline-flex; align-items: center; justify-content: center; background: var(--kh-ac) !important; box-shadow: 0 6px 14px rgba(255, 90, 31, 0.34); }
.kh-map-pin i { width: 8px; height: 8px; border-radius: 50%; background: #FFFFFF; }

.kh-soft-action-card { margin: 4px 20px 0; padding: 15px 16px; border-radius: 24px; background: #FFFFFF; box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(17, 17, 17, 0.06); }
.kh-soft-av-circle { width: 40px; height: 40px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 15px; font-weight: 800; flex-shrink: 0; background: #111111 !important; color: #FFFFFF !important; }

.kh-find-stage { position: relative; width: 100%; max-width: 356px; height: 244px; margin: 4px auto 0; }
.kh-find-callout { position: absolute; right: 18px; top: 28px; display: inline-flex; align-items: center; gap: 6px; background: #FFFFFF; padding: 6px 12px; border-radius: 999px; font-size: 12.5px; box-shadow: 0 8px 22px rgba(17, 17, 17, 0.11), inset 0 0 0 1px rgba(255, 90, 31, 0.16); z-index: 4; }
.kh-find-callout i { width: 7px; height: 7px; border-radius: 50%; background: var(--kh-ac) !important; }
.kh-find-callout b { font-weight: 800; color: var(--kh-ink); }
.kh-find-callout span { font-weight: 600; color: var(--kh-ink2); }

/* ===== Hero Cards, Confirmation Banners & Progress Bars (Orange / White / Black) ===== */
.kh-hero, .kh-hero-rose, .kh-hero-amber, .kh-hero-green, .kh-hero-teal, .kh-hero-lav {
  margin: 12px 20px 0;
  padding: 16px;
  border-radius: 24px;
  background: linear-gradient(150deg, #FFF5EC 0%, #FFFFFF 64%) !important;
  box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(255, 90, 31, 0.13) !important;
}
.kh-soft-confirm {
  margin: 12px 20px 0;
  padding: 12px 15px;
  border-radius: 20px;
  background: var(--kh-ac-soft);
  color: var(--kh-ac-dark);
  font-size: 13.5px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.kh-soft-warn-card {
  margin: 12px 20px 0;
  padding: 13px 15px;
  border-radius: 22px;
  background: #FFFFFF;
  box-shadow: var(--kh-shadow), inset 0 0 0 1.5px rgba(255, 90, 31, 0.40);
}
.kh-bar { width: 100%; height: 7px; border-radius: 999px; background: var(--kh-ac-soft); overflow: hidden; margin-top: 10px; }
.kh-bar-fill { height: 100%; border-radius: 999px; background: var(--kh-ac-grad) !important; transition: width 0.35s cubic-bezier(.22,1,.36,1); }
.kh-pill-strip { display: flex; gap: 8px; overflow-x: auto; padding: 10px 20px 2px; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
.kh-pill-strip::-webkit-scrollbar { display: none; }
.kh-pill-stat { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 7px; padding: 8px 13px; border-radius: 999px; background: #FFFFFF; box-shadow: 0 4px 12px rgba(17, 17, 17, 0.05), inset 0 0 0 1px rgba(17, 17, 17, 0.08); font-size: 13px; font-weight: 700; color: var(--kh-ink); cursor: pointer; border: 0; }
.kh-bento-rose, .kh-bento-amber, .kh-bento-green, .kh-bento-teal, .kh-bento-lav { background: #FFFFFF !important; }

/* ===== Daily Planner Card on Home ===== */
.kh-planner-card {
  display: block;
  width: calc(100% - 40px);
  margin: 12px 20px 0;
  padding: 14px 16px 13px;
  border: 0;
  border-radius: 24px;
  text-align: left;
  cursor: pointer;
  background: #FFFFFF;
  box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(17, 17, 17, 0.06);
}
.kh-day-rail { display: flex; align-items: center; gap: 8px; margin-top: 11px; }
.kh-day-lbl { font-size: 10.5px; font-weight: 700; color: var(--kh-ink3); flex-shrink: 0; }
.kh-day-track { position: relative; flex: 1; height: 6px; border-radius: 999px; background: var(--kh-ac-soft); }
.kh-day-past { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 999px; background: var(--kh-ac-grad); }
.kh-day-now { position: absolute; top: 50%; width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: 50%; background: var(--kh-ac); border: 2.5px solid #FFFFFF; box-shadow: 0 0 0 3px rgba(255, 90, 31, 0.22); z-index: 3; }
.kh-day-dot { position: absolute; top: 50%; width: 7px; height: 7px; margin: -3.5px 0 0 -3.5px; border-radius: 50%; border: 1.5px solid #FFFFFF; z-index: 2; background: #111111 !important; }
.kh-day-dot.done { background: var(--kh-ac) !important; }
.kh-day-next-row { display: flex; gap: 10px; margin-top: 9px; padding-top: 8px; border-top: 1px solid rgba(17, 17, 17, 0.07); font-size: 12px; color: var(--kh-ink2); overflow: hidden; }
.kh-day-next-row span { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kh-day-next-row b { color: var(--kh-ink); font-weight: 800; }

/* ===== Live Cards & Pinned Reminder Deck ===== */
.kh-live-deck { display: flex; gap: 10px; overflow-x: auto; padding: 6px 20px 6px; scroll-snap-type: x mandatory; scroll-padding-left: 20px; scrollbar-width: none; }
.kh-live-deck::-webkit-scrollbar { display: none; }
.kh-live-card { position: relative; flex: 0 0 88%; max-width: 344px; scroll-snap-align: start; border-radius: 22px; padding: 12px 13px 10px; background: #FFFFFF; box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(17, 17, 17, 0.07); }
.kh-live-card.single { flex: 0 0 100%; max-width: 100%; }
.kh-live-ey { font-size: 10.5px; font-weight: 800; color: var(--kh-ac); letter-spacing: 0.02em; text-transform: uppercase; }
.kh-live-title { font-size: 14.5px; font-weight: 800; color: var(--kh-ink); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kh-live-sub { font-size: 11.5px; color: var(--kh-ink2); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kh-live-track { width: 100%; height: 4px; border-radius: 999px; background: var(--kh-ac-soft); margin-top: 8px; position: relative; }
.kh-live-fill { height: 100%; border-radius: 999px; background: var(--kh-ac-grad); position: relative; }
.kh-live-knob { position: absolute; right: -3px; top: 50%; width: 8px; height: 8px; margin-top: -4px; border-radius: 50%; background: #FFFFFF; border: 2px solid var(--kh-ac); }
.kh-live-btn-pri { height: 30px; padding: 0 12px; border: 0; border-radius: 999px; background: var(--kh-ac-grad); color: #FFFFFF; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }
.kh-live-btn-sec { height: 30px; padding: 0 10px; border: 0; border-radius: 999px; background: var(--kh-ac-soft); color: var(--kh-ac-dark); font-size: 11.5px; font-weight: 700; cursor: pointer; }
.kh-orb-deck { display: flex; gap: 11px; overflow-x: auto; padding: 6px 20px 14px; scroll-snap-type: x mandatory; scroll-padding-left: 20px; -webkit-overflow-scrolling: touch; scrollbar-width: none; }
.kh-orb-deck::-webkit-scrollbar { display: none; }
.kh-sat-wrap { flex: 0 0 82%; max-width: 292px; scroll-snap-align: start; display: flex; flex-direction: column; align-items: center; }
.kh-sat-wrap.single { flex: 0 0 100%; max-width: 100%; }
.kh-sat-card { width: 100%; flex: 1; border-radius: 24px; padding: 14px 15px 13px; display: flex; flex-direction: column; justify-content: space-between; background: #FFFFFF; box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(17, 17, 17, 0.07); }
.kh-sat-snooze { margin-top: -9px; z-index: 3; background: #FFFFFF; color: var(--kh-ink); font-size: 11.5px; font-weight: 700; padding: 5px 13px; border-radius: 999px; border: 0; box-shadow: 0 6px 16px rgba(17, 17, 17, 0.10), inset 0 0 0 1px rgba(17, 17, 17, 0.10); cursor: pointer; }

/* ===== Emergency SOS Banner (High-Contrast Orange & Black) ===== */
@keyframes khSosPulse {
  0%, 100% { box-shadow: 0 10px 26px rgba(255, 90, 31, 0.28), inset 0 0 0 2px #FF5A1F; }
  50% { box-shadow: 0 14px 36px rgba(255, 90, 31, 0.48), inset 0 0 0 2.5px #111111; }
}
.kh-sos-bar { margin: 8px 20px 0; padding: 13px 15px; border-radius: 22px; background: linear-gradient(135deg, #FFF1E6 0%, #FFFFFF 70%); animation: khSosPulse 2.2s ease-in-out infinite; }
.kh-ci-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
.kh-ci-opt { padding: 11px 12px; border-radius: 18px; text-align: left; border: 0; background: #F7F5F3; cursor: pointer; display: flex; flex-direction: column; gap: 2px; }

/* ===== Journey Leg Rail & Link-to-Button Pills (Orange / Black / White) ===== */
.kh-leg-rail { display: flex; align-items: center; gap: 5px; overflow-x: auto; padding: 9px 0 2px; scrollbar-width: none; }
.kh-leg-rail::-webkit-scrollbar { display: none; }
.kh-leg-arr { color: var(--kh-ink3); font-size: 12px; font-weight: 700; flex-shrink: 0; }
.kh-leg-chip { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 4px; padding: 5px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 700; background: #F4F4F5; color: var(--kh-ink); }
.kh-leg-chip.cur { background: var(--kh-ac-grad); color: #FFFFFF; }
.kh-leg-chip.done { background: var(--kh-ac-soft); color: var(--kh-ac-dark); }
.kh-leg-chip.bad { background: #111111; color: #FFFFFF; }
.kh-url-btn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; margin: 6px 6px 2px 0; padding: 7px 13px; border-radius: 999px; border: 0; font: inherit; font-size: 12.5px; font-weight: 700; text-decoration: none !important; cursor: pointer; background: var(--kh-ac-soft); color: var(--kh-ac-dark) !important; }
.kh-url-btn.kh-url-map, .kh-url-btn.kh-url-live { background: var(--kh-ac-grad); color: #FFFFFF !important; }
.kh-url-btn.kh-url-sos { background: #111111; color: #FFFFFF !important; }
.me .kh-url-btn, .bubble.me .kh-url-btn, .kh-c-bub.me .kh-url-btn { background: #FFFFFF !important; color: #111111 !important; }

/* ===== Calendar, Timelines, Notes & Chat (Strict Orange / White / Black) ===== */
.cal7 { gap: 6px !important; }
.calh { color: var(--kh-ink2) !important; font-weight: 700 !important; font-size: 11px !important; }
.cald { border-radius: 14px !important; background: #F6F5F4 !important; color: var(--kh-ink) !important; border: 0 !important; font-weight: 700 !important; }
.cald.tod { box-shadow: inset 0 0 0 2px var(--kh-ac) !important; background: var(--kh-ac-soft) !important; color: var(--kh-ac-dark) !important; }
.cald.ok, .cald.p, .cald.mg, .cald.h { background: var(--kh-ac-soft) !important; color: var(--kh-ac-dark) !important; }
.cald.bad, .cald.a { background: #111111 !important; color: #FFFFFF !important; }

.tl .rail, .rail2::before { background: rgba(255, 90, 31, 0.22) !important; }
.tl .dt, .stop i { background: var(--kh-ac) !important; border-color: #FFFFFF !important; box-shadow: 0 0 0 3px var(--kh-ac-soft) !important; }
.tl .now .ln { background: var(--kh-ac) !important; }
.tl .need { background: #FFFFFF !important; border-radius: 20px !important; padding: 12px 14px !important; box-shadow: var(--kh-shadow) !important; }
.note { border-radius: 18px !important; background: #F7F5F3 !important; border: 0 !important; }

/* Chat */
.kh-chat-shell { display: flex; flex-direction: column; height: var(--kh-vvh, calc(100dvh - 82px - env(safe-area-inset-bottom, 0px))); min-height: 0; position: relative; overflow: hidden; background: transparent !important; }
body.kh-kb-open .nav, body.kh-kb-open nav.nav, body.kh-kb-open .bnav { display: none !important; }
body.kh-kb-open .pg { padding-bottom: 12px !important; }
body.kh-kb-open .kh-chat-shell { height: var(--kh-vvh, 100dvh); }
.inp, textarea.inp, select.inp, .sr input, .kh-c-pill-inp input { font-size: 16px !important; }
.kh-chat-hdr { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 18px 6px; flex-shrink: 0; z-index: 4; }
.kh-av-stack { display: inline-flex; align-items: center; }
.kh-av-stack span { width: 30px; height: 30px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; border: 2px solid #FFFFFF; margin-left: -7px; background: #111111 !important; color: #FFFFFF !important; box-shadow: 0 3px 10px rgba(17, 17, 17, 0.12); }
.kh-av-stack span:nth-child(even) { background: var(--kh-ac) !important; }
.kh-av-stack span:first-child { margin-left: 0; }
.kh-th-on { background: var(--kh-ac-grad) !important; color: #FFFFFF !important; box-shadow: 0 6px 16px rgba(255, 90, 31, 0.28) !important; }
.kh-c-badge { background: var(--kh-ac); color: #FFFFFF; font-size: 10px; font-weight: 800; padding: 1px 6px; border-radius: 999px; }
.kh-pin-bar { display: flex; align-items: center; gap: 8px; margin: 6px 18px 0; padding: 8px 13px; border-radius: 18px; flex-shrink: 0; z-index: 3; }
.kh-chat-feed { flex: 1; overflow-y: auto; padding: 6px 16px 14px; display: flex; flex-direction: column; gap: 8px; -webkit-overflow-scrolling: touch; }
.kh-c-day { text-align: center; margin: 6px 0 2px; }
.kh-c-day span { display: inline-block; padding: 3px 10px; font-size: 12px; font-weight: 700; color: var(--kh-ink2); }
.kh-c-row { display: flex; align-items: flex-end; gap: 8px; max-width: 100%; }
.kh-c-row.me { justify-content: flex-end; }
.kh-c-row.grp { margin-top: -3px; }
.kh-c-row.hit .kh-c-bub { box-shadow: 0 0 0 2px rgba(255, 90, 31, 0.45) !important; }
.kh-c-row.hit-hi .kh-c-bub { box-shadow: 0 0 0 2.5px var(--kh-ac) !important; }
.kh-c-miniav { width: 30px; height: 30px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; flex-shrink: 0; background: #111111 !important; color: #FFFFFF !important; }
.kh-c-avsp { width: 30px; flex-shrink: 0; }
.kh-c-col { display: flex; flex-direction: column; max-width: 82%; min-width: 0; }
.kh-c-row.me .kh-c-col { align-items: flex-end; }
.kh-c-sname { font-size: 12px; font-weight: 700; color: var(--kh-ink2); margin: 0 0 3px 4px; }
.kh-c-bub { padding: 11px 14px 9px; border-radius: 20px; font-size: 14.5px; line-height: 1.38; word-wrap: break-word; overflow-wrap: anywhere; cursor: pointer; position: relative; }
.kh-c-bub.them { background: #FFFFFF; color: var(--kh-ink); border-bottom-left-radius: 6px; box-shadow: 0 6px 20px rgba(17, 17, 17, 0.055), inset 0 0 0 1px rgba(17, 17, 17, 0.07); }
.kh-c-bub.me { background: var(--kh-ac-grad); color: #FFFFFF; border-bottom-right-radius: 6px; box-shadow: 0 8px 22px rgba(255, 90, 31, 0.25); }
.kh-c-bub.stk { background: transparent !important; box-shadow: none !important; padding: 2px 0; }
.kh-c-fwd { font-size: 11px; font-style: italic; opacity: 0.78; margin-bottom: 3px; }
.kh-c-quote { display: block; width: 100%; text-align: left; border: 0; border-left: 3px solid var(--kh-ac); border-radius: 10px; padding: 5px 8px; margin-bottom: 6px; background: var(--kh-ac-soft); cursor: pointer; }
.kh-c-bub.me .kh-c-quote { border-left-color: #FFFFFF; background: rgba(255, 255, 255, 0.18); color: #FFFFFF; }
.kh-c-qwho { font-size: 11px; font-weight: 800; }
.kh-c-qtxt { font-size: 12px; opacity: 0.84; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kh-c-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; padding: 1px 5px; border-radius: 6px; background: rgba(17, 17, 17, 0.07); }
.kh-c-bub.me .kh-c-code { background: rgba(255, 255, 255, 0.22); }
.kh-c-mention { font-weight: 800; padding: 0 4px; border-radius: 6px; background: var(--kh-ac-soft); color: var(--kh-ac-dark); }
.kh-c-bub.me .kh-c-mention { background: rgba(255, 255, 255, 0.22); color: #FFFFFF; }
.kh-c-del { font-style: italic; font-size: 13px; opacity: 0.72; }
.kh-c-out-meta { display: flex; align-items: center; gap: 5px; margin-top: 3px; padding: 0 4px; font-size: 11px; color: var(--kh-ink2); }
.kh-tick { font-size: 11.5px; font-weight: 800; letter-spacing: -1.5px; }
.kh-tick.read { color: var(--kh-ac); }
.kh-rx-bar { display: flex; gap: 4px; flex-wrap: wrap; margin-top: -6px; padding: 0 6px; z-index: 2; }
.kh-rx-bar.me { justify-content: flex-end; }
.kh-rx-pill { border: 0; border-radius: 999px; padding: 2px 7px; font-size: 12px; background: #FFFFFF; color: var(--kh-ink); box-shadow: 0 3px 10px rgba(17, 17, 17, 0.09); cursor: pointer; }
.kh-rx-pill.on { box-shadow: 0 3px 10px rgba(255, 90, 31, 0.22), inset 0 0 0 1.5px var(--kh-ac); }
.kh-rx-pick { display: flex; justify-content: space-between; gap: 6px; margin-top: 12px; padding: 8px 10px; border-radius: 999px; background: #F7F5F3; }
.kh-rx-big { border: 0; background: none; font-size: 25px; cursor: pointer; padding: 2px 4px; }
.kh-c-imgwrap { display: block; border: 0; padding: 0; background: none; cursor: pointer; }
.kh-c-img { width: 100%; max-width: 240px; max-height: 240px; object-fit: cover; border-radius: 14px; display: block; }
.kh-c-vo { border: 0; border-radius: 14px; padding: 8px 12px; font: inherit; font-size: 13.5px; font-weight: 700; background: rgba(255, 255, 255, 0.22); color: inherit; cursor: pointer; }
.kh-c-bub.them .kh-c-vo { background: var(--kh-ac-soft); color: var(--kh-ac-dark); }
.kh-c-voice {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 222px;
  padding: 2px 0;
}
.kh-vplay {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 0;
  background: #FFFFFF;
  color: #FF5A1F;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  box-shadow: 0 4px 12px rgba(17, 17, 17, 0.14);
}
.kh-c-bub.them .kh-vplay {
  background: var(--kh-ac-grad);
  color: #FFFFFF;
  box-shadow: 0 4px 12px rgba(255, 90, 31, 0.28);
}
.kh-vbars {
  display: flex;
  align-items: center;
  gap: 3px;
  height: 26px;
}
.kh-vbars i {
  flex: 1;
  border-radius: 999px;
  min-height: 4px;
  display: block;
}
.kh-vbar-on { background: #FFFFFF; }
.kh-vbar-off { background: rgba(255, 255, 255, 0.40); }
.kh-c-bub.them .kh-vbar-on { background: #FF5A1F; }
.kh-c-bub.them .kh-vbar-off { background: #FFD6B8; }
.kh-vspd {
  border: 0;
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 10.5px;
  font-weight: 800;
  background: #111111;
  color: #FFFFFF;
  cursor: pointer;
}
.kh-c-bub.them .kh-vspd {
  background: #FFF1E6;
  color: #E0440D;
}
.kh-c-file { display: flex; align-items: center; gap: 10px; width: 100%; min-width: 195px; border: 0; border-radius: 14px; padding: 8px 10px; background: rgba(255, 255, 255, 0.18); color: inherit; cursor: pointer; }
.kh-c-bub.them .kh-c-file { background: #F7F5F3; }
.kh-fext { width: 34px; height: 34px; border-radius: 10px; background: var(--kh-ac); color: #FFFFFF; font-size: 10px; font-weight: 900; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.kh-c-poll { min-width: 215px; }
.kh-cpoll-opt { position: relative; display: block; width: 100%; text-align: left; border: 0; border-radius: 12px; padding: 7px 10px; margin-bottom: 5px; font: inherit; font-size: 13px; font-weight: 600; background: rgba(255, 255, 255, 0.18); color: inherit; overflow: hidden; cursor: pointer; }
.kh-c-bub.them .kh-cpoll-opt { background: #F7F5F3; }
.kh-cpoll-opt.on { box-shadow: inset 0 0 0 1.5px currentColor; }
.kh-cpoll-bar { position: absolute; left: 0; top: 0; bottom: 0; background: rgba(255, 255, 255, 0.22); pointer-events: none; }
.kh-c-bub.them .kh-cpoll-bar { background: rgba(255, 90, 31, 0.16); }
.kh-c-card { min-width: 190px; }
.kh-c-sticker { padding: 14px 18px; border-radius: 22px; text-align: center; box-shadow: 0 10px 24px rgba(17, 17, 17, 0.10); }
.kh-chat-assist { margin: 4px 0 4px 38px; padding: 15px 16px; border-radius: 24px; background: #FFFFFF; box-shadow: var(--kh-shadow), inset 0 0 0 1px rgba(17, 17, 17, 0.07); }
.kh-chat-confirm { margin: 4px 0 4px 38px; padding: 10px 14px; border-radius: 16px; background: var(--kh-ac-soft); color: var(--kh-ac-dark); font-size: 13px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
.kh-chat-dock { flex-shrink: 0; padding: 6px 16px 10px; display: flex; flex-direction: column; gap: 6px; z-index: 5; }
.kh-c-mentions { display: flex; gap: 6px; overflow-x: auto; padding: 6px 10px; border-radius: 18px; }
.kh-c-ctx { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 18px; border-left: 3.5px solid var(--kh-ac) !important; }
.kh-c-etray { padding: 10px 12px; border-radius: 22px; }
.kh-em-btn { border: 0; background: none; font-size: 22px; padding: 4px; cursor: pointer; border-radius: 10px; }
.kh-stk-btn { border: 0; border-radius: 16px; padding: 8px 4px; display: flex; flex-direction: column; align-items: center; cursor: pointer; }
.kh-c-comp-row { display: flex; align-items: center; gap: 8px; }
.kh-c-pill-inp { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 5px 6px 5px 14px; border-radius: 999px; background: #FFFFFF; box-shadow: 0 8px 22px rgba(17, 17, 17, 0.06), inset 0 0 0 1px rgba(17, 17, 17, 0.09); }
.kh-c-send { width: 40px; height: 40px; border-radius: 50%; border: 0; background: var(--kh-ac-grad); color: #FFFFFF; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; box-shadow: 0 6px 16px rgba(255, 90, 31, 0.30); }
.kh-rec-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--kh-ac); box-shadow: 0 0 10px rgba(255, 90, 31, 0.7); }
.kh-lb { position: fixed; inset: 0; z-index: 999; background: rgba(17, 17, 17, 0.94); display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 20px; }
.kh-lb-top { position: absolute; top: max(18px, env(safe-area-inset-top, 18px)); left: 18px; right: 18px; display: flex; justify-content: space-between; align-items: center; }

/* ===== Smooth GPU-Only Motion Keyframes ===== */
@keyframes khHouseFloat { 0%, 100% { transform: translate(-50%, -50%) translateY(0px); } 50% { transform: translate(-50%, -50%) translateY(-4px); } }
@keyframes khRadarPulse { 0%, 100% { opacity: 0.65; } 50% { opacity: 1; } }
@keyframes khDotLive { 0% { box-shadow: 0 0 0 0 rgba(255, 90, 31, 0.55); } 70% { box-shadow: 0 0 0 6px transparent; } 100% { box-shadow: 0 0 0 0 transparent; } }
@keyframes khTargetPulse { 0%, 100% { transform: scale(1); opacity: 0.92; } 50% { transform: scale(1.07); opacity: 1; } }
@keyframes khTypingBounce { 0%, 80%, 100% { transform: translateY(0); opacity: 0.45; } 40% { transform: translateY(-3.5px); opacity: 1; } }
@keyframes khBellChime { 0%, 80%, 100% { transform: rotate(0deg); } 84% { transform: rotate(12deg); } 88% { transform: rotate(-10deg); } 92% { transform: rotate(7deg); } }

.kh-house-float { animation: khHouseFloat 5.6s ease-in-out infinite; will-change: transform; }
.kh-radar-ring { animation: khRadarPulse 4.6s ease-in-out infinite; }
.kh-dot-live { animation: khDotLive 2.6s ease-out infinite; }
.kh-target-pulse { animation: khTargetPulse 2.6s ease-in-out infinite; }
.gb.dot svg, .gb[data-dot="1"] svg, .gb:has(.dot) svg { transform-origin: 50% 18%; animation: khBellChime 4.8s ease-in-out infinite; }
.kh-typing-dots { display: inline-flex; align-items: center; gap: 3px; margin-left: 5px; vertical-align: middle; }
.kh-typing-dots i { width: 4.5px; height: 4.5px; border-radius: 50%; background: var(--kh-ac); display: inline-block; animation: khTypingBounce 1.2s ease-in-out infinite; }
.kh-typing-dots i:nth-child(2) { animation-delay: 0.16s; }
.kh-typing-dots i:nth-child(3) { animation-delay: 0.32s; }

.btn, .chip, .gb, .kh-care-tile, .kh-soft-pill, .kh-pill-stat, .kh-url-btn, .kh-ci-opt {
  transition: transform 0.16s cubic-bezier(.22, 1, .36, 1), background 0.16s ease !important;
}
.btn:active, .chip:active, .gb:active, .kh-care-tile:active, .kh-soft-pill:active, .kh-url-btn:active {
  transform: scale(0.955) !important;
}

@media (prefers-reduced-motion: reduce) {
  .kh-house-float, .kh-radar-ring, .kh-dot-live, .kh-target-pulse, .kh-typing-dots i, .gb svg {
    animation: none !important;
    transition: none !important;
  }
}

/* ===== Care Tab High-Contrast Spotlight Bento & Active Tile Pop ===== */
.kh-care-bento {
  display: grid;
  grid-template-columns: 1fr 1.15fr;
  gap: 10px;
  padding: 12px 20px 2px;
}
.kh-care-spot-dark {
  position: relative;
  border: 0;
  border-radius: 24px;
  padding: 14px 14px 13px;
  text-align: left;
  cursor: pointer;
  background: #111111;
  color: #FFFFFF;
  box-shadow: 0 14px 32px rgba(17, 17, 17, 0.16);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 126px;
}
.kh-care-spot-or {
  position: relative;
  border: 0;
  border-radius: 24px;
  padding: 14px 14px 13px;
  text-align: left;
  cursor: pointer;
  background: linear-gradient(135deg, #FF5A1F 0%, #FF8238 100%);
  color: #FFFFFF;
  box-shadow: 0 14px 32px rgba(255, 90, 31, 0.28);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 126px;
}
.kh-care-tile.active {
  box-shadow: var(--kh-shadow), inset 0 0 0 1.5px rgba(255, 90, 31, 0.28);
  background: linear-gradient(180deg, #FFF7F0 0%, #FFFFFF 100%);
}
.kh-care-tile.active .kh-care-tile-ic {
  background: var(--kh-ac-grad);
  color: #FFFFFF;
  box-shadow: 0 6px 14px rgba(255, 90, 31, 0.28);
}

/* ===== Find Screen Custom Illustration Container ===== */
.kh-find-illus {
  width: 100%;
  max-width: 344px;
  height: 214px;
  margin: 8px auto 0;
}

`;

export function mountOrbitalTheme() {
  if (typeof document === 'undefined') return;
  if (!document.getElementById('kh-outfit-font')) {
    const lk = document.createElement('link');
    lk.id = 'kh-outfit-font';
    lk.rel = 'stylesheet';
    lk.href = 'https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&display=swap';
    document.head.appendChild(lk);
  }
  let el = document.getElementById('kh-orbital-theme');
  if (!el) {
    el = document.createElement('style');
    el.id = 'kh-orbital-theme';
    document.head.appendChild(el);
  }
  el.textContent = CSS;

  // Mount dedicated fixed Orange light gradient layer at bottom of body
  const ensureBg = () => {
    if (document.body && !document.getElementById('kh-orange-bg')) {
      const bg = document.createElement('div');
      bg.id = 'kh-orange-bg';
      bg.setAttribute('aria-hidden', 'true');
      document.body.insertBefore(bg, document.body.firstChild);
    }
  };
  if (document.body) ensureBg();
  else document.addEventListener('DOMContentLoaded', ensureBg, { once: true });

  // Force updated Orange Loci icon, title & theme-color in <head> for Add to Home Screen
  const ICON_V = '16';
  const upsertHead = (sel, tag, attrs) => {
    let node = document.head.querySelector(sel);
    if (!node) { node = document.createElement(tag); document.head.appendChild(node); }
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  };
  document.title = 'Loci';
  upsertHead('meta[name="theme-color"]', 'meta', { name: 'theme-color', content: '#FFEBD9' });
  upsertHead('meta[name="apple-mobile-web-app-title"]', 'meta', { name: 'apple-mobile-web-app-title', content: 'Loci' });
  upsertHead('link[rel="apple-touch-icon"]', 'link', { rel: 'apple-touch-icon', sizes: '180x180', href: `/icons/apple-touch-icon.png?v=${ICON_V}` });
  upsertHead('link[rel="icon"]', 'link', { rel: 'icon', type: 'image/svg+xml', href: `/icons/icon.svg?v=${ICON_V}` });
  upsertHead('link[rel="manifest"]', 'link', { rel: 'manifest', href: `/manifest.webmanifest?v=${ICON_V}` });
}

mountOrbitalTheme();
