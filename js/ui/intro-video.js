"use strict";

(() => {
  const stage = document.querySelector("#stage");
  const screen = document.querySelector("#intro-video-screen");
  const video = document.querySelector("#intro-video");
  const cover = document.querySelector("#cover");

  if (!stage || !screen || !video || !cover) return;

  const preloader = window.GuiweiPreloader;
  const dismissLoading = () => {
    const dismissal = preloader?.dismiss?.();
    if (dismissal && typeof dismissal.catch === "function") {
      dismissal.catch(() => {});
    }
  };
  const afterAssetsReady = callback => {
    const ready = preloader?.ready;
    if (ready && typeof ready.then === "function") ready.then(callback);
    else callback();
  };

  const params = new URLSearchParams(window.location.search);
  // The content inspector needs a deterministic first frame. Playing the
  // four-second opening video on every inspection-point change made the
  // sidebar feel unresponsive and allowed the old cover state to briefly
  // cover the requested fixture.
  const inspectorEntry = params.get("inspector");
  const inspectorVideoPreview = inspectorEntry === "opening.video";
  if (inspectorEntry && inspectorEntry !== "opening.video") {
    video.pause();
    screen.hidden = true;
    screen.setAttribute("aria-hidden", "true");
    stage.classList.add("cover-static");
    stage.classList.remove("intro-playing");
    cover.removeAttribute("inert");
    afterAssetsReady(dismissLoading);
    return;
  }
  if (params.has("menu") || params.has("jump")) {
    screen.hidden = true;
    afterAssetsReady(dismissLoading);
    return;
  }

  const beginIntro = () => {
    screen.hidden = false;
    screen.removeAttribute("aria-hidden");
    stage.classList.add("intro-playing", "cover-static");
    cover.setAttribute("inert", "");
    video.loop = inspectorVideoPreview;
    video.preload = "auto";
    try {
      video.currentTime = 0;
    } catch (_) {}

    let finished = false;
    let watchdog = 0;

    const revealCover = () => {
      if (finished) return;
      finished = true;
      dismissLoading();
      window.clearTimeout(watchdog);
      video.pause();
      screen.hidden = true;
      screen.setAttribute("aria-hidden", "true");
      stage.classList.remove("intro-playing");
      cover.removeAttribute("inert");
    };

    video.addEventListener("playing", () => {
      document.documentElement.dataset.introPlayingAt = String(Date.now());
      dismissLoading();
      if (inspectorVideoPreview) return;
      window.clearTimeout(watchdog);
      watchdog = window.setTimeout(revealCover, 4250);
    }, { once: true });

    if (!inspectorVideoPreview) {
      video.addEventListener("ended", revealCover, { once: true });
      watchdog = window.setTimeout(revealCover, 7000);
    }
    video.addEventListener("error", revealCover, { once: true });

    const playback = video.play();
    if (playback && typeof playback.catch === "function") {
      playback.catch(revealCover);
    }
  };

  screen.hidden = true;
  screen.setAttribute("aria-hidden", "true");
  afterAssetsReady(beginIntro);
})();
