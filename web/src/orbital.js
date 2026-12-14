// Loci — Complete Daylight Liquid Glass Design System (v3)
// Unified styling across ALL screens (Home, Care, Family, Chat, Memory, Rooms, Staff, Auth, Invite, Plans, Settings).
// Zero-Gravity Orbital Ring styling is exclusive to the Homepage.
const CSS = `
:root {
  --kh-bg: #F6F8FC;
  --kh-ink: #14182B;
  --kh-ink2: #606A84;
  --kh-ink3: #8D96AE;
  --kh-glass: rgba(255, 255, 255, 0.82);
  --kh-glass-hi: rgba(255, 255, 255, 0.94);
  --kh-ring: rgba(126, 142, 186, 0.16);
  --kh-spec: rgba(255, 255, 255, 0.99);
  --kh-shadow: 0 10px 30px rgba(22, 32, 68, 0.055), 0 2px 6px rgba(22, 32, 68, 0.025);
  --kh-shadow-lg: 0 16px 42px rgba(22, 32, 68, 0.085), 0 4px 12px rgba(22, 32, 68, 0.035);
  --kh-ac: #5B6CF6;
  --kh-ac2: #8A6BF6;
  --kh-mint: #10B981;
  --kh-teal: #0F766E;
  --kh-rose: #E11D48;
  --kh-amber: #D97706;
  --kh-sky: #0284C7;
  --ink: #14182B;
  --ink2: #606A84;
  --hair: rgba(126, 142, 186, 0.16);
  --ac: #5B6CF6;
  --ac-i: #4B5CE8;
}

@keyframes khOrbBreathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.028); }
}
@keyframes khOrbSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@media (prefers-reduced-motion: reduce) {
  .kh-orb-breathe, .kh-orb-spin { animation: none !important; }
}

/* ===== Luminous Alabaster Daylight Canvas across EVERY route & variant ===== */
.pg { padding-bottom: calc(108px + env(safe-area-inset-bottom, 0px)) !important; }
html, body, #root, .app, .pg {
  background-color: #F7F9FD;
  color: var(--kh-ink);
  -webkit-font-smoothing: antialiased;
}
body {
  background:
    radial-gradient(64% 38% at 14% 2%, rgba(255, 224, 198, 0.38) 0%, rgba(255, 255, 255, 0) 70%),
    radial-gradient(60% 42% at 88% 6%, rgba(204, 228, 255, 0.46) 0%, rgba(255, 255, 255, 0) 72%),
    radial-gradient(72% 44% at 50% 98%, rgba(226, 218, 255, 0.38) 0%, rgba(255, 255, 255, 0) 72%),
    #F7F9FD !important;
  background-attachment: fixed !important;
}
[data-variant="care"], .v-care, .pg.care {
  background:
    radial-gradient(62% 38% at 86% 4%, rgba(196, 244, 228, 0.38) 0%, rgba(255, 255, 255, 0) 72%),
    radial-gradient(58% 38% at 10% 8%, rgba(255, 232, 206, 0.34) 0%, rgba(255, 255, 255, 0) 70%),
    radial-gradient(70% 42% at 50% 98%, rgba(214, 226, 255, 0.32) 0%, rgba(255, 255, 255, 0) 72%),
    #F7F9FD !important;
}
[data-variant="fam"], .v-fam, .pg.fam {
  background:
    radial-gradient(62% 40% at 16% 4%, rgba(202, 232, 255, 0.42) 0%, rgba(255, 255, 255, 0) 72%),
    radial-gradient(60% 40% at 88% 10%, rgba(236, 220, 255, 0.38) 0%, rgba(255, 255, 255, 0) 72%),
    radial-gradient(70% 42% at 50% 98%, rgba(208, 246, 234, 0.28) 0%, rgba(255, 255, 255, 0) 72%),
    #F7F9FD !important;
}
[data-variant="bed"], .v-bed, .pg.bed {
  background:
    radial-gradient(62% 40% at 84% 6%, rgba(252, 226, 212, 0.38) 0%, rgba(255, 255, 255, 0) 70%),
    radial-gradient(58% 40% at 12% 10%, rgba(220, 226, 255, 0.38) 0%, rgba(255, 255, 255, 0) 70%),
    #F7F9FD !important;
}
[data-variant="chat"], .v-chat, .pg.chat, [data-variant="mem"], .v-mem {
  background:
    radial-gradient(60% 38% at 12% 4%, rgba(224, 218, 255, 0.42) 0%, rgba(255, 255, 255, 0) 70%),
    radial-gradient(60% 40% at 90% 8%, rgba(204, 238, 255, 0.42) 0%, rgba(255, 255, 255, 0) 70%),
    #F7F9FD !important;
}

/* ===== Frosted Daylight Surfaces ===== */
.gl {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.90) 0%, rgba(255, 255, 255, 0.75) 100%) !important;
  backdrop-filter: blur(24px) saturate(165%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(165%) !important;
  border: 0 !important;
  box-shadow: var(--kh-shadow), inset 0 1px 0 var(--kh-spec), inset 0 0 0 1px var(--kh-ring) !important;
}
.gl.gs {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.96) 0%, rgba(255, 255, 255, 0.84) 100%) !important;
  box-shadow: var(--kh-shadow-lg), inset 0 1px 0 var(--kh-spec), inset 0 0 0 1px rgba(126, 142, 186, 0.20) !important;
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
.fcard:active, .thing:active, .btn:active, .chip:active, .gb:active, .kh-pill-stat:active, .pcard:active {
  transform: scale(0.975);
}
.thing, .row-item { border-radius: 20px !important; }
.pcard { border-radius: 24px !important; }
.stat { border-radius: 20px !important; padding: 12px 10px !important; }
.hr { background: rgba(126, 142, 186, 0.14) !important; }
.empty {
  background: linear-gradient(180deg, rgba(255,255,255,.86), rgba(255,255,255,.68));
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 26px !important;
  padding: 26px 20px !important;
  box-shadow: var(--kh-shadow), inset 0 1px 0 #fff, inset 0 0 0 1px var(--kh-ring);
}

/* ===== Crisp Typography & Section Rhythm ===== */
.h1, .h1.s { color: var(--kh-ink); letter-spacing: -0.03em; font-weight: 800; }
.t1, .t2 { color: var(--kh-ink); letter-spacing: -0.018em; }
.cp, .sub, .lbl { color: var(--kh-ink2); }
.lbl { font-size: 11px; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; }
.sec { margin-top: 18px !important; margin-bottom: 8px !important; }
.hm {
  background: rgba(255, 255, 255, 0.88) !important;
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: 0 4px 14px rgba(22, 32, 68, 0.055), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(126, 142, 186, 0.18) !important;
  border-radius: 999px !important;
  padding: 6px 13px !important;
  font-weight: 700;
}

/* ===== Squircle Glass Icon Buttons & Soft Halos ===== */
.gb {
  border-radius: 15px !important;
  background: linear-gradient(180deg, rgba(255,255,255,.97), rgba(246,248,254,.85)) !important;
  box-shadow: 0 6px 18px rgba(22,32,68,.075), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(126,142,186,.18) !important;
  color: var(--kh-ink) !important;
}
.ib {
  border-radius: 14px !important;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.94), 0 4px 12px rgba(22,32,68,.05);
}
.ib.rose  { background: radial-gradient(circle at 28% 24%, #FFF0F3, #FFD4DF) !important; color: #D92652 !important; }
.ib.amber { background: radial-gradient(circle at 28% 24%, #FFF7E4, #FDE2B4) !important; color: #C26B08 !important; }
.ib.green { background: radial-gradient(circle at 28% 24%, #E8FBF2, #C3F2DC) !important; color: #058057 !important; }
.ib.teal  { background: radial-gradient(circle at 28% 24%, #E4FAF7, #BCEEE8) !important; color: #0E746D !important; }
.ib.lav   { background: radial-gradient(circle at 28% 24%, #F2EEFF, #DDD3FF) !important; color: #5845D8 !important; }

/* ===== Floating Search & Voice Capsule ===== */
.sr {
  border-radius: 999px !important;
  padding: 6px 8px 6px 16px !important;
  background: linear-gradient(180deg, rgba(255,255,255,.96), rgba(250,252,255,.88)) !important;
  box-shadow: 0 10px 26px rgba(22, 32, 68, 0.06), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(126, 142, 186, 0.20) !important;
}
.sr .mk {
  background: radial-gradient(circle at 30% 25%, #E6F6FF 0%, #C5B9FF 55%, #FBC9DF 100%) !important;
  color: #3C387A !important;
  box-shadow: 0 4px 14px rgba(120, 114, 240, 0.28), inset 0 1px 1px rgba(255,255,255,.9) !important;
  border-radius: 50% !important;
}

/* ===== Segmented Controls & Filter Pills ===== */
.seg {
  background: rgba(235, 240, 250, 0.84) !important;
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border-radius: 999px !important;
  padding: 4px !important;
  box-shadow: inset 0 1px 3px rgba(22,32,68,.055), inset 0 0 0 1px rgba(255,255,255,.82) !important;
}
.seg button, .seg .on { border-radius: 999px !important; font-weight: 700 !important; }
.seg .on {
  background: linear-gradient(180deg, #FFFFFF, #F8FAFF) !important;
  color: var(--kh-ink) !important;
  box-shadow: 0 4px 12px rgba(22,32,68,.085), inset 0 1px 0 #fff !important;
}
.chip {
  border-radius: 999px !important;
  background: rgba(255, 255, 255, 0.86) !important;
  box-shadow: 0 3px 10px rgba(22,32,68,.04), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(126,142,186,.18) !important;
  border: 0 !important;
  font-weight: 600;
}
.chip.on {
  background: linear-gradient(135deg, #5A6EF8, #8769F6) !important;
  color: #fff !important;
  box-shadow: 0 6px 16px rgba(95, 114, 248, 0.28), inset 0 1px 0 rgba(255,255,255,.35) !important;
}

/* ===== Tactile Buttons ===== */
.btn { border-radius: 999px !important; font-weight: 700 !important; transition: transform 0.16s ease, box-shadow 0.2s ease, opacity 0.2s ease; }
.btn.ac, .btn:not(.g):not(.warn):not(.mg) {
  background: linear-gradient(135deg, #5A6EF8 0%, #8668F6 100%) !important;
  color: #fff !important;
  box-shadow: 0 7px 18px rgba(96, 108, 246, 0.26), inset 0 1px 0 rgba(255,255,255,.35) !important;
  border: 0 !important;
}
.btn.g {
  background: linear-gradient(180deg, rgba(255,255,255,.97), rgba(247,249,254,.86)) !important;
  color: var(--kh-ink) !important;
  box-shadow: 0 4px 12px rgba(22,32,68,.05), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(126,142,186,.20) !important;
  border: 0 !important;
}
.btn.warn {
  background: linear-gradient(180deg, #FFF1F3, #FFE1E7) !important;
  color: #C81E47 !important;
  box-shadow: inset 0 0 0 1px rgba(244,63,94,.24) !important;
  border: 0 !important;
}

/* ===== Pills, Inputs, Toggles, Checkboxes & Bottom Sheets ===== */
.pill { border-radius: 999px !important; background: rgba(240, 244, 252, 0.92) !important; box-shadow: inset 0 0 0 1px rgba(126,142,186,.16); font-weight: 700; }
.pill.ok { background: rgba(16, 185, 129, 0.13) !important; color: #047857 !important; box-shadow: inset 0 0 0 1px rgba(16,185,129,.25) !important; }
.pill.bad { background: rgba(244, 63, 94, 0.12) !important; color: #BE123C !important; box-shadow: inset 0 0 0 1px rgba(244,63,94,.24) !important; }
.pill.mg { background: rgba(245, 158, 11, 0.14) !important; color: #B45309 !important; box-shadow: inset 0 0 0 1px rgba(245,158,11,.26) !important; }
.pill.ac { background: rgba(91, 108, 246, 0.12) !important; color: #4338CA !important; box-shadow: inset 0 0 0 1px rgba(91,108,246,.22) !important; }

.inp, textarea.inp, select.inp {
  border-radius: 16px !important;
  background: rgba(245, 248, 253, 0.95) !important;
  border: 1px solid rgba(126, 142, 186, 0.22) !important;
  box-shadow: inset 0 1px 2px rgba(22,32,68,.04) !important;
  color: var(--kh-ink) !important;
}
.inp:focus {
  border-color: rgba(91, 108, 246, 0.55) !important;
  box-shadow: 0 0 0 4px rgba(91, 108, 246, 0.12) !important;
}
.tgl {
  background: linear-gradient(135deg, #34D399, #059669) !important;
  box-shadow: inset 0 1px 2px rgba(0,0,0,.08) !important;
}
.tgl.off {
  background: rgba(160, 174, 206, 0.38) !important;
}
.tick {
  border-radius: 50% !important;
  box-shadow: inset 0 0 0 1.6px rgba(126,142,186,.34);
}
.tick.on {
  background: linear-gradient(135deg, #34D399, #059669) !important;
  box-shadow: 0 4px 12px rgba(16,185,129,.30), inset 0 1px 0 rgba(255,255,255,.4) !important;
  border-color: transparent !important;
}
.sheet {
  background: linear-gradient(180deg, rgba(255,255,255,.98), rgba(247,249,254,.96)) !important;
  backdrop-filter: blur(28px) saturate(175%) !important;
  -webkit-backdrop-filter: blur(28px) saturate(175%) !important;
  border-radius: 32px 32px 0 0 !important;
  box-shadow: 0 -16px 48px rgba(20, 26, 52, 0.14), inset 0 1px 0 #fff !important;
}
.backdrop, .mask {
  background: rgba(18, 24, 48, 0.28) !important;
  backdrop-filter: blur(6px) !important;
  -webkit-backdrop-filter: blur(6px) !important;
}

/* ===== Chat, Memory, Staff, Calendar & Timeline Polish ===== */
.bubble, .msg .b, .chat-b {
  border-radius: 22px !important;
  box-shadow: 0 4px 14px rgba(22,32,68,.055);
}
.me .bubble, .bubble.me {
  background: linear-gradient(135deg, #5A6EF8, #8668F6) !important;
  color: #fff !important;
  box-shadow: 0 6px 18px rgba(95,114,248,.24) !important;
}
.composer, .chat-bar, .cinput {
  background: rgba(255, 255, 255, 0.90) !important;
  backdrop-filter: blur(24px) saturate(170%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(170%) !important;
  border-radius: 999px !important;
  box-shadow: 0 10px 28px rgba(22,32,68,.08), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(126,142,186,.20) !important;
}
.cald { border-radius: 13px !important; }
.cald.tod { box-shadow: inset 0 0 0 2px var(--kh-ac) !important; }
.note {
  border-radius: 16px !important;
  background: rgba(244, 246, 254, 0.85) !important;
  border: 1px solid rgba(126,142,186,.16) !important;
}

/* ===== Floating Daylight Bottom Dock + Iridescent Pearl Voice Ask Orb ===== */
.nav, nav.nav, .bnav {
  background: linear-gradient(180deg, rgba(255,255,255,.93), rgba(246,249,255,.87)) !important;
  backdrop-filter: blur(26px) saturate(180%) !important;
  -webkit-backdrop-filter: blur(26px) saturate(180%) !important;
  border-radius: 999px !important;
  box-shadow: 0 14px 36px rgba(22, 32, 68, 0.11), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(130, 145, 190, 0.20) !important;
}
.nav .mic, .nav .ask, .nav .orb-btn, .bnav .mic, .orb {
  background:
    radial-gradient(circle at 30% 24%, #FFFFFF 0%, #DCF4FF 28%, #C9BCFF 64%, #FBC9E0 100%) !important;
  color: #3D3878 !important;
  box-shadow:
    0 10px 26px rgba(124, 118, 242, 0.32),
    0 0 0 5px rgba(255, 255, 255, 0.80),
    inset 0 2px 4px rgba(255, 255, 255, 0.96) !important;
}

/* ===== Non-Orbital Sub-Page Hero Cards, Strips & Bento Tiles ===== */
.kh-hero {
  margin: 12px 22px 0;
  padding: 15px 16px;
  border-radius: 26px;
  backdrop-filter: blur(24px) saturate(165%);
  -webkit-backdrop-filter: blur(24px) saturate(165%);
}
.kh-hero-rose  { background: radial-gradient(120% 95% at 0% 0%, rgba(244,63,94,.16) 0%, rgba(255,255,255,0) 60%), linear-gradient(180deg, rgba(255,255,255,.94), rgba(255,255,255,.78)) !important; box-shadow: 0 12px 28px rgba(225,29,72,.08), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(244,63,94,.20) !important; }
.kh-hero-amber { background: radial-gradient(120% 95% at 0% 0%, rgba(245,158,11,.18) 0%, rgba(255,255,255,0) 60%), linear-gradient(180deg, rgba(255,255,255,.94), rgba(255,255,255,.78)) !important; box-shadow: 0 12px 28px rgba(217,119,6,.08), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(245,158,11,.22) !important; }
.kh-hero-green { background: radial-gradient(120% 95% at 0% 0%, rgba(16,185,129,.16) 0%, rgba(255,255,255,0) 60%), linear-gradient(180deg, rgba(255,255,255,.94), rgba(255,255,255,.78)) !important; box-shadow: 0 12px 28px rgba(5,150,105,.08), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(16,185,129,.22) !important; }
.kh-hero-teal  { background: radial-gradient(120% 95% at 0% 0%, rgba(20,184,166,.16) 0%, rgba(255,255,255,0) 60%), linear-gradient(180deg, rgba(255,255,255,.94), rgba(255,255,255,.78)) !important; box-shadow: 0 12px 28px rgba(15,118,110,.08), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(20,184,166,.22) !important; }
.kh-hero-lav   { background: radial-gradient(120% 95% at 0% 0%, rgba(106,85,232,.16) 0%, rgba(255,255,255,0) 60%), linear-gradient(180deg, rgba(255,255,255,.94), rgba(255,255,255,.78)) !important; box-shadow: 0 12px 28px rgba(106,85,232,.08), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(106,85,232,.20) !important; }

.kh-bar { width: 100%; height: 7px; border-radius: 999px; background: rgba(126, 142, 186, 0.16); overflow: hidden; margin-top: 10px; }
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
  background: linear-gradient(180deg, rgba(255,255,255,.95), rgba(248,250,255,.84));
  box-shadow: 0 5px 16px rgba(22,32,68,.05), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(126,142,186,.18);
  font-size: 13px;
  font-weight: 700;
  color: var(--kh-ink);
  cursor: pointer;
  border: 0;
}

.kh-bento-rose  { background: radial-gradient(90% 80% at 0% 0%, rgba(244,63,94,.13) 0%, rgba(255,255,255,0) 65%), linear-gradient(180deg, rgba(255,255,255,.92), rgba(255,255,255,.76)) !important; }
.kh-bento-amber { background: radial-gradient(90% 80% at 0% 0%, rgba(245,158,11,.14) 0%, rgba(255,255,255,0) 65%), linear-gradient(180deg, rgba(255,255,255,.92), rgba(255,255,255,.76)) !important; }
.kh-bento-green { background: radial-gradient(90% 80% at 0% 0%, rgba(16,185,129,.13) 0%, rgba(255,255,255,0) 65%), linear-gradient(180deg, rgba(255,255,255,.92), rgba(255,255,255,.76)) !important; }
.kh-bento-teal  { background: radial-gradient(90% 80% at 0% 0%, rgba(20,184,166,.13) 0%, rgba(255,255,255,0) 65%), linear-gradient(180deg, rgba(255,255,255,.92), rgba(255,255,255,.76)) !important; }
.kh-bento-lav   { background: radial-gradient(90% 80% at 0% 0%, rgba(106,85,232,.13) 0%, rgba(255,255,255,0) 65%), linear-gradient(180deg, rgba(255,255,255,.92), rgba(255,255,255,.76)) !important; }

/* ===== HOMEPAGE-ONLY Zero-Gravity Orbital Ring ===== */
.kh-orb-stage { position: relative; width: 100%; max-width: 356px; height: 266px; margin: 2px auto 0; user-select: none; }
.kh-orb-core {
  position: absolute; left: 50%; top: 50%; width: 122px; height: 122px; margin: -61px 0 0 -61px; border-radius: 50%;
  background: radial-gradient(circle at 30% 22%, rgba(255,255,255,.99) 0%, rgba(255,232,206,.88) 36%, rgba(235,214,255,.88) 72%, rgba(206,232,255,.92) 100%);
  box-shadow: 0 16px 38px rgba(138,114,235,.22), 0 0 32px rgba(255,204,164,.42), inset 0 2px 6px rgba(255,255,255,.99), inset 0 -8px 16px rgba(162,146,238,.24), 0 0 0 1.5px rgba(255,255,255,.95);
  display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 10px; z-index: 4;
  animation: khOrbBreathe 6.5s ease-in-out infinite; cursor: pointer;
}
.kh-orb-core:active { transform: scale(0.96); }
.kh-orb-sat { position: absolute; transform: translate(-50%,-50%); z-index: 5; display: flex; flex-direction: column; align-items: center; gap: 3px; cursor: pointer; background: none; border: 0; padding: 0; }
.kh-orb-av {
  position: relative; width: 44px; height: 44px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 800;
  border: 2.5px solid rgba(255,255,255,.97); box-shadow: 0 8px 20px rgba(22,32,68,.14), 0 0 0 1px rgba(126,142,186,.20);
}
.kh-orb-dot { position: absolute; right: -1px; top: -1px; width: 11px; height: 11px; border-radius: 50%; border: 2px solid #fff; }
.kh-orb-tag {
  background: rgba(255,255,255,.94); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
  color: var(--kh-ink); font-size: 10.5px; font-weight: 700; line-height: 1.15; padding: 3px 9px; border-radius: 999px;
  white-space: nowrap; max-width: 122px; overflow: hidden; text-overflow: ellipsis;
  box-shadow: 0 4px 12px rgba(22,32,68,.08), inset 0 0 0 1px rgba(126,142,186,.18);
}
.kh-orb-deck { display: flex; gap: 11px; overflow-x: auto; padding: 4px 22px 12px; scroll-snap-type: x mandatory; scroll-padding-left: 22px; -webkit-overflow-scrolling: touch; scrollbar-width: none; }
.kh-orb-deck::-webkit-scrollbar { display: none; }
.kh-sat-wrap { flex: 0 0 74%; max-width: 266px; scroll-snap-align: start; display: flex; flex-direction: column; align-items: center; }
.kh-sat-wrap.single { flex: 0 0 100%; max-width: 100%; }
.kh-sat-card {
  width: 100%; flex: 1; border-radius: 24px; padding: 13px 14px 12px;
  display: flex; flex-direction: column; justify-content: space-between;
  backdrop-filter: blur(22px) saturate(165%); -webkit-backdrop-filter: blur(22px) saturate(165%);
  transition: transform 0.18s cubic-bezier(.22,1,.36,1);
}
.kh-sat-card:active { transform: scale(0.985); }
.kh-sat-snooze {
  margin-top: -8px; z-index: 2; background: rgba(255,255,255,.95); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
  color: var(--kh-ink2); font-size: 11.5px; font-weight: 700; padding: 4px 12px; border-radius: 999px; border: 0;
  box-shadow: 0 4px 12px rgba(22,32,68,.08), inset 0 0 0 1px rgba(126,142,186,.18); cursor: pointer;
}
.kh-orb-arc-wrap { margin: 2px 22px 0; padding: 2px 0 4px; text-align: center; }

/* ===== Compact Daylight Liquid Glass Live Activity Strips & Frosted Live Pill ===== */
.kh-live-deck {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding: 6px 22px 6px;
  scroll-snap-type: x mandatory;
  scroll-padding-left: 22px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.kh-live-deck::-webkit-scrollbar { display: none; }
.kh-live-card {
  position: relative;
  flex: 0 0 88%;
  max-width: 344px;
  scroll-snap-align: start;
  border-radius: 20px;
  padding: 10px 12px 9px;
  color: var(--kh-ink, #14182B);
  background:
    radial-gradient(95% 110% at 0% 0%, var(--la-aura, rgba(91,108,246,.16)) 0%, rgba(255,255,255,0) 62%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.94) 0%, rgba(255, 255, 255, 0.80) 100%);
  backdrop-filter: blur(22px) saturate(165%);
  -webkit-backdrop-filter: blur(22px) saturate(165%);
  box-shadow: 0 8px 22px rgba(22, 32, 68, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.98), inset 0 0 0 1px var(--la-ring, rgba(126,142,186,.22));
}
.kh-live-card.single {
  flex: 0 0 100%;
  max-width: 100%;
}
.kh-live-ey {
  font-size: 10.5px;
  font-weight: 800;
  color: var(--la-txt, #4338CA);
  letter-spacing: 0.02em;
  text-transform: uppercase;
  line-height: 1.15;
}
.kh-live-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--kh-ink, #14182B);
  line-height: 1.22;
  margin-top: 1px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.kh-live-sub {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--kh-ink2, #606A84);
  margin-top: 1px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.kh-live-track {
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background: rgba(126, 142, 186, 0.16);
  margin-top: 8px;
  overflow: visible;
  position: relative;
}
.kh-live-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--la-ac, #5B6CF6), var(--la-ac2, #8A6BF6));
  position: relative;
  transition: width 0.35s ease;
}
.kh-live-knob {
  position: absolute;
  right: -3px;
  top: 50%;
  width: 8px;
  height: 8px;
  margin-top: -4px;
  border-radius: 50%;
  background: #FFFFFF;
  border: 2px solid var(--la-ac, #5B6CF6);
  box-shadow: 0 0 6px var(--la-ac, #5B6CF6);
}
.kh-live-btn-pri {
  height: 30px;
  padding: 0 11px;
  border: 0;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--la-ac, #5B6CF6), var(--la-ac2, #8A6BF6));
  color: #FFFFFF;
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  cursor: pointer;
  box-shadow: 0 4px 10px rgba(22, 32, 68, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.32);
}
.kh-live-btn-sec {
  height: 30px;
  padding: 0 9px;
  border: 0;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.84);
  color: var(--kh-ink2, #606A84);
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: inset 0 0 0 1px rgba(126, 142, 186, 0.20);
}
.kh-island-pill {
  margin: 8px 22px 0;
  width: calc(100% - 44px);
  height: 35px;
  padding: 0 12px;
  border: 0;
  border-radius: 999px;
  background:
    radial-gradient(60% 120% at 0% 50%, var(--la-aura, rgba(91,108,246,.14)) 0%, rgba(255,255,255,0) 70%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.94), rgba(248, 250, 255, 0.84));
  color: var(--kh-ink, #14182B);
  display: flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 6px 18px rgba(22, 32, 68, 0.06), inset 0 1px 0 #FFFFFF, inset 0 0 0 1px var(--la-ring, rgba(126,142,186,.22));
  cursor: pointer;
}
.kh-island-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 7px currentColor;
}
.kh-island-txt {
  flex: 1;
  text-align: left;
  font-size: 12.5px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.kh-island-tag {
  background: var(--la-aura, rgba(91,108,246,.14));
  color: var(--la-txt, #4338CA);
  font-size: 10.5px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
}

/* ===== Live Emergency SOS Pulsing Banner & Interactive Check-In Sheet ===== */
@keyframes khSosPulse {
  0%, 100% { box-shadow: 0 10px 26px rgba(225, 29, 72, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.9), inset 0 0 0 1.5px rgba(225, 29, 72, 0.45); }
  50% { box-shadow: 0 12px 32px rgba(225, 29, 72, 0.40), inset 0 1px 0 rgba(255, 255, 255, 0.95), inset 0 0 0 2px rgba(225, 29, 72, 0.78); }
}
.kh-sos-bar {
  margin: 8px 22px 0;
  padding: 12px 14px;
  border-radius: 22px;
  background: radial-gradient(110% 100% at 0% 0%, rgba(244, 63, 94, 0.24) 0%, rgba(255, 241, 244, 0.96) 65%);
  animation: khSosPulse 2.2s ease-in-out infinite;
}
.kh-ci-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 10px;
}
.kh-ci-opt {
  padding: 11px 12px;
  border-radius: 18px;
  text-align: left;
  border: 0;
  background: linear-gradient(180deg, rgba(255,255,255,.96), rgba(247,249,254,.86));
  box-shadow: 0 5px 14px rgba(22,32,68,.055), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(126,142,186,.20);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.kh-ci-opt:active { transform: scale(0.975); }


/* ===== Family Journey Leg Rail ===== */
.kh-leg-rail {
  display: flex;
  align-items: center;
  gap: 5px;
  overflow-x: auto;
  padding: 9px 0 2px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.kh-leg-rail::-webkit-scrollbar { display: none; }
.kh-leg-arr { color: var(--kh-ink3, #8D96AE); font-size: 12px; font-weight: 700; flex-shrink: 0; }
.kh-leg-chip {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.88);
  color: var(--kh-ink, #14182B);
  box-shadow: 0 3px 10px rgba(22, 32, 68, 0.05), inset 0 0 0 1px rgba(126, 142, 186, 0.22);
}
.kh-leg-chip.cur {
  background: linear-gradient(135deg, #5A6EF8, #8668F6);
  color: #FFFFFF;
  box-shadow: 0 6px 14px rgba(91, 108, 246, 0.28);
}
.kh-leg-chip.done {
  background: rgba(16, 185, 129, 0.14);
  color: #047857;
  box-shadow: inset 0 0 0 1px rgba(16, 185, 129, 0.28);
}
.kh-leg-chip.bad {
  background: rgba(244, 63, 94, 0.14);
  color: #BE123C;
  box-shadow: inset 0 0 0 1px rgba(244, 63, 94, 0.30);
}


/* ===== Universal Link-to-Button Pills (Chat, SOS, Live Link, Maps) ===== */
.kh-url-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  margin: 6px 6px 2px 0;
  padding: 7px 13px;
  border-radius: 999px;
  border: 0;
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.15;
  text-decoration: none !important;
  cursor: pointer;
  vertical-align: middle;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(244, 247, 255, 0.92));
  color: #14182B !important;
  box-shadow: 0 4px 12px rgba(22, 32, 68, 0.10), inset 0 1px 0 #FFFFFF, inset 0 0 0 1px rgba(91, 108, 246, 0.24);
  transition: transform 0.15s ease;
}
.kh-url-btn:active { transform: scale(0.96); }
.kh-url-btn.kh-url-map {
  background: linear-gradient(135deg, #0F766E, #14B8A6);
  color: #FFFFFF !important;
  box-shadow: 0 5px 14px rgba(15, 118, 110, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.30);
}
.kh-url-btn.kh-url-live {
  background: linear-gradient(135deg, #5A6EF8, #8668F6);
  color: #FFFFFF !important;
  box-shadow: 0 5px 14px rgba(91, 108, 246, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.30);
}
.kh-url-btn.kh-url-sos {
  background: linear-gradient(135deg, #F43F5E, #BE123C);
  color: #FFFFFF !important;
  box-shadow: 0 5px 14px rgba(225, 29, 72, 0.30), inset 0 1px 0 rgba(255, 255, 255, 0.28);
}
.me .kh-url-btn, .bubble.me .kh-url-btn {
  background: rgba(255, 255, 255, 0.95) !important;
  color: #14182B !important;
  box-shadow: 0 4px 12px rgba(15, 23, 60, 0.18), inset 0 1px 0 #FFFFFF !important;
}
.me .kh-url-btn.kh-url-sos, .bubble.me .kh-url-btn.kh-url-sos {
  background: #FFF1F3 !important;
  color: #BE123C !important;
}


/* ===== WhatsApp-Grade Daylight Liquid Glass Chat Interface ===== */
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
  margin: 10px 16px 0;
  padding: 9px 12px;
  border-radius: 22px;
  flex-shrink: 0;
  z-index: 4;
}
.kh-chat-av {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 800;
  flex-shrink: 0;
  box-shadow: 0 4px 12px rgba(22, 32, 68, 0.09), inset 0 0 0 1.5px #FFFFFF;
}
.kh-th-on {
  background: linear-gradient(135deg, #5A6EF8, #8668F6) !important;
  color: #FFFFFF !important;
  box-shadow: 0 6px 16px rgba(91, 108, 246, 0.28) !important;
}
.kh-c-badge {
  background: #E11D48;
  color: #FFFFFF;
  font-size: 10px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
}
.kh-pin-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 6px 16px 0;
  padding: 7px 12px;
  border-radius: 16px;
  flex-shrink: 0;
  z-index: 3;
}
.kh-chat-feed {
  flex: 1;
  overflow-y: auto;
  padding: 8px 14px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  -webkit-overflow-scrolling: touch;
}
.kh-c-day {
  text-align: center;
  margin: 8px 0 4px;
}
.kh-c-day span {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  color: var(--kh-ink2, #606A84);
  background: rgba(255, 255, 255, 0.86);
  box-shadow: 0 2px 8px rgba(22, 32, 68, 0.05), inset 0 0 0 1px rgba(126, 142, 186, 0.16);
}
.kh-c-row {
  display: flex;
  align-items: flex-end;
  gap: 7px;
  max-width: 100%;
  transition: transform 0.15s ease;
}
.kh-c-row.me { justify-content: flex-end; }
.kh-c-row.grp { margin-top: -3px; }
.kh-c-row.hit .kh-c-bub { box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.55) !important; }
.kh-c-row.hit-hi .kh-c-bub { box-shadow: 0 0 0 2.5px #5B6CF6, 0 8px 24px rgba(91, 108, 246, 0.28) !important; }
.kh-c-miniav {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11.5px;
  font-weight: 800;
  flex-shrink: 0;
  box-shadow: 0 3px 10px rgba(22, 32, 68, 0.08), inset 0 0 0 1.5px #FFFFFF;
}
.kh-c-avsp { width: 28px; flex-shrink: 0; }
.kh-c-col {
  display: flex;
  flex-direction: column;
  max-width: 82%;
  min-width: 0;
}
.kh-c-row.me .kh-c-col { align-items: flex-end; }
.kh-c-bub {
  padding: 9px 12px 7px;
  border-radius: 20px;
  font-size: 14.5px;
  line-height: 1.38;
  word-wrap: break-word;
  overflow-wrap: anywhere;
  cursor: pointer;
  position: relative;
}
.kh-c-bub.them {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.96), rgba(255, 255, 255, 0.86));
  color: var(--kh-ink, #14182B);
  border-bottom-left-radius: 6px;
  box-shadow: 0 6px 18px rgba(22, 32, 68, 0.055), inset 0 1px 0 #FFFFFF, inset 0 0 0 1px rgba(126, 142, 186, 0.16);
}
.kh-c-bub.me {
  background: linear-gradient(135deg, #5A6EF8 0%, #8366F5 100%);
  color: #FFFFFF;
  border-bottom-right-radius: 6px;
  box-shadow: 0 8px 22px rgba(91, 108, 246, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.28);
}
.kh-c-bub.stk {
  background: transparent !important;
  box-shadow: none !important;
  padding: 2px 0;
}
.kh-c-sname {
  font-size: 11.5px;
  font-weight: 800;
  margin-bottom: 2px;
}
.kh-c-fwd {
  font-size: 11px;
  font-style: italic;
  opacity: 0.78;
  margin-bottom: 3px;
}
.kh-c-quote {
  display: block;
  width: 100%;
  text-align: left;
  border: 0;
  border-left: 3px solid #5B6CF6;
  border-radius: 10px;
  padding: 5px 8px;
  margin-bottom: 6px;
  background: rgba(91, 108, 246, 0.09);
  cursor: pointer;
}
.kh-c-bub.me .kh-c-quote {
  border-left-color: #FFFFFF;
  background: rgba(255, 255, 255, 0.18);
  color: #FFFFFF;
}
.kh-c-qwho { font-size: 11px; font-weight: 800; }
.kh-c-qtxt { font-size: 12px; opacity: 0.84; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kh-c-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12.5px;
  padding: 1px 5px;
  border-radius: 6px;
  background: rgba(20, 24, 43, 0.08);
}
.kh-c-bub.me .kh-c-code { background: rgba(255, 255, 255, 0.22); }
.kh-c-mention {
  font-weight: 800;
  padding: 0 4px;
  border-radius: 6px;
  background: rgba(91, 108, 246, 0.14);
  color: #4338CA;
}
.kh-c-bub.me .kh-c-mention { background: rgba(255, 255, 255, 0.22); color: #FFFFFF; }
.kh-c-del { font-style: italic; font-size: 13px; opacity: 0.72; }
.kh-c-meta {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  margin-top: 4px;
  font-size: 10.5px;
  opacity: 0.72;
}
.kh-c-bub.stk .kh-c-meta { color: var(--kh-ink2, #606A84); opacity: 0.85; }
.kh-tick { font-size: 11.5px; font-weight: 800; letter-spacing: -1.5px; }
.kh-tick.read { color: #7DD3FC; opacity: 1 !important; }
.kh-c-bub.them .kh-tick.read { color: #3B82F6; }
.kh-rx-bar {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  margin-top: -7px;
  padding: 0 6px;
  z-index: 2;
}
.kh-rx-bar.me { justify-content: flex-end; }
.kh-rx-pill {
  border: 0;
  border-radius: 999px;
  padding: 2px 7px;
  font-size: 12px;
  background: rgba(255, 255, 255, 0.96);
  color: var(--kh-ink, #14182B);
  box-shadow: 0 3px 10px rgba(22, 32, 68, 0.10), inset 0 0 0 1px rgba(126, 142, 186, 0.22);
  cursor: pointer;
}
.kh-rx-pill.on { box-shadow: 0 3px 10px rgba(91, 108, 246, 0.22), inset 0 0 0 1.5px #5B6CF6; }
.kh-rx-pick {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  margin-top: 12px;
  padding: 8px 10px;
  border-radius: 999px;
  background: rgba(242, 245, 253, 0.95);
}
.kh-rx-big {
  border: 0;
  background: none;
  font-size: 25px;
  cursor: pointer;
  padding: 2px 4px;
  transition: transform 0.14s ease;
}
.kh-rx-big:active { transform: scale(1.28); }
.kh-c-imgwrap { display: block; border: 0; padding: 0; background: none; cursor: pointer; }
.kh-c-img { width: 100%; max-width: 240px; max-height: 240px; object-fit: cover; border-radius: 14px; display: block; }
.kh-c-vo {
  border: 0;
  border-radius: 14px;
  padding: 8px 12px;
  font: inherit;
  font-size: 13.5px;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.22);
  color: inherit;
  cursor: pointer;
}
.kh-c-bub.them .kh-c-vo { background: rgba(91, 108, 246, 0.10); color: #4338CA; }
.kh-c-vo.opened { opacity: 0.65; cursor: default; }
.kh-c-voice { display: flex; align-items: center; gap: 10px; min-width: 205px; }
.kh-vplay {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 0;
  background: rgba(255, 255, 255, 0.26);
  color: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  flex-shrink: 0;
}
.kh-c-bub.them .kh-vplay { background: #5B6CF6; color: #FFFFFF; }
.kh-vbars { display: flex; align-items: center; gap: 2.5px; height: 24px; }
.kh-vbars i { flex: 1; border-radius: 999px; min-height: 4px; display: block; }
.kh-vspd {
  border: 0;
  border-radius: 999px;
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 800;
  background: rgba(255, 255, 255, 0.24);
  color: inherit;
  cursor: pointer;
}
.kh-c-bub.them .kh-vspd { background: rgba(91, 108, 246, 0.12); color: #4338CA; }
.kh-c-file {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-width: 195px;
  border: 0;
  border-radius: 14px;
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.18);
  color: inherit;
  cursor: pointer;
}
.kh-c-bub.them .kh-c-file { background: rgba(244, 246, 254, 0.96); }
.kh-fext {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: #5B6CF6;
  color: #FFFFFF;
  font-size: 10px;
  font-weight: 900;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.kh-c-poll { min-width: 215px; }
.kh-cpoll-opt {
  position: relative;
  display: block;
  width: 100%;
  text-align: left;
  border: 0;
  border-radius: 12px;
  padding: 7px 10px;
  margin-bottom: 5px;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.18);
  color: inherit;
  overflow: hidden;
  cursor: pointer;
}
.kh-c-bub.them .kh-cpoll-opt { background: rgba(242, 245, 253, 0.96); }
.kh-cpoll-opt.on { box-shadow: inset 0 0 0 1.5px currentColor; }
.kh-cpoll-bar {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.22);
  pointer-events: none;
}
.kh-c-bub.them .kh-cpoll-bar { background: rgba(91, 108, 246, 0.16); }
.kh-c-card { min-width: 190px; }
.kh-c-sticker {
  padding: 14px 18px;
  border-radius: 22px;
  text-align: center;
  box-shadow: 0 10px 24px rgba(22, 32, 68, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.7);
}
.kh-chat-dock {
  flex-shrink: 0;
  padding: 6px 14px 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  z-index: 5;
}
.kh-c-mentions {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding: 6px 10px;
  border-radius: 18px;
}
.kh-c-ctx {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 18px;
  border-left: 3.5px solid #5B6CF6 !important;
}
.kh-c-etray {
  padding: 10px 12px;
  border-radius: 22px;
}
.kh-em-btn {
  border: 0;
  background: none;
  font-size: 22px;
  padding: 4px;
  cursor: pointer;
  border-radius: 10px;
}
.kh-em-btn:active { background: rgba(91, 108, 246, 0.12); }
.kh-stk-btn {
  border: 0;
  border-radius: 16px;
  padding: 8px 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
}
.kh-c-comp {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 6px 5px 8px;
  border-radius: 999px;
}
.kh-c-send {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 0;
  background: linear-gradient(135deg, #5A6EF8, #8668F6);
  color: #FFFFFF;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  box-shadow: 0 5px 14px rgba(91, 108, 246, 0.30);
}
.kh-rec-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #E11D48;
  box-shadow: 0 0 10px rgba(225, 29, 72, 0.7);
}
.kh-lb {
  position: fixed;
  inset: 0;
  z-index: 999;
  background: rgba(12, 15, 28, 0.92);
  backdrop-filter: blur(16px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.kh-lb-top {
  position: absolute;
  top: max(18px, env(safe-area-inset-top, 18px));
  left: 18px;
  right: 18px;
  display: flex;
  justify-content: space-between;
  align-items: center;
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
