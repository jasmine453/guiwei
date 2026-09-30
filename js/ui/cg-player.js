/* ============================================================
   CG 播放器：切图、热点、跳过与已读记忆
   依赖：G, $, Aud, wait, clearHotspots, activeSettings
   ============================================================ */
"use strict";

/* ------------------ CG：切图 + 语音 ------------------ */
const CG_SEEN_STORAGE_KEY = "guiwei_cg_seen_v1";
const CG_TIMING = window.GuiweiTiming?.cg || {};
const CG_FIRST_VIEW_GUARD_MS = Number(CG_TIMING.firstViewGuardMs) || 700;
const CG_REPLAY_GUARD_MS = Number(CG_TIMING.replayGuardMs) || 450;
const CG_LONG_PRESS_MS = Number(CG_TIMING.longPressMs) || 620;
const CG_DEFAULT_STEP_MS = Number(CG_TIMING.defaultStepMs) || 1800;
const CG_MIN_EXPLICIT_STEP_MS = Number(CG_TIMING.minimumExplicitStepMs) || 700;
const CG_CROSSFADE_MS = 0;
const CG_FADE_IN_SETTLE_MS = 0;

function getSeenCgIds() {
  try {
    const value = JSON.parse(localStorage.getItem(CG_SEEN_STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value.filter(id => typeof id === "string").slice(-80) : [];
  } catch (_) {
    return [];
  }
}

function hasSeenCg(seq) {
  return !!seq && getSeenCgIds().includes(seq);
}

function markCgSeen(seq) {
  if (!seq) return;
  try {
    const ids = getSeenCgIds().filter(id => id !== seq);
    ids.push(seq);
    localStorage.setItem(CG_SEEN_STORAGE_KEY, JSON.stringify(ids.slice(-80)));
  } catch (_) {}
}

function loadCgImage(img, src, preserveOpacity = false, run = GuiweiRun.current()) {
  if (!GuiweiRun.isCurrent(run)) return Promise.resolve(false);
  return new Promise(resolve => {
    let settled = false;
    let off = () => {};
    const finish = ok => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      off();
      if (img.onload === loaded) img.onload = null;
      if (img.onerror === failed) img.onerror = null;
      resolve(GuiweiRun.isCurrent(run) && ok);
    };
    const loaded = () => finish(true);
    const failed = () => finish(false);
    const timeout = setTimeout(() => finish(false), 5000);
    img.onload = loaded;
    img.onerror = failed;
    off = GuiweiRun.onCancel(failed, run);
    if (!preserveOpacity) img.style.opacity = "0";
    img.src = src;
    if (img.complete) queueMicrotask(() => finish(img.naturalWidth > 0));
  });
}

function preloadCgImages(steps, run = GuiweiRun.current()) {
  if (!GuiweiRun.isCurrent(run)) return Promise.resolve();
  const sources = [...new Set(
    steps
      .map(step => step && step.image)
      .filter(Boolean),
  )];
  return Promise.allSettled(sources.map(src => new Promise(resolve => {
    const image = new Image();
    let settled = false;
    let off = () => {};
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      off();
      image.onload = null;
      image.onerror = null;
      resolve();
    };
    const timeout = setTimeout(finish, 3500);
    off = GuiweiRun.onCancel(finish, run);
    image.onload = finish;
    image.onerror = finish;
    image.decoding = "async";
    image.src = src;
    if (image.complete) queueMicrotask(finish);
  })));
}

function waitForCgAction({
  veil,
  hint,
  holdMs,
  guardMs,
  skippable,
  seen,
  index,
  total,
  imageFailed,
  minimumStepMs = CG_DEFAULT_STEP_MS,
  run = GuiweiRun.current(),
}) {
  if (!GuiweiRun.isCurrent(run)) return Promise.resolve("cancel");
  return new Promise(resolve => {
    let settled = false;
    let ready = false;
    let longPressTimer = null;
    let off = () => {};
    const progress = `${index + 1}/${total}`;
    const fallback = imageFailed ? "画面未载入 · " : "";
    if (hint) {
      hint.textContent = imageFailed ? `${fallback}${progress}` : "";
      hint.style.display = imageFailed ? "" : "none";
    }
    const cleanup = () => {
      off();
      clearTimeout(autoTimer);
      clearTimeout(readyTimer);
      clearTimeout(longPressTimer);
      veil.removeEventListener("click", onClick);
      veil.removeEventListener("pointerdown", onPointerDown);
      veil.removeEventListener("pointerup", cancelLongPress);
      veil.removeEventListener("pointercancel", cancelLongPress);
      veil.removeEventListener("pointerleave", cancelLongPress);
      veil.classList.remove("cg-holding");
    };
    const finish = (action = "advance") => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(action);
    };
    const onClick = event => {
      if (settled || !GuiweiRun.isCurrent(run) || !skippable || !ready) return;
      event.preventDefault();
      finish("advance");
    };
    const cancelLongPress = () => {
      if (settled) return;
      clearTimeout(longPressTimer);
      longPressTimer = null;
      veil.classList.remove("cg-holding");
    };
    const onPointerDown = () => {
      if (settled || !GuiweiRun.isCurrent(run) || !skippable || !seen || !ready) return;
      cancelLongPress();
      veil.classList.add("cg-holding");
      longPressTimer = setTimeout(() => finish("skip-all"), CG_LONG_PRESS_MS);
    };
    veil.dataset.cgReady = "false";
    const readyTimer = setTimeout(() => {
      if (settled || !GuiweiRun.isCurrent(run)) return;
      ready = true;
      veil.dataset.cgReady = "true";
    }, Math.max(0, guardMs));
    const autoTimer = setTimeout(() => finish("advance"), Math.max(minimumStepMs, guardMs, holdMs));
    off = GuiweiRun.onCancel(() => finish("cancel"), run);
    if (skippable) {
      veil.addEventListener("click", onClick);
      veil.addEventListener("pointerdown", onPointerDown);
      veil.addEventListener("pointerup", cancelLongPress);
      veil.addEventListener("pointercancel", cancelLongPress);
      veil.addEventListener("pointerleave", cancelLongPress);
    }
  });
}

function placeCgHotspot(hotspot, spec) {
  if (!hotspot || !spec || !Array.isArray(spec.rect)) return false;
  const [x, y, width, height] = spec.rect.map(value => Number(value) || 0);
  hotspot.style.setProperty("--cg-hotspot-x", `${x}%`);
  hotspot.style.setProperty("--cg-hotspot-y", `${y}%`);
  hotspot.style.setProperty("--cg-hotspot-w", `${width}%`);
  hotspot.style.setProperty("--cg-hotspot-h", `${height}%`);
  const label = spec.label || "查看画面中的线索";
  hotspot.setAttribute("aria-label", label);
  hotspot.dataset.label = label;
  hotspot.hidden = false;
  return true;
}

function waitForCgHotspotAction({ veil, hotspot, hint, holdMs, guardMs, run = GuiweiRun.current() }) {
  if (!GuiweiRun.isCurrent(run)) return Promise.resolve("cancel");
  return new Promise(resolve => {
    let settled = false;
    let off = () => {};
    const label = hotspot.getAttribute("aria-label") || "画面中的线索";
    hotspot.disabled = true;
    hotspot.classList.remove("is-ready");
    if (hint) {
      hint.textContent = "先看清画面，再点击「" + label + "」";
      hint.style.display = "";
    }
    const cleanup = () => {
      off();
      clearTimeout(readyTimer);
      hotspot.removeEventListener("click", onClick);
      veil.removeEventListener("click", onOutsideClick);
    };
    const finish = (action = "advance") => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(action);
    };
    const onClick = event => {
      if (settled || !GuiweiRun.isCurrent(run)) return;
      event.preventDefault();
      if (!hotspot.disabled) finish();
    };
    const onOutsideClick = event => {
      if (settled || !GuiweiRun.isCurrent(run)) return;
      if (event.target === hotspot || hotspot.contains(event.target)) return;
      if (hint) {
        hint.textContent = "这里不能继续。请点击画面中的「" + label + "」";
        hint.style.display = "";
      }
      if (!hotspot.disabled) hotspot.focus({ preventScroll: true });
    };
    const readyTimer = setTimeout(() => {
      if (settled || !GuiweiRun.isCurrent(run)) return;
      hotspot.disabled = false;
      hotspot.classList.add("is-ready");
      if (hint) {
        hint.textContent = "点击画面中的「" + label + "」";
        hint.style.display = "";
      }
    }, Math.max(0, holdMs, guardMs));
    hotspot.addEventListener("click", onClick);
    veil.addEventListener("click", onOutsideClick);
    off = GuiweiRun.onCancel(() => finish("cancel"), run);
  });
}

async function playCg(beat) {
  const run = GuiweiRun.current();
  const alive = () => GuiweiRun.isCurrent(run);
  if (!alive()) return;
  const waiting = promise => GuiweiRun.wait(promise, run);
  const steps = beat.steps || [];
  if (!steps.length) return;

  const veil = $("#cg-veil");
  const img = $("#cg-image");
  const cap = $("#cg-caption");
  const hint = $("#cg-hint");
  const hotspot = $("#cg-hotspot");
  if (!veil || !img) return;

  const skippable = beat.skippable !== false;
  const seen = hasSeenCg(beat.seq);
  const rapid = beat.rapid === true;
  const rapidStepMs = Math.max(300, Number(beat.stepMs) || Number(CG_TIMING.rapidStepMs) || 700);
  const crossfadeMs = rapid ? 0 : CG_CROSSFADE_MS;
  const settleMs = rapid ? 30 : CG_FADE_IN_SETTLE_MS;
  let completed = false;
  let opened = false;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (!opened) return;
    if (cap) { cap.textContent = ""; cap.classList.remove("show"); }
    if (hint) { hint.textContent = ""; hint.style.display = "none"; }
    veil.classList.remove("open", "cg-black", "cg-red", "cg-zoom", "cg-holding", "cg-image-failed", "cg-hotspot-step", "cg-rapid");
    veil.style.setProperty("--cg-dim", "0");
    veil.setAttribute("aria-hidden", "true");
    delete veil.dataset.cgReady;
    delete veil.dataset.cgSeen;
    delete veil.dataset.cgStep;
    delete veil.dataset.cgImage;
    img.onload = null;
    img.onerror = null;
    img.style.opacity = "0";
    img.style.removeProperty("--cg-opacity-duration");
    img.removeAttribute("src");
    if (hotspot) {
      hotspot.hidden = true;
      hotspot.disabled = true;
      hotspot.classList.remove("is-ready");
      delete hotspot.dataset.label;
    }
  };
  const off = GuiweiRun.onCancel(cleanup, run);

  try {
  if (rapid) {
    await waiting(Promise.race([preloadCgImages(steps, run), wait(2800)]));
    if (!alive()) return;
  }
  opened = true;
  showDialogBox(false);
  clearHotspots();
  veil.dataset.cgSeen = seen ? "true" : "false";
  veil.classList.add("open");
  veil.classList.toggle("cg-rapid", rapid);
  veil.setAttribute("aria-hidden", "false");

    for (let i = 0; i < steps.length; i++) {
      if (!alive()) return;
      const step = steps[i];
      veil.dataset.cgStep = String(i + 1);
      veil.classList.toggle("cg-black", !!step.black);
      veil.classList.toggle("cg-red", !!step.red);
      veil.classList.toggle("cg-zoom", !!step.zoom);
      veil.classList.remove("cg-hotspot-step");
      veil.classList.remove("cg-image-failed");
      if (hotspot) {
        hotspot.hidden = true;
        hotspot.disabled = true;
        hotspot.classList.remove("is-ready");
      }
      if (step.dim != null) veil.style.setProperty("--cg-dim", String(step.dim));
      else veil.style.setProperty("--cg-dim", "0");

      const src = step.image
        || (step.sceneId && typeof sceneImageFor === "function" ? sceneImageFor(step.sceneId) : "");
      const cgImageName = String(src || "").split("/").pop().split("?")[0];
      if (cgImageName) veil.dataset.cgImage = cgImageName;
      else delete veil.dataset.cgImage;
      let imageFailed = false;
      if (step.fadeInMs != null) {
        const fadeInMs = Math.max(0, Number(step.fadeInMs) || 0);
        img.style.setProperty("--cg-opacity-duration", `${fadeInMs}ms`);
      } else {
        // Story images use a hard cut by default so the gray veil is never
        // exposed between two otherwise continuous frames.
        img.style.setProperty("--cg-opacity-duration", "0ms");
      }

      if (step.black || !src) {
        img.style.opacity = "0";
        img.removeAttribute("src");
      } else {
        if (img.getAttribute("src") && !rapid && crossfadeMs > 0) {
          img.style.opacity = "0";
          await waiting(wait(crossfadeMs));
          if (!alive()) return;
        }
        if (rapid) img.style.opacity = "1";
        const loaded = await loadCgImage(img, src, rapid || crossfadeMs === 0, run);
        if (!alive()) return;
        imageFailed = !loaded;
        veil.classList.toggle("cg-image-failed", imageFailed);
        if (loaded) {
          if (!rapid) await waiting(wait(settleMs));
          if (!alive()) return;
          img.style.opacity = "1";
          img.alt = step.alt || step.caption || "剧情过场画面";
        } else {
          img.style.opacity = "0";
          img.removeAttribute("src");
        }
      }

      if (cap) {
        cap.textContent = step.caption || "";
        cap.classList.toggle("show", !!step.caption);
      }

      const requestedMinMs = Number(step.minMs);
      const hasExplicitMinMs = Number.isFinite(requestedMinMs) && requestedMinMs > 0;
      const minMs = rapid
        ? Math.max(rapidStepMs, hasExplicitMinMs ? requestedMinMs : rapidStepMs)
        : hasExplicitMinMs
          ? Math.max(CG_MIN_EXPLICIT_STEP_MS, requestedMinMs)
          : CG_DEFAULT_STEP_MS;
      const stepStartedAt = performance.now();
      let voiceMs = 0;
      try {
        if (step.haptic != null && typeof Aud.vibe === "function") {
          Aud.vibe(step.haptic);
        }
        if (step.sfx && typeof Aud.sfx === "function") {
          Aud.sfx(step.sfx);
          if (typeof playHapticCue === "function") playHapticCue(step.sfx);
        }
      } catch (_) {}

      const elapsedMs = performance.now() - stepStartedAt;
      const holdMs = Math.max(0, Math.max(minMs, voiceMs) - elapsedMs);
      const guardTarget = rapid ? 0 : (seen ? CG_REPLAY_GUARD_MS : CG_FIRST_VIEW_GUARD_MS);
      const guardMs = Math.max(0, guardTarget - elapsedMs);
      const hasHotspot = !imageFailed && placeCgHotspot(hotspot, step.hotspot);
      veil.classList.toggle("cg-hotspot-step", hasHotspot);
      const action = hasHotspot
        ? await waitForCgHotspotAction({ veil, hotspot, hint, holdMs, guardMs, run })
        : await waitForCgAction({
            veil,
            hint,
            holdMs,
            guardMs,
            skippable,
            seen,
            index: i,
            total: steps.length,
            imageFailed,
            minimumStepMs: minMs,
            run,
          });
      if (!alive()) return;
      if (action === "skip-all") break;
      const fadeOutMs = Math.max(0, Number(step.fadeOutMs) || 0);
      if (!rapid && !imageFailed && fadeOutMs > 0 && img.getAttribute("src")) {
        img.style.setProperty("--cg-opacity-duration", `${fadeOutMs}ms`);
        img.style.opacity = "0";
        await waiting(wait(fadeOutMs));
        if (!alive()) return;
      }
      const blackHoldMs = Math.max(0, Number(step.blackHoldMs) || 0);
      if (blackHoldMs > 0) await waiting(wait(blackHoldMs));
      if (!alive()) return;
    }
    completed = true;
  } finally {
    off();
    if (completed && alive()) markCgSeen(beat.seq);
    cleanup();
    if (alive() && G.running && G.curScene) renderHotspots(G.curScene);
  }
}
