/* ============================================================
   限时抉择与节拍辅助：选择 / 恐惧扫描 / 线索门 / QTE 序列 / 倒计时
   依赖：G, $, Aud, wait, runDialog, playQTE, createVisibilityPausedClock,
   openBoard, renderBoard, evaluateConnection helpers, runBeats,
   envToast, bindGoalHintCollapse, goalHintMarkup, activeSettings
   ============================================================ */
"use strict";

/* ------------------ 限时抉择 ------------------ */
function renderChoiceTitle(title) {
  const host = $("#choice-title");
  const copy = String(title || "");
  const src = (window.GUIWEI_CHOICE_TITLE_ART || {})[copy];
  host.replaceChildren();
  host.setAttribute("aria-label", copy);
  host.classList.toggle("is-text-fallback", !src);

  if (src) {
    const art = document.createElement("img");
    art.className = "choice-title-art";
    art.src = src;
    art.alt = copy;
    art.draggable = false;
    host.appendChild(art);
    return;
  }

  const fallback = document.createElement("span");
  fallback.className = "choice-title-fallback";
  fallback.textContent = copy;
  host.appendChild(fallback);
}

async function playChoice(beat) {
  const run = GuiweiRun.current();
  const alive = () => GuiweiRun.isCurrent(run);
  if (!alive()) return null;
  const veil = $("#choice-veil");
  const stage = $("#stage");
  const box = $("#choice-opts");
  const timer = $("#choice-timer");
  const timeoutHint = $("#choice-timeout-hint");
  const timerTrace = timer.querySelector("i");
  const choiceTiming = window.GuiweiTiming?.choice || {};
  const authoredSeconds = Math.max(Number(choiceTiming.minimumSeconds) || 10, Number(beat.time) || 8);
  const total = authoredSeconds * (activeSettings.qteAssist ? (Number(choiceTiming.assistScale) || 1.45) : 1) * 1000;
  renderChoiceTitle(beat.title);
  box.replaceChildren();
  timerTrace.style.transform = "none";
  timerTrace.style.clipPath = "inset(0 0% 0 0)";
  timer.style.setProperty("--choice-remaining", "1");
  timer.style.setProperty("--choice-remaining-percent", "100%");
  timer.classList.remove("is-urgent");
  timer.setAttribute("aria-valuenow", "100");
  timer.dataset.remainingLabel = `${Math.ceil(total / 1000)} 秒`;
  timer.setAttribute("aria-valuetext", `剩余 ${Math.ceil(total / 1000)} 秒`);
  if (timeoutHint) {
    timeoutHint.hidden = !beat.options.some(option => option.timeout);
  }
  veil.classList.add("open");
  veil.classList.toggle("has-scene-art", !!beat.background);
  const choiceSceneArt = String(beat.background || "");
  const choiceSceneArtUrl = choiceSceneArt.startsWith("assets/")
    ? `/${choiceSceneArt}`
    : choiceSceneArt;
  if (choiceSceneArtUrl) veil.style.setProperty("--choice-scene-art", `url("${choiceSceneArtUrl}")`);
  else veil.style.removeProperty("--choice-scene-art");
  veil.setAttribute("aria-hidden", "false");
  stage.classList.add("choice-active");
  Aud.heartbeat(true, 120);
  let choiceClock = null;

  return new Promise((resolve, reject) => {
    let settled = false;
    let frame = 0;
    let closed = false;
    let off = () => {};
    const close = () => {
      if (closed) return;
      closed = true;
      cancelAnimationFrame(frame);
      choiceClock?.dispose();
      veil.classList.remove("open", "has-scene-art");
      veil.style.removeProperty("--choice-scene-art");
      veil.setAttribute("aria-hidden", "true");
      if (timeoutHint) timeoutHint.hidden = true;
      box.querySelectorAll(".choice-btn").forEach(button => { button.onclick = null; });
      stage.classList.remove("choice-active");
      Aud.heartbeat(false, 88);
    };
    const finish = value => { off(); resolve(alive() ? value : null); };
    off = GuiweiRun.onCancel(() => {
      settled = true;
      close();
      finish(null);
    }, run);
    const pick = async opt => {
      if (settled || !alive()) return;
      settled = true;
      Aud.vibe(opt && opt.timeout ? [70, 45, 90] : [18, 24, 34]);
      if (G.curScene?.id === "S08" && ["board", "cover_mirror", "pulled_aboard"].includes(opt.to)) {
        if (typeof refreshSlitReflectionState === "function") refreshSlitReflectionState("covered");
      }
      close();
      try {
      if (opt.qte) {
        const ok = await GuiweiRun.wait(playQTE(opt.qte), run);
        if (!alive()) return;
        if (ok && opt.qte.successTo) {
          finish({ ...opt, to: opt.qte.successTo });
          return;
        }
        if (!ok) {
          if (opt.qte.failDialog) await GuiweiRun.wait(runDialog(opt.qte.failDialog), run);
          if (!alive()) return;
          finish({ ...opt, to: opt.qte.failTo || opt.to });
          return;
        }
      }
      finish(opt);
      } catch (error) {
        off();
        if (alive()) reject(error); else resolve(null);
      }
    };

    const visibleOptions = beat.options.filter(option => !option.timeout);
    box.classList.toggle("choice-two-up", visibleOptions.length === 2);
    beat.options.forEach(o => {
      if (o.timeout) return;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "choice-btn" + (o.risky ? " risky" : "");
      b.textContent = o.text;
      b.onclick = () => { if (alive() && !settled) { Aud.sfx("click"); void pick(o); } };
      box.appendChild(b);
    });

    const tick = () => {
      if (settled || !alive() || !choiceClock) return;
      const progress = choiceClock.elapsed() / total;
      const remaining = Math.max(0, 1 - progress);
      const remainingSeconds = Math.max(0, Math.ceil((remaining * total) / 1000));
      timer.style.setProperty("--choice-remaining", String(remaining));
      timer.style.setProperty("--choice-remaining-percent", `${remaining * 100}%`);
      timerTrace.style.clipPath = `inset(0 ${(1 - remaining) * 100}% 0 0)`;
      timer.classList.toggle("is-urgent", remaining <= 0.26);
      timer.setAttribute("aria-valuenow", String(Math.round(remaining * 100)));
      timer.dataset.remainingLabel = `${remainingSeconds} 秒`;
      timer.setAttribute("aria-valuetext", `剩余 ${remainingSeconds} 秒`);
      if (progress >= 1) {
        const timeoutOption = beat.options.find(option => option.timeout);
        // 超时回落必须有可感知反馈，否则玩家意识不到自己错过了选择点。
        if (typeof envToast === "function") envToast("〔迟疑〕<br>你没有在时限内做出选择。", 4200);
        pick(timeoutOption || beat.options[0]);
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(() => {
      if (settled || !alive()) return;
      frame = requestAnimationFrame(() => {
      if (settled || !alive()) return;
      box.querySelector(".choice-btn")?.focus({ preventScroll: true });
      choiceClock = createVisibilityPausedClock();
      tick();
      });
    });
  });
}

function updateEscapeCountdown(label, seconds, visible) {
  const countdown = $("#escape-countdown");
  if (!countdown) return;
  const left = Math.max(0, Math.ceil(Number(seconds) || 0));
  const shouldShow = Boolean(visible && left > 0);
  countdown.hidden = !shouldShow;
  countdown.classList.toggle("is-visible", shouldShow);
  countdown.classList.toggle("is-urgent", shouldShow && left <= 60);
  if (!shouldShow) {
    countdown.removeAttribute("aria-label");
    return;
  }
  const span = countdown.querySelector("span");
  const value = countdown.querySelector("b");
  if (span) span.textContent = label || "倒计时";
  if (value) value.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  countdown.setAttribute("aria-label", `${label || "倒计时"}，剩余 ${Math.floor(left / 60)} 分 ${left % 60} 秒`);
}
