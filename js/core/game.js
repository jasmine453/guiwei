/* ============================================================
   《诡味》A0 —— 主引擎
   流程：封面 → 黑幕引文 → 主菜单 → 故事场景 → 结算
   ============================================================ */
"use strict";

const $ = s => document.querySelector(s);
const wait = ms => new Promise(r => setTimeout(r, ms));
/* ------------------ 全局状态 ------------------ */
const G = {
  sceneIdx: 0,
  // The save system records the next top-level beat that should run.
  // Interactive beats stay current until they fully resolve, which makes an
  // interrupted mini-game safe to restart instead of accidentally skipping it.
  resumeSceneId: null,
  resumeBeatIdx: 0,
  resumeBeatType: null,
  flags: [],
  deaths: [],
  echoes: [],
  smellNotes: [],
  photos: [],
  checkpoint: null,
  visited: {},
  smelled: {},
  deepSmelled: {},
  scatterSmelled: {},
  phoneAbyss: false,
  running: false,
  exploring: null,
  smellNeed: null,
  dialogWaiter: null,
  typing: false,
  typeTimer: null,
  curScene: null,
  chapter: "a0",
  sceneJump: null,
  deathRewind: false,
  rewindMiniGame: null,
  interruptScene: null,
  eventOnce: {},
  playSeconds: 0,
  sensorState: {},
  sceneTimings: {},
  phoneNotes: [],
  controlledActor: null,
  corridorTimerEnd: 0,
  autoDialogTimer: null,
};
// echo.js / 拆分模块通过 window.G 访问同一状态对象
window.G = G;

/* ------------------ 启动 ------------------ */
window.addEventListener("DOMContentLoaded", () => {
  bindUI();
  initMenu();
  updateMenuProgress();
  // 开发/演示跳转：?jump=S05 直达场景，?auto=1 自动推进对白
  const qp = new URLSearchParams(location.search);
  if (qp.has("menu")) {
    $("#cover").style.display = "none";
    void revealMainMenu();
  }
  if (qp.has("jump")) {
    $("#cover").style.display = "none";
    $("#menu").style.display = "none";
    Aud.ensure();
    const chap = STORY;
    G.chapter = "a0";
    G.running = true;
    playTickAt = Date.now();
    const idx = Math.max(0, chap.findIndex(s => s.id === qp.get("jump")));
    const beatStart = Math.max(0, Number.parseInt(qp.get("beat") || "0", 10) || 0);
    runScene(idx, beatStart);
  }
  if (qp.get("auto") === "1") {
    setInterval(() => {
      advanceDialog();
      const veil = document.querySelector(".fullveil .veil-line.small.show, .fullveil .veil-continue.show");
      if (veil) veil.parentElement.click();
    }, 700);
  }
});
