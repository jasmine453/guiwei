/* ============================================================
   特效钩子：闪黑与故事音效触发
   依赖：G, $, Aud, wait
   ============================================================ */
"use strict";

/* ------------------ 特效钩子 ------------------ */
function flashBlack(ms) {
  const f = $("#jumpflash");
  if (!f || document.body.classList.contains("reduce-fx")
    || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
  f.classList.add("on");
  setTimeout(() => f.classList.remove("on"), ms);
}
async function doFx(beat) {
  switch (beat.do) {
    case "stinger": Aud.sfx("stinger"); flashBlack(120); playHapticCue("stinger"); break;
    case "stinger2": Aud.sfx("stinger2"); flashBlack(220); playHapticCue("stinger2"); await wait(500); break;
    case "elevDown": Aud.sfx("elevDing"); playHapticCue("elevDing"); await wait(600); break;
    case "engine": Aud.sfx("engine"); playHapticCue("engine"); await wait(1400); break;
    case "phoneBuzz": Aud.sfx("phoneBuzz"); playHapticCue("phoneBuzz"); $("#btn-phone").classList.add("pulse"); break;
  }
}

/* Shared story/CG haptics. Aud.vibe respects vibration and reduced-motion settings. */
function playHapticCue(name) {
  const patterns = {
    click: 12,
    confirm: [18, 24, 34],
    clue: [16, 28, 24],
    elevDing: [24, 42, 24],
    engine: [40, 60, 40, 60, 200],
    phoneBuzz: [120, 80, 120, 80, 120],
    stinger: [80, 60, 80],
    stinger2: [150, 80, 150, 80, 250],
  };
  const pattern = patterns[name];
  if (pattern == null || typeof Aud === "undefined" || typeof Aud.vibe !== "function") return;
  Aud.vibe(pattern);
}
