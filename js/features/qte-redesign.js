/* 诡味 QTE 视觉与动作语义映射：只负责呈现，不改剧情结果。 */
(function () {
  "use strict";

  const ART = {
    dodge: "assets/images/used/components/057.webp",
    strike: "assets/images/used/components/058.webp",
    brace: "assets/images/used/components/056.webp",
    carry: "assets/images/used/components/061.webp",
    hunt: "assets/images/used/components/060.webp",
    pull: "assets/images/used/components/059.webp",
    precision: "assets/images/used/components/056.webp",
    rhythm: "assets/images/used/components/059.webp",
  };

  const HELP = {
    dodge: "看清亮起的一侧 · 左右交替闪避",
    strike: "锁住发力方向 · 按亮起的一侧夺腕",
    brace: "看受力方向 · 按亮起的一侧稳住",
    carry: "拖动物件越过血滴落点",
    hunt: "盯住移动黑影 · 每次出现都要点中",
    pull: "左右交替回拽 · 不要让目标脱手",
    precision: "按住蓄力 · 进入金色区间后松手",
    rhythm: "记住两侧亮起顺序 · 依次完成",
  };

  function resolveKind(beat, actionKind) {
    const cue = String(beat && beat.core || "") + " " + String(beat && beat.prompt || "");
    if ((beat && beat.mode) === "slide" || /推板|投凳|板凳|搬|拖/.test(cue)) return "carry";
    if (actionKind === "knife" || actionKind === "attack" || /夺刀|刺杀|反击|挥拳/.test(cue)) return "strike";
    if (actionKind === "dodge" || /闪避|闪开|侧闪|翻滚|后退/.test(cue)) return "dodge";
    if (/屏息|核验|诱导|辨声|黑影/.test(cue) && (beat && beat.mode) !== "hold") return "hunt";
    if (/拉住|后拽|收手|拖住|拽住/.test(cue)) return "pull";
    if (/顶窗|卡门|落锁|举板|保险|顶住/.test(cue)) return "brace";
    if ((beat && beat.mode) === "hold" || /挑开|开缝|拨弄|压住/.test(cue)) return "precision";
    return "rhythm";
  }

  function present(beat, actionKind) {
    const veil = document.querySelector("#qte-veil");
    const box = document.querySelector("#qte-box");
    const art = document.querySelector("#qte-story-art-img");
    const help = document.querySelector("#qte-mini-help");
    const trace = document.querySelector("#qte-time-trace");
    if (!veil || !box) return "rhythm";
    const kind = resolveKind(beat || {}, actionKind || "");
    veil.dataset.miniGame = kind;
    box.dataset.miniGame = kind;
    box.dataset.huntStep = "0";
    if (art) {
      art.src = ART[kind] || ART.rhythm;
      art.alt = "";
    }
    if (help) help.textContent = HELP[kind] || HELP.rhythm;
    if (trace) {
      trace.classList.toggle("is-hold", (beat && beat.mode) === "hold" || kind === "precision");
      trace.setAttribute("aria-valuenow", "100");
      trace.style.setProperty("--qte-progress", "1");
    }
    return kind;
  }

  function setProgress(remaining, elapsed) {
    const trace = document.querySelector("#qte-time-trace");
    if (!trace) return;
    const rest = Math.max(0, Math.min(1, Number(remaining) || 0));
    const used = Math.max(0, Math.min(1, elapsed == null ? 1 - rest : Number(elapsed) || 0));
    const label = trace.getAttribute("aria-label") || "";
    const reportsRemaining = /剩余|时间/.test(label);
    const semanticProgress = reportsRemaining ? rest : used;
    trace.style.setProperty("--qte-progress", String(rest));
    trace.style.setProperty("--qte-elapsed", String(used));
    trace.setAttribute("aria-valuenow", String(Math.round(semanticProgress * 100)));
    trace.setAttribute(
      "aria-valuetext",
      reportsRemaining
        ? `剩余 ${Math.round(rest * 100)}%`
        : `已完成 ${Math.round(used * 100)}%`,
    );
  }

  function setHuntStep(step) {
    const box = document.querySelector("#qte-box");
    if (box) box.dataset.huntStep = String(Math.abs(Number(step) || 0) % 5);
  }

  function clear() {
    const veil = document.querySelector("#qte-veil");
    const box = document.querySelector("#qte-box");
    if (veil) delete veil.dataset.miniGame;
    if (box) {
      delete box.dataset.miniGame;
      delete box.dataset.huntStep;
    }
    setProgress(1, 0);
  }

  window.QTERedesign = { ART, resolveKind, present, setProgress, setHuntStep, clear };
})();
