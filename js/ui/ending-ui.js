/* ============================================================
   章节汇总卡片 + 第一章结算页
   汇总卡片由 chapterSummary 节拍（playChapterSummaryCard）在章节
   收尾时调用；结算页（卷未尽）沿用同一卡片结构分两页呈现。
   依赖：G, $, Aud, wait, formatPlaytime, waitForVeilContinue,
   CHAPTER_SUMMARIES,
   clearChapterSave, returnToMenu, savePrologueClear, GuiweiRun
   ============================================================ */
"use strict";

/* 章节汇总卡片的共用结构。readableId/titleId 由调用方提供，
   保证各卡片的 aria 指向互不冲突。 */
function chapterSummaryCardMarkup(data) {
  const sections = (data.sections || []).map(section => `
    <div class="ending-summary-section"${section.headingId ? ` aria-labelledby="${section.headingId}"` : ""}>
      <strong${section.headingId ? ` id="${section.headingId}"` : ""} class="ending-summary-heading">${section.heading}</strong>
      ${section.task
        ? `<p class="ending-summary-task">${section.task}</p>`
        : `<div class="ending-summary-list">${(section.items || []).map(item => `<p>${item}</p>`).join("")}</div>`}
    </div>`).join("");
  return `
    <div id="ending-card" class="ending-card ending-summary-card">
      <div id="${data.readableId}" class="ending-summary-readable ending-chapter-summary">
        <header>
          <h2 id="${data.titleId}">${data.title}</h2>
          <p>${data.sub || ""}</p>
        </header>
        ${sections}
      </div>
      <div id="ending-btns">
        <button class="tool-btn end-primary ending-art-button ending-continue-button" id="end-continue" type="button" aria-label="点击继续"></button>
      </div>
    </div>`;
}

const ENDING_SUMMARY_A0 = {
  readableId: "ending-summary-readable",
  titleId: "ending-a0-title",
  title: "第一章 · 章节汇总",
  sub: "闭店后的窦苞商场",
  sections: [
    { headingId: "ending-task-title", heading: "当前任务", task: "请在窦苞商场里面存活二十四小时" },
    { headingId: "ending-party-title", heading: "同行者", items: ["叶源（你）", "短发女", "黄发青年", "微胖女人"] },
    {
      headingId: "ending-confirmed-title",
      heading: "已确认",
      items: [
        "车是纸糊的冥车，纸、竹条和浆糊的气味都真实存在。",
        "驾驶位没有司机，车辆却自行发动并把四人带到商场。",
        "裂口女的笑会先出现在镜面里，持续注视会把人牵向映像。",
      ],
    },
    {
      headingId: "ending-open-title",
      heading: "未解",
      items: [
        "镜面陈列区与那条封死的回风道，究竟是不是出口。",
        "窦苞商场真正的出口和二十四小时规则。",
        "名单上为什么会出现第六个名字。",
      ],
    },
  ],
};

/* 章节收尾时的汇总卡片。与结算页共用卡片结构，但只渲染一页，
   点击继续后交还给后续节拍（下一章标题黑幕等）。 */
async function playChapterSummaryCard(data, opts = {}) {
  if (opts.signal?.aborted) return;
  const veil = document.createElement("div");
  veil.className = "fullveil ending-veil ending-veil-a0 ending-page-summary chapter-summary-veil";
  veil.setAttribute("role", "dialog");
  veil.setAttribute("aria-modal", "true");
  veil.setAttribute("aria-labelledby", "chapter-summary-title");
  veil.setAttribute("aria-describedby", "chapter-summary-readable");
  veil.style.opacity = "0";
  veil.style.transition = "opacity 1.2s";
  GuiweiSafeDom.setMarkup(veil, chapterSummaryCardMarkup({
    readableId: "chapter-summary-readable",
    titleId: "chapter-summary-title",
    ...data,
  }));

  $("#stage").appendChild(veil);
  const abort = () => veil.remove();
  opts.signal?.addEventListener("abort", abort, { once: true });
  await wait(30);
  if (opts.signal?.aborted) return;
  veil.style.opacity = "1";
  Aud.sfx("veil");
  await waitForVeilContinue(veil, veil.querySelector("#end-continue"), opts.signal);
  if (opts.signal?.aborted) return;
  veil.style.pointerEvents = "none";
  veil.style.opacity = "0";
  await wait(1100);
  veil.remove();
  opts.signal?.removeEventListener("abort", abort);
}

async function playEnding() {
  const run = window.GuiweiRun?.current?.() || null;
  return playEndingA0(run);
}

function setEndingPresentation(active) {
  const stage = $("#stage");
  if (!stage) return;
  stage.classList.toggle("ending-open", Boolean(active));
  const hiddenControls = [
    $("#topbar"),
    $("#btn-smell"),
    $("#goal-hint"),
    $("#escape-countdown"),
    $("#dialog-zone"),
  ].filter(Boolean);
  hiddenControls.forEach(element => {
    element.inert = Boolean(active);
    if (active) element.setAttribute("aria-hidden", "true");
    else element.removeAttribute("aria-hidden");
  });
  if (active) {
    setSmellMode(false);
    G.corridorTimerEnd = 0;
    updateEscapeCountdown("", 0, false);
  }
}

async function playEndingA0(run = null) {
  const hasRun = Boolean(run && window.GuiweiRun);
  const alive = () => !hasRun || window.GuiweiRun.isCurrent(run);
  const waiting = promise => hasRun ? window.GuiweiRun.wait(promise, run) : promise;
  if (!alive()) return null;

  showDialogBox(false);
  clearHotspots();
  setEndingPresentation(true);
  G.finished = true;
  Aud.ambient("menu");
  const stats = {
    deaths: G.deaths.length,
    playSeconds: updatePlaytime(),
  };

  const veil = document.createElement("div");
  veil.className = "fullveil ending-veil ending-veil-a0";
  veil.setAttribute("role", "dialog");
  veil.setAttribute("aria-modal", "true");
  veil.style.opacity = "0";
  veil.style.transition = "opacity 1.5s";

  let cleaned = false;
  let actionCleanup = null;
  let off = () => {};

  // A page action is cancellable. GuiweiRun.cancel() must release this
  // promise, otherwise the scene runner can remain suspended behind a removed
  // ending veil when the player returns to the menu.
  const waitForAction = selector => new Promise(resolve => {
    const control = veil.querySelector(selector);
    if (!control) {
      resolve("missing");
      return;
    }
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      control.removeEventListener("click", onClick);
      if (actionCleanup === cancel) actionCleanup = null;
      resolve(value);
    };
    const onClick = () => {
      Aud.sfx("click");
      finish("click");
    };
    const cancel = () => finish("cancel");
    actionCleanup = cancel;
    control.addEventListener("click", onClick);
    control.focus({ preventScroll: true });
  });

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    actionCleanup?.();
    actionCleanup = null;
    veil.remove();
    setEndingPresentation(false);
  };
  off = hasRun ? window.GuiweiRun.onCancel(cleanup, run) : () => {};

  const renderPage = page => {
    const summary = page === "summary";
    veil.classList.toggle("ending-page-summary", summary);
    veil.classList.toggle("ending-page-final", !summary);
    veil.classList.toggle("ending-veil-summary", summary);
    veil.classList.toggle("ending-veil-final", !summary);
    veil.setAttribute("aria-labelledby", summary ? "ending-a0-title" : "ending-final-title");
    veil.setAttribute("aria-describedby", summary ? "ending-summary-readable" : "ending-final-readable");
    GuiweiSafeDom.setMarkup(veil, summary ? chapterSummaryCardMarkup(ENDING_SUMMARY_A0) : `
      <div id="ending-card" class="ending-card ending-final-card">
        <div id="ending-final-readable" class="ending-final-copy ending-volume-copy">
          <h2 id="ending-final-title" class="sr-only">卷未尽</h2>
          <p class="ending-last-line">卷至此处，墨尽，鬼未尽。</p>
        </div>
        <div id="ending-btns">
          <button class="tool-btn end-primary ending-art-button ending-home-text-button" id="end-menu" type="button" aria-label="返回首页">
            <img src="assets/images/used/components/120.webp?v=1" alt="" aria-hidden="true" draggable="false">
          </button>
        </div>
      </div>
    `);
  };

  try {
    renderPage("summary");
    $("#stage").appendChild(veil);
    await waiting(wait(30));
    if (!alive()) return null;
    veil.style.opacity = "1";

    const summaryAction = await waiting(waitForAction("#end-continue"));
    if (!alive() || summaryAction !== "click") return null;

    renderPage("final");
    const finalAction = await waiting(waitForAction("#end-menu"));
    if (!alive() || finalAction !== "click") return null;

    cleanup();
    savePrologueClear(stats);
    clearChapterSave("a0");
    // 返回首页的遮罩拆除与主菜单揭示发生在同一次点按的事件循环里；个别浏览器
    // 会把这次点按二次派发给刚揭示的菜单项，导致静默开局。只吞掉紧随的、
    // 落在菜单上的第一下点击，其余交互不受影响。
    const swallowNextMenuClick = event => {
      if (!event.target?.closest?.("#menu")) return;
      document.removeEventListener("click", swallowNextMenuClick, true);
      event.stopPropagation();
      event.preventDefault();
    };
    document.addEventListener("click", swallowNextMenuClick, true);
    window.setTimeout(() => document.removeEventListener("click", swallowNextMenuClick, true), 600);
    returnToMenu();
    return true;
  } finally {
    off();
    cleanup();
  }
}
