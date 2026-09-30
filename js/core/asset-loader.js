"use strict";

(function installAssetLoader(global) {
  const root = document.documentElement;
  const loaded = new Set();
  const rootsByGroup = Object.freeze({
    menu: ["#menu"],
    game: ["#topbar", "#btn-smell", "#goal-hint", "#dialog-zone"],
    settings: ["#set-veil", "#save-veil"],
    phone: ["#phone-veil", "#call-veil"],
    death: ["#death-veil"],
    qte: ["#qte-veil", "#interact-veil", "#cg-veil"],
  });

  function routeViewportUnits(value) {
    return value
      .replaceAll("dvw", "cqw")
      .replaceAll("dvh", "cqh")
      .replaceAll("vmin", "cqmin")
      .replaceAll("vmax", "cqmax")
      .replaceAll("vw", "cqw")
      .replaceAll("vh", "cqh");
  }

  function routeCssRule(rule) {
    if (rule.style?.cssText) {
      const cssText = rule.style.cssText;
      // 根级尺寸规则（html/body/#app/#stage）保持 vw/vh，其余改成容器查询单位。
      const rootSizingRule = /(^|,)\s*(?:html|body|#app|#stage)(?:\s|,|$)/.test(rule.selectorText || "");
      const routed = rootSizingRule ? cssText : routeViewportUnits(cssText);
      if (routed !== cssText) rule.style.cssText = routed;
    }
    let children;
    try {
      children = rule.cssRules;
    } catch (_) {
      children = null;
    }
    if (children) Array.from(children).forEach(routeCssRule);
  }

  function installPortraitComponentRouting() {
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        Array.from(sheet.cssRules || []).forEach(routeCssRule);
      } catch (_) {
        // Ignore non-local stylesheets. The game styles are same-origin.
      }
    }
  }

  function materializeImage(image) {
    if (!image || image.src || !image.dataset.assetSrc) return;
    image.src = image.dataset.assetSrc;
    image.removeAttribute("data-asset-src");
  }

  function materializeGroup(name) {
    document.querySelectorAll(`img[data-asset-group="${name}"][data-asset-src]`).forEach(materializeImage);
    for (const selector of rootsByGroup[name] || []) {
      const element = document.querySelector(selector);
      if (!element) continue;
      if (element.matches("img[data-asset-src]")) materializeImage(element);
      element.querySelectorAll("img[data-asset-src]").forEach(materializeImage);
    }
  }

  function load(name) {
    if (!name) return false;
    if (!loaded.has(name)) {
      loaded.add(name);
      root.classList.add(`gw-assets-${name}`);
      materializeGroup(name);
      document.dispatchEvent(new CustomEvent("guiwei:assets-ready", { detail: { group: name } }));
    }
    return true;
  }

  function has(name) {
    return loaded.has(name);
  }

  const triggerGroups = new Map([
    ["#cover", ["menu"]],
    ["#btn-new", ["game"]],
    ["#btn-continue", ["game"]],
    ["#btn-settings", ["settings"]],
    ["#btn-menu-in", ["settings"]],
    ["#btn-saves", ["settings", "game"]],
    ["#btn-phone", ["phone"]],
    ["#btn-archive", ["phone"]],
  ]);

  document.addEventListener("click", event => {
    for (const [selector, groups] of triggerGroups) {
      if (!event.target.closest(selector)) continue;
      groups.forEach(load);
      break;
    }
  }, true);

  const modalGroups = Object.freeze({
    "set-veil": "settings",
    "save-veil": "settings",
    "phone-veil": "phone",
    "call-veil": "phone",
    "death-veil": "death",
    "qte-veil": "qte",
    "interact-veil": "qte",
    "cg-veil": "qte",
  });
  const observer = new MutationObserver(records => {
    for (const record of records) {
      const element = record.target;
      const group = modalGroups[element.id];
      if (group && element.classList.contains("open")) load(group);
    }
  });
  Object.keys(modalGroups).forEach(id => {
    const element = document.getElementById(id);
    if (!(element instanceof Node)) return;
    try {
      observer.observe(element, { attributes: true, attributeFilter: ["class"] });
    } catch (_) {
      // Loading remains available through the explicit click routes above.
    }
  });

  const params = new URLSearchParams(location.search);
  if (params.has("chapter") || params.has("jump") || params.get("auto") === "1") load("game");

  installPortraitComponentRouting();
  global.GuiweiAssetLoader = Object.freeze({ load, has });
})(window);

