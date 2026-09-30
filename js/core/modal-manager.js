"use strict";

(() => {
  const modalSpecs = [
    ["#phone-veil", "手机", true],
    ["#save-veil", "存档选择", true],
    ["#set-veil", "设置", true],
    ["#death-veil", "死亡反馈", false],
    ["#qte-veil", "快速反应", false],
    ["#choice-veil", "剧情选择", false],
    ["#interact-veil", "场景互动", false],
    ["#cg-veil", "过场画面", false],
    ["#call-veil", "来电", false],
  ];
  const modalState = new Map();
  const modalStack = [];
  const backgroundState = new Map();
  const panelIds = new Set(["phone-veil", "save-veil", "set-veil", "death-veil"]);

  function visible(element) {
    if (!element || element.hidden) return false;
    const style = getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden";
  }

  function focusables(modal) {
    return [...modal.querySelectorAll(
      "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
    )].filter(visible);
  }

  function isOpen(modal) {
    return modal.classList.contains("open");
  }

  function openModals() {
    return modalStack.filter(modal => modalState.has(modal) && isOpen(modal));
  }

  function restoreBackground() {
    for (const [element, previous] of backgroundState) {
      element.inert = previous.inert;
      if (previous.ariaHidden === null) element.removeAttribute("aria-hidden");
      else element.setAttribute("aria-hidden", previous.ariaHidden);
    }
    backgroundState.clear();
  }

  function isolateBackground(modal) {
    restoreBackground();
    // restoreBackground can restore the newly opened nested modal's old inert state.
    // Reassert the active modal after restoring the previous modal's siblings.
    modal.inert = false;
    modal.setAttribute("aria-hidden", "false");
    const parent = modal.parentElement;
    if (!parent) return;
    for (const sibling of parent.children) {
      if (sibling === modal) continue;
      backgroundState.set(sibling, {
        inert: sibling.inert,
        ariaHidden: sibling.getAttribute("aria-hidden"),
      });
      sibling.inert = true;
      sibling.setAttribute("aria-hidden", "true");
    }
  }

  function focusModal(modal) {
    const state = modalState.get(modal);
    const controls = focusables(modal);
    const preferred = state && state.initialSelector ? modal.querySelector(state.initialSelector) : null;
    const target = preferred || controls[0] || modal;
    requestAnimationFrame(() => {
      if (isOpen(modal)) target.focus({ preventScroll: true });
    });
  }

  function syncModal(modal) {
    const state = modalState.get(modal);
    const nowOpen = isOpen(modal);
    if (state.open === nowOpen) return;
    state.open = nowOpen;
    if (nowOpen) {
      state.returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const previousIndex = modalStack.indexOf(modal);
      if (previousIndex >= 0) modalStack.splice(previousIndex, 1);
      modalStack.push(modal);
      modal.inert = false;
      modal.setAttribute("aria-hidden", "false");
      isolateBackground(modal);
      focusModal(modal);
    } else {
      const stackIndex = modalStack.indexOf(modal);
      if (stackIndex >= 0) modalStack.splice(stackIndex, 1);
      modal.inert = true;
      modal.setAttribute("aria-hidden", "true");
      const remaining = openModals();
      if (remaining.length) isolateBackground(remaining[remaining.length - 1]);
      else restoreBackground();
      if (state.returnFocus && document.contains(state.returnFocus)) {
        requestAnimationFrame(() => state.returnFocus.focus({ preventScroll: true }));
      }
    }
  }

  function closeModal(modal) {
    const state = modalState.get(modal);
    if (state && typeof state.onClose === "function") {
      state.onClose();
      return;
    }
    if (modal.id === "phone-veil" && typeof window.closePhone === "function") {
      window.closePhone();
      return;
    }
    const close = modal.querySelector("[data-close], .panel-close, #phone-close");
    if (close) close.click();
    else modal.classList.remove("open");
  }

  function trapTab(event, modal) {
    const controls = focusables(modal);
    if (!controls.length) {
      event.preventDefault();
      modal.focus({ preventScroll: true });
      return;
    }
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function activateControl(target) {
    if (!(target instanceof HTMLElement)) return false;
    if (target.matches("button, input[type='button'], input[type='submit'], input[type='checkbox'], input[type='radio']")) {
      target.click();
      return true;
    }
    return false;
  }

  function onKeyDown(event) {
    const modals = openModals();
    if (!modals.length) return;
    const modal = modals[modals.length - 1];
    const state = modalState.get(modal);

    if (event.key === "Tab") {
      trapTab(event, modal);
      return;
    }
    if (event.key === "Escape" && state.closable) {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeModal(modal);
      return;
    }
    if (!panelIds.has(modal.id) || !["Enter", "Space", "KeyF"].includes(event.code)) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat && (event.code === "Enter" || event.code === "Space")) {
      activateControl(event.target);
    }
  }

  function registerModal(modal, options = {}) {
    if (!modal || modalState.has(modal)) return () => unregisterModal(modal);
    const label = options.label || modal.getAttribute("aria-label") || "对话框";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", modal.getAttribute("aria-label") || label);
    modal.setAttribute("tabindex", "-1");
    const open = isOpen(modal);
    modal.inert = true;
    modal.setAttribute("aria-hidden", "true");
    const state = {
      open: false,
      closable: options.closable !== false,
      returnFocus: null,
      onClose: options.onClose || null,
      initialSelector: options.initialSelector || "",
      observer: null,
    };
    modalState.set(modal, state);
    state.observer = new MutationObserver(() => syncModal(modal));
    if (modal instanceof Node) {
      try {
        state.observer.observe(modal, {
          attributes: true,
          attributeFilter: ["class"],
        });
      } catch (_) {
        // Cross-realm preview environments can reject an otherwise valid
        // element. Modal open/close helpers still call syncModal directly.
      }
    }
    if (open) {
      modal.inert = false;
      modal.setAttribute("aria-hidden", "false");
      syncModal(modal);
    }
    return () => unregisterModal(modal);
  }

  function unregisterModal(modal) {
    const state = modalState.get(modal);
    if (!state) return;
    state.observer?.disconnect();
    const stackIndex = modalStack.indexOf(modal);
    if (stackIndex >= 0) modalStack.splice(stackIndex, 1);
    modalState.delete(modal);
    const remaining = openModals();
    if (remaining.length) isolateBackground(remaining[remaining.length - 1]);
    else restoreBackground();
    if (state.returnFocus && document.contains(state.returnFocus)) {
      requestAnimationFrame(() => state.returnFocus.focus({ preventScroll: true }));
    }
  }

  for (const [selector, label, closable] of modalSpecs) {
    const modal = document.querySelector(selector);
    if (!modal) continue;
    registerModal(modal, { label, closable });
  }

  window.GuiweiModal = Object.freeze({
    register: registerModal,
    unregister: unregisterModal,
  });
  window.addEventListener("keydown", onKeyDown, true);
})();
