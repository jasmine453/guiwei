/* Global keyboard input routing. Scene-specific pointer controls remain with their components. */
"use strict";

window.GuiweiInput = (() => {
  let unbindCurrent = null;

  function bind(handlers) {
    if (unbindCurrent) unbindCurrent();
    const {
      getState,
      isSmellOn,
      setSmellMode,
      triggerSceneScatter,
      advanceDialog,
    } = handlers;

    const onKeyDown = event => {
      const qteOpen = document.querySelector("#qte-veil")?.classList.contains("open");
      const choiceOpen = document.querySelector("#choice-veil")?.classList.contains("open");
      const target = event.target;
      const isTypingTarget = target && (
        target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
      );
      const isInteractiveTarget = target && typeof target.closest === "function" && Boolean(target.closest(
        "button,a[href],input,select,textarea,[contenteditable='true'],[role='button'],[role='radio'],[role='slider'],[role='checkbox']",
      ));
      const panelOpen = ["#phone-veil", "#save-veil", "#set-veil", "#death-veil", "#interact-veil"]
        .some(selector => document.querySelector(selector)?.classList.contains("open"));
      const modalOpen = [...document.querySelectorAll("[aria-modal='true']")].some(modal =>
        modal.getAttribute("aria-hidden") !== "true"
        && (modal.classList.contains("open") || modal.contains(document.activeElement))
      );
      if (qteOpen || choiceOpen || panelOpen || modalOpen || isInteractiveTarget) return;

      const state = getState();

      if (
        event.code === "KeyF"
        && !event.repeat
        && !isTypingTarget
        && !panelOpen
        && state.smellNeed
        && document.querySelector("#btn-smell")?.hidden === false
        && document.querySelector("#stage")?.classList.contains("scene-ready")
      ) {
        event.preventDefault();
        document.querySelector("#btn-smell")?.classList.remove("pulse");
        if (!isSmellOn()) setSmellMode(true);
        return;
      }

      if (event.code === "Space" && isSmellOn() && state.curScene && !state.dialogWaiter) {
        if (triggerSceneScatter()) {
          event.preventDefault();
          return;
        }
      }

      if (!isTypingTarget && !panelOpen && (event.code === "Space" || event.code === "Enter")) {
        event.preventDefault();
        advanceDialog();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    unbindCurrent = () => document.removeEventListener("keydown", onKeyDown);
    return unbindCurrent;
  }

  return { bind };
})();
