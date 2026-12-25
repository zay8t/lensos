/*!
 * LensOS Embeddable Widget Loader v1.0.0
 * Mounts an isolated, responsive LensOS calculator iframe inside a host container
 * and syncs height safely via origin-validated postMessage.
 */
(function (window, document) {
  "use strict";

  var KEY_PATTERN = /^[a-zA-Z0-9_-]{4,64}$/;
  var MIN_HEIGHT = 180;
  var MAX_HEIGHT = 8000;
  var DEFAULT_HEIGHT = 640;

  var state = window.__lensosWidgetState || {
    counter: 0,
    instances: {},
    listenerAttached: false,
  };
  window.__lensosWidgetState = state;

  function deriveOriginFromSrc(src) {
    try {
      var parsed = new URL(src, window.location.href);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
      return parsed.origin;
    } catch (_) {
      return null;
    }
  }

  function nextInstanceId() {
    state.counter += 1;
    var rand = Math.random().toString(36).slice(2, 8);
    return "lensos-" + state.counter + "-" + rand;
  }

  function clampHeight(value) {
    var n = Number(value);
    if (!Number.isFinite(n)) return null;
    return Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, Math.ceil(n)));
  }

  function attachGlobalListener() {
    if (state.listenerAttached) return;
    state.listenerAttached = true;

    window.addEventListener("message", function (event) {
      var data = event.data;
      if (!data || typeof data !== "object") return;
      if (data.type !== "lensos:ready" && data.type !== "lensos:resize") return;
      if (typeof data.instanceId !== "string") return;

      var instance = state.instances[data.instanceId];
      if (!instance || !instance.iframe) return;

      // Strict origin AND window source validation prevents cross-origin / sibling-frame spoofing.
      if (event.origin !== instance.origin) return;
      if (event.source !== instance.iframe.contentWindow) return;

      var nextHeight = clampHeight(data.height);
      if (nextHeight === null) return;

      instance.iframe.style.height = nextHeight + "px";
      instance.iframe.setAttribute("data-lensos-height", String(nextHeight));
      instance.iframe.setAttribute("data-lensos-ready", "true");
    });
  }

  function renderInlineError(container, message) {
    container.innerHTML = "";
    var box = document.createElement("div");
    box.setAttribute("role", "alert");
    box.style.cssText =
      "font-family:system-ui,-apple-system,sans-serif;padding:16px 20px;border-radius:12px;" +
      "border:1px solid #fecdd3;background:#fff1f2;color:#881337;font-size:13px;line-height:1.5;";
    box.textContent = message;
    container.appendChild(box);
  }

  function mount(options) {
    if (!options) return null;

    var key = typeof options.key === "string" ? options.key.trim() : "";
    var container =
      typeof options.container === "string"
        ? document.querySelector(options.container)
        : options.container;

    if (!container || !(container instanceof HTMLElement)) {
      if (window.console && console.warn) {
        console.warn("[LensOS] Target container not found:", options.container);
      }
      return null;
    }

    // Avoid duplicate mounting if the exact container is already active.
    var existingId = container.getAttribute("data-lensos-mounted");
    if (existingId && state.instances[existingId]) {
      return existingId;
    }

    if (!KEY_PATTERN.test(key)) {
      renderInlineError(
        container,
        "LensOS could not load: missing or invalid public widget key (data-lensos-key).",
      );
      return null;
    }

    var widgetOrigin = deriveOriginFromSrc(options.widgetSrc || "");
    if (!widgetOrigin) {
      renderInlineError(container, "LensOS could not load: invalid widget script origin.");
      return null;
    }

    attachGlobalListener();

    var instanceId = nextInstanceId();
    var initialHeight = clampHeight(options.minHeight) || DEFAULT_HEIGHT;
    var title = typeof options.title === "string" && options.title.trim()
      ? options.title.trim()
      : "LensOS Lens Pricing Calculator";

    var embedUrl = new URL("/embed", widgetOrigin);
    embedUrl.searchParams.set("key", key);
    embedUrl.searchParams.set("instanceId", instanceId);
    embedUrl.searchParams.set("origin", window.location.origin);

    var iframe = document.createElement("iframe");
    iframe.src = embedUrl.toString();
    iframe.title = title;
    iframe.loading = "lazy";
    iframe.setAttribute("scrolling", "no");
    iframe.setAttribute("data-lensos-widget", key);
    iframe.setAttribute("data-lensos-instance", instanceId);
    iframe.setAttribute(
      "sandbox",
      "allow-scripts allow-same-origin allow-forms allow-popups",
    );
    iframe.style.cssText =
      "width:100%;max-width:100%;height:" +
      initialHeight +
      "px;border:0;display:block;overflow:hidden;background:transparent;";

    container.innerHTML = "";
    container.appendChild(iframe);
    container.setAttribute("data-lensos-mounted", instanceId);

    state.instances[instanceId] = {
      id: instanceId,
      key: key,
      origin: widgetOrigin,
      iframe: iframe,
      container: container,
    };

    return instanceId;
  }

  function unmount(instanceId) {
    var instance = state.instances[instanceId];
    if (!instance) return;
    if (instance.iframe && instance.iframe.parentNode) {
      instance.iframe.parentNode.removeChild(instance.iframe);
    }
    if (instance.container) {
      instance.container.removeAttribute("data-lensos-mounted");
    }
    delete state.instances[instanceId];
  }

  // Expose lightweight programmatic API for React / Next.js / SPA integrations.
  var currentScript = document.currentScript;
  var defaultScriptSrc = currentScript && currentScript.src ? currentScript.src : "";

  window.LensOS = window.LensOS || {
    version: "1.0.0",
    mount: function (opts) {
      return mount({
        key: opts && opts.key,
        container: opts && opts.container,
        minHeight: opts && opts.minHeight,
        title: opts && opts.title,
        widgetSrc: (opts && opts.widgetSrc) || defaultScriptSrc,
      });
    },
    unmount: unmount,
  };

  // Auto-mount from the script tag attributes.
  if (currentScript) {
    var scriptKey = currentScript.getAttribute("data-lensos-key");
    var scriptContainer = currentScript.getAttribute("data-container") || "#lensos-calculator";
    var scriptMinHeight = currentScript.getAttribute("data-min-height");
    var scriptTitle = currentScript.getAttribute("data-title");
    var scriptSrc = currentScript.src;

    var init = function () {
      mount({
        key: scriptKey,
        container: scriptContainer,
        minHeight: scriptMinHeight,
        title: scriptTitle,
        widgetSrc: scriptSrc,
      });
    };

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init, { once: true });
    } else {
      init();
    }
  }
})(window, document);
