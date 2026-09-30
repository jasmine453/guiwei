/* Safe, allow-listed DOM rendering for authored rich text and UI templates. */
"use strict";

const GuiweiSafeDom = (() => {
  const allowedTags = new Set([
    "a", "b", "br", "button", "details", "div", "em", "h2", "i", "img",
    "p", "small", "span", "strong", "summary", "time",
  ]);
  const allowedAttributes = new Set([
    "alt", "aria-hidden", "aria-label", "aria-modal", "aria-pressed",
    "class", "datetime", "disabled", "draggable", "href", "id", "rel",
    "role", "src", "target", "type",
  ]);
  const allowedStyleProperties = new Set([
    "color", "font-size", "opacity",
  ]);

  function isSafeUrl(value, attribute) {
    const normalized = String(value || "").trim().toLowerCase();
    if (!normalized) return true;
    if (attribute === "src" && normalized.startsWith("data:image/")) return true;
    return !/^(?:javascript|vbscript|data:text)/.test(normalized);
  }

  function copySafeStyle(source, target) {
    for (const property of allowedStyleProperties) {
      const value = source.style.getPropertyValue(property).trim();
      if (!value || /(?:expression|javascript|url\s*\()/i.test(value)) continue;
      target.style.setProperty(property, value);
    }
  }

  function copyNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.nodeValue || "");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return document.createDocumentFragment();
    }

    const tagName = node.localName.toLowerCase();
    if (!allowedTags.has(tagName)) {
      const unwrapped = document.createDocumentFragment();
      [...node.childNodes].forEach(child => unwrapped.appendChild(copyNode(child)));
      return unwrapped;
    }

    const copy = document.createElement(tagName);
    for (const attribute of [...node.attributes]) {
      const name = attribute.name.toLowerCase();
      if (name.startsWith("on")) continue;
      if (name === "style") {
        copySafeStyle(node, copy);
        continue;
      }
      const isDataAttribute = name.startsWith("data-");
      const isAriaAttribute = name.startsWith("aria-");
      if (!allowedAttributes.has(name) && !isDataAttribute && !isAriaAttribute) continue;
      if ((name === "src" || name === "href") && !isSafeUrl(attribute.value, name)) continue;
      copy.setAttribute(name, attribute.value);
    }
    [...node.childNodes].forEach(child => copy.appendChild(copyNode(child)));
    if (copy.localName === "a" && copy.target === "_blank") {
      copy.rel = "noopener noreferrer";
    }
    return copy;
  }

  function fragment(markup) {
    const parsed = new DOMParser().parseFromString(String(markup || ""), "text/html");
    const result = document.createDocumentFragment();
    [...parsed.body.childNodes].forEach(node => result.appendChild(copyNode(node)));
    return result;
  }

  function setMarkup(host, markup) {
    if (!host) return;
    host.replaceChildren(fragment(markup));
  }

  function svgElement(markup) {
    const parsed = new DOMParser().parseFromString(String(markup || ""), "image/svg+xml");
    if (parsed.querySelector("parsererror")) return null;
    const root = parsed.documentElement;
    if (!root || root.localName !== "svg") return null;

    root.querySelectorAll("script, foreignObject, iframe, object, embed").forEach(node => node.remove());
    [root, ...root.querySelectorAll("*")].forEach(node => {
      [...node.attributes].forEach(attribute => {
        const name = attribute.name.toLowerCase();
        const value = attribute.value;
        if (name.startsWith("on")) {
          node.removeAttribute(attribute.name);
          return;
        }
        if ((name === "href" || name.endsWith(":href")) && value && !value.startsWith("#")) {
          node.removeAttribute(attribute.name);
          return;
        }
        if (/(?:expression|javascript)/i.test(value)) {
          node.removeAttribute(attribute.name);
        }
      });
    });
    return document.importNode(root, true);
  }

  return Object.freeze({ fragment, setMarkup, svgElement });
})();
