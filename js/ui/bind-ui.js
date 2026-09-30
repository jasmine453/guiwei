/* ============================================================
   全局事件绑定：封面进入、设置、存档槽、旋转无障碍
   依赖：G, $, Aud, wait, playDisclaimer, playVeil, revealMainMenu,
   saveGame, openSettingsPanel, syncSettingsScrollAffordance
   ============================================================ */
"use strict";

/* ------------------ 全局事件绑定 ------------------ */
function bindUI() {
  // 封面：点击 → 体验须知 → 《孔子家语》引文 → 主菜单
  const cover = $("#cover");
  let coverEntering = false;
  const enterFromCover = async () => {
    if (coverEntering) return;
    coverEntering = true;
    $("#stage").classList.remove("cover-static");
    Aud.ensure(); Aud.activate(); Aud.sfx("veil"); Aud.ambient("menu");
    $("#menu").style.display = "none";
    cover.classList.add("entering");
    await wait(720);
    cover.classList.add("fading");
    setTimeout(() => { cover.style.display = "none"; cover.classList.remove("entering"); }, 900);
    await playDisclaimer(INTRO_WARNING);
    await playVeil(INTRO_QUOTE, { quote: true });
    await revealMainMenu();
    coverEntering = false;
  };
  cover.addEventListener("click", enterFromCover);
  cover.addEventListener("keydown", event => {
    if (event.code !== "Enter" && event.code !== "Space") return;
    event.preventDefault();
    enterFromCover();
  });

  // 对白推进
  $("#dialog-box").addEventListener("click", advanceDialog);
  const dialogAutoToggle = $("#dialog-auto-toggle");
  if (dialogAutoToggle) {
    dialogAutoToggle.addEventListener("click", event => {
      event.stopPropagation();
      Aud.sfx("click");
      toggleDialogAutoPlay();
    });
  }
  GuiweiInput.bind({
    getState: () => G,
    isSmellOn: () => smellOn,
    setSmellMode,
    triggerSceneScatter,
    advanceDialog,
  });
  $("#btn-smell").onclick = () => {
    const button = $("#btn-smell");
    if (button.hidden || !G.smellNeed || smellOn) return;
    button.classList.remove("pulse");
    setSmellMode(true);
  };
  $("#btn-phone").onclick = () => {
    $("#btn-phone").classList.remove("pulse");
    openPhone("task");
  };
  $("#btn-menu-in").onclick = openSettingsPanel;

  // 手机
  document.querySelectorAll(".ptab").forEach(b => b.onclick = () => { phoneTab = b.dataset.tab; Aud.sfx("click"); renderPhone(); });
  $("#phone-close").onclick = closePhone;
  $("#phone-veil").addEventListener("click", e => { if (e.target === $("#phone-veil")) closePhone(); });

  // 面板关闭
  document.querySelectorAll("[data-close]").forEach(b => {
    b.onclick = () => {
      Aud.sfx("click");
      const panel = $(b.dataset.close);
      panel.classList.remove("open");
      panel.setAttribute("aria-hidden", "true");
    };
  });
  document.querySelectorAll(".panel-veil").forEach(v => {
    v.addEventListener("click", e => {
      if (e.target !== v) return;
      v.classList.remove("open");
      v.setAttribute("aria-hidden", "true");
    });
  });
  // 互动空间轻量设置：只保留总音量和文字速度。
  const settings = { ...DEFAULT_SETTINGS, ...loadSettings(), settingsRevision: SETTINGS_REVISION };
  const volumeEl = $("#set-volume");
  const textSpeedEl = $("#set-text-speed");
  volumeEl.value = Math.round(((Number(settings.ambient) || 0) + (Number(settings.sfx) || 0)) / 2);
  textSpeedEl.value = settings.textSpeed;
  const speedLabel = value => value <= 25 ? "快速" : value >= 55 ? "慢速" : "标准";
  $("#set-volume-val").textContent = volumeEl.value;
  $("#set-text-speed-val").textContent = speedLabel(Number(textSpeedEl.value));
  applySettings(settings);
  saveSettings(settings);
  const reducedMotionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  reducedMotionQuery?.addEventListener?.("change", () => applySettings(activeSettings));

  const syncSettings = () => {
    const volume = Number(volumeEl.value);
    const s = { ...activeSettings, ambient: volume, sfx: volume,
      textSpeed: Number(textSpeedEl.value) };
    $("#set-volume-val").textContent = String(volume);
    $("#set-text-speed-val").textContent = speedLabel(s.textSpeed);
    applySettings(s);
    saveSettings(s);
    return s;
  };
  volumeEl.oninput = syncSettings;
  textSpeedEl.oninput = syncSettings;
  $("#set-return-title").onclick = () => {
    syncSettings();
    Aud.sfx("click");
    if (G.running) {
      // A failed write must leave the live run available for another attempt.
      if (!saveGame()) return;
      returnToMenu();
      return;
    }
    $("#set-veil").classList.remove("open");
    $("#set-veil").setAttribute("aria-hidden", "true");
    void revealMainMenu();
    $("#cover").style.display = "none";
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && G.running) saveGame();
    else { playTickAt = Date.now(); sceneTimingAt = Date.now(); }
  });
  window.addEventListener("beforeunload", () => { if (G.running) saveGame(); });
  setInterval(() => { if (G.running) saveGame(); }, 20000);
}
