/* ============================================================
   对话打字机：自动播放、发言人立绘、调查者模式压缩
   依赖：G, $, Aud, SPK, SPEAKER_ART_BY_NAME, DIALOG_FRAME_WITH_SPEAKER,
   activeSettings, applySettings, saveSettings, setArt
   ============================================================ */
"use strict";

/* ------------------ 对话打字机 ------------------ */
function syncDialogAutoToggle() {
  const button = $("#dialog-auto-toggle");
  if (!button) return;
  const on = activeSettings.autoPlay === true;
  button.textContent = "自动：" + (on ? "开" : "关");
  button.setAttribute("aria-pressed", String(on));
  button.classList.toggle("is-on", on);
}

function dialogAutoIsPaused() {
  return Boolean(document.querySelector(
    "[aria-modal='true'].open",
  ));
}

function scheduleDialogAutoAdvance(waiter, delay) {
  clearTimeout(G.autoDialogTimer);
  const attempt = () => {
    if (G.typing || G.dialogWaiter !== waiter || activeSettings.autoPlay !== true) return;
    if (dialogAutoIsPaused()) {
      G.autoDialogTimer = setTimeout(attempt, 240);
      return;
    }
    advanceDialog();
  };
  G.autoDialogTimer = setTimeout(attempt, delay);
}

function dialogAutoReadingDelay(text) {
  return text === "爸，妈。……我们回家。"
    ? 6500
    : Math.max(900, Math.min(2600, 760 + text.length * 24));
}

function toggleDialogAutoPlay() {
  const next = { ...activeSettings, autoPlay: activeSettings.autoPlay !== true };
  applySettings(next);
  saveSettings(next);
  const settingToggle = $("#set-auto-play");
  if (settingToggle) settingToggle.checked = next.autoPlay;
  if (next.autoPlay && G && !G.typing && G.dialogWaiter) {
    const waiter = G.dialogWaiter;
    scheduleDialogAutoAdvance(waiter, dialogAutoReadingDelay($("#dialog-text")?.getAttribute("aria-label") || ""));
  }
}

function normalizeDialogPages(lines) {
  return Array.isArray(lines) ? lines : [];
}

function formatDialogHtml(text) {
  const escaped = String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
  return escaped
    .replace(/(「[^」\n]+」|『[^』\n]+』|《[^》\n]+》|【[^】\n]+】|（[^）\n]+）)/g, '<span class="dialog-no-break">$1</span>')
    .replace(/\n/g, "<br>");
}

function renderDialogText(element, text, withCursor = false) {
  GuiweiSafeDom.setMarkup(
    element,
    formatDialogHtml(text) + (withCursor ? '<span class="cursor"></span>' : "")
  );
}

function showDialogBox(v) {
  $("#dialog-box").classList.toggle("hidden-box", !v);
  const stage = $("#stage");
  if (stage) stage.classList.toggle("dialog-active", !!v);
  $("#dialog-next").style.display = "none";
}
function renderSpeakerName(s) {
  const spEl = $("#speaker");
  const dialogBox = $("#dialog-box");
  const frameArt = $("#dialog-frame-art");
  const hasSpeaker = Boolean(s.name);
  const displayName = hasSpeaker ? s.name : "旁白";
  const artPath = SPEAKER_ART_BY_NAME[displayName];
  dialogBox.classList.toggle("dialog-narration", !hasSpeaker);
  dialogBox.classList.toggle("dialog-with-speaker", hasSpeaker);
  // 旁白与角色共用同一张透明外框，避免切换整张位图造成黑边和轮廓跳变。
  if (frameArt.getAttribute("src") !== DIALOG_FRAME_WITH_SPEAKER) frameArt.setAttribute("src", DIALOG_FRAME_WITH_SPEAKER);
  spEl.replaceChildren();
  spEl.className = [artPath ? "speaker-art" : "", s.cls, !hasSpeaker ? "narrator" : ""].filter(Boolean).join(" ");
  spEl.hidden = false;
  const mountSpeakerArt = art => {
    // 名牌图缺失时退回文字名牌，避免发布包漏资源时出现裂图占位符。
    art.addEventListener("error", () => {
      spEl.classList.remove("speaker-art");
      spEl.textContent = displayName;
    }, { once: true });
    spEl.appendChild(art);
  };
  if (!hasSpeaker) {
    spEl.setAttribute("aria-label", "旁白");
    const art = document.createElement("img");
    art.src = artPath;
    art.alt = "";
    art.draggable = false;
    art.decoding = "async";
    mountSpeakerArt(art);
  } else {
    spEl.setAttribute("aria-label", s.name);
    if (!artPath) {
      spEl.textContent = s.name;
    } else {
      const art = document.createElement("img");
      art.src = artPath;
      art.alt = "";
      art.draggable = false;
      art.decoding = "async";
      mountSpeakerArt(art);
    }
  }
  void spEl.offsetWidth;
  spEl.classList.add("speaker-swap");
}

function splitDialogGraphemes(text) {
  const source = String(text ?? "");
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter("zh-CN", { granularity: "grapheme" });
    return Array.from(segmenter.segment(source), part => part.segment);
  }
  return Array.from(source);
}

function stopDialogTypingTimer() {
  clearInterval(G.typeTimer);
  if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(G.typeTimer);
  G.typeTimer = null;
}

function typeLine(spk, text) {
  return new Promise(resolve => {
    const spEl = $("#speaker"), txEl = $("#dialog-text");
    const s = SPK[spk] || SPK.none;
    renderSpeakerName(s);
    txEl.replaceChildren();
    txEl.scrollTop = 0;
    txEl.setAttribute("aria-label", text);
    showDialogBox(true);
    $("#dialog-next").style.display = "none";
    let i = 0;
    let lastFrame = 0;
    let elapsed = 0;
    let finished = false;
    G.typing = true;
    const chars = splitDialogGraphemes(text);
    const visibleText = document.createTextNode("");
    const cursor = document.createElement("span");
    cursor.className = "cursor";
    cursor.setAttribute("aria-hidden", "true");
    txEl.append(visibleText, cursor);
    stopDialogTypingTimer();

    const typeFrame = timestamp => {
      if (finished || !G.typing) return;
      if (!lastFrame) lastFrame = timestamp;
      elapsed += Math.min(100, timestamp - lastFrame);
      lastFrame = timestamp;
      const interval = Math.max(10, Number(activeSettings.textSpeed) || 40);
      while (elapsed >= interval && i < chars.length) {
        elapsed -= interval;
        i += 1;
      }
      visibleText.data = chars.slice(0, i).join("");
      if (i >= chars.length) {
        finishTyping();
        return;
      }
      G.typeTimer = requestAnimationFrame(typeFrame);
    };
    G.typeTimer = requestAnimationFrame(typeFrame);

    function finishTyping() {
      if (finished) return;
      finished = true;
      stopDialogTypingTimer();
      renderDialogText(txEl, text);
      G.typing = false;
      $("#dialog-next").style.display = "block";
      clearTimeout(G.autoDialogTimer);
      if (activeSettings.autoPlay) {
        const waiter = G.dialogWaiter;
        scheduleDialogAutoAdvance(waiter, dialogAutoReadingDelay(text));
      }
    }
    G.dialogWaiter = () => {
      clearTimeout(G.autoDialogTimer);
      if (G.typing) { finishTyping(); return; }
      G.dialogWaiter = null;
      resolve();
    };
  });
}
function filterInvestigatorDialog(lines) {
  if (!activeSettings.investigatorMode || !Array.isArray(lines)) return Array.isArray(lines) ? lines : [];
  const kept = [];
  for (const line of lines) {
    if (!Array.isArray(line) || line.length < 2) continue;
    const [spk, raw] = line;
    const text = String(raw || "").trim();
    if (!text) continue;
    // 调查者模式：保留角色对白与带关键信息的短旁白，跳过纯氛围过渡句。
    if (spk !== "none" && spk !== "inner") {
      kept.push(line);
      continue;
    }
    if (text.length <= 18 || /规则|真相|遗像|诡|纸车|气味|味道|线索|任务|死亡|镜面|薄荷|记录|通道/.test(text)) {
      kept.push(line);
    }
  }
  return kept.length ? kept : lines.slice(0, Math.min(2, lines.length));
}

async function runDialog(lines, visuals = []) {
  const run = window.GuiweiRun?.current();
  const pages = normalizeDialogPages(filterInvestigatorDialog(lines));
  for (let index = 0; index < pages.length; index += 1) {
    if (run && !window.GuiweiRun.isCurrent(run)) return;
    const [spk, text] = pages[index];
    const visual = visuals[index];
    if (visual && G.curScene) {
      const source = typeof visual === "string" ? visual : visual.image;
      if (source) setArt(G.curScene.art, G.curScene.id, source, visual.alt || "");
    }
    const pending = typeLine(spk, text);
    await (run ? window.GuiweiRun.wait(pending, run) : pending);
  }
}
/* 点击/按键推进对白 */
function advanceDialog() { if (G.dialogWaiter) { Aud.sfx("click"); G.dialogWaiter(); } }
