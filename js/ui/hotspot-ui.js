/* ============================================================
   热区与调查：热点渲染、现场记录、探索进度、嗅觉教程
   依赖：G, $, Aud, wait, resolveHotspotRect, saveGame, markStoryFlag,
   envToast, setSmellMode, renderSmells,
   maybeNgPlusRevisit, showCausalTip
   ============================================================ */
"use strict";

/* ------------------ 热区 ------------------ */
function clearHotspots() {
  document.querySelectorAll(".hotspot").forEach(h => h.remove());
}

let hotspotLabelIntroTimer = 0;

function routeHotspotMarkersAroundJournal(holder = document.querySelector("#scene-holder")) {
  if (!holder) return;
  holder.querySelectorAll(".hotspot").forEach(el => {
    el.classList.remove("journal-routed");
    delete el.dataset.markerSide;
    el.style.removeProperty("--hs-marker-left");
    el.style.removeProperty("--hs-marker-top");
  });
}

function scheduleHotspotJournalRouting(holder) {
  routeHotspotMarkersAroundJournal(holder);
}

window.addEventListener("resize", () => {
  scheduleHotspotJournalRouting();
  const state = window.G;
  if (!state?.curScene || !Array.isArray(state.curScene.hotspots)) return;
  if (typeof resolveHotspotRect !== "function") return;
  document.querySelectorAll("#scene-holder .hotspot[data-id]").forEach(el => {
    const hotspot = state.curScene.hotspots.find(item => item.id === el.dataset.id);
    if (!hotspot) return;
    const rect = resolveHotspotRect(state.curScene.id, hotspot);
    el.style.top = rect[1] + "%";
  });
});

function renderHotspots(scene) {
  if (!scene || scene !== G.curScene) return false;
  clearHotspots();
  const holder = $("#scene-holder");
  const vis = G.visited[scene.id] || (G.visited[scene.id] = {});
  scene.hotspots.forEach(h => {
    const el = document.createElement("button");
    el.type = "button";
    el.disabled = !G.exploring;
    el.className = "hotspot" + (h.danger ? " danger" : "")
      + ((vis[h.id] || 0) > 0 ? " visited" : "");
    const rect = typeof resolveHotspotRect === "function" ? resolveHotspotRect(scene.id, h) : (h.rect || [0, 0, 10, 10]);
    el.style.left = rect[0] + "%";
    el.style.top = rect[1] + "%";
    el.style.width = rect[2] + "%";
    el.style.height = rect[3] + "%";
    el.dataset.id = h.id;
    el.setAttribute("aria-label", `调查：${h.label}`);
    el.title = `调查：${h.label}`;
    GuiweiSafeDom.setMarkup(
      el,
      `<span class="hs-dot" aria-hidden="true"></span><span class="hs-label"><small>${h.actionText || "点击查看"}</small><strong>${h.controlText || h.label}</strong></span>`
    );
    const setVisualFocus = active => {
      const frame = holder.querySelector(".scene-frame.is-active");
      const prop = frame && frame.querySelector(`[data-prop-id="${h.id}"]`);
      if (prop) prop.classList.toggle("is-highlighted", active);
    };
    el.addEventListener("pointerenter", () => setVisualFocus(true));
    el.addEventListener("pointerleave", () => setVisualFocus(false));
    el.addEventListener("focus", () => setVisualFocus(true));
    el.addEventListener("blur", () => setVisualFocus(false));
    const activate = ev => {
      ev.stopPropagation();
      let targetHotspot = h;
      let targetElement = el;
      if (ev.detail !== 0 && Number.isFinite(ev.clientX) && Number.isFinite(ev.clientY)) {
        const candidates = [...holder.querySelectorAll(".hotspot")].filter(candidate => {
          const rect = candidate.getBoundingClientRect();
          return ev.clientX >= rect.left && ev.clientX <= rect.right
            && ev.clientY >= rect.top && ev.clientY <= rect.bottom;
        });
        const ranked = candidates.map(candidate => {
          const marker = candidate.querySelector(".hs-dot") || candidate;
          const rect = marker.getBoundingClientRect();
          const dx = ev.clientX - (rect.left + rect.width / 2);
          const dy = ev.clientY - (rect.top + rect.height / 2);
          return { candidate, distance: dx * dx + dy * dy };
        }).sort((left, right) => left.distance - right.distance);
        if (ranked[0]) {
          const resolved = scene.hotspots.find(item => item.id === ranked[0].candidate.dataset.id);
          if (resolved) {
            targetHotspot = resolved;
            targetElement = ranked[0].candidate;
          }
        }
      }
      void onHotspot(scene, targetHotspot, targetElement);
    };
    el.addEventListener("click", activate);
    holder.appendChild(el);
  });
  clearTimeout(hotspotLabelIntroTimer);
  const run = window.GuiweiRun?.current();
  holder.classList.add("hotspot-label-intro");
  hotspotLabelIntroTimer = setTimeout(() => {
    if (run && !window.GuiweiRun.isCurrent(run)) return;
    holder.classList.remove("hotspot-label-intro");
  }, 2400);
  scheduleHotspotJournalRouting(holder);
  return true;
}

async function onHotspot(scene, h, el) {
  const ex = G.exploring;
  if (!ex || scene !== G.curScene || (ex.run && !window.GuiweiRun.isCurrent(ex.run))) return;
  el.classList.add("is-activating");
  setTimeout(() => el.classList.remove("is-activating"), 260);
  if (ex && ex.advanceAfterNeed) {
    const advanceId = ex.advanceId || "b1";
    const observedCount = [...ex.seen].filter(id => id !== advanceId).length;
    if (h.id === advanceId && observedCount < (ex.need || 0)) {
      envToast("先调查轿厢内任意一处，再点击 B1 确认故障。", 2800);
      refreshExploreHints(scene);
      return;
    }
  }
  const vis = G.visited[scene.id];
  const activeFrame = $("#scene-holder .scene-frame.is-active");
  const interactionReveal = activeFrame
    ? activeFrame.querySelector('.scene-interaction-reveal-art[data-hotspot="' + h.id + '"]')
    : null;
  // A scene has at most one transient inspection layer. Clear the previous
  // layer even when the newly selected hotspot has no replacement artwork.
  activeFrame?.querySelectorAll(".scene-interaction-reveal-art.is-revealed")
    .forEach(reveal => reveal.classList.remove("is-revealed"));
  if (interactionReveal) {
    interactionReveal.classList.add("is-revealed");
  }
  const n = vis[h.id] || 0;
  const idx = Math.min(n, h.clicks.length - 1);
  envToast(
    `【${h.label}】<br>${h.clicks[idx]}`,
    0,
  );
  // Investigation labels are intentionally quiet until the player inspects
  // that hotspot. The circle remains the only pre-click affordance.
  el.classList.add("label-visible");
  Aud.sfx("click");
  hapticPulse(h.danger ? [35, 28, 55] : 16);
  vis[h.id] = n + 1;
  if (typeof refreshSlitReflectionState === "function") refreshSlitReflectionState();
  el.classList.add("visited");
  if (h.flag !== undefined && h.flagAt !== undefined && idx >= h.flagAt) markStoryFlag(h.flag, { save: false });
  saveGame();

  let dieAt = h.dieAt != null ? h.dieAt : (h.dieBranch && h.advance ? h.clicks.length - 1 : -1);
  if (ex && ex.exploreSafe && ex.require && ex.require.includes(h.id)) {
    dieAt = Number.MAX_SAFE_INTEGER;
  }
  if (h.dieBranch && idx >= dieAt && scene.branches && scene.branches[h.dieBranch]) {
    G.interruptScene = h.dieBranch;
    finishExplore(ex, { interrupt: true });
    return;
  }

  if (!ex) return;
  if (ex.advanceAfterNeed) {
    const advanceId = ex.advanceId || "b1";
    if (h.id === advanceId) {
      ex.seen.add(h.id);
      ex.advanceChosen = true;
      refreshExploreHints(scene);
      return;
    }
    if (!ex.seen.has(h.id)) ex.seen.add(h.id);
    refreshExploreHints(scene);
    return;
  }
  if (h.advance && ex.orAdvance) {
    ex.seen.add(h.id);
    ex.advanceChosen = true;
    refreshExploreHints(scene);
    return;
  }
  if (ex.require) {
    if (!ex.seen.has(h.id)) ex.seen.add(h.id);
    refreshExploreHints(scene);
    return;
  }
  registerExplorePoint(h.id);
}
function setSceneExploring(on) {
  $("#stage").classList.toggle("scene-exploring", !!on);
  document.querySelectorAll("#scene-holder .hotspot").forEach(hotspot => {
    hotspot.disabled = !on;
    hotspot.setAttribute("aria-disabled", String(!on));
  });
  const hint = $("#scene-action-hint");
  if (hint) {
    hint.hidden = !on;
    hint.setAttribute("aria-hidden", String(!on));
  }
  if (!on) {
    document.querySelector("#explore-continue")?.remove();
    $("#stage").classList.remove("explore-ready");
  }
}
function hapticPulse(pattern) {
  try {
    if (typeof Aud !== "undefined" && Aud && typeof Aud.vibe === "function") {
      Aud.vibe(pattern);
    }
  } catch (_) {}
}

function bindGoalHintCollapse(gh) {
  const button = gh && gh.querySelector(".gh-collapse");
  if (!button) return;
  const sync = () => {
    const collapsed = gh.classList.contains("is-collapsed");
    button.setAttribute("aria-expanded", String(!collapsed));
    button.setAttribute("aria-label", collapsed ? "展开调查札记" : "收起调查札记");
    button.querySelector("span").textContent = "";
  };
  sync();
  button.addEventListener("click", ev => {
    ev.stopPropagation();
    gh.classList.toggle("is-collapsed");
    sync();
  });
}

function goalHintMarkup(content, collapsed) {
  const label = collapsed ? "展开调查札记" : "收起调查札记";
  return `<div class="gh-content">${content}</div><button class="gh-collapse" type="button" aria-label="${label}" aria-expanded="${!collapsed}"><span aria-hidden="true"></span></button>`;
}

function fieldRecordMarkup(content) {
  return `<div class="gh-event" role="status"><span class="gh-event-label">现场记录</span><span class="gh-event-text">${content}</span></div>`;
}

function refreshExploreHints(scene) {
  const ex = G.exploring;
  if (!ex || !scene || scene !== G.curScene) return;
  document.querySelectorAll(".hotspot").forEach(el => {
    el.classList.remove("hint-required");
    const id = el.dataset.id;
    if (ex.require && ex.require.includes(id) && !(ex.seen && ex.seen.has(id))) {
      el.classList.add("hint-required");
    }
    const advanceId = ex.advanceId || "b1";
    if (ex.advanceAfterNeed && id === advanceId) {
      const observedCount = [...ex.seen].filter(seenId => seenId !== advanceId).length;
      if (observedCount >= (ex.need || 0)) el.classList.add("hint-required", "hint-visible");
    }
  });
  const observedCount = ex.advanceAfterNeed
    ? [...ex.seen].filter(id => id !== (ex.advanceId || "b1")).length
    : ex.seen.size;
  const remaining = ex.require
    ? ex.require.filter(id => !ex.seen.has(id)).length
    : Math.max(0, (ex.need || 0) - observedCount);
  if (remaining <= 1 && ex.revealHint) {
    const candidates = [...document.querySelectorAll(".hotspot:not(.visited)")];
    const nextHotspot = ex.require
      ? candidates.find(el => ex.require.includes(el.dataset.id))
      : candidates[0];
    if (nextHotspot) nextHotspot.classList.add("hint-visible");
  }
  const gh = $("#goal-hint");
  const goalHtml = ex.goalHtml || scene.goal || "";
  if (gh && goalHtml && gh.dataset.floatGoal !== goalHtml) {
    gh.dataset.floatGoal = goalHtml;
    envToast(goalHtml, 3200);
  }
  syncExploreContinue(ex);
}

function updateGoalCount() {
  if (G.curScene) refreshExploreHints(G.curScene);
}
function exploreCanContinue(ex) {
  if (!ex) return false;
  if (ex.advanceAfterNeed) {
    const advanceId = ex.advanceId || "b1";
    return ex.advanceChosen && [...ex.seen].filter(id => id !== advanceId).length >= ex.need;
  }
  if (ex.orAdvance && ex.advanceChosen) return true;
  if (ex.require) return ex.require.every(id => ex.seen.has(id));
  return ex.seen.size >= (ex.need || 0);
}

function syncExploreContinue(ex) {
  if (G.exploring !== ex) return;
  const ready = exploreCanContinue(ex);
  ex.ready = ready;
  $("#stage").classList.toggle("explore-ready", ready);
  let button = document.querySelector("#explore-continue");
  if (!ready) { button?.remove(); return; }
  if (button) return;
  button = document.createElement("button");
  button.id = "explore-continue";
  button.type = "button";
  button.className = "explore-continue";
  button.textContent = ex.continueText || "继续";
  button.setAttribute("aria-label", button.textContent);
  button.addEventListener("click", event => {
    event.stopPropagation();
    finishExplore(ex);
  });
  $("#stage").appendChild(button);
}

function finishExplore(ex = G.exploring, { interrupt = false, cancelled = false } = {}) {
  if (!ex || G.exploring !== ex) return false;
  if (!cancelled && ex.run && !window.GuiweiRun.isCurrent(ex.run)) return false;
  if (!interrupt && !cancelled && !exploreCanContinue(ex)) return false;
  G.exploring = null;
  clearTimeout(G.exploreHintTimer);
  clearTimeout(ex.enterTimer);
  $("#stage").classList.remove("explore-enter");
  setSceneExploring(false);
  document.querySelectorAll(".hotspot.hint-required,.hotspot.hint-visible").forEach(el => el.classList.remove("hint-required", "hint-visible"));
  if (!cancelled) {
    setSmellMode(false);
    setSmellActionAvailable(false);
    saveGame();
  }
  if (typeof clearEnvToast === "function") clearEnvToast();
  ex.resolve();
  return true;
}

function registerExplorePoint(key) {
  const ex = G.exploring;
  if (!ex || (ex.run && !window.GuiweiRun.isCurrent(ex.run))) return false;
  if (key.startsWith("smell_") && !ex.countSmell) return false;
  if (ex.seen.has(key)) return false;
  ex.seen.add(key);
  updateGoalCount();
  return true;
}

function showSmellTutorial() {
  // The persistent action hint is anchored directly below the smell seal.
  // Avoid duplicating the same instruction in the floating system toast.
  return wait(120);
}

