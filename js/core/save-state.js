/* ============================================================
   存档 / 设置：读写档、槽位、设置、通关记录、时间
   依赖：G, $, Aud, STORY, STORY_FLAGS,
   saveBackupKey, updateMenuProgress, syncDialogAutoToggle,
   restore helpers used by continueFromSlot
   ============================================================ */
"use strict";

/* ------------------ 存档与设置 ------------------ */

const SAVE_KEY = "guiwei_a0_save_v1";
const SETTINGS_KEY = "guiwei_a0_settings_v1";
const SETTINGS_REVISION = 4;
const DEFAULT_SETTINGS = Object.freeze({
  settingsRevision: SETTINGS_REVISION,
  ambient: 100,
  sfx: 100,
  bright: 100,
  textSize: 140,
  textScaleRevision: 2,
  textSpeed: 40,
  vibration: true,
  screenShake: true,
  flashing: true,
  qteAssist: true,
  autoPlay: false,
  investigatorMode: false,
  lowFrequency: false,
  colorAssist: false,
  holdAssist: false,
});
let activeSettings = {};
const PROGRESS_KEY = "guiwei_mall_progress_v2";
const ACTIVE_SLOT_KEY = "guiwei_active_slot_v2";
const SAVE_PREFIX = "guiwei_mall_story_v2"; // 旧版档案保留，剧情重写后独立记档。
const SAVE_VERSION = 6;
let currentSlot = (() => {
  try { return Math.max(1, Math.min(3, Number(localStorage.getItem(ACTIVE_SLOT_KEY)) || 1)); }
  catch (_) { return 1; }
})();
let playTickAt = Date.now();
let sceneTimingId = "";
let sceneTimingAt = Date.now();

function activeStory() { return STORY; }
function getSaveKey(chapter = "a0", slot = currentSlot) {
  return `${SAVE_PREFIX}_slot${slot}_a0`;
}

function clearChapterSave(chapter, slot = currentSlot) {
  const key = getSaveKey(chapter, slot);
  const backupKey = typeof saveBackupKey === "function" ? saveBackupKey(key) : `${key}:backup`;
  try {
    localStorage.removeItem(key);
    localStorage.removeItem(backupKey);
    return true;
  } catch (error) {
    reportStorageWriteFailure("通关存档清理", error);
    return false;
  }
}

const saveNoticeOnce = new Set();
function saveValidationOptions(chapter, slot = currentSlot) {
  return {
    chapter,
    slot,
    storyA0: STORY,
    allowedFlagIds: Object.keys(STORY_FLAGS),
  };
}

function notifySaveIssue(code, message, repeat = false) {
  if (!code || code === "save_missing") return;
  const noticeKey = `${code}:${message}`;
  if (!repeat && saveNoticeOnce.has(noticeKey)) return;
  saveNoticeOnce.add(noticeKey);
  const show = () => {
    if (typeof envToast === "function") {
      envToast(`<span style="color:var(--blood-hi)">〔存档提示〕</span><br>${String(message || "存档不可用")}`, 6200);
    } else {
      console.warn(`[save] ${code}: ${message || "存档不可用"}`);
    }
  };
  if (document.body) show();
  else document.addEventListener("DOMContentLoaded", show, { once: true });
}

function logSaveMaintenance(code, message) {
  const noticeKey = `${code}:${message}`;
  if (saveNoticeOnce.has(noticeKey)) return;
  saveNoticeOnce.add(noticeKey);
  console.info(`[save] ${code}: ${message}`);
}

function reportStorageWriteFailure(area, error) {
  const message = `${area}写入失败：浏览器存储空间不可用。请先不要关闭页面。`;
  notifySaveIssue(`storage_write_failed:${area}`, message, true);
  console.error(`[storage] ${area}`, error);
}

function updatePlaytime() {
  const now = Date.now();
  if (G.running && !document.hidden) G.playSeconds = (Number(G.playSeconds) || 0) + Math.max(0, (now - playTickAt) / 1000);
  playTickAt = now;
  return Math.floor(Number(G.playSeconds) || 0);
}

function commitSceneTiming() {
  const now = Date.now();
  if (G.running && !document.hidden && sceneTimingId) {
    if (!G.sceneTimings) G.sceneTimings = {};
    G.sceneTimings[sceneTimingId] = (Number(G.sceneTimings[sceneTimingId]) || 0) + Math.max(0, (now - sceneTimingAt) / 1000);
  }
  sceneTimingAt = now;
}

function startSceneTiming(sceneId) {
  commitSceneTiming();
  sceneTimingId = sceneId || "";
  sceneTimingAt = Date.now();
}

function formatPlaytime(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return h ? `${h}小时${String(m).padStart(2, "0")}分` : `${m}分钟`;
}

function setActiveSlot(slot) {
  currentSlot = Math.max(1, Math.min(3, Number(slot) || 1));
  try { localStorage.setItem(ACTIVE_SLOT_KEY, String(currentSlot)); } catch (e) {}
  updateMenuProgress();
  renderSaveSlots();
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
    if (saved.settingsRevision !== SETTINGS_REVISION) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch (e) {
    return { ...DEFAULT_SETTINGS };
  }
}
function saveSettings(s) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...s, settingsRevision: SETTINGS_REVISION })); } catch (e) { reportStorageWriteFailure("设置", e); }
}
function applySettings(s) {
  activeSettings = { ...s };
  Aud.setSfxVol(s.sfx ?? DEFAULT_SETTINGS.sfx);
  Aud.setAmbientVol(s.ambient ?? DEFAULT_SETTINGS.ambient);
  if (Aud.setLowFrequencyEnabled) Aud.setLowFrequencyEnabled(s.lowFrequency === true);
  if (Aud.setVibrationEnabled) Aud.setVibrationEnabled(s.vibration !== false);
  document.documentElement.style.setProperty("--text-scale", String((s.textSize ?? DEFAULT_SETTINGS.textSize) / 100));
  document.documentElement.style.setProperty("--text-scale-pct", `${s.textSize ?? DEFAULT_SETTINGS.textSize}%`);
  document.body.classList.toggle("reduce-screen-shake", s.screenShake === false);
  document.body.classList.toggle("reduce-flashing", s.flashing === false);
  const systemReduceMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  document.body.classList.toggle("reduce-fx", systemReduceMotion);
  document.body.classList.toggle("color-assist", s.colorAssist === true);
  const bright = s.bright ?? 100;
  const ov = $("#brightness-overlay");
  if (ov) ov.style.opacity = String((100 - bright) / 100 * 0.55);
  syncDialogAutoToggle();
}

function saveGame() {
  try {
    updatePlaytime();
    commitSceneTiming();
    try {
      const sec = Math.floor(Number(G.playSeconds) || 0);
      const lifeKey = "guiwei_lifetime_play";
      const prev = Number(localStorage.getItem(lifeKey)) || 0;
      if (sec > prev) localStorage.setItem(lifeKey, String(sec));
    } catch (_) {}
    const snapshot = {
      version: SAVE_VERSION, slot: currentSlot, savedAt: Date.now(),
      chapter: "a0", sceneIdx: G.sceneIdx,
      sceneId: STORY[G.sceneIdx]?.id || null,
      sceneContentRevision: STORY[G.sceneIdx]?.contentRevision || 1,
      resumeSceneId: G.resumeSceneId,
      resumeBeatIdx: G.resumeBeatIdx,
      resumeBeatType: G.resumeBeatType,
      flags: G.flags, deaths: G.deaths,
      echoes: G.echoes, smellNotes: G.smellNotes, photos: G.photos,
      checkpoint: G.checkpoint,
      phoneAbyss: G.phoneAbyss,
      eventOnce: G.eventOnce, playSeconds: G.playSeconds, sensorState: G.sensorState,
      visited: G.visited, smelled: G.smelled, deepSmelled: G.deepSmelled,
      scatterSmelled: G.scatterSmelled,
      sceneTimings: G.sceneTimings,
      phoneNotes: G.phoneNotes,
      controlledActor: G.controlledActor,
    };
    if (typeof writeValidatedSave !== "function") throw new Error("save_validator_unavailable");
    const result = writeValidatedSave(
      localStorage,
      getSaveKey(),
      snapshot,
      saveValidationOptions(G.chapter, currentSlot),
    );
    if (!result.ok) {
      notifySaveIssue(result.code, result.message, true);
      return false;
    }
    return true;
  } catch (error) {
    reportStorageWriteFailure("自动存档", error);
    return false;
  }
}
function loadGame(chapter, slot = currentSlot) {
  const ch = chapter || G.chapter || "a0";
  const key = getSaveKey(ch, slot);
  try {
    if (typeof readValidatedSave !== "function") throw new Error("save_validator_unavailable");
    const options = saveValidationOptions(ch, slot);
    const result = readValidatedSave(localStorage, key, options);
    if (result.ok) {
      if (result.recovered) logSaveMaintenance("save_recovered", "主存档已自动恢复最近一次有效备份。");
      if (result.migrated) logSaveMaintenance("save_migrated", `旧存档已迁移到 v${SAVE_VERSION}。`);
      return result.save;
    }
    if (result.code !== "save_missing") notifySaveIssue(result.code, result.message);
    if (false) { // 旧剧情的进度不可映射到本稿；保留原档，不自动迁移。
      const legacyKey = SAVE_KEY;
      const legacyText = localStorage.getItem(legacyKey);
      const legacy = legacyText ? JSON.parse(legacyText) : null;
      if (legacy) {
        legacy.version = Number(legacy.version) || 1;
        legacy.slot = 1;
        legacy.chapter = legacy.chapter || ch;
        const migrated = validateAndMigrateSave(legacy, options);
        if (migrated.ok) {
          const written = writeValidatedSave(localStorage, key, migrated.save, options);
          if (!written.ok) notifySaveIssue(written.code, written.message, true);
          logSaveMaintenance("save_migrated", `旧存档已迁移到 v${SAVE_VERSION}。`);
          return migrated.save;
        }
        notifySaveIssue(migrated.code, migrated.message);
      }
    }
  } catch (error) {
    notifySaveIssue("storage_read_failed", "浏览器拒绝读取存档，已停止继续操作。");
    console.error("[save] load failed", error);
  }
  return null;
}

function latestSaveEntry() {
  const entries = [];
  for (let slot = 1; slot <= 3; slot += 1) {
    const save = loadGame("a0", slot);
    if (save) entries.push({ slot, save });
  }
  return entries.sort((a, b) => (Number(b.save.savedAt) || 0) - (Number(a.save.savedAt) || 0))[0] || null;
}

function latestSaveForSlot(slot) {
  return loadGame("a0", slot);
}

function slotSummary(slot) {
  const latest = latestSaveForSlot(slot);
  if (!latest) return { slot, empty: true, chapter: "空存档", scene: "尚未开始", time: "0分钟" };
  const story = STORY;
  const scene = story[latest.sceneIdx] || story[0];
  return { slot, empty: false, chapter: "诡味", scene: scene ? scene.chapter : "进行中", time: formatPlaytime(latest.playSeconds), savedAt: latest.savedAt || 0 };
}

function renderSaveSlots(reason = "manage") {
  const host = $("#save-slots");
  if (!host) return;
  const summaries = [1, 2, 3].map(slotSummary);
  GuiweiSafeDom.setMarkup(host, summaries.map(s => {
    const slot = s.slot;
    const active = slot === currentSlot;
    const state = active ? "当前" : (s.empty ? "空白" : "已记录");
    const resumeLabel = s.empty ? "切换到此空档案" : "点击继续此档案";
    return `<button class="save-slot${active ? " active" : ""}${s.empty ? " empty" : " has-progress"}" data-slot="${slot}" data-empty="${s.empty}" aria-pressed="${active}" aria-label="存档 ${slot}，${s.chapter}，${s.scene}，${resumeLabel}"${reason === "continue" && s.empty ? " disabled" : ""}>
      <span class="save-slot-top"><span class="save-slot-no">档案 0${slot}</span><span class="save-slot-state">${state}</span></span>
      <strong>${s.chapter}</strong>
      <span class="save-slot-scene"><i>记录点</i>${s.scene}</span>
      <small><b>${s.time}</b>${s.savedAt ? `<time datetime="${new Date(s.savedAt).toISOString()}">${new Date(s.savedAt).toLocaleDateString("zh-CN")}</time>` : "尚无记录"}</small>
    </button>`;
  }).join(""));
  host.querySelectorAll(".save-slot").forEach(btn => btn.onclick = async () => {
    Aud.sfx("click");
    const slot = Number(btn.dataset.slot);
    const shouldResume = btn.dataset.empty !== "true" && (reason === "continue" || reason === "menu");
    setActiveSlot(slot);
    if (shouldResume) {
      $("#save-veil").classList.remove("open");
      $("#save-veil").setAttribute("aria-hidden", "true");
      await continueFromSlot(slot);
    }
  });
  const label = $("#active-slot-label");
  if (label) label.textContent = `当前使用：存档 ${currentSlot}`;
  const note = $("#save-note");
  if (note) {
    const noProgress = summaries.every(s => s.empty);
    note.textContent = reason === "continue" && noProgress
      ? "当前没有可继续的进度。请关闭此页并选择“开始游戏”。"
      : reason === "continue" || reason === "menu"
        ? "点击已有档案，立即回到对应记录进度；点击空档案只切换新的记录槽位。"
        : "场景切换与关键节点自动保存。选择槽位后，新的进度将写入该存档。";
    note.classList.toggle("empty-prompt", reason === "continue" && noProgress);
  }
}

async function continueFromSlot(slot) {
  const save = latestSaveForSlot(slot);
  if (!save) return false;
  G.chapter = "a0";
  restoreSaveState(save);
  await startGame(true);
  return true;
}

async function continueLatestGame() {
  const latest = latestSaveEntry();
  if (!latest) return false;
  setActiveSlot(latest.slot);
  return continueFromSlot(latest.slot);
}

function restoreSaveState(save) {
  Object.assign(G, save || {});
  for (const key of ["echoes", "smellNotes", "photos", "flags", "deaths"]) {
    if (!Array.isArray(G[key])) G[key] = [];
  }
  for (const key of ["eventOnce", "sensorState", "sceneTimings", "visited", "smelled", "deepSmelled", "scatterSmelled"]) {
    if (!G[key] || typeof G[key] !== "object") G[key] = {};
  }
  if (!Array.isArray(G.phoneNotes)) G.phoneNotes = [];
  if (G.controlledActor === undefined) G.controlledActor = null;
  const restoredScene = STORY[G.sceneIdx] || STORY[0] || null;
  if (!restoredScene || G.resumeSceneId !== restoredScene.id) {
    G.resumeSceneId = restoredScene ? restoredScene.id : null;
    G.resumeBeatIdx = 0;
    G.resumeBeatType = restoredScene?.beats?.[0]?.type || null;
  }
  if (!Number.isInteger(G.resumeBeatIdx) || G.resumeBeatIdx < 0) G.resumeBeatIdx = 0;
  if (typeof G.resumeBeatType !== "string") G.resumeBeatType = null;
  if (G.playSeconds == null) G.playSeconds = 0;
  playTickAt = Date.now();
  sceneTimingId = "";
  sceneTimingAt = Date.now();
}

function loadProgress() {
  try { return JSON.parse(localStorage.getItem(PROGRESS_KEY)); } catch (e) { return null; }
}
function savePrologueClear(stats) {
  try {
    const prog = loadProgress() || {};
    prog.a0Clear = true;
    prog.a0Stats = stats;
    prog.at = Date.now();
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(prog));
  } catch (e) {}
}

