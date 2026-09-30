/* ============================================================
   场景画面：场景帧切换、环境短提示
   依赖：G, $, SCENE_ART, sceneImageFor,
   sceneRevealImageFor, sceneInteractionRevealFor,
   refreshExploreHints, fieldRecordMarkup, goalHintMarkup,
   bindGoalHintCollapse
   ============================================================ */
"use strict";

/* ------------------ 场景画面 ------------------ */
let sceneArtRevision = 0;
let pendingSceneArt = null;
const sceneRetireTimers = new Set();

function cancelScenePresentation() {
  sceneArtRevision += 1;
  if (pendingSceneArt) {
    clearTimeout(pendingSceneArt.timer);
    pendingSceneArt.frame.remove();
    pendingSceneArt = null;
  }
  sceneRetireTimers.forEach(timer => clearTimeout(timer));
  sceneRetireTimers.clear();
  clearEnvToast();
}

function setArt(key, sceneId, imageOverride = "", imageAlt = "") {
  const holder = $("#scene-holder");
  const revision = ++sceneArtRevision;
  const run = window.GuiweiRun?.current();
  if (pendingSceneArt) {
    clearTimeout(pendingSceneArt.timer);
    pendingSceneArt.frame.remove();
    pendingSceneArt = null;
  }
  const flagImage = typeof sceneFlagImageFor === "function"
    ? sceneFlagImageFor(sceneId, G.flags)
    : null;
  const imagePath = imageOverride || flagImage?.src || (typeof sceneImageFor === "function" ? sceneImageFor(sceneId) : "");
  const activeImage = holder.querySelector(".scene-frame.is-active .scene-art");
  // Several dialogue pages intentionally point at the same visual. Rebuilding
  // that identical frame on every click creates an unnecessary cross-fade.
  if (imagePath && activeImage?.getAttribute("src") === imagePath && activeImage.classList.contains("is-loaded")) return;
  const oldFrames = [...holder.querySelectorAll(".scene-frame")];
  // Do not paint the legacy SVG beneath a raster scene: it briefly flashed
  // before the final image loaded.
  const frame = document.createElement("div");
  frame.className = "scene-frame";
  // Keep the pending frame opaque and black even when an older CSS bundle is
  // cached.  The new frame stays behind the current one until its bitmap is
  // ready, so a scene cut can never expose a browser-white image/background.
  frame.style.backgroundColor = "#000";
  frame.style.zIndex = "3";
  frame.style.opacity = "0";
    // Keep a replacement frame on screen long enough to read the new image;
    // investigative cuts should feel deliberate instead of flashing by.
    frame.style.transition = "opacity .72s ease";
  let frameActivated = false;
  let loadFallbackTimer = null;
  let fallbackContent = null;
  const current = () => revision === sceneArtRevision && (!run || window.GuiweiRun.isCurrent(run));
  const activateFrame = () => {
    if (frameActivated || !frame.isConnected || !current()) return;
    frameActivated = true;
    clearTimeout(loadFallbackTimer);
    pendingSceneArt = null;
    frame.classList.add("is-active");
    frame.style.zIndex = "3";
    const retire = oldFrames.filter(old => old !== frame);
    retire.forEach(old => {
      // A retry control belongs to the frame that failed. Remove it as soon
      // as a replacement frame is ready, so a stale button cannot remain
      // clickable during the cross-fade.
      old.querySelector("#scene-art-retry")?.remove();
      old.style.zIndex = "2";
      old.style.transition = "opacity .72s ease";
      old.style.opacity = "0";
    });
    requestAnimationFrame(() => {
      if (!frame.isConnected || !current()) return;
      frame.style.opacity = "1";
    });
    const retireTimer = setTimeout(() => {
      sceneRetireTimers.delete(retireTimer);
      retire.forEach(old => old.remove());
    }, 380);
    sceneRetireTimers.add(retireTimer);
    refreshSlitReflectionState();
  };
  const showFallback = () => {
    if (!current() || !frame.isConnected) return;
    if (!fallbackContent) {
      const html = typeof SCENE_ART[key] === "function" ? SCENE_ART[key]() : "";
      fallbackContent = html ? GuiweiSafeDom.svgElement(html) : null;
      if (fallbackContent) {
        fallbackContent.classList.add("scene-svg");
        frame.prepend(fallbackContent);
      } else {
        fallbackContent = document.createElement("button");
        fallbackContent.type = "button";
        fallbackContent.id = "scene-art-retry";
        fallbackContent.className = "scene-art-retry";
        fallbackContent.textContent = "画面暂未加载，点击重试";
        // Keep recovery usable even before the shared CSS bundle is updated.
        Object.assign(fallbackContent.style, {
          position: "absolute", left: "15%", right: "15%", top: "45%", zIndex: "9",
          minHeight: "44px", padding: "12px", color: "var(--ink)",
          background: "var(--bg-panel)", pointerEvents: "auto",
        });
        fallbackContent.addEventListener("click", event => {
          event.stopPropagation();
          if (!current()) return;
          // A timed-out image may still be in the frame; remove it so retry is
          // not mistaken for the already-loaded-image fast path.
          frame.querySelector(".scene-art")?.remove();
          setArt(key, sceneId, imageOverride, imageAlt);
        });
        frame.appendChild(fallbackContent);
      }
      frame.classList.add("scene-art-fallback");
    }
    activateFrame();
  };
  if (imagePath) {
    const image = document.createElement("img");
    image.className = "scene-art";
    image.style.opacity = "0";
    image.style.transition = "none";
    image.alt = imageAlt || (!imageOverride && flagImage?.alt) || (typeof SCENE_IMAGE_ALT !== "undefined" && SCENE_IMAGE_ALT[sceneId]) || "场景美术";
    image.decoding = "async";
    image.draggable = false;
    image.addEventListener("load", () => {
      if (!current()) return;
      image.style.opacity = "1";
      image.style.transition = "opacity .46s ease";
      image.classList.add("is-loaded");
      fallbackContent?.remove();
      fallbackContent = null;
      frame.classList.remove("scene-art-fallback");
      activateFrame();
    }, { once: true });
    image.addEventListener("error", () => {
      if (!current()) return;
      image.remove();
      showFallback();
    }, { once: true });
    image.src = imagePath;
    frame.appendChild(image);
  }

  const revealPath = typeof sceneRevealImageFor === "function" ? sceneRevealImageFor(sceneId) : "";
  if (revealPath) {
    const reveal = document.createElement("img");
    reveal.className = "scene-reveal-art";
    reveal.alt = "嗅觉调查中的场景细节";
    reveal.decoding = "async";
    reveal.draggable = false;
    reveal.src = revealPath;
    frame.appendChild(reveal);
  }

  const interactionReveal = typeof sceneInteractionRevealFor === "function"
    ? sceneInteractionRevealFor(sceneId)
    : null;
  const interactionReveals = Array.isArray(interactionReveal)
    ? interactionReveal
    : (interactionReveal ? [interactionReveal] : []);
  interactionReveals.forEach(spec => {
    if (!spec || !spec.src) return;
    const reveal = document.createElement(spec.kind === "rear-window" ? "div" : "img");
    reveal.className = "scene-interaction-reveal-art";
    reveal.dataset.hotspot = spec.hotspot || "";
    reveal.alt = spec.alt || "剧情调查揭露画面";
    reveal.decoding = "async";
    reveal.draggable = false;
    if (spec.kind === "rear-window") {
      reveal.classList.add("rear-window-peek");
      reveal.setAttribute("role", "img");
      reveal.setAttribute("aria-label", spec.alt);
      const glass = document.createElement("div");
      glass.className = "rear-window-glass";
      glass.style.backgroundImage = `url("${spec.src}")`;
      reveal.appendChild(glass);
    } else reveal.src = spec.src;
    frame.appendChild(reveal);
  });

  if (sceneId === "S08" && !imageOverride) {
    const layer = document.createElement("div");
    layer.className = "slit-reflection-scene";
    layer.setAttribute("role", "img");
    for (const part of ["body"]) {
      const surface = document.createElement("div");
      surface.className = `slit-${part}`;
      const portrait = document.createElement("img");
      portrait.src = RAPID_CG_IMAGE_SOURCES[0];
      portrait.alt = part === "body" ? "女人本体仍留在电梯门内" : "金属侧板中的倒影先一步靠近";
      surface.appendChild(portrait);
      layer.appendChild(surface);
    }
    frame.appendChild(layer);
  }

  holder.prepend(frame);
  const mainImage = frame.querySelector(".scene-art");
  if (!mainImage) {
    showFallback();
  } else if (mainImage.complete && mainImage.naturalWidth) {
    mainImage.style.opacity = "1";
    mainImage.style.transition = "opacity .46s ease";
    mainImage.classList.add("is-loaded");
    activateFrame();
  } else {
    // A failed or unusually slow asset must not leave an accumulating pending
    // frame. The old scene remains visible during the grace period.
    loadFallbackTimer = setTimeout(showFallback, 3500);
    pendingSceneArt = { frame, timer: loadFallbackTimer };
  }
}

/* Only mapped flag changes refresh art; unrelated story flags leave it alone. */
function refreshSceneFlagArt() {
  refreshSlitReflectionState();
  if (!G.curScene || typeof sceneFlagImageFor !== "function") return;
  const selected = sceneFlagImageFor(G.curScene.id, G.flags);
  if (!selected?.src) return;
  const holder = $("#scene-holder");
  if (!holder) return;
  const activeImage = holder.querySelector(".scene-frame.is-active .scene-art");
  if (activeImage?.getAttribute("src") === selected.src && activeImage.classList.contains("is-loaded")) return;
  setArt(G.curScene.art, G.curScene.id, selected.src, selected.alt || "");
}

function refreshSlitReflectionState(visualState = "") {
  const layer = document.querySelector(".scene-frame.is-active .slit-reflection-scene");
  if (!layer || G.curScene?.id !== "S08") return;
  const seen = G.visited.S08 || {};
  const revealed = G.flags.includes("slit_woman");
  const covered = G.flags.includes("mirror_rule");
  layer.dataset.state = visualState || (covered ? "covered" : revealed ? "close" : (seen.hand || seen.elevdoor) ? "approaching" : "still");
  layer.setAttribute("aria-label", covered ? "相框木背遮住了反光，映像停止靠近" : "本体留在电梯内，金属侧板中的映像向前靠近");
  const image = layer.querySelector(".slit-reflection img");
  if (!image) return;
  const source = RAPID_CG_IMAGE_SOURCES[revealed ? 1 : 0];
  if (image.getAttribute("src") !== source) image.src = source;
}


/* ------------------ 场景浮字 ------------------ */
let toastTimer = null;
let activeEnvToastHtml = "";
let toastRevision = 0;

function clearEnvToast({ keepGoal = false } = {}) {
  toastRevision += 1;
  clearTimeout(toastTimer);
  toastTimer = null;
  activeEnvToastHtml = "";
  document.querySelectorAll("#scene-holder .scene-interaction-reveal-art.is-revealed")
    .forEach(reveal => reveal.classList.remove("is-revealed"));
  const target = $("#goal-hint");
  if (!target) return;
  target.classList.remove("is-floating-visible", "is-fading");
  target.style.opacity = "0";
  target.replaceChildren();
  if (!keepGoal) delete target.dataset.floatGoal;
}

function envToast(text, ms = 5000) {
  const revision = ++toastRevision;
  const nextHtml = String(text || "");
  clearTimeout(toastTimer);
  toastTimer = null;
  const target = $("#goal-hint");
  if (!target) return;
  const scheduleHide = () => {
    if (ms === 0 || G.exploring) return;
    toastTimer = setTimeout(() => {
      if (revision !== toastRevision) return;
      target.classList.add("is-fading");
      target.classList.remove("is-floating-visible");
      target.style.opacity = "0";
      activeEnvToastHtml = "";
    }, Math.max(5000, Number(ms) || 5000));
  };
  const mount = () => {
    if (revision !== toastRevision || !target.isConnected) return;
    activeEnvToastHtml = nextHtml;
    GuiweiSafeDom.setMarkup(target, `<div class="scene-float-copy">${activeEnvToastHtml}</div>`);
    target.classList.remove("is-fading");
    target.classList.add("is-floating-visible");
    target.style.opacity = "1";
    // Investigation copy remains readable until another observation or Continue.
    if (ms === 0 || G.exploring) {
      const close = document.createElement("button");
      close.type = "button";
      close.id = "scene-reading-close";
      close.className = "scene-reading-close";
      close.textContent = "\u00d7";
      close.title = "收起现场记录";
      close.setAttribute("aria-label", "收起现场记录");
      close.addEventListener("click", event => {
        event.stopPropagation();
        if (revision === toastRevision) clearEnvToast({ keepGoal: true });
      });
      target.appendChild(close);
      return;
    }
    scheduleHide();
  };
  if (target.classList.contains("is-floating-visible") && activeEnvToastHtml === nextHtml) {
    scheduleHide();
    return;
  }
  mount();
}
