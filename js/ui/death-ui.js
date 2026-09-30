/* ============================================================
   死亡反馈：遗味写入与死亡卡
   依赖：G, $, Aud, wait, flashBlack, gainEcho
   ============================================================ */
"use strict";

function formatEchoLabel(type) {
  if (typeof ECHO_TYPES !== "undefined" && ECHO_TYPES[type]) return ECHO_TYPES[type];
  return "残响";
}

function gainEchoForDeath(eventKey, sceneId) {
  if (typeof pickEchoForDeath === "function") {
    const item = pickEchoForDeath(eventKey, G);
    if (!item) return Promise.resolve(null);
    if (!G.echoes) G.echoes = [];
    const rec = {
      id: eventKey + "_" + Date.now(),
      key: eventKey,
      scene: sceneId,
      text: item.text,
      type: item.type,
      scent: item.scent,
      read: false,
      at: Date.now(),
    };
    const dup = G.echoes.find(e => e.key === eventKey && e.text === item.text);
    if (dup) return Promise.resolve(dup);
    G.echoes.push(rec);
    return Promise.resolve(rec);
  }
  return Promise.resolve(typeof gainEcho === "function" ? gainEcho(eventKey, sceneId) : null);
}

/* ------------------ 死亡反馈 ------------------ */
async function playDeath(beat, scene) {
  const run = GuiweiRun.current();
  const alive = () => GuiweiRun.isCurrent(run);
  if (!alive()) return null;
  const waiting = promise => GuiweiRun.wait(promise, run);
  // Death feedback owns the foreground; never leave the previous dialogue
  // frame visible behind the card or its opening flash.
  if (typeof showDialogBox === "function") showDialogBox(false);
  const veil = $("#death-veil");
  const epitaphEl = $("#death-epitaph");
  const deathBack = $("#death-back");
  const flash = $("#jumpflash");
  let flashTimer = null;
  let cleaned = false;
  let dismissDeath;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    clearTimeout(flashTimer);
    if (flashTimer !== null) flash?.classList.remove("on");
    deathBack.onclick = null;
    veil.classList.remove("open");
    veil.setAttribute("aria-hidden", "true");
    epitaphEl.classList.remove("show");
    $("#redpulse").classList.remove("on");
    dismissDeath?.();
  };
  const off = GuiweiRun.onCancel(cleanup, run);
  try {
  const echoKey = beat.echoKey || "die_freeze";
  const echoPromise = gainEchoForDeath(echoKey, scene.id);
  Aud.sfx("death"); Aud.vibe([300, 120, 300]);
  if (flash && !document.body?.classList.contains("reduce-fx")
    && !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
    flash.classList.add("on");
    flashTimer = setTimeout(() => {
      if (alive()) flash.classList.remove("on");
    }, 300);
  }
  $("#redpulse").classList.add("on");
  await waiting(wait(900));
  if (!alive()) return null;

  const echoRec = await waiting(echoPromise);
  if (!alive()) return null;

  G.deaths.push({
    cause: beat.cause, lastAct: beat.lastAct, lastSmell: beat.lastSmell,
    hint: beat.hint, scene: scene.id, epitaph: echoRec ? echoRec.text : null,
  });
  saveGame();

  const deathHead = $("#death-head");
  GuiweiSafeDom.setMarkup(
    deathHead,
    '<img src="assets/images/used/components/029.webp" alt="" aria-hidden="true" draggable="false">'
  );
  if (echoRec) {
    epitaphEl.textContent = "〔遗味·" + formatEchoLabel(echoRec.type) + "〕" + echoRec.text;
    epitaphEl.classList.remove("show");
  } else {
    epitaphEl.textContent = "";
  }

  const rows = $("#death-rows");
  const deathReport = [
    { key: "为什么失败", value: beat.cause, art: "", className: "death-cause" },
    { key: "最后行为", value: beat.lastAct, art: "assets/images/used/components/024.webp", className: "death-action" },
    { key: "下一次尝试", value: beat.hint, art: "", className: "death-hint hintline" },
  ];
  const deathDetails = [
    beat.lastSmell ? { key: "最后气味", value: beat.lastSmell, art: "assets/images/used/components/026.webp", className: "death-smell" } : null,
    beat.note ? { key: "备注", value: beat.note, art: "assets/images/used/components/025.webp", className: "death-note" } : null,
    epitaphEl.textContent ? { key: "遗味记录", value: epitaphEl.textContent, art: "", className: "death-echo" } : null,
  ].filter(Boolean);
  const renderDeathLine = item =>
    `<div class="death-line ${item.className}"><span class="dl-k">${item.art ? `<img src="${item.art}" alt="${item.key}" draggable="false">` : `<span class="death-label-text">${item.key}</span>`}</span><span class="dl-v">${item.value}</span></div>`;
  // Keep the complete record in the same reading flow. The old details box
  // made the lower half of the report feel like a separate popup.
  GuiweiSafeDom.setMarkup(rows, deathReport.concat(
    deathDetails.map(item => ({ ...item, className: "death-detail-line" }))
  ).map(renderDeathLine).join(""));

  const deathBackLabel = beat.returnToTitle
    ? "返回标题"
    : (beat.rewindToMiniGame === "garage_chase" ? "带着遗味回到追逐开头" : "带着遗味回去");
  deathBack.setAttribute("aria-label", deathBackLabel);
  GuiweiSafeDom.setMarkup(
    deathBack,
    `<span class="death-action-copy">${deathBackLabel}</span>`
  );
  let dismissed = false;
  const dismissPromise = new Promise(resolve => { dismissDeath = resolve; });
  deathBack.onclick = () => {
    if (dismissed || !alive()) return;
    dismissed = true;
    Aud.sfx("click");
    epitaphEl.classList.add("show");
    veil.querySelectorAll(".death-line").forEach(line => line.classList.add("show"));
    dismissDeath();
  };

  const deathReturnFocus = document.activeElement;
  veil.classList.add("open");
  veil.setAttribute("aria-hidden", "false");
  Aud.ambient("horror");
  Aud.sfx("death");
  deathBack.focus({ preventScroll: true });

  if (echoRec) {
    await waiting(Promise.race([wait(180), dismissPromise]));
    if (!alive()) return null;
    epitaphEl.classList.add("show");
  }
  const lines = veil.querySelectorAll(".death-line");
  lines[0]?.classList.add("show");
  lines[1]?.classList.add("show");
  if (!dismissed) {
    await waiting(Promise.race([wait(260), dismissPromise]));
    if (!alive()) return null;
    lines.forEach(line => line.classList.add("show"));
  }
  if (!dismissed) await waiting(dismissPromise);
  if (!alive()) return null;
  cleanup();
  saveGame();
  $("#redpulse").classList.remove("on");
  if (typeof renderEchoLayer === "function") renderEchoLayer(scene.id);
  Aud.ambient(scene.ambient);
  if (deathReturnFocus && typeof deathReturnFocus.focus === "function" && deathReturnFocus.isConnected) {
    deathReturnFocus.focus({ preventScroll: true });
  }
  return beat.backTo || null;
  } finally {
    off();
    cleanup();
  }
}
