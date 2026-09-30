/* 来电 Overlay：接听继续通话；前两次拒接给出警告，第三次拒接进入死亡反馈。 */
"use strict";

async function playCall(beat) {
  const run = GuiweiRun.current();
  const alive = () => GuiweiRun.isCurrent(run);
  if (!alive()) return;
  const waiting = promise => GuiweiRun.wait(promise, run);
  // A warning round can follow a completed dialogue line. Clear that line
  // before the next ring so the phone overlay has a clean visual layer.
  if (typeof showDialogBox === "function") showDialogBox(false);
  const veil = $("#call-veil");
  const callScene = G.curScene && typeof sceneImageFor === "function" ? sceneImageFor(G.curScene.id) : "";
  const callSceneUrl = callScene ? new URL(callScene, document.baseURI).href : "";
  veil.style.setProperty("--call-scene", callSceneUrl ? `url("${callSceneUrl}")` : "none");
  veil.classList.add("original-call");

  const callerName = beat.caller || "老板";
  $("#call-name").textContent = callerName;
  $("#call-num").textContent = beat.num || "已存联系人";

  const callState = $("#call-state");
  const ans = $("#call-answer");
  const dec = $("#call-decline");
  const declineRounds = Array.isArray(beat.declineRounds) ? beat.declineRounds : [];
  const declineDeath = beat.declineDeath || null;
  const events = G.eventOnce || (G.eventOnce = {});
  let declineCount = Number(events.boss_call_decline_count) || 0;

  // Keep one incoming call interaction isolated so the second and third rings
  // always rebuild the overlay cleanly and cannot inherit stale click handlers.
  const waitForAction = async () => {
    if (!alive()) return null;
    if (typeof showDialogBox === "function") showDialogBox(false);
    callState.classList.add("text-mode");
    callState.textContent = "来电中";
    veil.classList.remove("call-returned", "call-hanging-up");
    veil.classList.add("open");
    veil.setAttribute("aria-hidden", "false");
    ans.disabled = false;
    dec.disabled = false;
    let settled = false;
    let cleaned = false;
    let releaseCall;
    const ring = () => { if (alive()) { Aud.sfx("ring"); Aud.vibe([120, 90, 120]); } };
    const ringTimer = setInterval(ring, 1600);
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      settled = true;
      clearInterval(ringTimer);
      veil.classList.remove("open", "call-hanging-up", "call-returned");
      veil.setAttribute("aria-hidden", "true");
      ans.onclick = null;
      dec.onclick = null;
      releaseCall?.(null);
    };
    const off = GuiweiRun.onCancel(cleanup, run);
    ring();
    let action;
    try {
      action = await waiting(new Promise(resolve => {
        releaseCall = resolve;
        const choose = choice => {
          if (settled || !alive()) return;
          settled = true;
          clearInterval(ringTimer);
          Aud.sfx("click");
          ans.disabled = true;
          dec.disabled = true;
          callState.textContent = choice === "answer" ? "已接听" : "已拒接";
          resolve(choice);
        };
        ans.onclick = () => choose("answer");
        dec.onclick = () => choose("decline");
      }));
      if (alive()) await waiting(wait(180));
    } finally {
      off();
      cleanup();
    }
    return alive() ? action : null;
  };

  while (alive()) {
    const action = await waitForAction();
    if (!alive() || !action) return;
    events.boss_call_answered = action === "answer";
    events.boss_call_declined = action === "decline";
    G.callDeclined = action === "decline";

    if (action === "answer") {
      // Answering at any stage clears the warning counter and follows the
      // original conversation, preserving the existing 8.1 route.
      events.boss_call_decline_count = 0;
      saveGame();
      await waiting(runDialog(beat.lines || []));
      return;
    }

    declineCount += 1;
    events.boss_call_decline_count = declineCount;
    saveGame();

    if (declineCount <= declineRounds.length) {
      await waiting(runDialog(declineRounds[declineCount - 1] || []));
      continue;
    }

    // A legacy beat with only declineLines still gets the old one-shot SMS.
    if (!declineDeath) {
      await waiting(runDialog(Array.isArray(beat.declineLines) && beat.declineLines.length
        ? beat.declineLines
        : [["none", "电话被你挂掉。随后一条署名老板的短信催你去公司办理离职。"]]));
      return;
    }

    const deathBeat = { ...declineDeath };
    const backTo = await waiting(playDeath(deathBeat, G.curScene));
    if (!alive()) return;
    // Match the normal death branch: return to the current scene after the
    // player dismisses the death card, with the investigation reset safely.
    G.eventOnce.boss_call_decline_count = 0;
    G.rewindMiniGame = null;
    G.deathRewind = true;
    G.sceneJump = backTo || deathBeat.backTo || G.curScene?.id || "S02";
    saveGame();
    return;
  }
}

