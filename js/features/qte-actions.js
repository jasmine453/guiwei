/* ============================================================
   QTE 动作层：焦点陷阱、点按 / 长按 / 滑动、结果结算
   依赖：G, $, Aud, wait, runDialog, hapticPulse,
   triggerScreenShake, flashBlack, activeSettings, QTEChase,
   createVisibilityPausedClock helpers local
   ============================================================ */
"use strict";

/* ------------------ QTE ------------------ */
let qteReturnFocus = null;
let qteFocusTrapHandler = null;
let activeQTESession = null;
let qteFocusRestoreFrame = 0;

function qteFocusableControls(veil) {
  return [...veil.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  )].filter(control => (
    !control.hidden
    && control.getAttribute("aria-hidden") !== "true"
    && control.getClientRects().length > 0
  ));
}

function openQTEAccessibility() {
  cancelAnimationFrame(qteFocusRestoreFrame);
  qteFocusRestoreFrame = 0;
  const veil = $("#qte-veil");
  if (!veil) return;
  qteReturnFocus = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
    ? document.activeElement
    : null;
  veil.setAttribute("aria-hidden", "false");
  if (qteFocusTrapHandler) document.removeEventListener("keydown", qteFocusTrapHandler);
  qteFocusTrapHandler = event => {
    if (event.key !== "Tab" || !veil.classList.contains("open")) return;
    const controls = qteFocusableControls(veil);
    if (!controls.length) {
      event.preventDefault();
      veil.focus({ preventScroll: true });
      return;
    }
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (!veil.contains(document.activeElement)) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  };
  document.addEventListener("keydown", qteFocusTrapHandler);
}

function closeQTEAccessibility() {
  const veil = $("#qte-veil");
  if (veil) veil.setAttribute("aria-hidden", "true");
  if (qteFocusTrapHandler) document.removeEventListener("keydown", qteFocusTrapHandler);
  qteFocusTrapHandler = null;
  const returnTarget = qteReturnFocus;
  qteReturnFocus = null;
  if (returnTarget && document.contains(returnTarget)) {
    qteFocusRestoreFrame = requestAnimationFrame(() => {
      qteFocusRestoreFrame = 0;
      if (veil?.classList.contains("open")) return;
      if (returnTarget.getClientRects().length > 0) returnTarget.focus({ preventScroll: true });
    });
  }
}

function createVisibilityPausedClock() {
  const startedAt = performance.now();
  let pausedAt = document.hidden ? startedAt : null;
  let pausedTotal = 0;
  let disposed = false;
  const onVisibilityChange = () => {
    const now = performance.now();
    if (document.hidden) {
      if (pausedAt == null) pausedAt = now;
    } else if (pausedAt != null) {
      pausedTotal += Math.max(0, now - pausedAt);
      pausedAt = null;
    }
  };
  document.addEventListener("visibilitychange", onVisibilityChange);
  return {
    elapsed(now = performance.now()) {
      const effectiveNow = pausedAt == null ? now : pausedAt;
      return Math.max(0, effectiveNow - startedAt - pausedTotal);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
    },
  };
}

function setQTEFocus(on) {
  const stage = $("#stage");
  if (!stage) return;
  stage.classList.toggle("qte-focus", !!on);
  if (on) showDialogBox(false);
}

function setQTEPrompt(text) {
  const prompt = $("#qte-prompt");
  if (!prompt) return;
  prompt.textContent = text || "";
  prompt.removeAttribute("aria-label");
}

async function playQTE(beat, { signal = window.GuiweiRun?.current()?.signal } = {}) {
  if (signal?.aborted) return false;
  const storyMini = typeof StoryMiniGames !== "undefined"
    ? StoryMiniGames.resolve(G.curScene && G.curScene.id, beat)
    : null;
  // A multi-stage story game consumes the later QTE beats in the same scene.
  // Return silently so the player does not see another prompt seconds later.
  if (storyMini && storyMini.skip) return true;

  activeQTESession?.cancel();
  const controller = new AbortController();
  let resolveCancelled;
  const cancelled = new Promise(resolve => { resolveCancelled = resolve; });
  let closed = false;
  const session = { cancel };
  activeQTESession = session;
  const current = () => activeQTESession === session && !controller.signal.aborted;
  const closeView = () => {
    if (closed || activeQTESession !== session) return;
    closed = true;
    const veil = $("#qte-veil");
    veil.classList.remove("qte-ready", "has-backdrop", "qte-chase-mode", "qte-story-game-mode", "qte-mode-shake", "open");
    const chaseBoard = $("#qte-chase-board");
    if (chaseBoard) chaseBoard.hidden = true;
    $("#qte-backdrop").removeAttribute("src");
    if (typeof StoryMiniGames !== "undefined") StoryMiniGames.clear();
    if (typeof QTERedesign !== "undefined") QTERedesign.clear();
    setQTEFocus(false);
    closeQTEAccessibility();
  };
  function cancel() {
    controller.abort();
    closeView();
    resolveCancelled(false);
  }
  const onPageExit = () => {
    if (signal && window.GuiweiRun?.current()?.signal === signal) {
      window.GuiweiRun.cancel("qte-page-exit");
    }
    cancel();
  };
  signal?.addEventListener("abort", cancel, { once: true });
  window.addEventListener("pagehide", onPageExit);
  window.addEventListener("beforeunload", onPageExit);
  try {
    setQTEFocus(true);
    openQTEAccessibility();
    const actionKind = getQTEActionKind(beat);
    const miniKind = storyMini
      ? storyMini.game.id
      : (typeof QTERedesign !== "undefined" ? QTERedesign.present(beat, actionKind) : "rhythm");
    const mode = beat.mode || (miniKind === "precision" ? "hold" : (miniKind === "carry" ? "slide" : "tap"));
    const runtime = { G, settings: activeSettings, Aud, setQTEPrompt, signal: controller.signal };
    let pending;
    if (storyMini && typeof StoryMiniGames !== "undefined") {
      pending = StoryMiniGames.play(beat, runtime, storyMini);
    } else if (mode === "chase" && typeof QTEChase !== "undefined") {
      pending = QTEChase.play(beat, runtime);
    } else if (mode === "shake") {
      pending = window.GuiweiShakeCounterattack.play(beat, runtime);
    } else if (mode === "hold") pending = playQTEHold(beat, runtime);
    else if (mode === "slide") pending = playQTESlide(beat, runtime);
    else pending = playQTETap(beat, runtime);
    const result = await Promise.race([pending, cancelled]);
    if (!current()) return false;
    closeView();
    return await Promise.race([
      finishQTEResult(beat, result, { signal: controller.signal }), cancelled,
    ]);
  } finally {
    // A cancelled player's promise may resolve after a new QTE has opened.
    // Only its owner may clear the shared overlay or restore keyboard focus.
    closeView();
    signal?.removeEventListener("abort", cancel);
    window.removeEventListener("pagehide", onPageExit);
    window.removeEventListener("beforeunload", onPageExit);
    controller.abort();
    if (activeQTESession === session) activeQTESession = null;
  }
}
function getQTEActionKind(beat) {
  if (beat.actionKind) return beat.actionKind;
  const cue = `${beat.core || ""} ${beat.prompt || ""}`;
  if (/刺杀|刺击|夺刀|小刀|刀锋/.test(cue)) return "knife";
  if (/反击|攻击|出拳|挥拳|拳头/.test(cue)) return "attack";
  if (/闪避|闪开|躲开|侧闪/.test(cue)) return "dodge";
  return "";
}

function triggerScreenShake(kind = "micro") {
  if (activeSettings.screenShake === false || document.body.classList.contains("reduce-screen-shake")) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const stage = $("#stage");
  if (!stage) return;
  const cls = kind === "impact" ? "qte-shake-impact" : "qte-shake-micro";
  stage.classList.remove("qte-shake-micro", "qte-shake-impact");
  void stage.offsetWidth;
  stage.classList.add(cls);
  setTimeout(() => stage.classList.remove(cls), kind === "impact" ? 200 : 90);
}

function setQTEBackdrop(beat, actionKind) {
  const veil = $("#qte-veil");
  const image = $("#qte-backdrop");
  if (!image) return;
  const sceneId = G.curScene && G.curScene.id;
  const src = beat.background
    || (actionKind && sceneId && typeof sceneImageFor === "function" ? sceneImageFor(sceneId) : "");
  veil.classList.toggle("has-backdrop", !!src);
  if (src) image.src = src;
  else image.removeAttribute("src");
}

function qteLanePattern(kind, count, cue) {
  const total = Math.max(1, Number(count) || 1);
  const fixed = {
    dodge: ["left", "right", "left", "right"],
    strike: ["left", "right", "right", "left"],
    brace: ["left", "left", "right", "right"],
    pull: ["left", "right"],
  };
  const base = fixed[kind];
  if (base) return Array.from({ length: total }, (_, index) => base[index % base.length]);
  const text = String(cue || kind || "rhythm");
  let seed = 0;
  for (let index = 0; index < text.length; index++) seed = (seed * 33 + text.charCodeAt(index)) >>> 0;
  return Array.from({ length: total }, (_, index) => ((seed >>> (index % 16)) & 1) ? "right" : "left");
}

function qteLaneVerb(kind, fallback) {
  return ({ dodge: "闪避", strike: fallback || "反击", brace: "稳住", pull: "回拽", rhythm: "节拍" })[kind] || fallback || "行动";
}

async function playQTETap(beat, { signal } = {}) {
  if (signal?.aborted) return false;
  const veil = $("#qte-veil");
  const actionKind = getQTEActionKind(beat);
  const miniKind = typeof QTERedesign !== "undefined" ? QTERedesign.present(beat, actionKind) : "rhythm";
  const laneGame = miniKind !== "hunt";
  const lanePattern = qteLanePattern(miniKind, beat.taps, `${beat.prompt || ""}|${beat.core || ""}`);
  veil.classList.remove("qte-mode-slide", "qte-mode-hold", "qte-action-mode", "qte-kind-dodge", "qte-kind-attack", "qte-kind-knife", "qte-kind-strike", "qte-kind-brace", "qte-kind-pull", "qte-kind-rhythm");
  if (laneGame) veil.classList.add("qte-action-mode", "qte-kind-" + (actionKind || miniKind));
  setQTEBackdrop(beat, actionKind);
  setQTEPrompt(beat.prompt);
  $("#qte-core").textContent = beat.core;
  const actionControls = $("#qte-action-controls");
  const actionButtons = Array.from(actionControls.querySelectorAll(".qte-action-btn"));
  const actionCount = $("#qte-action-count");
  const actionTimer = $("#qte-action-timer i");
  actionControls.setAttribute("aria-hidden", laneGame ? "false" : "true");
  if (laneGame) {
    const label = qteLaneVerb(miniKind, actionKind === "knife" ? (beat.core || "夺腕") : beat.core);
    const art = typeof QTERedesign !== "undefined"
      ? (QTERedesign.ART[miniKind] || QTERedesign.ART.rhythm)
      : "assets/images/used/components/057.webp";
    $("#qte-action-left-img").src = art;
    $("#qte-action-right-img").src = art;
    actionButtons[0].dataset.qteDirection = "left";
    actionButtons[1].dataset.qteDirection = "right";
    actionButtons[0].setAttribute("aria-label", "向左" + label);
    actionButtons[1].setAttribute("aria-label", "向右" + label);
    actionCount.textContent = "0 / " + beat.taps;
    actionTimer.style.transform = "scaleX(1)";
    actionButtons.forEach(button => button.classList.toggle("is-required", button.dataset.qteDirection === lanePattern[0]));
  }
  const ringPath = $("#qte-ring-fg");
  veil.classList.add("open");
  const ringWrap = $("#qte-ring-wrap");
  const initialTarget = laneGame
    ? (actionButtons.find(button => button.classList.contains("is-required")) || actionButtons[0])
    : ringWrap;
  if (!laneGame) {
    ringWrap.tabIndex = 0;
    ringWrap.setAttribute("role", "button");
    ringWrap.setAttribute("aria-label", (beat.core || "行动") + "。点击目标，或按空格、回车。");
  }
  const focusFrame = requestAnimationFrame(() => initialTarget?.focus({ preventScroll: true }));
  Aud.sfx("qteStart");
  Aud.vibe([60, 40, 60, 40, 120]);

  let taps = 0;
  const scale = activeSettings.qteAssist ? 1.45 : 1;
  const total = (beat.time || 3.5) * 1000 * scale;
  const clock = createVisibilityPausedClock();
  const R = 46, CIRC = 2 * Math.PI * R;
  ringPath.style.strokeDasharray = CIRC;
  ringPath.style.strokeDashoffset = "0";

  const result = await new Promise(resolve => {
    const wrap = ringWrap;
    const targets = laneGame ? actionButtons : [wrap];
    let settled = false;
    let raf = 0;
    const feedbackTimers = new Set();
    const cleanup = () => {
      cancelAnimationFrame(focusFrame);
      cancelAnimationFrame(raf);
      feedbackTimers.forEach(clearTimeout);
      signal?.removeEventListener("abort", onAbort);
      targets.forEach(target => target.removeEventListener("pointerdown", handler));
      window.removeEventListener("keydown", onKeyDown);
      actionButtons.forEach(button => button.classList.remove("is-required", "is-wrong"));
      clock.dispose();
      actionControls.setAttribute("aria-hidden", "true");
      veil.classList.remove("open", "qte-action-mode", "qte-kind-dodge", "qte-kind-attack", "qte-kind-knife", "qte-kind-strike", "qte-kind-brace", "qte-kind-pull", "qte-kind-rhythm", "has-backdrop");
      $("#qte-backdrop").removeAttribute("src");
    };
    const settle = value => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };
    const onAbort = () => settle(false);
    const eventDirection = ev => {
      if (ev.currentTarget && ev.currentTarget.dataset) return ev.currentTarget.dataset.qteDirection || "";
      if (["ArrowLeft", "a", "A"].includes(ev.key)) return "left";
      if (["ArrowRight", "d", "D"].includes(ev.key)) return "right";
      return "";
    };
    const refreshRequired = () => {
      if (!laneGame || taps >= lanePattern.length) return;
      const expected = lanePattern[taps];
      actionButtons.forEach(button => button.classList.toggle("is-required", button.dataset.qteDirection === expected));
    };
    const handler = ev => {
      if (settled) return;
      ev.preventDefault?.();
      ev.stopPropagation?.();
      if (laneGame) {
        const expected = lanePattern[Math.min(taps, lanePattern.length - 1)];
        const actual = eventDirection(ev);
        if (actual !== expected) {
          const wrong = actionButtons.find(button => button.dataset.qteDirection === actual);
          if (wrong) {
            wrong.classList.add("is-wrong");
            const timer = setTimeout(() => {
              feedbackTimers.delete(timer);
              if (!settled) wrong.classList.remove("is-wrong");
            }, 150);
            feedbackTimers.add(timer);
          }
          actionCount.textContent = "方向错了 · " + taps + " / " + beat.taps;
          Aud.sfx("qteFail");
          return;
        }
      }
      taps++;
      Aud.sfx("qteTap"); Aud.vibe(25);
      triggerScreenShake("micro");
      if (laneGame) {
        actionCount.textContent = taps + " / " + beat.taps;
        refreshRequired();
      } else {
        $("#qte-core").textContent = beat.core + " " + taps + "/" + beat.taps;
        if (miniKind === "hunt" && typeof QTERedesign !== "undefined") QTERedesign.setHuntStep(taps);
      }
      if (taps >= beat.taps) settle(true);
    };
    const onKeyDown = ev => {
      if (laneGame) {
        if (!["ArrowLeft", "ArrowRight", "a", "A", "d", "D"].includes(ev.key)) return;
      } else if (![" ", "Enter"].includes(ev.key) || ev.repeat) return;
      ev.preventDefault();
      handler(ev);
    };
    targets.forEach(target => target.addEventListener("pointerdown", handler));
    window.addEventListener("keydown", onKeyDown);
    signal?.addEventListener("abort", onAbort, { once: true });
    const tick = () => {
      if (settled) return;
      const p = clock.elapsed() / total;
      const remaining = Math.max(0, 1 - p);
      actionTimer.style.transform = `scaleX(${Math.max(0, 1 - p)})`;
      if (typeof QTERedesign !== "undefined") QTERedesign.setProgress(remaining, p);
      if (p >= 1) { settle(false); return; }
      ringPath.style.strokeDashoffset = CIRC * p;
      if (!settled) raf = requestAnimationFrame(tick);
    };
    tick();
  });

  return result;
}

async function playQTEHold(beat, { signal } = {}) {
  if (signal?.aborted) return false;
  const veil = $("#qte-veil");
  const actionKind = getQTEActionKind(beat);
  if (typeof QTERedesign !== "undefined") QTERedesign.present({ ...beat, mode: "hold" }, actionKind);
  veil.classList.remove("qte-mode-slide", "qte-action-mode", "qte-kind-dodge", "qte-kind-attack");
  veil.classList.add("qte-mode-hold", "open");
  setQTEPrompt(beat.prompt);
  $("#qte-core").textContent = beat.core || "按住";
  const ringPath = $("#qte-ring-fg");
  const wrap = $("#qte-ring-wrap");
  wrap.tabIndex = 0;
  wrap.setAttribute("role", "button");
  wrap.setAttribute("aria-label", (beat.core || "按住") + "。鼠标或触屏按住；键盘按住空格或回车，到金色区间松开。");
  const focusFrame = requestAnimationFrame(() => wrap.focus());
  Aud.sfx("qteStart");
  const scale = activeSettings.qteAssist ? 1.45 : 1;
  const total = (beat.time || 3.5) * 1000 * scale;
  const R = 46, CIRC = 2 * Math.PI * R;
  ringPath.style.strokeDasharray = CIRC;
  let holding = false;
  let ok = false;

  const result = await new Promise(resolve => {
    const clock = createVisibilityPausedClock();
    const assistThreshold = Math.min(900, total * 0.62);
    let assistStartedAt = null;
    let settled = false;
    let raf = 0;
    const onDown = ev => {
      ev.preventDefault?.();
      ev.stopPropagation?.();
      if (holding || settled) return;
      holding = true;
      wrap.classList.add("qte-hold-charging");
      wrap.setAttribute("aria-pressed", "true");
      if (activeSettings.holdAssist) assistStartedAt = clock.elapsed();
    };
    const onUp = ev => {
      ev.preventDefault?.();
      ev.stopPropagation?.();
      if (activeSettings.holdAssist) return;
      if (!holding || settled) return;
      holding = false;
      wrap.classList.remove("qte-hold-charging", "qte-hold-sweet");
      wrap.setAttribute("aria-pressed", "false");
      const p = clock.elapsed() / total;
      ok = p >= 0.52 && p <= 0.88;
      settle(ok);
    };
    const onKeyDown = ev => {
      if (![" ", "Enter"].includes(ev.key) || ev.repeat) return;
      onDown(ev);
    };
    const onKeyUp = ev => {
      if (![" ", "Enter"].includes(ev.key)) return;
      onUp(ev);
    };
    const cleanup = () => {
      cancelAnimationFrame(focusFrame);
      cancelAnimationFrame(raf);
      signal?.removeEventListener("abort", onAbort);
      clock.dispose();
      wrap.removeEventListener("pointerdown", onDown);
      wrap.removeEventListener("pointerup", onUp);
      wrap.removeEventListener("pointerleave", onUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      wrap.classList.remove("qte-hold-charging", "qte-hold-sweet");
      wrap.removeAttribute("aria-pressed");
      veil.classList.remove("open", "qte-mode-hold");
    };
    const settle = value => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };
    const onAbort = () => settle(false);
    wrap.addEventListener("pointerdown", onDown);
    wrap.addEventListener("pointerup", onUp);
    wrap.addEventListener("pointerleave", onUp);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    signal?.addEventListener("abort", onAbort, { once: true });
    const tick = () => {
      if (settled || ok || !veil.classList.contains("open")) return;
      const elapsed = clock.elapsed();
      if (activeSettings.holdAssist && holding && assistStartedAt != null && elapsed - assistStartedAt >= assistThreshold) {
        holding = false;
        ok = true;
        settle(true);
        return;
      }
      const p = Math.min(1, elapsed / total);
      ringPath.style.strokeDashoffset = CIRC * (1 - p);
      if (typeof QTERedesign !== "undefined") QTERedesign.setProgress(1 - p, p);
      if (holding && p >= 0.52 && p <= 0.88) wrap.classList.add("qte-hold-sweet");
      else wrap.classList.remove("qte-hold-sweet");
      if (p >= 1) {
        holding = false;
        ok = false;
        settle(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
  });

  return result;
}

function bindQTESlidePointer(knob, updateKnob) {
  let dragging = false;
  let pointerId = null;
  let startX = 0;
  let baseLeft = 0;
  let globalListenersBound = false;

  const removeGlobalListeners = () => {
    if (!globalListenersBound) return;
    globalListenersBound = false;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
  };
  const releasePointer = () => {
    if (pointerId == null) return;
    try {
      if (knob.hasPointerCapture?.(pointerId)) knob.releasePointerCapture(pointerId);
    } catch (_) { /* capture may already be gone */ }
  };
  const finishDrag = ev => {
    if (!dragging || (ev?.pointerId != null && pointerId != null && ev.pointerId !== pointerId)) return;
    dragging = false;
    releasePointer();
    pointerId = null;
    removeGlobalListeners();
  };
  const onMove = ev => {
    if (!dragging || (pointerId != null && ev.pointerId != null && ev.pointerId !== pointerId)) return;
    ev.preventDefault?.();
    updateKnob(baseLeft + (ev.clientX - startX));
  };
  const onUp = ev => finishDrag(ev);
  const onCancel = ev => finishDrag(ev);
  const onDown = ev => {
    if (ev.isPrimary === false || (ev.button != null && ev.button !== 0)) return;
    ev.preventDefault?.();
    dragging = true;
    pointerId = ev.pointerId;
    startX = ev.clientX;
    baseLeft = knob.offsetLeft;
    if (!globalListenersBound) {
      globalListenersBound = true;
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    }
    try { knob.setPointerCapture?.(ev.pointerId); } catch (_) { /* global listeners provide the fallback */ }
  };

  knob.addEventListener("pointerdown", onDown);
  return () => {
    dragging = false;
    releasePointer();
    pointerId = null;
    removeGlobalListeners();
    knob.removeEventListener("pointerdown", onDown);
  };
}

async function playQTESlide(beat, { signal } = {}) {
  if (signal?.aborted) return false;
  const veil = $("#qte-veil");
  if (typeof QTERedesign !== "undefined") QTERedesign.present({ ...beat, mode: "slide" }, getQTEActionKind(beat));
  veil.classList.remove("qte-mode-hold", "qte-action-mode", "qte-kind-dodge", "qte-kind-attack");
  veil.classList.add("qte-mode-slide", "open");
  setQTEPrompt(beat.prompt);
  $("#qte-core").textContent = beat.core || "拖动";
  const track = $("#qte-slide-track");
  const knob = $("#qte-slide-knob");
  Aud.sfx("qteStart");
  const scale = activeSettings.qteAssist ? 1.45 : 1;
  const total = (beat.time || 3.8) * 1000 * scale;
  knob.style.left = "0px";
  knob.tabIndex = 0;
  knob.setAttribute("role", "slider");
  knob.setAttribute("aria-label", (beat.core || "拖动") + "。拖动物件，或使用左右方向键。");
  knob.setAttribute("aria-valuemin", "0");
  knob.setAttribute("aria-valuemax", "100");
  knob.setAttribute("aria-valuenow", "0");
  const focusFrame = requestAnimationFrame(() => knob.focus());
  let ok = false;

  const result = await new Promise(resolve => {
    const clock = createVisibilityPausedClock();
    const maxX = track.clientWidth - knob.clientWidth;
    let settled = false;
    let raf = 0;
    const updateKnob = x => {
      const clamped = Math.max(0, Math.min(maxX, x));
      knob.style.left = clamped + "px";
      knob.setAttribute("aria-valuenow", String(Math.round(maxX > 0 ? clamped / maxX * 100 : 0)));
    };
    const cleanupPointer = bindQTESlidePointer(knob, updateKnob);
    const onKeyDown = ev => {
      const forward = ["ArrowRight", "d", "D", "End"].includes(ev.key);
      const backward = ["ArrowLeft", "a", "A", "Home"].includes(ev.key);
      if (!forward && !backward) return;
      ev.preventDefault();
      if (ev.key === "End") updateKnob(maxX);
      else if (ev.key === "Home") updateKnob(0);
      else updateKnob(knob.offsetLeft + (forward ? 1 : -1) * Math.max(18, maxX * 0.18));
    };
    const cleanup = () => {
      cancelAnimationFrame(focusFrame);
      cancelAnimationFrame(raf);
      signal?.removeEventListener("abort", onAbort);
      cleanupPointer();
      clock.dispose();
      knob.removeEventListener("keydown", onKeyDown);
      veil.classList.remove("open", "qte-mode-slide");
    };
    const settle = value => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };
    const onAbort = () => settle(false);
    knob.addEventListener("keydown", onKeyDown);
    signal?.addEventListener("abort", onAbort, { once: true });
    const tick = () => {
      if (settled) return;
      const p = clock.elapsed() / total;
      const ratio = maxX > 0 ? knob.offsetLeft / maxX : 0;
      if (typeof QTERedesign !== "undefined") QTERedesign.setProgress(Math.max(0, 1 - p), p);
      if (ratio >= 0.82) { ok = true; settle(true); return; }
      if (p >= 1) { settle(false); return; }
      if (!settled) raf = requestAnimationFrame(tick);
    };
    tick();
  });

  return result;
}

async function finishQTEResult(beat, result, { signal } = {}) {
  if (signal?.aborted) return false;
  if (result) {
    Aud.sfx(beat.core === "反击" ? "qteCounter" : "qteOk");
    hapticPulse([12, 24, 12]);
    triggerScreenShake("impact");
    if (beat.okText) await runDialog([["none", beat.okText]]);
  } else if (!beat.optional) {
    Aud.sfx("qteFail"); Aud.vibe([200, 80, 200]);
    triggerScreenShake("impact");
    flashBlack(160);
    if (beat.failText) await runDialog([["none", beat.failText]]);
  } else {
    if (beat.failText) await runDialog([["none", beat.failText]]);
  }
  return signal?.aborted ? false : result;
}
