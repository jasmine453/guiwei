/* A0-S05 地下追逐：紧凑单出口路线、空心圆与人物位置。 */
(function () {
  "use strict";

  const ART = Object.freeze({
    player: "assets/images/used/components/128.webp",
    enemy: "assets/images/used/components/126.webp",
  });

  /* 节点集中在画面中部，避免在窄屏上形成一条过长的纵向地图。 */
  const NODES = Object.freeze([
    { id: 0, x: 50, y: 78, label: "叶源起点", kind: "start" },
    { id: 1, x: 32, y: 66, label: "左侧岔路", kind: "normal" },
    { id: 2, x: 68, y: 66, label: "右侧岔路", kind: "normal" },
    { id: 3, x: 50, y: 55, label: "短发男起点", kind: "enemy-start" },
    { id: 4, x: 24, y: 48, label: "左侧通道", kind: "normal" },
    { id: 5, x: 76, y: 48, label: "右侧通道", kind: "normal" },
    { id: 6, x: 38, y: 36, label: "车门旁左侧", kind: "normal" },
    { id: 7, x: 62, y: 36, label: "车门旁右侧", kind: "normal" },
    { id: 8, x: 50, y: 22, label: "车门旁空位", kind: "exit" },
  ]);

  const EDGES = Object.freeze([
    [0, 1], [0, 2],
    [1, 3], [2, 3],
    [1, 4], [3, 4],
    [2, 5], [3, 5],
    [4, 6], [5, 7],
    [6, 7], [6, 8], [7, 8],
  ]);

  const GRAPH = NODES.map(() => []);
  EDGES.forEach(([a, b]) => {
    GRAPH[a].push(b);
    GRAPH[b].push(a);
  });

  function shortestNext(from, to) {
    if (from === to) return from;
    const queue = [from];
    const previous = new Map([[from, null]]);
    while (queue.length) {
      const current = queue.shift();
      for (const next of GRAPH[current]) {
        if (previous.has(next)) continue;
        previous.set(next, current);
        if (next === to) {
          let cursor = next;
          let parent = previous.get(cursor);
          while (parent !== from && parent != null) {
            cursor = parent;
            parent = previous.get(cursor);
          }
          return cursor;
        }
        queue.push(next);
      }
    }
    return from;
  }

  function setTokenPosition(token, index) {
    const node = NODES[index];
    token.style.left = node.x + "%";
    token.style.top = node.y + "%";
  }

  function drawMap(canvas, map) {
    const ratio = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const width = Math.max(1, map.clientWidth);
    const height = Math.max(1, map.clientHeight);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";

    const context = canvas.getContext("2d");
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.lineWidth = Math.max(1.5, Math.min(2.4, width / 320));
    context.lineCap = "round";
    context.strokeStyle = "rgba(216, 213, 202, .54)";
    context.shadowColor = "rgba(0, 0, 0, .76)";
    context.shadowBlur = 3;

    for (const [from, to] of EDGES) {
      const a = NODES[from];
      const b = NODES[to];
      context.beginPath();
      context.moveTo(width * a.x / 100, height * a.y / 100);
      context.lineTo(width * b.x / 100, height * b.y / 100);
      context.stroke();
    }
  }

  let cancelActive = null;

  function play(beat, runtime = {}) {
    const signal = runtime.signal || window.GuiweiRun?.current()?.signal;
    if (signal?.aborted) return Promise.resolve(false);
    cancelActive?.();
    const veil = document.querySelector("#qte-veil");
    const board = document.querySelector("#qte-chase-board");
    const map = document.querySelector("#qte-chase-map");
    const canvas = document.querySelector("#qte-chase-lines");
    const nodeLayer = document.querySelector("#qte-chase-nodes");
    const playerToken = document.querySelector("#qte-chase-player");
    const enemyToken = document.querySelector("#qte-chase-enemy");
    const status = document.querySelector("#qte-chase-status");
    const turnLabel = document.querySelector("#qte-chase-turn");
    const timerLabel = document.querySelector("#qte-chase-timer");
    const restartButton = document.querySelector("#qte-chase-restart");
    const audio = runtime && runtime.Aud;

    veil.classList.remove("qte-mode-slide", "qte-mode-hold", "qte-action-mode");
    veil.classList.add("qte-chase-mode", "open");
    const promptText = beat.prompt || "短发男追了上来——沿空心圆路线抢到车门旁空位。";
    if (runtime && typeof runtime.setQTEPrompt === "function") {
      runtime.setQTEPrompt(promptText);
    } else {
      const prompt = document.querySelector("#qte-prompt");
      if (prompt) {
        prompt.textContent = promptText;
        prompt.removeAttribute("aria-label");
      }
    }

    board.hidden = false;
    playerToken.src = ART.player;
    enemyToken.src = ART.enemy;
    playerToken.alt = "叶源";
    enemyToken.alt = "短发男";
    nodeLayer.replaceChildren();

    let player = 0;
    let enemy = 3;
    let turn = 0;
    let settled = false;
    let accepting = false;
    let moveTimer = 0;
    let drawFrame = 0;

    const buttons = NODES.map(node => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "qte-chase-node qte-chase-node-" + node.kind;
      button.disabled = true;
      button.dataset.node = String(node.id);
      button.style.left = node.x + "%";
      button.style.top = node.y + "%";
      button.setAttribute("aria-label", node.label);
      nodeLayer.appendChild(button);
      return button;
    });

    setTokenPosition(playerToken, player);
    setTokenPosition(enemyToken, enemy);

    return new Promise(resolve => {
      const cleanup = () => {
        clearTimeout(moveTimer);
        cancelAnimationFrame(drawFrame);
        signal?.removeEventListener("abort", onAbort);
        window.removeEventListener("pagehide", onPageExit);
        window.removeEventListener("beforeunload", onPageExit);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("keydown", onKeyDown);
        buttons.forEach(button => { button.onclick = null; });
        if (restartButton) restartButton.onclick = null;
        board.hidden = true;
        veil.classList.remove("open", "qte-chase-mode");
        if (cancelActive === onAbort) cancelActive = null;
      };

      const settle = result => {
        if (settled) return;
        settled = true;
        accepting = false;
        if (result && window.StoryMiniGames && typeof StoryMiniGames.recordExternal === "function") {
          const sceneId = runtime && runtime.G && runtime.G.curScene ? runtime.G.curScene.id : "S05";
          StoryMiniGames.recordExternal(sceneId, "garage_chase", { completed: true, perfect: true });
        }
        cleanup();
        resolve(result);
      };
      const onAbort = () => settle(false);
      const onPageExit = () => {
        if (signal && window.GuiweiRun?.current()?.signal === signal) {
          window.GuiweiRun.cancel("chase-page-exit");
        }
        onAbort();
      };

      const updateReachable = () => {
        const reachable = GRAPH[player];
        buttons.forEach((button, index) => {
          const canMove = accepting && reachable.includes(index);
          const routeIndex = canMove ? reachable.indexOf(index) + 1 : 0;
          button.disabled = !canMove;
          button.classList.toggle("is-reachable", canMove);
          button.classList.toggle("is-player-node", index === player);
          button.classList.toggle("is-enemy-node", index === enemy);
          button.dataset.routeIndex = routeIndex ? String(routeIndex) : "";
          button.setAttribute(
            "aria-label",
            canMove
              ? `可前往相邻空心圆 ${routeIndex}${NODES[index].kind === "exit" ? "，车门旁空位" : ""}`
              : NODES[index].label,
          );
        });
      };

      const setStatus = (text, urgent = false) => {
        status.textContent = text;
        status.classList.toggle("is-urgent", urgent);
      };

      const advanceEnemy = () => {
        if (settled) return;
        turn += 1;
        turnLabel.textContent = "第 " + turn + " 步";
        enemy = shortestNext(enemy, player);
        setTokenPosition(enemyToken, enemy);
        if (enemy === player) {
          setStatus("他堵住了你的退路。", true);
          settle(false);
          return;
        }
        setStatus("他先走了一步。");
        accepting = true;
        updateReachable();
        buttons.find(button => !button.disabled)?.focus({ preventScroll: true });
      };

      const choose = target => {
        if (!accepting || settled || !GRAPH[player].includes(target) || buttons[target].disabled) return;
        accepting = false;
        updateReachable();
        player = target;
        setTokenPosition(playerToken, player);
        if (audio && audio.sfx) audio.sfx("qteTap");

        if (player === enemy) {
          setStatus("你踏进了他的落点。", true);
          settle(false);
          return;
        }
        if (NODES[player].kind === "exit") {
          setStatus("叶源冲出了追逐路线。");
          moveTimer = setTimeout(() => settle(true), 420);
          return;
        }
        setStatus("继续前进，避开他的落点。");
        moveTimer = setTimeout(advanceEnemy, 340);
      };

      const restart = () => {
        if (settled) return;
        clearTimeout(moveTimer);
        player = 0;
        enemy = 3;
        turn = 0;
        accepting = false;
        turnLabel.textContent = "第 1 步";
        timerLabel.textContent = "敌人先走";
        setTokenPosition(playerToken, player);
        setTokenPosition(enemyToken, enemy);
        updateReachable();
        setStatus("短发男先走。");
        moveTimer = setTimeout(advanceEnemy, 320);
      };

      buttons.forEach((button, index) => {
        button.onclick = () => choose(index);
      });
      if (restartButton) {
        restartButton.onclick = event => {
          event.preventDefault();
          if (settled) return;
          if (audio && audio.sfx) audio.sfx("click");
          restart();
          if (event.detail !== 0) restartButton.blur();
        };
      }

      const onKeyDown = event => {
        const digit = Number(event.key);
        if (!Number.isInteger(digit) || digit < 1 || digit > 9) return;
        const candidates = GRAPH[player].filter(index => !buttons[index].disabled);
        const target = candidates[digit - 1];
        if (target == null) return;
        event.preventDefault();
        choose(target);
      };
      const onResize = () => { if (!settled) drawMap(canvas, map); };
      cancelActive = onAbort;
      signal?.addEventListener("abort", onAbort, { once: true });
      window.addEventListener("pagehide", onPageExit);
      window.addEventListener("beforeunload", onPageExit);
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("resize", onResize);
      drawFrame = requestAnimationFrame(onResize);
      restart();
    });
  }

  window.QTEChase = { ART, NODES, EDGES, play, shortestNext };
})();
