/* ============================================================
   黑幕文字：章首引文与标题
   依赖：G, $, wait, Aud, INTRO_QUOTE_CREDIT, CHAPTER_INTRO helpers
   ============================================================ */
"use strict";

function waitForVeilContinue(veil, control, signal) {
  return new Promise(resolve => {
    let settled = false;
    const finish = event => {
      if (settled) return;
      if (event && event.type === "keydown" && event.key !== "Enter" && event.key !== " ") return;
      if (event) event.preventDefault();
      settled = true;
      veil.removeEventListener("click", finish);
      control.removeEventListener("keydown", finish);
      signal?.removeEventListener("abort", finish);
      resolve();
    };
    veil.addEventListener("click", finish);
    control.addEventListener("keydown", finish);
    signal?.addEventListener("abort", finish, { once: true });
    if (signal?.aborted) { finish(); return; }
    control.focus({ preventScroll: true });
  });
}

/* ------------------ 黑幕文字 ------------------ */
async function playVeil(lines, opts = {}) {
  if (opts.signal?.aborted) return;
  const veil = document.createElement("div");
  veil.className = "fullveil"
    + (opts.quote ? " quote-veil" : "")
    + (opts.black ? " power-blackout-veil" : "");
  veil.style.opacity = "0";
  veil.style.transition = "opacity 1.2s";

  let els = [];
  let tip;
  let quoteArt;
  let quoteCredit;

  if (opts.quote) {
    const credit = typeof INTRO_QUOTE_CREDIT !== "undefined"
      ? INTRO_QUOTE_CREDIT
      : "";
    quoteArt = document.createElement("img");
    quoteArt.className = "quote-screen-art";
    quoteArt.src = "assets/images/used/components/036.webp?v=2";
    quoteArt.alt = "";
    quoteArt.setAttribute("aria-hidden", "true");
    veil.appendChild(quoteArt);

    const quoteCopy = document.createElement("div");
    quoteCopy.className = "quote-copy";
    const quoteLineArt = [
      "assets/images/used/components/063.webp",
      "assets/images/used/components/064.webp",
      "assets/images/used/components/065.webp",
      "assets/images/used/components/066.webp",
    ];
    els = lines.map((line, index) => {
      const el = document.createElement("img");
      el.className = "quote-line";
      el.src = quoteLineArt[index];
      el.alt = line;
      el.draggable = false;
      quoteCopy.appendChild(el);
      return el;
    });
    quoteCredit = document.createElement("img");
    quoteCredit.className = "quote-credit";
    quoteCredit.src = "assets/images/used/components/062.webp";
    quoteCredit.alt = credit;
    quoteCredit.draggable = false;
    quoteCopy.appendChild(quoteCredit);
    veil.appendChild(quoteCopy);

    tip = document.createElement("button");
    tip.type = "button";
    tip.className = "quote-tip";
    tip.textContent = "\u70b9\u51fb\u7ee7\u7eed";
    tip.setAttribute("aria-label", "\u70b9\u51fb\u7ee7\u7eed");
    veil.appendChild(tip);
  } else {
    els = lines.map(line => {
      const el = document.createElement("div");
      el.className = "veil-line" + (opts.sub && line.startsWith("——") ? " small" : "") + (opts.chapter ? " chapter" : "");
      if (opts.small) el.classList.add("small");
      if (opts.chapter) veil.classList.add("chapter-entry-veil");
      el.textContent = line;
      veil.appendChild(el);
      return el;
    });
    if (opts.chapter) {
      tip = document.createElement("button");
      tip.type = "button";
      tip.className = "veil-line small chapter-continue";
      tip.style.marginTop = "5vmin";
      tip.textContent = "点击继续";
    } else {
      tip = document.createElement("button");
      tip.type = "button";
      tip.className = "veil-line veil-continue";
      tip.textContent = "点击继续";
      tip.style.marginTop = "5vmin";
    }
    veil.appendChild(tip);
  }

  $("#stage").appendChild(veil);
  const abort = () => veil.remove();
  opts.signal?.addEventListener("abort", abort, { once: true });
  await wait(30);
  if (opts.signal?.aborted) return;
  veil.style.opacity = "1";
  Aud.sfx("veil");
  await wait(900);
  if (opts.signal?.aborted) return;
  if (opts.quote) {
    if (quoteArt && !quoteArt.complete) {
      await Promise.race([
        new Promise(resolve => {
          quoteArt.addEventListener("load", resolve, { once: true });
          quoteArt.addEventListener("error", resolve, { once: true });
        }),
        wait(2500),
      ]);
    }
    quoteArt?.classList.add("show");
    for (const el of els) {
      if (opts.signal?.aborted) return;
      el.classList.add("show");
      await wait(1550);
    }
    quoteCredit?.classList.add("show");
    await wait(1550);
    tip.classList.add("show");
    await waitForVeilContinue(veil, tip, opts.signal);
  } else {
    for (const el of els) {
      if (opts.signal?.aborted) return;
      el.classList.add("show");
      await wait(opts.fast ? 700 : 1400);
    }
    tip.classList.add("show");
    await waitForVeilContinue(veil, tip, opts.signal);
  }
  tip.disabled = true;
  tip.classList.remove("show");
  veil.style.pointerEvents = "none";
  veil.style.opacity = "0";
  await wait(1200);
  veil.remove();
  opts.signal?.removeEventListener("abort", abort);
}

async function playDisclaimer(lines, opts = {}) {
  if (opts.signal?.aborted) return;
  const veil = document.createElement("div");
  veil.className = "fullveil disclaimer-veil";
  veil.setAttribute("role", "dialog");
  veil.setAttribute("aria-modal", "true");
  veil.setAttribute("aria-labelledby", "intro-warning-title");
  veil.setAttribute("aria-describedby", "intro-warning-copy");
  veil.tabIndex = 0;
  veil.style.opacity = "0";
  veil.style.transition = "opacity 1.2s";
  const fallbackCopy = lines.map(l => `<p>${l}</p>`).join("");
  GuiweiSafeDom.setMarkup(veil, `
    <div class="disc-panel">
      <img class="disc-frame-art" src="assets/images/used/components/125.webp?v=1" alt="" aria-hidden="true" draggable="false">
      <img class="disc-head disc-head-art" id="intro-warning-title" src="assets/images/used/components/113.webp" alt="体验须知" draggable="false">
      <div class="disc-body" id="intro-warning-copy" aria-label="${lines.join(" ")}">
        <img class="disc-copy-art" src="assets/images/used/components/124.webp?v=2" alt="" aria-hidden="true" draggable="false">
        <div class="sr-only">${fallbackCopy}</div>
      </div>
      <button class="disc-tip" type="button" aria-label="点击继续">
        <img class="disc-tip-art" src="assets/images/used/components/112.webp" alt="" aria-hidden="true" draggable="false">
      </button>
    </div>
  `);
  $("#stage").appendChild(veil);
  const abort = () => veil.remove();
  opts.signal?.addEventListener("abort", abort, { once: true });
  await wait(30);
  if (opts.signal?.aborted) return;
  veil.style.opacity = "1";
  Aud.sfx("veil");
  await wait(520);
  if (opts.signal?.aborted) return;
  veil.querySelector(".disc-panel").classList.add("show");
  veil.querySelector(".disc-frame-art").classList.add("show");
  await wait(1350);
  if (opts.signal?.aborted) return;
  veil.querySelector(".disc-head").classList.add("show");
  await wait(1150);
  if (opts.signal?.aborted) return;
  veil.querySelector(".disc-body").classList.add("show");
  await wait(3700);
  if (opts.signal?.aborted) return;
  const tip = veil.querySelector(".disc-tip");
  tip.classList.add("show");
  await waitForVeilContinue(veil, tip, opts.signal);
  if (opts.signal?.aborted) return;
  tip.disabled = true;
  tip.classList.remove("show");
  veil.style.pointerEvents = "none";
  veil.style.opacity = "0";
  await wait(1200);
  veil.remove();
  opts.signal?.removeEventListener("abort", abort);
}
