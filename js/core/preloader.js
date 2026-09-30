"use strict";

((global) => {
  const LOADING_TIMING = global.GuiweiTiming?.loading || {};
  const MINIMUM_VISIBLE_MS = Number(LOADING_TIMING.minimumMs) || 500;
  const PROGRESS_SETTLE_MS = Number(LOADING_TIMING.progressSettleMs) || 360;
  const CONCURRENCY = 5;
  const REQUEST_TIMEOUT_MS = Number(LOADING_TIMING.requestTimeoutMs) || 12000;
  const MAX_REQUEST_ATTEMPTS = Number(LOADING_TIMING.requestAttempts) || 2;
  const startedAt = Date.now();
  const root = document.documentElement;
  const loading = document.getElementById("simple-loading");
  const progressStates = new WeakMap();

  function prepareOverlay(overlay) {
    if (!overlay) return null;

    overlay.setAttribute("role", "progressbar");
    overlay.setAttribute("aria-label", "正在载入游戏");
    overlay.setAttribute("aria-valuemin", "0");
    overlay.setAttribute("aria-valuemax", "100");

    if (!overlay.querySelector("[data-loading-progress]")) {
      const copy = document.createElement("span");
      const label = document.createElement("span");
      const dots = document.createElement("span");
      const output = document.createElement("output");

      copy.className = "simple-loading-copy";
      copy.setAttribute("aria-hidden", "true");
      label.textContent = "载入中";
      dots.className = "simple-loading-dots";
      dots.textContent = "……";
      output.className = "simple-loading-progress";
      output.dataset.loadingProgress = "";
      output.textContent = "0%";
      copy.append(label, dots, output);
      overlay.replaceChildren(copy);
    }

    if (!progressStates.has(overlay)) {
      const initial = Number.parseInt(
        overlay.querySelector("[data-loading-progress]")?.textContent || "0",
        10,
      );
      progressStates.set(overlay, {
        current: Number.isFinite(initial) ? initial : 0,
        target: Number.isFinite(initial) ? initial : 0,
        timer: 0,
      });
    }

    return overlay;
  }

  function renderOverlayProgress(overlay, value) {
    const progress = Math.max(0, Math.min(100, Math.round(value)));
    const output = overlay?.querySelector("[data-loading-progress]");
    if (output) output.textContent = `${progress}%`;
    overlay?.setAttribute("aria-valuenow", String(progress));
    overlay?.setAttribute(
      "aria-label",
      progress >= 100 ? "游戏载入完成" : `正在载入游戏，${progress}%`,
    );
  }

  function setOverlayProgress(overlay, value, { immediate = false } = {}) {
    if (!prepareOverlay(overlay)) return;
    const state = progressStates.get(overlay);
    state.target = Math.max(state.target, Math.max(0, Math.min(100, Math.round(value))));

    if (immediate) {
      state.current = state.target;
      renderOverlayProgress(overlay, state.current);
      return;
    }

    if (state.timer) return;
    state.timer = global.setInterval(() => {
      if (!overlay.isConnected) {
        global.clearInterval(state.timer);
        state.timer = 0;
        return;
      }

      const distance = state.target - state.current;
      if (distance <= 0) {
        global.clearInterval(state.timer);
        state.timer = 0;
        return;
      }

      state.current += distance > 18 ? 2 : 1;
      if (state.current > state.target) state.current = state.target;
      renderOverlayProgress(overlay, state.current);
    }, 30);
  }

  function waitForOverlayProgress(overlay, target, timeoutMs = 1200) {
    setOverlayProgress(overlay, target);
    const deadline = Date.now() + timeoutMs;

    return new Promise(resolve => {
      const check = () => {
        const state = progressStates.get(overlay);
        if (!state || state.current >= target || Date.now() >= deadline) {
          setOverlayProgress(overlay, target, { immediate: true });
          resolve();
          return;
        }
        global.setTimeout(check, 30);
      };
      check();
    });
  }

  prepareOverlay(loading);

  const assets = Object.freeze([...new Set([
    "assets/audio/music/bgm-01.mp3",
    "assets/audio/music/counterattack-shake-music.mp3",
    "assets/audio/sfx/horror-stinger.mp3",
    "assets/audio/sfx/phone-ring.mp3",
    "assets/images/used/components/001.webp",
    "assets/images/used/components/002.webp",
    "assets/images/used/components/003.webp",
    "assets/images/used/components/004.webp",
    "assets/images/used/components/005.webp",
    "assets/images/used/components/006.webp",
    "assets/images/used/components/007.webp",
    "assets/images/used/components/008.webp",
    "assets/images/used/components/009.webp",
    "assets/images/used/components/010.webp",
    "assets/images/used/components/011.webp",
    "assets/images/used/components/012.webp",
    "assets/images/used/components/013.webp",
    "assets/images/used/components/014.webp",
    "assets/images/used/components/015.webp",
    "assets/images/used/components/016.webp",
    "assets/images/used/components/017.webp",
    "assets/images/used/components/018.webp",
    "assets/images/used/components/019.webp",
    "assets/images/used/components/020.webp",
    "assets/images/used/components/021.webp",
    "assets/images/used/components/022.webp",
    "assets/images/used/components/023.webp",
    "assets/images/used/components/024.webp",
    "assets/images/used/components/025.webp",
    "assets/images/used/components/026.webp",
    "assets/images/used/components/027.webp",
    "assets/images/used/components/028.webp",
    "assets/images/used/components/029.webp",
    "assets/images/used/components/030.webp",
    "assets/images/used/components/031.webp",
    "assets/images/used/components/032.webp",
    "assets/images/used/components/033.webp",
    "assets/images/used/components/034.png",
    "assets/images/used/components/035.png",
    "assets/images/used/components/036.webp?v=2",
    "assets/images/used/components/037.webp",
    "assets/images/used/components/038.webp",
    "assets/images/used/components/039.webp",
    "assets/images/used/components/040.webp",
    "assets/images/used/components/041.webp",
    "assets/images/used/components/042.webp",
    "assets/images/used/components/043.webp",
    "assets/images/used/components/044.webp",
    "assets/images/used/components/045.webp",
    "assets/images/used/components/046.webp",
    "assets/images/used/components/047.webp",
    "assets/images/used/components/048.webp",
    "assets/images/used/components/049.png",
    "assets/images/used/components/050.webp",
    "assets/images/used/components/051.webp",
    "assets/images/used/components/052.webp",
    "assets/images/used/components/053.webp",
    "assets/images/used/components/054.webp?v=2",
    "assets/images/used/components/055.webp",
    "assets/images/used/components/056.webp",
    "assets/images/used/components/057.webp",
    "assets/images/used/components/058.webp",
    "assets/images/used/components/059.webp",
    "assets/images/used/components/060.webp",
    "assets/images/used/components/061.webp",
    "assets/images/used/components/062.webp",
    "assets/images/used/components/063.webp",
    "assets/images/used/components/064.webp",
    "assets/images/used/components/065.webp",
    "assets/images/used/components/066.webp",
    "assets/images/used/components/067.webp",
    "assets/images/used/components/068.webp",
    "assets/images/used/components/069.webp",
    "assets/images/used/components/070.webp",
    "assets/images/used/components/071.webp",
    "assets/images/used/components/072.webp",
    "assets/images/used/components/073.png",
    "assets/images/used/components/074.png",
    "assets/images/used/components/075.webp",
    "assets/images/used/components/076.webp",
    "assets/images/used/components/077.png",
    "assets/images/used/components/078.webp",
    "assets/images/used/components/079.webp",
    "assets/images/used/components/080.webp",
    "assets/images/used/components/081.webp",
    "assets/images/used/components/082.webp",
    "assets/images/used/components/083.png",
    "assets/images/used/components/084.webp",
    "assets/images/used/components/085.webp",
    "assets/images/used/components/086.webp",
    "assets/images/used/components/087.png",
    "assets/images/used/components/088.webp",
    "assets/images/used/components/089.webp",
    "assets/images/used/components/090.png",
    "assets/images/used/components/091.webp",
    "assets/images/used/components/092.png",
    "assets/images/used/components/093.webp",
    "assets/images/used/components/094.webp",
    "assets/images/used/components/095.webp",
    "assets/images/used/components/096.webp",
    "assets/images/used/components/097.webp",
    "assets/images/used/components/098.webp",
    "assets/images/used/components/099.webp",
    "assets/images/used/components/100.webp",
    "assets/images/used/components/101.webp",
    "assets/images/used/components/102.webp",
    "assets/images/used/components/103.webp",
    "assets/images/used/components/104.webp",
    "assets/images/used/components/105.webp",
    "assets/images/used/components/106.webp",
    "assets/images/used/components/107.webp",
    "assets/images/used/components/108.webp",
    "assets/images/used/components/109.webp",
    "assets/images/used/components/110.webp",
    "assets/images/used/components/111.webp",
    "assets/images/used/components/112.webp",
    "assets/images/used/components/113.webp",
    "assets/images/used/components/114.webp?v=1",
    "assets/images/used/components/115.webp?v=1",
    "assets/images/used/components/116.webp?v=1",
    "assets/images/used/components/117.webp?v=1",
    "assets/images/used/components/118.webp",
    "assets/images/used/components/124.webp?v=2",
    "assets/images/used/components/119.webp?v=1",
    "assets/images/used/components/121.webp?v=1",
    "assets/images/used/components/122.webp?v=1",
    "assets/images/used/components/123.png?v=1",
    "assets/images/used/components/125.webp?v=1",
    "assets/images/used/components/126.webp",
    "assets/images/used/components/127.webp?v=1",
    "assets/images/used/components/128.webp",
    "assets/images/used/components/129.webp?v=3",
    "assets/images/used/components/131.png",
    "assets/images/used/components/130.png",
    "assets/images/used/components/132.webp?v=1",
    "assets/images/used/components/133.png",
    "assets/images/used/components/134.webp",
    "assets/images/used/components/135.webp",
    "assets/images/used/components/137.webp?v=1",
    "assets/images/used/components/136.webp?v=1",
    "assets/images/used/components/138.webp?v=2",
    "assets/images/used/components/139.png",
    "assets/images/used/components/140.png",
    "assets/images/used/components/141.webp?v=1",
    "assets/images/used/shake-counterattack/001.png",
    "assets/images/used/shake-counterattack/002.png",
    "assets/images/used/shake-counterattack/003.png",
    "assets/images/used/shake-counterattack/004.png",
    "assets/images/used/shake-counterattack/005.png",
    "assets/images/used/shake-counterattack/006.png",
    "assets/images/used/shake-counterattack/007.png",
    "assets/images/used/shake-counterattack/008.png",
    "assets/images/used/shake-counterattack/009.png",
    "assets/images/used/shake-counterattack/010.png",
    "assets/images/used/shake-counterattack/011.png",
    "assets/images/used/scenes/001.webp?v=1",
    "assets/images/used/scenes/002.webp?v=1",
    "assets/images/used/scenes/003.webp?v=1",
    "assets/images/used/scenes/004.webp",
    "assets/images/used/scenes/005.webp",
    "assets/images/used/scenes/006.webp",
    "assets/images/used/scenes/007.webp?v=6",
    "assets/images/used/scenes/008.webp",
    "assets/images/used/scenes/009.webp?v=6",
    "assets/images/used/scenes/010.webp",
    "assets/images/used/scenes/011.webp?v=2",
    "assets/images/used/scenes/012.webp?v=2",
    "assets/images/used/scenes/013.webp?v=2",
    "assets/images/used/scenes/014.webp?v=5",
    "assets/images/used/scenes/015.webp?v=1",
    "assets/images/used/scenes/017.webp?v=3",
    "assets/images/used/scenes/016.webp?v=2",
    "assets/images/used/scenes/018.webp?v=4",
    "assets/images/used/scenes/019.webp?v=2",
    "assets/images/used/scenes/020.webp",
    "assets/images/used/scenes/021.webp",
    "assets/images/used/scenes/023.webp?v=2",
    "assets/images/used/scenes/027.webp",
    "assets/images/used/scenes/028.webp",
    "assets/images/used/scenes/029.webp",
    "assets/images/used/scenes/031.webp?v=2",
    "assets/images/used/scenes/030.webp",
    "assets/images/used/scenes/022.webp",
    "assets/images/used/scenes/024.webp?v=1",
    "assets/images/used/scenes/025.webp?v=2",
    "assets/images/used/scenes/026.webp?v=1",
    "assets/video/intro-first-4s.mp4?v=3",
  ])]);

  const criticalAssets = Object.freeze(assets.filter(url => [
    "assets/images/used/components/033.webp",
    "assets/images/used/components/107.webp",
    "assets/images/used/components/132.webp?v=1",
  ].includes(url)));

  const nearTermFragments = Object.freeze([
    "/components/036.webp",
    "/components/042.webp",
    "/components/043.webp",
    "/components/044.webp",
    "/components/045.webp",
    "/components/046.webp",
    "/components/047.webp",
    "/components/048.webp",
    "/components/062.webp",
    "/components/063.webp",
    "/components/064.webp",
    "/components/065.webp",
    "/components/066.webp",
    "/components/112.webp",
    "/components/113.webp",
    "/components/121.webp",
    "/components/122.webp",
    "/components/123.png",
    "/components/125.webp",
    "/components/129.webp",
    "/components/131.png",
    "/components/130.png",
    "/components/141.webp",
    "/scenes/001.webp",
  ]);

  const nearTermAssets = Object.freeze(assets.filter(url => (
    !criticalAssets.includes(url)
    && nearTermFragments.some(fragment => url.includes(fragment))
  )));
  const backgroundAssets = Object.freeze(assets.filter(url => (
    !criticalAssets.includes(url) && !nearTermAssets.includes(url)
  )));

  const sceneFragments = Object.freeze({
    S01: ["/scenes/001.webp"],
    S02: ["/scenes/002.webp"],
    S03: ["/scenes/003.webp"],
    S04: ["/scenes/004.webp", "/scenes/005.webp", "/scenes/006.webp"],
    S05: [
      "/audio/music/counterattack-shake-music.mp3",
      "/images/used/shake-counterattack/",
      "/scenes/007.webp",
      "/scenes/008.webp",
      "/scenes/009.webp",
      "/scenes/010.webp",
      "/scenes/011.webp",
      "/scenes/012.webp",
      "/scenes/013.webp",
      "/scenes/014.webp",
      "/scenes/015.webp",
    ],
    S08: [
      "/scenes/015.webp",
      "/scenes/017.webp",
    ],
    S09: [
      "/scenes/018.webp",
      "/scenes/027.webp",
      "/scenes/028.webp",
    ],
    S10: [
      "/scenes/019.webp",
      "/scenes/020.webp",
      "/scenes/021.webp",
      "/scenes/023.webp",
      "/scenes/029.webp",
      "/scenes/030.webp",
      "/scenes/031.webp",
    ],
    S11: ["/scenes/022.webp"],
  });

  const assetsForScene = sceneId => {
    const fragments = sceneFragments[sceneId] || [];
    return assets.filter(url => fragments.some(fragment => url.includes(fragment)));
  };

  let resolveReady;
  let resolveReveal;
  const ready = new Promise(resolve => {
    resolveReady = resolve;
  });
  const revealed = new Promise(resolve => {
    resolveReveal = resolve;
  });
  let dismissPromise = null;

  root.dataset.preloadTotal = String(assets.length);
  root.dataset.preloadLoaded = "0";
  root.dataset.preloadCriticalTotal = String(criticalAssets.length);
  root.dataset.preloadStartedAt = String(startedAt);

  const delay = milliseconds => new Promise(resolve => {
    global.setTimeout(resolve, milliseconds);
  });

  function dismiss() {
    if (dismissPromise) return dismissPromise;

    dismissPromise = (async () => {
      if (loading) {
        loading.classList.add("is-hidden");
        await delay(260);
        loading.remove();
      }

      root.dataset.preloadDismissedAt = String(Date.now());
      resolveReveal();
      document.dispatchEvent(new CustomEvent("guiwei:preload-complete", {
        detail: { total: assets.length },
      }));
    })();

    return dismissPromise;
  }

  const loadedAssets = new Set();
  const failedAssets = new Set();
  const inflightAssets = new Map();
  let nearTermPromise = null;
  let backgroundPromise = null;

  function loadLocalAssetOnce(url) {
    return new Promise(resolve => {
      const cleanUrl = url.split(/[?#]/u)[0].toLowerCase();
      const isImage = /\.(?:avif|gif|jpe?g|png|svg|webp)$/u.test(cleanUrl);
      const isAudio = /\.(?:aac|m4a|mp3|ogg|wav)$/u.test(cleanUrl);
      const isVideo = /\.(?:m4v|mp4|ogv|webm)$/u.test(cleanUrl);

      if (!isImage && !isAudio && !isVideo) {
        resolve(true);
        return;
      }

      const element = isImage
        ? new Image()
        : document.createElement(isAudio ? "audio" : "video");
      const readyEvent = isImage ? "load" : "canplaythrough";
      let settled = false;

      const finish = ok => {
        if (settled) return;
        settled = true;
        global.clearTimeout(timeout);
        element.removeEventListener(readyEvent, onReady);
        element.removeEventListener("error", onError);
        resolve(ok);
      };
      const onReady = () => finish(true);
      const onError = () => finish(false);
      const timeout = global.setTimeout(() => finish(false), REQUEST_TIMEOUT_MS);

      element.addEventListener(readyEvent, onReady, { once: true });
      element.addEventListener("error", onError, { once: true });
      if (!isImage) element.preload = "auto";
      element.src = url;
      if (!isImage) element.load();
    });
  }

  function preloadLocalAsset(url) {
    if (loadedAssets.has(url)) return Promise.resolve();
    if (inflightAssets.has(url)) return inflightAssets.get(url);

    const task = (async () => {
      let attempt = 0;

      while (true) {
        const loaded = await loadLocalAssetOnce(url);
        if (loaded) {
          loadedAssets.add(url);
          failedAssets.delete(url);
          root.dataset.preloadLoaded = String(loadedAssets.size);
          return true;
        }

        attempt += 1;
        if (attempt >= MAX_REQUEST_ATTEMPTS) {
          failedAssets.add(url);
          root.dataset.preloadFailed = String(failedAssets.size);
          return false;
        }
        await delay(Math.min(8000, 500 * (2 ** Math.min(attempt - 1, 4))));
      }
    })().finally(() => {
      inflightAssets.delete(url);
    });

    inflightAssets.set(url, task);
    return task;
  }

  async function loadGroup(group, concurrency, onProgress) {
    let cursor = 0;
    let completed = 0;

    if (!group.length) {
      onProgress?.(0, 0);
      return;
    }

    async function worker() {
      while (cursor < group.length) {
        const url = group[cursor];
        cursor += 1;
        await preloadLocalAsset(url);
        completed += 1;
        onProgress?.(completed, group.length);
      }
    }

    await Promise.all(Array.from(
      { length: Math.min(concurrency, group.length) },
      () => worker(),
    ));
  }

  function startNearTermLoading() {
    if (nearTermPromise) return nearTermPromise;
    nearTermPromise = (async () => {
      await loadGroup(nearTermAssets, 3);
      root.dataset.preloadNearTermAt = String(Date.now());
    })();
    return nearTermPromise;
  }

  function startBackgroundLoading() {
    if (backgroundPromise) return backgroundPromise;
    backgroundPromise = (async () => {
      await startNearTermLoading();
      await loadGroup(backgroundAssets, 2);
      root.dataset.preloadBackgroundAt = String(Date.now());
    })();
    return backgroundPromise;
  }

  function ensureOverlay() {
    let overlay = document.getElementById("simple-loading");
    if (overlay) {
      overlay.classList.remove("is-hidden");
      prepareOverlay(overlay);
      setOverlayProgress(overlay, 0, { immediate: true });
      return overlay;
    }

    overlay = document.createElement("div");
    overlay.id = "simple-loading";
    prepareOverlay(overlay);
    document.body.appendChild(overlay);
    setOverlayProgress(overlay, 0, { immediate: true });
    return overlay;
  }

  async function hideOverlay(overlay) {
    if (!overlay?.isConnected) return;
    overlay.classList.add("is-hidden");
    await delay(260);
    overlay.remove();
  }

  async function ensureScene(sceneId) {
    const group = assetsForScene(sceneId);
    if (!group.length || group.every(url => loadedAssets.has(url))) return;
    const overlay = ensureOverlay();
    await loadGroup(group, 4, (completed, total) => {
      setOverlayProgress(overlay, (completed / total) * 100, { immediate: true });
    });
    setOverlayProgress(overlay, 100, { immediate: true });
    await delay(120);
    await hideOverlay(overlay);
  }

  function prefetchScene(sceneId) {
    const group = assetsForScene(sceneId);
    if (!group.length) return Promise.resolve();
    return loadGroup(group, 2);
  }

  global.GuiweiPreloader = Object.freeze({
    assets,
    criticalAssets,
    nearTermAssets,
    ready,
    revealed,
    dismiss,
    ensureScene,
    prefetchScene,
    startBackgroundLoading,
  });

  async function preloadCritical() {
    await loadGroup(criticalAssets, CONCURRENCY, (completed, total) => {
      setOverlayProgress(loading, (completed / total) * 92);
    });
    root.dataset.preloadCriticalAt = String(Date.now());
    // Keep the first visit light: menu and the first three scenes warm in the
    // background, while later chapters wait until the player actually starts.
    void startNearTermLoading();

    const remainingMinimum = MINIMUM_VISIBLE_MS - (Date.now() - startedAt);
    if (remainingMinimum > 0) await delay(remainingMinimum);

    await waitForOverlayProgress(loading, 100, PROGRESS_SETTLE_MS);
    root.dataset.preloadCompletedAt = String(Date.now());
    resolveReady();
    document.dispatchEvent(new CustomEvent("guiwei:preload-ready", {
      detail: {
        loaded: loadedAssets.size,
        total: assets.length,
        critical: criticalAssets.length,
        failed: failedAssets.size,
      },
    }));
  }

  void preloadCritical();
})(window);
