/* ============================================================
   嗅觉系统：轻闻 / 深闻 / 吹散
   依赖运行时全局：G, $, Aud, envToast, addSmellNote, markStoryFlag,
   saveGame, BlowSensor
   ============================================================ */
"use strict";

/* ------------------ 嗅觉模式 ------------------ */
const SMELL_COLORS = {
  green: "143 174 149",     // 尸臭 / 诡接近
  coldwhite: "201 207 198", // 恐惧 / 错觉
  blood: "154 37 43",       // 新鲜血
  malice: "91 18 25",       // 恶意 / 杀意
  yellow: "191 166 105",    // 鹿味误导
  bluegray: "112 135 153",  // 手机残讯 / 信息误导
};

/* 剧情深闻目标兼容：
   G.smellNeed 可传 target / targets / targetIndex / targetIndices。
   目标既可使用 scene.smells 的数字索引，也可使用气味的 id / key / label。 */
function getConfiguredSmellTargets(need) {
  if (!need) return null;
  const configured = need.targets
    ?? need.targetIndices
    ?? need.targetIndex
    ?? need.target;
  if (configured == null) return null;
  return Array.isArray(configured) ? configured : [configured];
}

function smellTargetMatches(target, smell, index) {
  if (typeof target === "number") return target === index;
  if (typeof target === "string") {
    const value = target.trim();
    if (/^\d+$/.test(value) && Number(value) === index) return true;
    return [smell.id, smell.key, smell.label].filter(Boolean).includes(value);
  }
  if (!target || typeof target !== "object") return false;
  if (target.index != null && Number(target.index) === index) return true;
  return [target.id, target.key, target.label]
    .filter(Boolean)
    .some(value => [smell.id, smell.key, smell.label].filter(Boolean).includes(value));
}

function isRequiredSmellTarget(scene, index, smell) {
  const need = G.smellNeed;
  if (!need) return false;
  if (need.sceneId && need.sceneId !== scene.id) return false;
  const targets = getConfiguredSmellTargets(need);
  // 兼容尚未配置目标的旧剧情；正式剧情应显式提供 target(s)。
  if (targets == null) return true;
  return targets.some(target => smellTargetMatches(target, smell, index));
}

let cancelActiveSmellPress = null;
let disposeSmellRender = null;
let smellRenderRevision = 0;
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" && cancelActiveSmellPress) {
    cancelActiveSmellPress();
  }
});

function performScatterSmell(scene, i, inputSource = "long_press", run = GuiweiRun.current()) {
  if (!GuiweiRun.isCurrent(run) || scene !== G.curScene) return false;
  const smells = scene.smells || [];
  const s = smells[i];
  if (!s || !s.scatterable) return false;
  const found = G.smelled[scene.id] || {};
  const scattered = G.scatterSmelled[scene.id] || (G.scatterSmelled[scene.id] = {});
  if (!found[i] || scattered[i]) return false;
  if (s.mask != null && !found[s.mask] && !(G.deepSmelled[scene.id] || {})[s.mask]) return false;
  scattered[i] = true;
  if (typeof BlowSensor !== "undefined") BlowSensor.fallback(inputSource);
  Aud.sfx("smellFound"); Aud.vibe([15, 30, 15]);
  const text = s.scatterText || "气味层变薄。底下露出另一层痕迹。";
  envToast(`<span style="color:var(--ghost-green-hi)">〔吹散〕</span><br>${text}`, 4800);
  addSmellNote(scene.id, Object.assign({}, s, { label: s.label + "·吹散", text }), false, { save: false });
  if (s.scatterFlag) markStoryFlag(s.scatterFlag, { save: false });
  saveGame();
  renderSmells(scene);
  return true;
}
function triggerSceneScatter(inputSource = "space_key") {
  if (!G.curScene) return false;
  const scene = G.curScene;
  const found = G.smelled[scene.id] || {};
  const scattered = G.scatterSmelled[scene.id] || {};
  for (let i = 0; i < (scene.smells || []).length; i++) {
    const s = scene.smells[i];
    if (s.scatterable && found[i] && !scattered[i]) return performScatterSmell(scene, i, inputSource);
  }
  return false;
}
function renderSmells(scene) {
  const run = GuiweiRun.current();
  if (!scene || scene !== G.curScene || !GuiweiRun.isCurrent(run)) return false;
  disposeSmellRender?.();
  const revision = ++smellRenderRevision;
  const current = () => GuiweiRun.isCurrent(run) && scene === G.curScene && revision === smellRenderRevision;
  const disposers = [];
  const timers = new Set();
  let listening = false;
  let disposed = false;
  let off = () => {};
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    off();
    timers.forEach(clearTimeout);
    disposers.forEach(cleanup => cleanup());
    if (listening && typeof BlowSensor !== "undefined") BlowSensor.stop();
    if (disposeSmellRender === dispose) disposeSmellRender = null;
  };
  disposeSmellRender = dispose;
  off = GuiweiRun.onCancel(dispose, run);
  const later = (callback, ms) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (!disposed && current()) callback();
    }, ms);
    timers.add(timer);
    return timer;
  };
  const layer = $("#smell-layer");
  layer.replaceChildren();
  const found = G.smelled[scene.id] || (G.smelled[scene.id] = {});
  const deepFound = G.deepSmelled[scene.id] || (G.deepSmelled[scene.id] = {});
  const scattered = G.scatterSmelled[scene.id] || (G.scatterSmelled[scene.id] = {});
  (scene.smells || []).forEach((s, i) => {
    if (s.mask != null && !found[s.mask] && !deepFound[s.mask]) return;
    const orb = document.createElement("div");
    const alive = () => !disposed && current() && orb.isConnected;
    orb.className = "smell-orb";
    const d = s.r * 2.4;
    orb.style.left = s.x + "%"; orb.style.top = s.y + "%";
    orb.style.width = d + "vmin"; orb.style.height = d + "vmin";
    orb.style.setProperty("--smell-rgb", SMELL_COLORS[s.color] || SMELL_COLORS.green);
    orb.style.setProperty("--smell-rotation", `${((i * 47 + s.x * 3 + s.y) % 46) - 23}deg`);
    orb.style.setProperty("--smell-delay", `${-((i * 0.73 + s.x * 0.02) % 3.2)}s`);
    if (found[i]) orb.style.setProperty("--smell-opacity", scattered[i] ? "0.12" : (deepFound[i] ? "0.25" : "0.3"));
    if (deepFound[i]) orb.classList.add("deep-done");
    if (scattered[i]) orb.classList.add("scattered");
    const tag = document.createElement("div");
    tag.className = "smell-tag";
    const tagX = Math.max(8, Math.min(92, Number(s.x) || 50));
    const tagBelowY = (Number(s.y) || 50) + (Number(s.r) || 0) * 1.3;
    const tagAbove = tagBelowY > 86;
    const tagY = tagAbove
      ? Math.max(8, (Number(s.y) || 50) - (Number(s.r) || 0) * 1.18)
      : Math.min(86, tagBelowY);
    tag.style.left = tagX + "%";
    tag.style.top = tagY + "%";
    tag.classList.toggle("edge-above", tagAbove);
    orb.tabIndex = 0;
    orb.setAttribute("role", "button");
    tag.setAttribute("aria-live", "polite");
    let pressTimer = null;
    let progressTimer = null;
    let activePointerId = null;
    let deeping = false;
    let scatterMode = false;
    let pressStartedAt = 0;
    let lastProgressSecond = -1;
    const requiresHold = s.color !== "coldwhite";

    const canDeepSmell = () => (
      requiresHold
      && !deepFound[i]
    );

    const baseTagText = () => {
      if (s.scatterable && found[i] && !scattered[i]) return `${s.label} · 吹气/长按`;
      if (canDeepSmell()) return `${s.label} · 按住 3 秒`;
      return requiresHold ? s.label : `${s.label} · 点击辨认`;
    };

    const baseAriaLabel = () => {
      if (s.scatterable && found[i] && !scattered[i]) {
        return `${s.label}气味。按空格或长按吹散。`;
      }
      if (canDeepSmell()) {
        return `${s.label}气味。按住三秒辨认；键盘可按回车完成。`;
      }
      return `${s.label}白色气味。点击或按回车辨认。`;
    };

    const clearHoldProgressPresentation = () => {
      tag.classList.remove("hold-progress");
      tag.style.removeProperty("--hold-progress");
    };

    const restoreSmellLabel = () => {
      clearHoldProgressPresentation();
      tag.textContent = baseTagText();
      orb.setAttribute("aria-label", baseAriaLabel());
    };

    const stopProgress = () => {
      clearInterval(progressTimer);
      progressTimer = null;
      lastProgressSecond = -1;
    };

    const showHoldProgress = (duration, action) => {
      if (!alive()) return;
      const elapsed = Math.min(duration, Math.max(0, performance.now() - pressStartedAt));
      const totalSecond = Math.ceil(duration / 1000);
      const elapsedSecond = Math.min(
        totalSecond,
        Math.floor(elapsed / 1000),
      );
      const elapsedTenths = Math.min(totalSecond, elapsed / 1000).toFixed(1);
      const actionLabel = action.includes("吹散") ? "吹散中" : "辨味中";
      const progress = duration > 0 ? Math.min(1, elapsed / duration) : 0;

      if (!tag.classList.contains("hold-progress")) {
        tag.classList.add("hold-progress");
        GuiweiSafeDom.setMarkup(tag, `
          <span class="smell-hold-action"></span>
          <span class="smell-hold-time" aria-hidden="true">
            <b>0.0</b><span>/ <em></em> 秒</span>
          </span>
          <span class="smell-hold-track" aria-hidden="true"><i></i></span>
        `);
      }

      tag.style.setProperty("--hold-progress", `${(progress * 100).toFixed(1)}%`);
      tag.querySelector(".smell-hold-action").textContent = actionLabel;
      tag.querySelector(".smell-hold-time b").textContent = elapsedTenths;
      tag.querySelector(".smell-hold-time em").textContent = totalSecond;

      if (elapsedSecond !== lastProgressSecond) {
        lastProgressSecond = elapsedSecond;
        orb.setAttribute(
          "aria-label",
          `${s.label}气味，${actionLabel}，已按住${elapsedSecond}秒，共需${totalSecond}秒。`,
        );
      }
    };

    const startProgress = (duration, action) => {
      pressStartedAt = performance.now();
      showHoldProgress(duration, action);
      progressTimer = setInterval(() => showHoldProgress(duration, action), 160);
    };

    restoreSmellLabel();

    const onScatter = (source = "long_press") => {
      if (alive() && smellOn) performScatterSmell(scene, i, source, run);
    };

    const armMicBlow = async ev => {
      ev.stopPropagation();
      if (!alive() || !smellOn || !s.scatterable || !found[i] || scattered[i]) return;
      if (typeof BlowSensor === "undefined") {
        envToast("〔吹气〕<br>当前设备无法读取麦克风；长按气味或按空格仍可吹散。", 4200);
        return;
      }
      tag.classList.add("sensor-listening");
      listening = true;
      await BlowSensor.listen(
        () => {
          if (!alive() || !smellOn) return;
          tag.classList.remove("sensor-listening");
          onScatter("microphone");
        },
        state => {
          if (!alive() || !smellOn) return;
          if (state === "requesting") tag.textContent = "请求麦克风…";
          if (state === "listening") tag.textContent = "请持续吹气…";
          if (state === "detected") tag.textContent = "吹气已检测";
          if (state === "denied" || state === "unavailable") {
            tag.classList.remove("sensor-listening");
            tag.textContent = s.label + " · 长按吹散";
            envToast("〔吹气〕<br>未开启麦克风，不影响剧情；长按气味或按空格可继续。", 4400);
          }
          if (state === "timeout") {
            tag.classList.remove("sensor-listening");
            tag.textContent = s.label + " · 再试吹气/长按";
            envToast("〔吹气〕<br>没有检测到持续气流；可重试，或长按完成吹散。", 4000);
          }
        }
      );
    };

    const onSmellFound = (deep) => {
      if (!alive() || !smellOn) return;
      if (deep && deepFound[i]) return;
      if (!deep && found[i]) return;
      const firstDiscovery = !found[i];
      Aud.sfx("smellFound"); Aud.vibe(deep ? [30, 50, 30] : [20, 40, 20]);
      const text = deep ? (s.deepText || s.text) : s.text;
      const tagLabel = deep ? "深闻" : s.label;
      envToast(`<span style="color:var(--ghost-green-hi)">〔${tagLabel}〕</span><br>${text}`, deep ? 5200 : 4200);
      found[i] = true;
      orb.style.setProperty("--smell-opacity", deep ? "0.25" : "0.3");
      if (deep) {
        deepFound[i] = true;
        orb.classList.add("deep-done");
      } else if (s.scatterable) {
        tag.classList.add("sensor-ready");
      }
      restoreSmellLabel();
      addSmellNote(scene.id, s, deep, { save: false });
      if (s.flag && firstDiscovery) markStoryFlag(s.flag, { save: false });
      if (G.exploring && G.exploring.countSmell) {
        registerExplorePoint("smell_" + i);
      }
      if (G.smellNeed && (deep || !requiresHold) && isRequiredSmellTarget(scene, i, s)) {
        G.smellNeed.found.add(i);
        if (G.smellNeed.found.size >= G.smellNeed.need && !G.smellNeed.settling) {
          const need = G.smellNeed;
          need.settling = true;
          // Keep the waiter reachable during the reading delay. A new render
          // may reveal another smell, but only this need owns its completion.
          let settled = false;
          let offNeed = () => {};
          const finish = cancelled => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            offNeed();
            if (G.smellNeed === need) {
              G.smellNeed = null;
              if (!cancelled && GuiweiRun.isCurrent(run) && scene === G.curScene) {
                setSmellMode(false);
                setSmellActionAvailable(false);
              }
            }
            need.resolve();
          };
          const timer = setTimeout(() => finish(false), 1500);
          offNeed = GuiweiRun.onCancel(() => finish(true), run);
        }
      }
      const unlocksMaskedSmell = (scene.smells || []).some((candidate, index) =>
        candidate.mask === i && !found[index]
      );
      saveGame();
      if (unlocksMaskedSmell) later(() => renderSmells(scene), 0);
    };

    const clearPressState = (restoreLabel = true) => {
      const pointerId = activePointerId;
      clearTimeout(pressTimer);
      pressTimer = null;
      stopProgress();
      orb.classList.remove("deep-charging", "scatter-charging");
      deeping = false;
      scatterMode = false;
      activePointerId = null;
      if (cancelActiveSmellPress === cancelThisPress) cancelActiveSmellPress = null;
      try {
        if (pointerId != null && orb.hasPointerCapture(pointerId)) {
          orb.releasePointerCapture(pointerId);
        }
      } catch (_) { /* 无需处理 */ }
      if (restoreLabel) restoreSmellLabel();
    };

    const cancelPress = ev => {
      if (
        ev
        && activePointerId != null
        && ev.pointerId != null
        && ev.pointerId !== activePointerId
      ) return;
      ev?.stopPropagation();
      clearPressState();
    };
    const cancelThisPress = () => cancelPress();
    disposers.push(() => clearPressState(false));

    const startPress = ev => {
      ev.stopPropagation();
      if (!alive() || !smellOn || (ev.pointerType === "mouse" && ev.button !== 0)) return;
      if (cancelActiveSmellPress && cancelActiveSmellPress !== cancelThisPress) {
        cancelActiveSmellPress();
      }
      cancelActiveSmellPress = cancelThisPress;
      activePointerId = ev.pointerId;
      try { orb.setPointerCapture(ev.pointerId); } catch (_) { /* 旧浏览器继续使用取消事件兜底 */ }
      deeping = false;
      scatterMode = !!(s.scatterable && found[i] && !scattered[i]);
      if (scatterMode) {
        orb.classList.add("scatter-charging");
        startProgress(720, "按住吹散");
        pressTimer = later(() => {
          clearPressState(false);
          tag.textContent = "吹散完成 1 / 1 秒";
          onScatter("long_press");
        }, 720);
        return;
      }
      if (!canDeepSmell()) return;
      orb.classList.add("deep-charging");
      startProgress(3000, "按住辨认");
      pressTimer = later(() => {
        deeping = true;
        clearPressState(false);
        tag.textContent = "辨认完成 3 / 3 秒";
        onSmellFound(true);
      }, 3000);
    };

    const endPress = ev => {
      if (!alive()) return;
      if (activePointerId == null || ev.pointerId !== activePointerId) return;
      ev.stopPropagation();
      const pointerId = activePointerId;
      const shouldShortSmell = !requiresHold && !deeping && !scatterMode && smellOn && !found[i];
      clearTimeout(pressTimer);
      pressTimer = null;
      stopProgress();
      orb.classList.remove("deep-charging", "scatter-charging");
      activePointerId = null;
      if (cancelActiveSmellPress === cancelThisPress) cancelActiveSmellPress = null;
      try {
        if (orb.hasPointerCapture(pointerId)) orb.releasePointerCapture(pointerId);
      } catch (_) { /* 无需处理 */ }
      if (shouldShortSmell) onSmellFound(false);
      deeping = false;
      scatterMode = false;
      restoreSmellLabel();
    };

    const onSmellKeyDown = ev => {
      if (!["Enter", " "].includes(ev.key)) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (!alive() || !smellOn) return;
      if (s.scatterable && found[i] && !scattered[i]) {
        onScatter("keyboard");
        return;
      }
      if (requiresHold && canDeepSmell()) {
        onSmellFound(true);
        return;
      }
      onSmellFound(false);
    };
    orb.addEventListener("keydown", onSmellKeyDown);
    orb.addEventListener("pointerdown", startPress);
    orb.addEventListener("pointerup", endPress);
    orb.addEventListener("pointercancel", cancelPress);
    orb.addEventListener("lostpointercapture", cancelPress);
    orb.addEventListener("pointerleave", ev => {
      let captured = false;
      try { captured = orb.hasPointerCapture(ev.pointerId); } catch (_) { /* 无需处理 */ }
      if (!captured) cancelPress(ev);
    });
    orb.addEventListener("click", ev => ev.stopPropagation());
    if (s.scatterable) {
      tag.tabIndex = 0;
      tag.setAttribute("role", "button");
      tag.setAttribute("aria-label", `${s.label}，启用麦克风吹气；空格键也可吹散。`);
      tag.addEventListener("pointerdown", ev => ev.stopPropagation());
      tag.addEventListener("click", armMicBlow);
      tag.addEventListener("keydown", ev => {
        if (!["Enter", " "].includes(ev.key)) return;
        ev.preventDefault();
        void armMicBlow(ev);
      });
      if (found[i] && !scattered[i]) tag.classList.add("sensor-ready");
    }
    layer.appendChild(orb);
    layer.appendChild(tag);
  });
  return true;
}
let smellOn = false;
function setSmellActionAvailable(available) {
  const smellButton = $("#btn-smell");
  const actionHint = $("#smell-action-hint");
  if (!smellButton) return;
  smellButton.hidden = !available;
  smellButton.setAttribute("aria-hidden", String(!available));
  if (actionHint) actionHint.hidden = !available;
  if (!available) smellButton.classList.remove("pulse", "active");
}

function setSmellMode(v) {
  if (!v && cancelActiveSmellPress) cancelActiveSmellPress();
  if (v === smellOn) return true;
  smellOn = v;
  if (!v && typeof BlowSensor !== "undefined") BlowSensor.stop();
  $("#stage").classList.toggle("smelling", v);
  const smellButton = $("#btn-smell");
  smellButton.classList.toggle("active", v);
  smellButton.setAttribute("aria-pressed", String(v));
  smellButton.setAttribute("aria-label", v ? "闻已生效，寻找气味痕迹" : "使用闻，按 F 或点击");
  smellButton.title = v ? "闻已生效" : "闻（F）";
  const stateCopy = smellButton.querySelector(".smell-skill__state");
  if (stateCopy) stateCopy.textContent = v ? "生效" : "待用";
  const liveStatus = $("#smell-mode-status");
  if (liveStatus) liveStatus.textContent = v ? "闻已生效" : "闻技能待用";
  const actionHint = $("#smell-action-hint");
  if (actionHint) {
    const lead = actionHint.querySelector("strong");
    const detail = actionHint.querySelector("span");
    if (lead) lead.textContent = v ? "寻找画面中浮现的气味" : "点击下方「闻」";
    if (detail) detail.textContent = "白色气味点击即可，其他颜色按住 3 秒";
    actionHint.classList.toggle("is-active", v);
  }
  // 剧情目标在场景初次绘制后才建立；开启闻时重绘以同步目标提示与无障碍文案。
  if (v && G.curScene) renderSmells(G.curScene);
  Aud.sfx(v ? "smellOn" : "smellOff");
  return true;
}
