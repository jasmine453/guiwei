/* 15 秒摇一摇反击：动作、提示、传感器和 QTE 控制器集中在一个文件。 */
"use strict";

window.GuiweiShakeCounterattack = (() => {
  const FRAME_ROOT = "assets/images/used/shake-counterattack";
  const FRAME_SOURCES = Object.freeze(Array.from(
    { length: 8 },
    (_, index) => `${FRAME_ROOT}/${String(index + 1).padStart(3, "0")}.png`,
  ));

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const smoothing = (dt, tau) => 1 - Math.exp(-Math.max(0, dt) / Math.max(1, tau));

  function createMotionModel() {
    const config = Object.freeze({
      maxOffsetPx: 16,
      maxRotationDeg: 1.5,
      maxScaleBoost: 0.025,
      reducedScaleBoost: 0.008,
      positionAttackMs: 70,
      positionReleaseMs: 100,
      energyAttackMs: 80,
      energyReleaseMs: 800,
      staleInputMs: 120,
      axisGain: 1.4,
      deadZone: 0.6,
      energyMaxAxis: 10,
      poseThreshold: 1,
      poseDebounceMs: 90,
    });
    let axis = 0;
    let x = 0;
    let energy = 0;
    let poseStep = 0;
    let lastPoseDirection = 0;
    let lastPoseAdvanceAt = -Infinity;
    let lastSampleAt = -Infinity;
    let lastStepAt = null;

    const advancePose = (direction, at, force) => {
      if (!direction) return;
      if (!force) {
        if (direction === lastPoseDirection) return;
        if (at - lastPoseAdvanceAt < config.poseDebounceMs) return;
      }
      poseStep = (poseStep + 1) % 12;
      lastPoseDirection = direction;
      lastPoseAdvanceAt = at;
    };

    const setAxis = (value, at) => {
      axis = clamp(Number(value) || 0, -32, 32);
      lastSampleAt = Number.isFinite(at) ? at : 0;
    };

    return {
      poseThreshold: config.poseThreshold,
      pushAxis(value, at) {
        setAxis(value, at);
        if (Math.abs(axis) >= config.poseThreshold) {
          advancePose(Math.sign(axis), lastSampleAt, false);
        }
      },
      pushImpulse(direction, magnitude, at) {
        const sign = direction === "left" || direction === -1 ? -1 : 1;
        setAxis(sign * (Number(magnitude) || 8), at);
        advancePose(sign, lastSampleAt, true);
      },
      step(at, reducedMotion) {
        const now = Number.isFinite(at) ? at : 0;
        const dt = lastStepAt == null ? 16 : clamp(now - lastStepAt, 0, 64);
        lastStepAt = now;
        if (now - lastSampleAt > config.staleInputMs) axis = 0;

        const absoluteAxis = Math.abs(axis);
        const activeAxis = absoluteAxis > config.deadZone ? axis : 0;
        const targetX = reducedMotion
          ? 0
          : clamp(-activeAxis * config.axisGain, -config.maxOffsetPx, config.maxOffsetPx);
        x += (targetX - x) * smoothing(
          dt,
          activeAxis ? config.positionAttackMs : config.positionReleaseMs,
        );

        const targetEnergy = clamp(
          (absoluteAxis - config.deadZone) / (config.energyMaxAxis - config.deadZone),
          0,
          1,
        );
        energy += (targetEnergy - energy) * smoothing(
          dt,
          targetEnergy > energy ? config.energyAttackMs : config.energyReleaseMs,
        );

        const pingPongPose = poseStep <= 6 ? poseStep : 12 - poseStep;
        const limitedX = reducedMotion ? 0 : clamp(x, -config.maxOffsetPx, config.maxOffsetPx);
        return {
          xPx: limitedX,
          rotationDeg: reducedMotion
            ? 0
            : (limitedX / config.maxOffsetPx) * config.maxRotationDeg,
          scale: 1 + energy * (
            reducedMotion ? config.reducedScaleBoost : config.maxScaleBoost
          ),
          energy,
          frameIndex: clamp(Math.floor(pingPongPose), 0, 6),
        };
      },
    };
  }

  function createCueModel() {
    const idleAfterMs = 1500;
    const idleBurstMs = 900;
    let phase = "ready";
    let learned = false;
    let lastInteractionAt = -Infinity;
    let idleBurstUntil = -Infinity;
    let idleBurstUsed = false;
    const state = (mode, visible) => ({ mode, visible, iconVisible: true });

    return {
      request() {
        phase = "requesting";
      },
      start(at) {
        phase = "active";
        learned = false;
        lastInteractionAt = Number.isFinite(at) ? at : 0;
        idleBurstUntil = -Infinity;
        idleBurstUsed = false;
      },
      interact(at) {
        if (phase !== "active") return;
        learned = true;
        lastInteractionAt = Number.isFinite(at) ? at : 0;
        idleBurstUntil = -Infinity;
        idleBurstUsed = false;
      },
      step(at) {
        const now = Number.isFinite(at) ? at : 0;
        if (phase === "ready") return state("ready", true);
        if (phase === "requesting") return state("requesting", true);
        if (!learned) return state("shake", true);
        if (now < idleBurstUntil) return state("idle", true);
        if (!idleBurstUsed && now - lastInteractionAt >= idleAfterMs) {
          idleBurstUsed = true;
          idleBurstUntil = now + idleBurstMs;
          return state("idle", true);
        }
        return state("hidden", false);
      },
    };
  }

  function createSensor() {
    let listening = false;
    let motionHandler = null;
    let motionWatchdog = null;
    let permissionState = "not_requested";
    let generation = 0;

    const remember = (input, state) => {
      permissionState = state || permissionState;
      if (typeof G === "undefined") return;
      G.sensorState = Object.assign({}, G.sensorState, {
        sensor_type: input === "device_motion" ? "device_motion_shake" : "fallback_input",
        sensor_required: false,
        fallback_input: input === "device_motion" ? null : input,
        permission_state: permissionState,
        last_input: input,
        updated_at: Date.now(),
      });
    };

    const stop = () => {
      generation += 1;
      if (motionHandler) window.removeEventListener("devicemotion", motionHandler);
      if (motionWatchdog) clearTimeout(motionWatchdog);
      motionHandler = null;
      motionWatchdog = null;
      listening = false;
    };

    const isAvailable = () => typeof window.DeviceMotionEvent !== "undefined";
    const needsPermission = () => (
      isAvailable() && typeof window.DeviceMotionEvent.requestPermission === "function"
    );
    const currentAngle = () => {
      const screenAngle = window.screen?.orientation
        ? Number(window.screen.orientation.angle)
        : Number(window.orientation);
      return Number.isFinite(screenAngle) ? screenAngle : 0;
    };

    const begin = (onMotion, onStatus) => {
      stop();
      if (!isAvailable()) {
        permissionState = "unavailable";
        remember("left_right_controls", permissionState);
        onStatus?.("unavailable");
        return false;
      }

      let baseline = null;
      let receivedMotionEvent = false;
      motionHandler = event => {
        const angle = ((currentAngle() % 360) + 360) % 360;
        const axisName = angle % 180 === 90 ? "y" : "x";
        const freeAxis = event.acceleration?.[axisName];
        const hasFreeAxis = typeof freeAxis === "number" && Number.isFinite(freeAxis);
        const rawAxis = hasFreeAxis ? freeAxis : event.accelerationIncludingGravity?.[axisName];
        if (typeof rawAxis !== "number" || !Number.isFinite(rawAxis)) return;
        if (!receivedMotionEvent) {
          receivedMotionEvent = true;
          if (motionWatchdog) clearTimeout(motionWatchdog);
          motionWatchdog = null;
        }
        let axis = rawAxis * (angle === 180 || angle === 270 ? -1 : 1);
        if (!hasFreeAxis) {
          baseline = baseline == null ? axis : baseline * 0.84 + axis * 0.16;
          axis -= baseline;
        }
        onMotion?.({
          axis,
          timestamp: performance.now(),
          source: "device_motion",
        });
      };

      window.addEventListener("devicemotion", motionHandler, { passive: true });
      listening = true;
      permissionState = "granted";
      remember("device_motion", permissionState);
      onStatus?.("listening");
      motionWatchdog = setTimeout(() => {
        if (receivedMotionEvent || !listening) return;
        permissionState = "unavailable";
        remember("left_right_controls", permissionState);
        stop();
        onStatus?.("unavailable");
      }, 2600);
      return true;
    };

    return {
      stop,
      needsPermission,
      listen(onMotion, onStatus) {
        if (needsPermission() && permissionState !== "granted") {
          onStatus?.("permission_required");
          return Promise.resolve(false);
        }
        return Promise.resolve(begin(onMotion, onStatus));
      },
      async request(onMotion, onStatus) {
        if (!isAvailable() || !needsPermission()) return begin(onMotion, onStatus);
        const requestGeneration = ++generation;
        try {
          onStatus?.("requesting");
          const result = await window.DeviceMotionEvent.requestPermission();
          if (requestGeneration !== generation) return false;
          permissionState = result === "granted" ? "granted" : "denied";
          if (result !== "granted") {
            remember("left_right_controls", permissionState);
            onStatus?.("denied");
            return false;
          }
          return begin(onMotion, onStatus);
        } catch (_) {
          if (requestGeneration !== generation) return false;
          permissionState = "denied";
          remember("left_right_controls", permissionState);
          onStatus?.("denied");
          return false;
        }
      },
      fallback(kind) {
        remember(kind || "left_right_controls", permissionState);
      },
    };
  }

  let cancelActive = null;

  function cancel() {
    cancelActive?.();
  }

  async function play(beat, { signal = window.GuiweiRun?.current()?.signal } = {}) {
    cancel();
    if (signal?.aborted) return false;
    const veil = $("#qte-veil");
    const durationMs = Math.max(1000, Number(beat.duration) * 1000 || 15000);
    const actionControls = $("#qte-action-controls");
    const actionButtons = Array.from(actionControls.querySelectorAll(".qte-action-btn"));
    const actionKeys = Array.from(actionControls.querySelectorAll(".qte-action-key"));
    const actionKeyLabels = actionKeys.map(key => key.textContent);
    const actionTimer = $("#qte-action-timer i");
    const actionCount = $("#qte-action-count");
    const startButton = $("#qte-shake-start");
    const settings = typeof activeSettings === "undefined"
      ? { screenShake: true }
      : activeSettings;
    const game = typeof G === "undefined" ? null : G;
    const scene = game?.curScene;
    const watchesGame = game?.running === true;

    if (typeof QTERedesign !== "undefined") QTERedesign.present(beat, "knife");
    veil.classList.remove(
      "qte-mode-slide",
      "qte-mode-hold",
      "qte-kind-dodge",
      "qte-kind-attack",
    );
    veil.classList.add(
      "qte-action-mode",
      "qte-mode-shake",
      "qte-kind-knife",
      "open",
    );
    veil.classList.remove("has-backdrop");
    $("#qte-backdrop").removeAttribute("src");
    setQTEPrompt("");
    $("#qte-core").textContent = beat.core || "反击";
    actionControls.setAttribute("aria-hidden", "false");

    const storyImage = $("#qte-story-art-img");
    $("#qte-action-left-img")?.removeAttribute("src");
    $("#qte-action-right-img")?.removeAttribute("src");

    FRAME_SOURCES.forEach(src => {
      const image = new Image();
      image.decoding = "async";
      image.src = src;
    });
    const renderDuelStep = step => {
      const frameIndex = clamp(Number(step) || 0, 0, FRAME_SOURCES.length - 1);
      storyImage.src = FRAME_SOURCES[frameIndex];
      storyImage.alt = "";
      actionControls.dataset.duelStep = String(frameIndex + 1);
    };

    renderDuelStep(0);
    actionCount.textContent = `持续摇动 · ${Math.ceil(durationMs / 1000)} 秒`;
    $("#qte-mini-help").textContent = "";
    $("#qte-time-trace").setAttribute("aria-label", "音乐剩余时间");
    actionButtons[0].dataset.qteDirection = "left";
    actionButtons[1].dataset.qteDirection = "right";
    actionButtons[0].setAttribute("aria-label", "向左摇动；桌面端可点击或按 A");
    actionButtons[1].setAttribute("aria-label", "向右摇动；桌面端可点击或按 D");
    actionKeys.forEach(key => {
      key.hidden = true;
      key.textContent = "";
    });
    actionButtons.forEach(button => {
      button.classList.remove("is-required", "is-wrong");
      button.disabled = true;
    });
    actionTimer.style.transformOrigin = "left center";
    actionTimer.style.transform = "scaleX(1)";
    startButton.hidden = false;
    startButton.disabled = false;
    startButton.setAttribute(
      "aria-label",
      "轻触开始反击；开始后左右摇动手机",
    );

    const result = await new Promise(resolve => {
      let settled = false;
      let started = false;
      let clock = null;
      let track = null;
      let trackIsClock = false;
      let raf = 0;
      let focusRaf = 0;
      let lastFrameIndex = -1;
      let lastStrongFeedbackAt = -Infinity;
      const cue = createCueModel();
      const motion = createMotionModel();
      const sensor = createSensor();
      const observer = new MutationObserver(() => { checkOwner(); });

      const renderCue = state => {
        startButton.hidden = false;
        startButton.dataset.cueMode = state.mode;
        startButton.classList.toggle("is-visible", state.iconVisible);
        startButton.classList.toggle("is-copy-visible", state.visible);
        startButton.setAttribute("aria-hidden", state.iconVisible ? "false" : "true");
      };

      const reduceMotionEnabled = () => (
        settings.screenShake === false
        || document.body.classList.contains("reduce-screen-shake")
        || Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
      );

      const applyMotionFrame = frame => {
        veil.style.setProperty("--shake-x", `${frame.xPx.toFixed(2)}px`);
        veil.style.setProperty("--shake-rotation", `${frame.rotationDeg.toFixed(3)}deg`);
        veil.style.setProperty("--shake-scale", frame.scale.toFixed(4));
        veil.style.setProperty("--shake-energy", frame.energy.toFixed(4));
        veil.style.setProperty("--shake-cue-x", `${(frame.xPx * 0.8).toFixed(2)}px`);
        veil.style.setProperty(
          "--shake-cue-rotation",
          `${(frame.rotationDeg * 4).toFixed(3)}deg`,
        );
        if (frame.frameIndex !== lastFrameIndex) {
          lastFrameIndex = frame.frameIndex;
          renderDuelStep(frame.frameIndex);
        }
      };

      const elapsedMs = () => {
        if (!clock) return 0;
        return trackIsClock && track
          ? Math.max(0, track.currentTime * 1000)
          : clock.elapsed();
      };

      const cleanup = () => {
        actionButtons.forEach(button => button.removeEventListener("click", onPointer));
        window.removeEventListener("keydown", onKeyDown);
        startButton.removeEventListener("click", onStart);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        window.removeEventListener("pagehide", onPageExit);
        window.removeEventListener("beforeunload", onPageExit);
        signal?.removeEventListener("abort", abort);
        observer.disconnect();
        if (raf) cancelAnimationFrame(raf);
        if (focusRaf) cancelAnimationFrame(focusRaf);
        clock?.dispose();
        try { track?.stop(); } catch (_) { /* Audio must not hold the interaction open. */ }
        sensor.stop();
        actionButtons.forEach(button => {
          button.disabled = false;
          button.classList.remove("is-required", "is-wrong");
        });
        actionKeys.forEach((key, index) => {
          key.hidden = false;
          key.textContent = actionKeyLabels[index] || "";
        });
        startButton.hidden = true;
        startButton.disabled = false;
        startButton.classList.remove("is-visible", "is-copy-visible");
        delete startButton.dataset.cueMode;
        startButton.removeAttribute("aria-hidden");
        actionControls.setAttribute("aria-hidden", "true");
        delete actionControls.dataset.duelStep;
        [
          "--shake-x",
          "--shake-rotation",
          "--shake-scale",
          "--shake-energy",
          "--shake-cue-x",
          "--shake-cue-rotation",
        ].forEach(name => veil.style.removeProperty(name));
        veil.classList.remove("open", "qte-action-mode", "qte-mode-shake", "qte-kind-knife", "has-backdrop");
        $("#qte-backdrop").removeAttribute("src");
        if (cancelActive === abort) cancelActive = null;
      };

      const settle = value => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(value);
      };
      const abort = () => settle(false);
      const onPageExit = () => {
        // Invalidate the runner before resolving; otherwise its continuation can
        // autosave the next beat while this document is still unloading.
        if (signal && window.GuiweiRun?.current()?.signal === signal) {
          window.GuiweiRun.cancel?.("counterattack-page-exit");
        }
        abort();
      };
      const checkOwner = () => {
        if (settled) return false;
        if (!veil.isConnected || !veil.classList.contains("open")
          || (watchesGame && (!game.running || game.curScene !== scene))) {
          abort();
          return false;
        }
        return true;
      };

      const tick = now => {
        if (!checkOwner()) return;
        const elapsed = elapsedMs();
        const progress = clamp(elapsed / durationMs, 0, 1);
        const remainingSeconds = Math.max(0, Math.ceil((durationMs - elapsed) / 1000));
        const frame = motion.step(now, reduceMotionEnabled());
        applyMotionFrame(frame);
        renderCue(cue.step(now));
        actionTimer.style.transform = `scaleX(${Math.max(0, 1 - progress)})`;
        actionCount.textContent = `持续摇动 · 剩余 ${remainingSeconds} 秒`;
        if (typeof QTERedesign !== "undefined") {
          QTERedesign.setProgress(1 - progress, progress);
        }
        if (frame.energy >= 0.72 && now - lastStrongFeedbackAt >= 350) {
          lastStrongFeedbackAt = now;
          Aud.vibe(18);
        }
        if (elapsed >= durationMs) {
          renderDuelStep(FRAME_SOURCES.length - 1);
          settle(true);
          return;
        }
        raf = requestAnimationFrame(tick);
      };

      const onMotion = sample => {
        if (!started || settled) return;
        motion.pushAxis(sample.axis, sample.timestamp);
        if (Math.abs(sample.axis) >= motion.poseThreshold) cue.interact(sample.timestamp);
      };

      const registerFallback = direction => {
        if (!started || settled) return;
        const now = performance.now();
        motion.pushImpulse(direction, 8, now);
        cue.interact(now);
        sensor.fallback("left_right_controls");
      };

      const onPointer = event => {
        event.preventDefault();
        event.stopPropagation();
        registerFallback(event.currentTarget.dataset.qteDirection);
      };

      const onKeyDown = event => {
        const left = ["ArrowLeft", "a", "A"].includes(event.key);
        const right = ["ArrowRight", "d", "D"].includes(event.key);
        if (!left && !right) return;
        event.preventDefault();
        registerFallback(left ? "left" : "right");
      };

      const onVisibilityChange = () => {
        if (!started || !track) return;
        if (document.hidden) {
          try { track.pause(); } catch (_) {}
        } else if (trackIsClock) void track.play();
      };

      const beginExperience = () => {
        if (started || settled) return;
        try {
          track = Aud.createTrack(beat.music, { volumeScale: 0.9 });
          const current = track;
          // Playback is optional and may never settle; the fallback clock starts now.
          Promise.resolve(current.play()).then(result => {
            if (settled || track !== current) {
              try { current.stop(); } catch (_) {}
              return;
            }
            trackIsClock = result === true && !document.hidden;
          }, () => {});
        } catch (_) {
          track = null;
        }
        clock = createVisibilityPausedClock();
        started = true;
        const now = performance.now();
        cue.start(now);
        startButton.disabled = true;
        renderCue(cue.step(now));
        actionButtons.forEach(button => { button.disabled = false; });
        Aud.vibe([45, 35, 70]);
        raf = requestAnimationFrame(tick);
      };

      const onStart = async event => {
        event.preventDefault();
        event.stopPropagation();
        if (!checkOwner() || document.hidden || started || settled || startButton.disabled) return;
        startButton.disabled = true;
        cue.request();
        renderCue(cue.step(performance.now()));
        if (sensor.needsPermission()) await sensor.request(onMotion);
        else await sensor.listen(onMotion);
        if (started || settled) return;
        beginExperience();
      };

      cancelActive = abort;
      actionButtons.forEach(button => button.addEventListener("click", onPointer));
      window.addEventListener("keydown", onKeyDown);
      startButton.addEventListener("click", onStart);
      document.addEventListener("visibilitychange", onVisibilityChange);
      window.addEventListener("pagehide", onPageExit);
      window.addEventListener("beforeunload", onPageExit);
      signal?.addEventListener("abort", abort, { once: true });
      // Menu/stage changes also cancel a ready screen, even before its first input.
      [veil, $("#menu"), $("#stage")].filter(Boolean).forEach(node => observer.observe(node, {
        attributes: true, attributeFilter: ["class", "style", "aria-hidden"], childList: true,
      }));
      renderCue(cue.step(performance.now()));
      focusRaf = requestAnimationFrame(() => {
        focusRaf = 0;
        startButton.focus({ preventScroll: true });
      });
    });

    // Cleanup already ran synchronously inside settle(): a successor minigame
    // opened afterwards must never see its surface torn down here.
    return result;
  }

  return Object.freeze({ play, cancel, frameSources: FRAME_SOURCES });
})();
