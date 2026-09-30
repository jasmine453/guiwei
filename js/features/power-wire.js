/* ============================================================
   S03 电梯备用电源：四路试错接线
   - 下排线束 A/B/C/D 对应上排接口 Ⅱ/Ⅳ/Ⅰ/Ⅲ
   - 四线接满后统一检测：正确回路锁定，异常线弹回
   ============================================================ */
"use strict";

(() => {
  const veil = document.querySelector("#interact-veil");
  const game = document.querySelector("#power-wire-game");
  const board = document.querySelector("#power-wire-board");
  const art = document.querySelector("#power-wire-art");
  const artOn = document.querySelector("#power-wire-art-on");
  const canvas = document.querySelector("#power-wire-canvas");
  const status = document.querySelector("#power-wire-status");
  const progress = document.querySelector("#power-wire-progress");
  const breaker = document.querySelector("#power-wire-breaker");
  const breakerLabel = breaker?.querySelector("span");
  const sockets = Array.from(document.querySelectorAll(".power-wire-socket"));
  const plugs = Array.from(document.querySelectorAll(".power-wire-plug"));

  if (!veil || !game || !board || !art || !artOn || !canvas || !status || !progress || !breaker
      || sockets.length !== 4 || plugs.length !== 4) {
    window.playPowerWire = async () => false;
    return;
  }

  const PLUG_TARGETS = [1, 3, 0, 2];
  const CABLE_LABELS = ["A", "B", "C", "D"];
  const SOCKET_LABELS = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ"];
  const SOCKET_FUNCTIONS = ["照明", "门控", "制动", "曳引"];
  const CABLE_COLORS = ["#4f4334", "#304748", "#503230", "#343f4e"];
  const CABLE_HIGHLIGHTS = ["#8a785f", "#667f7c", "#83605b", "#617083"];

  let connections = [null, null, null, null];
  let locked = [false, false, false, false];
  let attempts = 0;
  let selectedPlug = null;
  let activePlug = null;
  let activePointerId = null;
  let dragPoint = null;
  let dragStart = null;
  let dragMoved = false;
  let suppressPlugClickUntil = 0;
  let complete = false;
  let testing = false;
  let activeSession = null;
  let breakerPointerId = null;
  let breakerStartY = 0;
  let breakerLift = 0;
  let suppressBreakerClickUntil = 0;

  const isActive = (session = activeSession) => Boolean(
    session && session === activeSession && !session.signal?.aborted,
  );

  function schedule(callback, ms, session = activeSession) {
    if (!isActive(session)) return;
    const timer = window.setTimeout(() => {
      session.timers.delete(timer);
      if (isActive(session)) callback();
    }, ms);
    session.timers.add(timer);
  }

  function drawNextFrame(callback = drawWires, session = activeSession) {
    if (!isActive(session)) return;
    const frame = requestAnimationFrame(() => {
      session.frames.delete(frame);
      if (isActive(session)) callback();
    });
    session.frames.add(frame);
  }

  function sfx(name) {
    if (typeof Aud !== "undefined" && Aud && typeof Aud.sfx === "function") Aud.sfx(name);
  }

  function vibe(pattern) {
    if (typeof Aud !== "undefined" && Aud && typeof Aud.vibe === "function") Aud.vibe(pattern);
    else if (navigator.vibrate) navigator.vibrate(pattern);
  }

  function pointInBoard(element) {
    const boardRect = board.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    return {
      x: rect.left - boardRect.left + rect.width / 2,
      y: rect.top - boardRect.top + rect.height / 2,
    };
  }

  function pointerInBoard(event) {
    const rect = board.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(rect.width, event.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, event.clientY - rect.top)),
    };
  }

  function nearestSocketAt(point) {
    if (!point) return null;
    let nearest = null;
    let nearestDistance = Infinity;
    sockets.forEach(socket => {
      const socketPoint = pointInBoard(socket);
      const distance = Math.hypot(point.x - socketPoint.x, point.y - socketPoint.y);
      if (distance < nearestDistance) {
        nearest = socket;
        nearestDistance = distance;
      }
    });
    const threshold = Math.max(42, Math.min(74, board.clientHeight * 0.105));
    return nearestDistance <= threshold ? nearest : null;
  }

  function cablePath(context, start, end, plugIndex) {
    const rise = Math.max(70, Math.abs(start.y - end.y) * 0.47);
    const sideWeight = (plugIndex - 1.5) * Math.min(14, board.clientWidth * 0.008);
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.bezierCurveTo(
      start.x + sideWeight,
      start.y - rise,
      end.x - sideWeight * .7,
      end.y + rise * 0.86,
      end.x,
      end.y,
    );
  }

  function drawCable(context, start, end, plugIndex, active) {
    context.setLineDash([]);
    cablePath(context, start, end, plugIndex);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = active ? 13 : 12;
    context.strokeStyle = "rgba(0, 0, 0, 0.92)";
    context.shadowColor = "rgba(0, 0, 0, 0.92)";
    context.shadowBlur = 7;
    context.stroke();

    cablePath(context, start, end, plugIndex);
    context.lineWidth = active ? 8 : 7;
    context.strokeStyle = CABLE_COLORS[plugIndex];
    context.shadowColor = locked[plugIndex]
      ? "rgba(91, 126, 101, 0.2)"
      : "rgba(0, 0, 0, 0.42)";
    context.shadowBlur = locked[plugIndex] ? 5 : 2;
    context.stroke();

    cablePath(context, start, end, plugIndex);
    context.setLineDash([2, 8]);
    context.lineWidth = 1;
    context.strokeStyle = CABLE_HIGHLIGHTS[plugIndex];
    context.shadowBlur = 0;
    context.globalAlpha = 0.28;
    context.stroke();
    context.globalAlpha = 1;
    context.setLineDash([]);
  }

  function drawWires() {
    if (!isActive()) return;
    const ratio = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const width = Math.max(1, board.clientWidth);
    const height = Math.max(1, board.clientHeight);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const context = canvas.getContext("2d");
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    connections.forEach((socketIndex, plugIndex) => {
      if (socketIndex == null) return;
      const start = pointInBoard(plugs[plugIndex].querySelector(".power-wire-anchor"));
      const end = pointInBoard(sockets[socketIndex]);
      drawCable(context, start, end, plugIndex, false);
    });

    if (activePlug != null && dragPoint) {
      const start = pointInBoard(plugs[activePlug].querySelector(".power-wire-anchor"));
      drawCable(context, start, dragPoint, activePlug, true);
    }
  }

  function updateSelection() {
    plugs.forEach((plug, index) => {
      const selected = selectedPlug === index;
      plug.classList.toggle("is-selected", selected);
      plug.setAttribute("aria-pressed", selected ? "true" : "false");
    });
  }

  function clearSocketTargets() {
    sockets.forEach(socket => socket.classList.remove("is-target"));
  }

  function updateProgress() {
    const connectedCount = connections.filter(value => value != null).length;
    const lockedCount = locked.filter(Boolean).length;
    progress.textContent = `锁定 ${lockedCount} / 4 · 检测${attempts}次`;
    breaker.dataset.mode = lockedCount === 4 ? "power" : "test";
    breaker.disabled = testing || connectedCount !== 4;
    breakerLabel.textContent = lockedCount === 4
      ? "向上推闸"
      : connectedCount === 4
        ? "检测回路"
        : "等待接线";
    return { connectedCount, lockedCount };
  }

  function disconnectPlug(plugIndex) {
    if (locked[plugIndex]) return false;
    const socketIndex = connections[plugIndex];
    if (socketIndex == null) return false;
    connections[plugIndex] = null;
    const plug = plugs[plugIndex];
    const socket = sockets[socketIndex];
    plug.classList.remove("is-connected");
    socket.classList.remove("is-connected", "is-wrong");
    plug.setAttribute("aria-label", `下排线束${CABLE_LABELS[plugIndex]}`);
    socket.setAttribute(
      "aria-label",
      `上排接口${SOCKET_LABELS[socketIndex]}，${SOCKET_FUNCTIONS[socketIndex]}`,
    );
    updateProgress();
    drawWires();
    return true;
  }

  function selectPlug(plugIndex) {
    if (!isActive() || complete || testing || locked[plugIndex]) return;
    if (connections[plugIndex] != null) disconnectPlug(plugIndex);
    selectedPlug = plugIndex;
    updateSelection();
    status.textContent = `已握住线束 ${CABLE_LABELS[plugIndex]}，请选择一个空接口暂接`;
  }

  function connectWire(plugIndex, socketIndex) {
    if (!isActive() || complete || testing || plugIndex == null || socketIndex == null || locked[plugIndex]) return;
    if (connections[plugIndex] != null) disconnectPlug(plugIndex);

    if (connections.includes(socketIndex)) {
      selectedPlug = null;
      updateSelection();
      clearSocketTargets();
      status.textContent = "这个接口已经有线，请先拔下或换一个空接口";
      vibe(24);
      drawWires();
      return;
    }

    connections[plugIndex] = socketIndex;
    selectedPlug = null;
    const plug = plugs[plugIndex];
    const socket = sockets[socketIndex];
    plug.classList.add("is-connected");
    socket.classList.add("is-connected");
    plug.setAttribute("aria-pressed", "false");
    plug.setAttribute("aria-label", `线束${CABLE_LABELS[plugIndex]}暂接接口${SOCKET_LABELS[socketIndex]}，可拔下重接`);
    socket.setAttribute("aria-label", `接口${SOCKET_LABELS[socketIndex]}暂接线束${CABLE_LABELS[plugIndex]}，可拔下重接`);
    clearSocketTargets();
    const state = updateProgress();
    status.textContent = state.connectedCount === 4
      ? "四根线已经接满。轻推右侧总闸，检测整组回路"
      : `线束 ${CABLE_LABELS[plugIndex]} 已暂接接口${SOCKET_LABELS[socketIndex]}，还差 ${4 - state.connectedCount} 根`;
    sfx("qteTap");
    vibe(18);
    drawWires();
  }

  function validateConnections() {
    if (!isActive()) return;
    const state = updateProgress();
    if (complete || testing || state.connectedCount !== 4 || state.lockedCount === 4) return;

    testing = true;
    attempts += 1;
    breaker.disabled = true;
    breakerLabel.textContent = "检测中";

    const wrongPlugs = [];
    let newlyLocked = 0;
    connections.forEach((socketIndex, plugIndex) => {
      if (locked[plugIndex]) return;
      if (PLUG_TARGETS[plugIndex] === socketIndex) {
        locked[plugIndex] = true;
        newlyLocked += 1;
        plugs[plugIndex].classList.add("is-locked");
        sockets[socketIndex].classList.add("is-locked");
        plugs[plugIndex].disabled = true;
        sockets[socketIndex].disabled = true;
        plugs[plugIndex].setAttribute(
          "aria-label",
          `线束${CABLE_LABELS[plugIndex]}已锁定接口${SOCKET_LABELS[socketIndex]}`,
        );
        sockets[socketIndex].setAttribute("aria-label", `接口${SOCKET_LABELS[socketIndex]}回路已锁定`);
      } else {
        wrongPlugs.push(plugIndex);
        sockets[socketIndex].classList.add("is-wrong");
      }
    });

    updateProgress();
    drawWires();
    if (!wrongPlugs.length) {
      testing = false;
      updateProgress();
      status.textContent = `第 ${attempts} 次检测通过：四条回路全部锁定。按住总闸，向上推到底`;
      sfx("qteOk");
      vibe([35, 35, 65]);
      return;
    }

    status.textContent = `第 ${attempts} 次检测：新锁定 ${newlyLocked} 条，异常 ${wrongPlugs.length} 条`;
    sfx("qteFail");
    vibe([70, 35, 70]);
    schedule(() => {
      wrongPlugs.forEach(plugIndex => {
        const socketIndex = connections[plugIndex];
        if (socketIndex == null) return;
        sockets[socketIndex].classList.remove("is-wrong");
        disconnectPlug(plugIndex);
      });
      testing = false;
      const next = updateProgress();
      status.textContent = `异常线已弹回，保留 ${next.lockedCount} 条正确回路。结合检修记录继续排查`;
      drawWires();
    }, 620);
  }

  function resetPuzzle() {
    connections = [null, null, null, null];
    locked = [false, false, false, false];
    attempts = 0;
    selectedPlug = null;
    activePlug = null;
    activePointerId = null;
    dragPoint = null;
    dragStart = null;
    dragMoved = false;
    suppressPlugClickUntil = 0;
    complete = false;
    testing = false;
    breakerPointerId = null;
    breakerStartY = 0;
    breakerLift = 0;
    suppressBreakerClickUntil = 0;
    game.classList.remove("is-online");
    game.classList.remove("is-powering");
    game.style.setProperty("--breaker-lift", "0");
    sockets.forEach((socket, index) => {
      socket.disabled = false;
      socket.classList.remove("is-connected", "is-locked", "is-target", "is-wrong");
      socket.setAttribute(
        "aria-label",
        `上排接口${SOCKET_LABELS[index]}，${SOCKET_FUNCTIONS[index]}`,
      );
    });
    plugs.forEach((plug, index) => {
      plug.disabled = false;
      plug.classList.remove("is-connected", "is-locked", "is-selected");
      plug.setAttribute("aria-pressed", "false");
      plug.setAttribute("aria-label", `下排线束${CABLE_LABELS[index]}`);
    });
    breaker.disabled = true;
    breaker.dataset.mode = "test";
    status.textContent = "先读检修记录；四根线全部接好后，轻推总闸检测";
    updateProgress();
    drawNextFrame();
  }

  function closePuzzle(result, session = activeSession) {
    if (!session || session !== activeSession) return;
    activeSession = null;
    session.signal?.removeEventListener("abort", session.cancel);
    window.removeEventListener("pagehide", session.onPageExit);
    window.removeEventListener("beforeunload", session.onPageExit);
    session.timers.forEach(timer => window.clearTimeout(timer));
    session.frames.forEach(frame => cancelAnimationFrame(frame));
    session.disposeInput?.();
    session.finishLoading?.();
    session.cancelLoading?.();
    const releaseCapture = (element, id) => {
      try {
        if (id != null && element?.hasPointerCapture?.(id)) element.releasePointerCapture(id);
      } catch (_) { /* The browser may have already released a cancelled gesture. */ }
    };
    releaseCapture(plugs[activePlug], activePointerId);
    releaseCapture(breaker, breakerPointerId);
    activePlug = null;
    activePointerId = null;
    breakerPointerId = null;
    selectedPlug = null;
    dragPoint = null;
    dragStart = null;
    dragMoved = false;
    breaker.classList.remove("is-pushing");
    clearSocketTargets();
    game.classList.remove("is-ready");
    veil.classList.remove("open");
    veil.classList.remove("power-wire-session");
    game.hidden = true;
    session.resolve(result);
  }

  function finishPuzzle() {
    if (!isActive() || complete || testing || breaker.disabled || !locked.every(Boolean)) return;
    complete = true;
    breaker.disabled = true;
    breakerLabel.textContent = "供电恢复";
    status.textContent = "备用供电接通——电梯正在重新启动";
    game.style.setProperty("--breaker-lift", "1");
    game.classList.add("is-powering");
    game.classList.add("is-online");
    sfx("elevDing");
    vibe([35, 22, 70, 28, 125, 34, 72]);
    if (typeof triggerScreenShake === "function") triggerScreenShake("impact");

    if (typeof G !== "undefined" && G) {
      if (!G.eventOnce || typeof G.eventOnce !== "object") G.eventOnce = {};
      G.eventOnce.elevator_power = true;
      if (typeof saveGame === "function") saveGame();
    }

    const session = activeSession;
    schedule(() => {
      closePuzzle(true, session);
    }, 1600);
  }

  async function openPuzzle(session) {
    resetPuzzle();
    game.hidden = false;
    veil.classList.add("power-wire-session");
    veil.classList.add("open");

    if (!art.src && art.dataset.assetSrc) art.src = art.dataset.assetSrc;
    if (!artOn.src && artOn.dataset.assetSrc) artOn.src = artOn.dataset.assetSrc;
    if (typeof GuiweiAssetLoader !== "undefined" && GuiweiAssetLoader) {
      GuiweiAssetLoader.load("qte");
    }
    const decodeArt = image => typeof image.decode === "function"
      ? image.decode().catch(() => {})
      : Promise.resolve();
    await Promise.race([
      Promise.all([decodeArt(art), decodeArt(artOn)]),
      new Promise(resolve => {
        session.finishLoading = resolve;
        schedule(resolve, 1800, session);
      }),
      session.loadCancelled,
    ]);
    if (!isActive(session)) return;

    drawNextFrame(() => {
      game.classList.add("is-ready");
      drawWires();
      game.focus({ preventScroll: true });
    }, session);
    sfx("qteStart");
  }

  function moveActiveWire(event) {
    if (!isActive() || activePlug == null || event.pointerId !== activePointerId) return;
    event.preventDefault();
    dragPoint = pointerInBoard(event);
    if (dragStart) {
      dragMoved = dragMoved
        || Math.hypot(dragPoint.x - dragStart.x, dragPoint.y - dragStart.y) > 7;
    }
    const target = nearestSocketAt(dragPoint);
    clearSocketTargets();
    if (target && !target.disabled) target.classList.add("is-target");
    drawWires();
  }

  function finishActiveWire(event) {
    if (!isActive() || activePlug == null || event.pointerId !== activePointerId) return;
    event.preventDefault();
    const plugIndex = activePlug;
    suppressPlugClickUntil = Date.now() + 360;
    const releasePoint = dragPoint || pointerInBoard(event);
    const target = nearestSocketAt(releasePoint);
    const didMove = dragMoved;
    activePlug = null;
    activePointerId = null;
    dragPoint = null;
    dragStart = null;
    dragMoved = false;
    clearSocketTargets();
    drawWires();
    if (target && didMove) {
      connectWire(plugIndex, Number(target.dataset.socket));
    } else if (didMove) {
      selectedPlug = null;
      updateSelection();
      status.textContent = "线头没有插进接口，请重新试一次";
    }
  }

  function cancelActiveWire(event) {
    if (!isActive() || activePlug == null || event.pointerId !== activePointerId) return;
    event.preventDefault();
    suppressPlugClickUntil = Date.now() + 360;
    activePlug = null;
    activePointerId = null;
    dragPoint = null;
    dragStart = null;
    dragMoved = false;
    selectedPlug = null;
    updateSelection();
    clearSocketTargets();
    status.textContent = "拖动被中断，请重新选择线头";
    drawWires();
  }

  function setBreakerLift(value) {
    breakerLift = Math.max(0, Math.min(1, Number(value) || 0));
    game.style.setProperty("--breaker-lift", breakerLift.toFixed(3));
  }

  function startBreakerPush(event) {
    if (
      !isActive()
      || breaker.disabled
      || complete
      || testing
      || breaker.dataset.mode !== "power"
      || breakerPointerId != null
    ) return;
    event.preventDefault();
    breakerPointerId = event.pointerId;
    breakerStartY = event.clientY;
    setBreakerLift(0);
    breaker.classList.add("is-pushing");
    breaker.setPointerCapture?.(event.pointerId);
    status.textContent = "按住总闸，向上推到底";
  }

  function moveBreakerPush(event) {
    if (!isActive() || breakerPointerId == null || event.pointerId !== breakerPointerId) return;
    event.preventDefault();
    const travel = Math.max(62, board.clientHeight * .13);
    setBreakerLift((breakerStartY - event.clientY) / travel);
    if (breakerLift >= .68) status.textContent = "继续上推——总闸即将合拢";
  }

  function endBreakerPush(event) {
    if (!isActive() || breakerPointerId == null || event.pointerId !== breakerPointerId) return;
    event.preventDefault();
    suppressBreakerClickUntil = Date.now() + 420;
    breaker.releasePointerCapture?.(event.pointerId);
    breakerPointerId = null;
    breaker.classList.remove("is-pushing");
    if (breakerLift >= .68) {
      setBreakerLift(1);
      finishPuzzle();
      return;
    }
    setBreakerLift(0);
    status.textContent = "总闸回落了。按住并向上推过刻度";
    vibe(22);
  }

  function cancelBreakerPush(event) {
    if (!isActive() || breakerPointerId == null || event.pointerId !== breakerPointerId) return;
    event.preventDefault();
    breakerPointerId = null;
    breaker.classList.remove("is-pushing");
    setBreakerLift(0);
    status.textContent = "总闸未推到位，请重新向上推";
  }

  plugs.forEach((plug, plugIndex) => {
    plug.addEventListener("pointerdown", event => {
      if (!isActive() || plug.disabled || complete || testing || activePointerId != null) return;
      event.preventDefault();
      activePlug = plugIndex;
      activePointerId = event.pointerId;
      plug.setPointerCapture?.(event.pointerId);
      dragStart = pointerInBoard(event);
      dragPoint = dragStart;
      dragMoved = false;
      selectPlug(plugIndex);
      drawWires();
    });

    plug.addEventListener("click", () => {
      if (Date.now() < suppressPlugClickUntil) return;
      selectPlug(plugIndex);
    });
  });

  function bindSessionInput(session) {
    const listeners = [
      ["pointermove", moveActiveWire], ["pointerup", finishActiveWire],
      ["pointercancel", cancelActiveWire], ["pointermove", moveBreakerPush],
      ["pointerup", endBreakerPush], ["pointercancel", cancelBreakerPush],
    ];
    listeners.forEach(([type, handler]) => document.addEventListener(type, handler, { passive: false }));
    const onResize = () => drawNextFrame(drawWires, session);
    window.addEventListener("resize", onResize);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    observer?.observe(board);
    session.disposeInput = () => {
      listeners.forEach(([type, handler]) => document.removeEventListener(type, handler));
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
    };
  }

  sockets.forEach((socket, socketIndex) => {
    socket.addEventListener("click", () => {
      if (!isActive() || testing || complete) return;
      if (selectedPlug == null) {
        const connectedPlug = connections.findIndex(value => value === socketIndex);
        if (connectedPlug >= 0 && !locked[connectedPlug]) {
          disconnectPlug(connectedPlug);
          status.textContent = `已拔下线束 ${CABLE_LABELS[connectedPlug]}，可以重新接线`;
        } else {
          status.textContent = connectedPlug >= 0
            ? "这条回路已经检测锁定"
            : "先选择下排的一根线头";
        }
        return;
      }
      connectWire(selectedPlug, socketIndex);
    });
  });

  breaker.addEventListener("pointerdown", startBreakerPush);
  breaker.addEventListener("click", event => {
    if (!isActive() || Date.now() < suppressBreakerClickUntil) return;
    if (breaker.dataset.mode === "power") {
      if (event.detail === 0) {
        setBreakerLift(1);
        finishPuzzle();
      } else {
        status.textContent = "按住总闸，向上推到底";
      }
      return;
    }
    validateConnections();
  });
  window.playPowerWire = function playPowerWire(beat, { signal = window.GuiweiRun?.current()?.signal } = {}) {
    if (signal?.aborted) return Promise.resolve(false);
    if (activeSession?.signal === signal && activeSession) return activeSession.promise;
    if (activeSession) closePuzzle(false);
    if (typeof G !== "undefined" && G?.eventOnce?.elevator_power) return Promise.resolve(true);
    const session = { signal, timers: new Set(), frames: new Set() };
    session.promise = new Promise(resolve => { session.resolve = resolve; });
    session.loadCancelled = new Promise(resolve => { session.cancelLoading = resolve; });
    session.cancel = () => closePuzzle(false, session);
    session.onPageExit = () => {
      if (signal && window.GuiweiRun?.current()?.signal === signal) {
        window.GuiweiRun.cancel("power-wire-page-exit");
      }
      session.cancel();
    };
    activeSession = session;
    signal?.addEventListener("abort", session.cancel, { once: true });
    window.addEventListener("pagehide", session.onPageExit);
    window.addEventListener("beforeunload", session.onPageExit);
    bindSessionInput(session);
    openPuzzle(session).catch(error => {
      if (!isActive(session)) return;
      console.error("[power-wire]", error);
      closePuzzle(false, session);
    });
    return session.promise;
  };
})();
