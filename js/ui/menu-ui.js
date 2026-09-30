/* ============================================================
   主菜单与开场：进度、选中反馈、开局/回菜单、设置面板
   依赖：G, $, Aud, wait, save/load helpers, startGame,
   runScene, playVeil, StoryMiniGames
   ============================================================ */
"use strict";

/* ------------------ 主菜单流程 ------------------ */

function updateMenuProgress() {
  const button = $("#btn-continue");
  if (button) button.disabled = !latestSaveEntry();
}

const MAIN_MENU_ASSETS = [
  "assets/images/used/components/048.webp",
  "assets/images/used/components/047.webp",
  "assets/images/used/components/043.webp",
  "assets/images/used/components/045.webp",
  "assets/images/used/components/042.webp",
  "assets/images/used/components/046.webp",
  "assets/images/used/components/044.webp",
];
let mainMenuAssetsReady = null;
let mainMenuRevealTimer = 0;
function warmMainMenuAssets() {
  if (mainMenuAssetsReady) return mainMenuAssetsReady;
  mainMenuAssetsReady = Promise.all(MAIN_MENU_ASSETS.map(src => new Promise(resolve => {
    const img = new Image();
    const done = () => resolve(src);
    img.onload = done;
    img.onerror = done;
    img.src = src;
    if (img.complete) done();
    else if (img.decode) img.decode().then(done).catch(() => {});
  })));
  return mainMenuAssetsReady;
}
async function revealMainMenu() {
  window.GuiweiAssetLoader?.load("menu");
  const menu = $("#menu");
  if (!menu) return;
  clearTimeout(mainMenuRevealTimer);
  menu.style.display = "";
  menu.classList.remove("menu-revealing");
  menu.classList.add("menu-reveal-prep");
  await Promise.race([warmMainMenuAssets(), wait(1800)]);
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  menu.removeAttribute("inert");
  menu.setAttribute("aria-hidden", "false");
  menu.classList.remove("menu-reveal-prep");
  menu.classList.add("menu-revealing");
  requestAnimationFrame(() => syncMainMenuSelection());
  mainMenuRevealTimer = setTimeout(() => menu.classList.remove("menu-revealing"), 1700);
}

function returnToMenu() {
  window.GuiweiRun?.cancel("menu");
  updatePlaytime();
  commitSceneTiming();
  G.running = false;
  setEndingPresentation(false);
  G.corridorTimerEnd = 0;
  updateEscapeCountdown("", 0, false);
  sceneTimingId = "";
  G.finished = false;
  $("#stage").classList.remove("scene-ready");
  setSmellMode(false);
  showDialogBox(false);
  clearHotspots();
  $("#death-veil").classList.remove("open");
  $("#phone-veil").classList.remove("open");
  $("#save-veil").classList.remove("open");
  $("#set-veil").classList.remove("open");
  ["#phone-veil", "#save-veil", "#set-veil", "#death-veil"].forEach(selector =>
    $(selector)?.setAttribute("aria-hidden", "true")
  );
  $("#redpulse").classList.remove("on");
  $("#stage").classList.remove("lights-flicker");
  Object.assign(G, {
    sceneIdx: 0, resumeSceneId: null, resumeBeatIdx: 0, resumeBeatType: null,
    flags: [], deaths: [], echoes: [], smellNotes: [], photos: [], checkpoint: null,
    visited: {}, smelled: {}, deepSmelled: {}, scatterSmelled: {},
    phoneAbyss: false, exploring: null, curScene: null, chapter: "a0",
    sceneJump: null, deathRewind: false, rewindMiniGame: null, playSeconds: 0,
    eventOnce: {}, sensorState: {}, sceneTimings: {}, phoneNotes: [], controlledActor: null,
    interruptScene: null,
  });
  $("#scene-holder").replaceChildren();
  $("#smell-layer").replaceChildren();
  $("#echo-layer").replaceChildren();
  void revealMainMenu();
  const save = loadGame("a0");
  $("#btn-continue").disabled = false;
  updateMenuProgress();
  requestAnimationFrame(() => syncMainMenuSelection());
  Aud.restartBgm();
}

/* ------------------ 开场流程 ------------------ */
async function startGame(fromSave) {
  const run = window.GuiweiRun.begin("start");
  // Save-slot resume does not pass through the New/Continue buttons, so make
  // the gameplay asset group an invariant of every game start.
  window.GuiweiAssetLoader?.load("game");
  if (typeof prefetchChapterSceneArt === "function") {
    prefetchChapterSceneArt();
  }
  $("#menu").style.display = "none";
  G.running = true;
  playTickAt = Date.now();
  if (!fromSave) await playVeil(CHAPTER_INTRO, { signal: run.signal });
  if (!window.GuiweiRun.isCurrent(run)) return;
  await runScene(fromSave ? G.sceneIdx : 0, null, run);
}

/* ------------------ 主菜单指向反馈 ------------------ */
function menuButtonIsVisible(btn) {
  return !!btn && !btn.disabled && btn.getClientRects().length > 0;
}
function setMainMenuSelection(btn, withSound = false) {
  if (!menuButtonIsVisible(btn)) return;
  const host = $("#menu-left");
  const marker = $("#menu-handprint");
  if (!host || !marker) return;
  const changed = !btn.classList.contains("menu-selected");
  host.querySelectorAll(".menu-item.menu-selected").forEach(item => item.classList.remove("menu-selected"));
  btn.classList.add("menu-selected");
  const hostRect = host.getBoundingClientRect();
  const btnRect = btn.getBoundingClientRect();
  host.style.setProperty("--menu-hand-x", `${btnRect.right - hostRect.left + 8}px`);
  host.style.setProperty("--menu-hand-y", `${btnRect.top - hostRect.top + btnRect.height / 2}px`);
  marker.classList.add("is-visible");
  if (withSound && changed) Aud.sfx("hover");
}
function syncMainMenuSelection() {
  const host = $("#menu-left");
  if (!host) return;
  const buttons = [...host.querySelectorAll(".menu-item")];
  const active = buttons.find(btn => btn.classList.contains("menu-selected") && menuButtonIsVisible(btn));
  setMainMenuSelection(active || buttons.find(menuButtonIsVisible), false);
}
function wireMainMenuSelection() {
  const host = $("#menu-left");
  if (!host) return;
  if (!host.dataset.menuResizeBound) {
    host.dataset.menuResizeBound = "true";
    let resizeFrame = 0;
    window.addEventListener("resize", () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => syncMainMenuSelection());
    }, { passive: true });
  }
  host.querySelectorAll(".menu-item").forEach(btn => {
    if (btn.dataset.menuSelectionBound) return;
    btn.dataset.menuSelectionBound = "true";
    btn.addEventListener("pointerenter", () => setMainMenuSelection(btn, true));
    btn.addEventListener("focus", () => setMainMenuSelection(btn, true));
    btn.addEventListener("pointerdown", () => setMainMenuSelection(btn, false));
  });
  requestAnimationFrame(() => syncMainMenuSelection());
}

async function chooseNewGameSlot() {
  const emptySlot = [currentSlot, 1, 2, 3].find(slot => !latestSaveForSlot(slot));
  if (emptySlot) return emptySlot;
  // 所有档案都有进度时直接沿用当前档案开始新游戏，避免再弹出遮挡剧情的选择面板。
  // 其它档案仍保留在本地，下一次进入存档管理时可以继续查看。
  return currentSlot;
}

function initMenu() {
  updateMenuProgress();
  let startingNew = false;
  $("#btn-new").onclick = async () => {
    if (startingNew) return;
    startingNew = true;
    const slot = await chooseNewGameSlot();
    startingNew = false;
    if (slot === null) return;
    window.GuiweiRun?.cancel("new-game");
    setActiveSlot(slot);
    Aud.sfx("click");
    if (typeof StoryMiniGames !== "undefined" && StoryMiniGames.resetRun) StoryMiniGames.resetRun();
    G.chapter = "a0";
    Object.assign(G, {
      chapter: "a0", sceneIdx: 0, resumeSceneId: null, resumeBeatIdx: 0, resumeBeatType: null,
      flags: [], deaths: [], echoes: [], smellNotes: [], photos: [], checkpoint: null,
      visited: {}, smelled: {}, deepSmelled: {}, scatterSmelled: {},
      phoneAbyss: false, sceneJump: null, deathRewind: false, rewindMiniGame: null, interruptScene: null,
      eventOnce: {}, sensorState: {}, sceneTimings: {}, playSeconds: 0,
      phoneNotes: [], controlledActor: null, finished: false,
  });
    // The first autosave rotates the previous valid save into its backup.
    startGame(false);
  };
  $("#btn-continue").onclick = async () => {
    Aud.sfx("click");
    await continueLatestGame();
  };
  $("#btn-archive").onclick = () => {
    Aud.sfx("click");
    const activeSave = typeof latestSaveForSlot === "function" ? latestSaveForSlot(currentSlot) : null;
    if (activeSave) restoreSaveState(activeSave);
    openPhone("death");
  };
  $("#btn-saves").onclick = () => {
    Aud.sfx("click");
    renderSaveSlots("menu");
    $("#save-veil").classList.add("open");
    $("#save-veil").setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => $("#save-veil .panel-close")?.focus({ preventScroll: true }));
  };
  $("#btn-settings").onclick = () => { Aud.sfx("click"); openSettingsPanel(); };
  updateMenuProgress();
  renderSaveSlots();
  wireMainMenuSelection();
}

function openSettingsPanel() {
  const saveButton = $("#set-save");
  const saveState = $("#set-save-state");
  if (saveButton) saveButton.hidden = !G.running;
  if (saveState) {
    saveState.hidden = true;
    saveState.textContent = "";
    saveState.classList.remove("is-confirmed");
  }
  $("#set-veil").classList.add("open");
  $("#set-veil").setAttribute("aria-hidden", "false");
  requestAnimationFrame(() => $("#set-veil .panel-close")?.focus({ preventScroll: true }));
  requestAnimationFrame(syncSettingsScrollAffordance);
}

function syncSettingsScrollAffordance() {
  const body = $("#set-veil .panel-body");
  const hint = $("#settings-scroll-hint");
  if (!body || !hint) return;
  const canScroll = body.scrollHeight > body.clientHeight + 8;
  const nearBottom = body.scrollTop + body.clientHeight >= body.scrollHeight - 10;
  const visible = canScroll && !nearBottom && $("#set-veil").classList.contains("open");
  hint.hidden = !visible;
  hint.classList.toggle("is-visible", visible);
}
