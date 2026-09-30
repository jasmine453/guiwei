/* ============================================================
   Beat / 场景调度：runBeats、runScene
   依赖：G, $, Aud, wait, activeStory, saveGame, setArt,
   runDialog, playChoice, playQTE, playCg, playCall, playVeil,
   playChapterSummaryCard, playDeath, markStoryFlag, doFx,
   renderHotspots, ...
   ============================================================ */
"use strict";

// Menu starts a generation before its intro and passes it to runScene. Every
// recursive scene/branch inherits it; cancellation must precede resetting G.
const GuiweiRun = (() => {
  let generation = 0;
  let active = null;
  const isCurrent = run => Boolean(run && run === active && !run.signal.aborted);
  function cancel(reason = "cancelled") {
    const old = active;
    active = null;
    old?.controller.abort(reason);
    clearTimeout(G.autoDialogTimer);
    clearTimeout(G.exploreHintTimer);
    if (typeof stopDialogTypingTimer === "function") stopDialogTypingTimer();
    const dialogWaiter = G.dialogWaiter;
    G.dialogWaiter = null;
    G.typing = false;
    // Release typeLine only after invalidating its generation. The dialog
    // runner checks that captured token before painting the next page.
    dialogWaiter?.();
    if (G.exploring && typeof finishExplore === "function") {
      finishExplore(G.exploring, { cancelled: true });
    }
    const smellNeed = G.smellNeed;
    G.smellNeed = null;
    smellNeed?.resolve();
    G.interruptScene = null;
    G.sceneJump = null;
    G.deathRewind = false;
    G.rewindMiniGame = null;
    if (typeof setSmellMode === "function") setSmellMode(false);
    if (typeof setSmellActionAvailable === "function") setSmellActionAvailable(false);
    if (typeof showDialogBox === "function") showDialogBox(false);
    if (typeof cancelScenePresentation === "function") cancelScenePresentation();
  }
  function begin(reason = "start") {
    cancel(reason);
    const controller = new AbortController();
    active = Object.freeze({ id: ++generation, controller, signal: controller.signal });
    return active;
  }
  function onCancel(cleanup, run = active) {
    if (!isCurrent(run)) { cleanup(); return () => {}; }
    run.signal.addEventListener("abort", cleanup, { once: true });
    return () => run.signal.removeEventListener("abort", cleanup);
  }
  // Settle the scheduler immediately even if an interaction never resolves.
  // Players may use signal/onCancel for their own timers and event listeners.
  function waitFor(promise, run = active) {
    return new Promise((resolve, reject) => {
      let off = () => {};
      off = onCancel(() => resolve(undefined), run);
      Promise.resolve(promise).then(value => {
        off();
        resolve(isCurrent(run) ? value : undefined);
      }, error => {
        off();
        if (isCurrent(run)) reject(error);
        else resolve(undefined);
      });
    });
  }
  return Object.freeze({ begin, cancel, current: () => active, isCurrent, onCancel, wait: waitFor });
})();
window.GuiweiRun = GuiweiRun;

const RETRY_CHOICE = Symbol("retry-choice");

async function runBeatDialog(lines, visuals, run) {
  // Calling the existing renderer one page at a time also guards its internal
  // multi-page loop when a queued auto-advance resolves during menu navigation.
  const pages = typeof filterInvestigatorDialog === "function" ? filterInvestigatorDialog(lines) : (lines || []);
  for (let index = 0; index < pages.length; index += 1) {
    if (!GuiweiRun.isCurrent(run)) return;
    await GuiweiRun.wait(runDialog([pages[index]], [visuals?.[index]]), run);
  }
}

/* ------------------ Beat 调度 ------------------ */
function shouldSkipRouteBeat(b, G) {
  return Boolean(
    b
    && b.skipIfEventOnce
    && G
    && G.eventOnce
    && G.eventOnce[b.skipIfEventOnce]
  );
}

function clampSceneBeatIndex(scene, value) {
  const beatCount = Array.isArray(scene?.beats) ? scene.beats.length : 0;
  const index = Number(value);
  if (!Number.isInteger(index)) return 0;
  return Math.max(0, Math.min(beatCount, index));
}

function setSceneResumeBeat(scene, beatIndex) {
  const index = clampSceneBeatIndex(scene, beatIndex);
  G.resumeSceneId = scene?.id || null;
  G.resumeBeatIdx = index;
  G.resumeBeatType = index < (scene?.beats?.length || 0)
    ? (scene.beats[index]?.type || null)
    : null;
}

function resolveSceneResumeBeat(scene, requestedStartBeat) {
  if (requestedStartBeat !== null && requestedStartBeat !== undefined) {
    return clampSceneBeatIndex(scene, requestedStartBeat);
  }
  if (G.resumeSceneId !== scene?.id) return 0;
  return clampSceneBeatIndex(scene, G.resumeBeatIdx);
}

async function runBeats(beats, scene, options = null) {
  const run = options?.run || GuiweiRun.current() || GuiweiRun.begin("beats");
  const alive = () => GuiweiRun.isCurrent(run) && G.running;
  const waiting = promise => GuiweiRun.wait(promise, run);
  const branchOptions = { run, retryChoice: options?.retryChoice };
  const topLevel = Boolean(options?.topLevel);
  const startIndex = topLevel
    ? Math.max(0, Math.min(beats.length, Number(options?.startIndex) || 0))
    : 0;
  for (let beatIndex = startIndex; beatIndex < beats.length; beatIndex += 1) {
    const b = beats[beatIndex];
    if (!alive() || G.sceneJump) return;
    if (topLevel) {
      // Until this beat resolves, every autosave/manual save points back to its
      // beginning. Interrupted dialogue, exploration and mini-games restart
      // safely instead of being skipped.
      setSceneResumeBeat(scene, beatIndex);
      saveGame();
    }
    if (shouldSkipRouteBeat(b, G)) {
      if (topLevel) {
        setSceneResumeBeat(scene, beatIndex + 1);
        saveGame();
      }
      continue;
    }
    // Keep consecutive dialogue beats visible. Hiding after each group was
    // restarting the opacity transition on the next click and flashing the frame.
    if (b.type !== "dialog" && b.type !== "routeDialog") showDialogBox(false);
    switch (b.type) {
      case "veil":
        await waiting(playVeil(b.lines, {
          sub: b.sub,
          fast: b.fast,
          black: b.black,
          chapter: b.chapter,
          signal: run.signal,
        }));
        break;
      case "chapterSummary": {
        const summaryData = typeof CHAPTER_SUMMARIES !== "undefined"
          ? CHAPTER_SUMMARIES[b.id]
          : null;
        if (!summaryData) break;
        await waiting(playChapterSummaryCard(summaryData, { signal: run.signal }));
        break;
      }
      case "dialog":
        await runBeatDialog(b.lines, b.visuals, run);
        break;
      case "hint":
        envToast(`<span style="color:var(--mislead)">◈ ${b.text}</span>`, 4200);
        await waiting(wait(1400));
        break;
      case "flag":
        markStoryFlag(b.id);
        await waiting(wait(900));
        break;
      case "explore": {
        showDialogBox(false);
        const gh = $("#goal-hint");
        GuiweiSafeDom.setMarkup(gh, scene.goal);
        gh.classList.remove("is-collapsed");
        gh.style.opacity = "1";
        await waiting(new Promise(resolve => {
          const restoredSeen = new Set(
            Object.entries(G.visited[scene.id] || {})
              .filter(([, count]) => Number(count) > 0)
              .map(([id]) => id),
          );
          if (b.countSmell) {
            Object.entries(G.smelled[scene.id] || {}).forEach(([index, found]) => {
              if (found) restoredSeen.add(`smell_${index}`);
            });
          }
          G.exploring = {
            need: b.need || 0, require: b.require || null, orAdvance: !!b.orAdvance,
            advanceAfterNeed: !!b.advanceAfterNeed, advanceId: b.advanceId || null,
            countSmell: !!b.countSmell, exploreSafe: !!b.exploreSafe,
            seen: restoredSeen, resolve, goalHtml: scene.goal, run,
            continueText: b.continueText,
            advanceChosen: b.advanceAfterNeed
              ? restoredSeen.has(b.advanceId || "b1")
              : !!b.orAdvance && (scene.hotspots || []).some(h => h.advance && restoredSeen.has(h.id)),
          };
          const exploration = G.exploring;
          setSceneExploring(true);
          // 闻按钮只在后续 smell beat 建立 G.smellNeed 后出现；探索阶段先完成白色热点调查。
          setSmellActionAvailable(false);
          refreshExploreHints(scene);
          clearTimeout(G.exploreHintTimer);
          G.exploreHintTimer = setTimeout(() => {
            if (!alive() || G.exploring !== exploration || G.curScene !== scene) return;
            const nextHotspot = document.querySelector(".hotspot:not(.visited):not(.hint-required)");
            if (nextHotspot) nextHotspot.classList.add("hint-visible");
            G.exploring.revealHint = true;
            refreshExploreHints(scene);
          }, 8000);
          const stage = $("#stage");
          stage.classList.add("explore-enter");
          exploration.enterTimer = setTimeout(() => {
            if (alive() && G.exploring === exploration) stage.classList.remove("explore-enter");
          }, 900);
        }));
        if (!alive()) return;
        if (G.interruptScene && scene.branches && scene.branches[G.interruptScene]) {
          const brKey = G.interruptScene;
          G.interruptScene = null;
          const result = await runBeats(scene.branches[brKey], scene, branchOptions);
          if (!alive() || result === RETRY_CHOICE) return result;
          if (G.sceneJump) return;
        }
        break;
      }
      case "smell": {
        const smellTutorialDone = Boolean(
          G.eventOnce && G.eventOnce.smell_tutorial_done
        );
        if (!smellTutorialDone) {
          await waiting(showSmellTutorial());
          if (!alive()) return;
          if (!G.eventOnce || typeof G.eventOnce !== "object") G.eventOnce = {};
          G.eventOnce.smell_tutorial_done = true;
          saveGame();
        }
        const targets = b.targets ?? (b.target != null ? [b.target] : null);
        const deepSmelled = G.deepSmelled[scene.id] || {};
        const smelled = G.smelled[scene.id] || {};
        const completedTargets = (targets || (scene.smells || []).map((_, index) => index))
          .filter(index => deepSmelled[index] || (scene.smells[index]?.color === "coldwhite" && smelled[index]));
        const nFound = completedTargets.length;
        if (nFound >= (b.need || 1)) {
          setSmellActionAvailable(false);
          break;
        }
        // A prior CG or death-rewind chain may have replaced the shared smell layer.
        // A required smell beat must always repaint its current scene targets.
        renderSmells(scene);
        const smellDone = new Promise(resolve => {
          G.smellNeed = {
            need: b.need || 1,
            found: new Set(completedTargets),
            resolve,
            targets,
            sceneId: scene.id,
          };
        });
        setSmellActionAvailable(true);
        $("#btn-smell").classList.add("pulse");
        await waiting(smellDone);
        if (!alive()) return;
        $("#btn-smell").classList.remove("pulse");
        break;
      }
      case "call":
        await waiting(playCall(b, { signal: run.signal }));
        break;
      case "powerWire":
        if (typeof playPowerWire !== "function") {
          throw new Error("电梯接线小游戏未加载");
        }
        const powered = await waiting(playPowerWire(b, { signal: run.signal }));
        if (!alive()) return;
        if (powered !== true) {
          throw new Error("电梯接线小游戏未能完成，剧情已暂停");
        }
        break;
      case "qte": {
        const ok = await waiting(playQTE(b, { signal: run.signal }));
        if (!alive()) return;
        if (!ok && b.failTo && scene.branches && scene.branches[b.failTo]) {
          const result = await runBeats(scene.branches[b.failTo], scene, branchOptions);
          if (!alive() || result === RETRY_CHOICE) return result;
          if (G.sceneJump) return;
        }
        if (G.interruptScene && scene.branches && scene.branches[G.interruptScene]) {
          const brKey = G.interruptScene;
          G.interruptScene = null;
          G.corridorTimerEnd = 0;
          const result = await runBeats(scene.branches[brKey], scene, branchOptions);
          if (!alive() || result === RETRY_CHOICE) return result;
          if (G.sceneJump) return;
        }
        break;
      }
      case "choice": {
        let done = false;
        while (!done) {
          if (!alive() || G.sceneJump) return;
          const opt = await waiting(playChoice(b, { signal: run.signal }));
          if (!alive()) return;
          if (!opt) return;
          const branch = scene.branches && scene.branches[opt.to];
          if (!branch || branch.length === 0) { done = true; break; }
          const result = await runBeats(branch, scene, { run, retryChoice: b });
          if (!alive()) return;
          if (G.sceneJump) return;
          if (result === RETRY_CHOICE) continue;
          if (branch.some(x => x.type === "continue")) { done = true; break; }
          if (!branch.some(x => x.type === "death")) done = true;
        }
        break;
      }
      case "continue":
        break;
      case "echoGain": {
        if (typeof gainEchoKey === "function" && b.key) {
          const rec = gainEchoKey(b.key, scene.id, G);
          if (rec) {
            if (typeof renderEchoLayer === "function") renderEchoLayer(scene.id);
          }
        }
        break;
      }
      case "sfx":
        Aud.sfx(b.name);
        if (typeof playHapticCue === "function") playHapticCue(b.name);
        if (b.wait) await waiting(wait(b.wait));
        break;
      case "cg":
        if (b.skip) break;
        if (b.asDialog) {
          await runBeatDialog((b.steps || []).filter(step => step.caption).map(step => ["none", step.caption]), null, run);
        } else await waiting(playCg(b, { signal: run.signal }));
        break;
      case "death": {
        const backTo = await waiting(playDeath(b, scene, { signal: run.signal }));
        if (!alive()) return;
        const retryChoice = options?.retryChoice;
        const targetsChoice = retryChoice && (!b.rewindToMiniGame || b.rewindToMiniGame === retryChoice.miniGame);
        if (targetsChoice && !b.returnToTitle
          && (!backTo || backTo === scene.id)) {
          saveGame();
          return RETRY_CHOICE;
        }
        if (backTo) {
          G.rewindMiniGame = b.rewindToMiniGame || null;
          G.sceneJump = backTo;
          G.deathRewind = true;
          return;
        }
        break;
      }
      case "checkpoint":
        G.checkpoint = b.id || scene.id;
        saveGame();
        break;
      case "fx":
        await waiting(doFx(b));
        break;
      case "abyssPhone":
        G.phoneAbyss = true;
        $("#btn-phone").classList.add("pulse");
        openPhone("task");
        await waiting(new Promise(res => {
          const t = setInterval(() => {
            if (!alive() || !$("#phone-veil").classList.contains("open")) { clearInterval(t); off(); res(); }
          }, 200);
          const off = GuiweiRun.onCancel(() => { clearInterval(t); res(); }, run);
        }));
        if (!alive()) return;
        $("#btn-phone").classList.remove("pulse");
        break;
      case "ending":
        if (b.delay) await waiting(wait(b.delay));
        if (!alive()) return;
        G.finished = true;
        await waiting(playEnding());
        return;
    }
    if (!alive()) return;
    if (topLevel && !G.sceneJump) {
      // Commit the following beat only after the current beat and any nested
      // branch have completed. A crash before this write replays the beat.
      setSceneResumeBeat(scene, beatIndex + 1);
      saveGame();
    }
  }
}

/* ------------------ 场景运行 ------------------ */
async function runScene(idx, startBeat = null, run = GuiweiRun.begin("scene")) {
  const alive = () => GuiweiRun.isCurrent(run) && G.running;
  if (!alive()) return;
  const story = activeStory();
  const baseScene = story[idx];
  if (!baseScene) { await GuiweiRun.wait(playEnding(), run); return; }
  const scene = typeof getActiveRouteScene === "function" ? getActiveRouteScene(baseScene, G) : baseScene;
  if (window.GuiweiPreloader?.ensureScene) {
    await GuiweiRun.wait(window.GuiweiPreloader.ensureScene(scene.id), run);
    if (!alive()) return;
  }
  const upcomingScene = story[idx + 1];
  if (upcomingScene && window.GuiweiPreloader?.prefetchScene) {
    void window.GuiweiPreloader.prefetchScene(upcomingScene.id);
  }
  let resolvedStartBeat = resolveSceneResumeBeat(scene, startBeat);
  if (G.rewindMiniGame) {
    const miniGameIndex = (scene.beats || []).findIndex(beat => beat && beat.miniGame === G.rewindMiniGame);
    if (miniGameIndex >= 0) resolvedStartBeat = miniGameIndex;
    G.rewindMiniGame = null;
  }
  const isFirstVisual = !$("#scene-holder").querySelector(".scene-frame");
  if (isFirstVisual) $("#stage").classList.remove("scene-ready");
  G.sceneIdx = idx;
  setSceneResumeBeat(scene, resolvedStartBeat);
  startSceneTiming(scene.id);
  G.curScene = scene;
  if ($("#chapter-label")) $("#chapter-label").textContent = scene.chapter || "诡味";
  $("#stage").dataset.sceneId = scene.id;
  if (typeof clearEnvToast === "function") clearEnvToast();
  if (typeof StoryMiniGames !== "undefined") StoryMiniGames.enterScene(scene.id);
  if (G.deathRewind) {
    delete G.visited[scene.id];
    delete G.smelled[scene.id];
    delete G.deepSmelled[scene.id];
    if (G.scatterSmelled) delete G.scatterSmelled[scene.id];
    G.deathRewind = false;
  }
  saveGame();
  setSmellMode(false);
  setSmellActionAvailable(false);
  showDialogBox(false);
  setArt(scene.art, scene.id);
  renderHotspots(scene);
  renderSmells(scene);
  if (typeof renderEchoLayer === "function") renderEchoLayer(scene.id);
  if (typeof maybeDeathRevisitWhisper === "function") maybeDeathRevisitWhisper(scene.id, G);
  if (typeof maybeNgPlusRevisit === "function") maybeNgPlusRevisit(scene.id, G);
  if (typeof maybeCausalRecirculate === "function") maybeCausalRecirculate(scene.id, G);
  Aud.ambient(scene.ambient);
  // Flicker is a motivated environmental cue, not a global decoration.
  // Keep it only where a failing light is part of the scene language.
  $("#stage").classList.toggle("lights-flicker", scene.id === "S01" || scene.id === "S03");
  await GuiweiRun.wait(wait(600), run);
  if (!alive()) return;
  $("#stage").classList.add("scene-ready");
  Aud.scene(scene.id);
  await runBeats(scene.beats, scene, { topLevel: true, startIndex: resolvedStartBeat, run });
  if (!alive()) return;
  if (G.sceneJump) {
    const jumpId = G.sceneJump;
    G.sceneJump = null;
    G.finished = false;
    const jidx = story.findIndex(s => s.id === jumpId);
    if (jidx >= 0) {
      await runScene(jidx, 0, run);
      return;
    }
  }
  clearHotspots();
  if (!G.finished) await runScene(idx + 1, 0, run);
}
