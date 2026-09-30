"use strict";

(function installFriendlyErrorBoundary() {
  let shown = false;

  function showFriendlyError() {
    if (shown) return;
    shown = true;
    const render = () => {
      if (document.getElementById("runtime-error")) return;
      const panel = document.createElement("section");
      panel.id = "runtime-error";
      panel.setAttribute("role", "alert");
      panel.setAttribute("aria-live", "assertive");

      const title = document.createElement("strong");
      title.textContent = "画面暂时无法继续";
      const copy = document.createElement("p");
      copy.textContent = "请重新进入体验；当前进度会从本机存档恢复。";
      const restart = document.createElement("button");
      restart.type = "button";
      restart.textContent = "重新进入";
      restart.addEventListener("click", () => location.reload());

      panel.append(title, copy, restart);
      document.body.appendChild(panel);
    };
    if (document.body) render();
    else document.addEventListener("DOMContentLoaded", render, { once: true });
  }

  window.addEventListener("error", event => {
    const target = event.target;
    if (target && target !== window) {
      if (!/^(SCRIPT|LINK)$/.test(target.tagName || "")) return;
    }
    showFriendlyError();
  }, true);
  window.addEventListener("unhandledrejection", showFriendlyError);
  window.GuiweiFatalError = showFriendlyError;
})();
