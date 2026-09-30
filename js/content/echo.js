/* ============================================================
   《诡味》A0 —— 本地固定遗味系统
   预置短残响，仅本地运行，不调用任何网络接口。
   死亡/误判后留下短残响，帮助复盘，不公布攻略。
   ============================================================ */
"use strict";

/** 遗味类型 */
const ECHO_TYPES = {
  EPITAPH: "墓志铭",
  SCENT: "残香",
  WHISPER: "幻听",
  BOARD_NOTE: "残批",
  PHONE_ECHO: "手机残响",
  TRACE: "痕迹",
};

/** 原创剧情的失败残响：只复盘已有线索。 */
const ECHO_POOL = {
  die_call_declined: [{text:"铃声停在第三次拒接之后，像是有人替你按下了接听。",type:"PHONE_ECHO",scent:"冷甜纸灰"}],
  die_chase_caught: [{text:"他先迈步，你才决定下一条路。",type:"TRACE",scent:"酸汗"}],
  die_mirror: [
    {text:"低头时，拉住相框的力气曾经松开。",type:"BOARD_NOTE",scent:"旧薄荷"},
    {text:"味道留在门口，笑脸却已经到了眼前。",type:"SCENT",scent:"铁锈"}
  ],
};

function pickEchoForDeath(eventKey, G) {
  const pool = ECHO_POOL[eventKey];
  if (!pool || !pool.length) return pickEcho(eventKey);
  const echoes = (G && G.echoes) || (typeof window !== "undefined" && window.G && G.echoes) || [];
  if (!echoes.length) {
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const used = new Set(echoes.filter(e => e.key === eventKey).map(e => e.text));
  const fresh = pool.filter(p => !used.has(p.text));
  const pick = fresh.length ? fresh : pool;
  return pick[Math.floor(Math.random() * pick.length)];
}

function pickEchoByKey(key, G) {
  const item = pickEchoForDeath(key, G);
  if (item) return item;
  return pickEcho(key);
}

function gainEchoKey(eventKey, sceneId, G) {
  const item = pickEchoByKey(eventKey, G || (typeof window !== "undefined" ? window.G : null));
  if (!item) return null;
  const host = G || (typeof window !== "undefined" ? window.G : null);
  const rec = {
    id: eventKey + "_" + Date.now(),
    key: eventKey,
    scene: sceneId || (host && host.curScene && host.curScene.id) || "",
    text: item.text,
    type: item.type,
    scent: item.scent,
    read: false,
    at: Date.now(),
  };
  if (!host) return rec;
  if (!host.echoes) host.echoes = [];
  const dup = host.echoes.find(e => e.key === eventKey && e.text === item.text);
  if (dup) return dup;
  host.echoes.push(rec);
  if (item.type === "BOARD_NOTE" && typeof addEchoBoardNote === "function") {
    addEchoBoardNote(rec);
  }
  return rec;
}

/** 场景遗味锚点：死亡后在该场景显示诡火 */
const ECHO_ANCHORS = {
  S05: {x:48,y:40,color:"green",trigger:"die_chase_caught"},
  S08: {x:30,y:40,color:"green",trigger:"die_mirror"},
};

function pickEcho(key) {
  const pool = ECHO_POOL[key];
  if (!pool || !pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

function gainEcho(eventKey, sceneId) {
  const item = typeof pickEchoByKey === "function"
    ? pickEchoByKey(eventKey, typeof window !== "undefined" ? window.G : null)
    : pickEcho(eventKey);
  if (!item) return null;
  const rec = {
    id: eventKey + "_" + Date.now(),
    key: eventKey,
    scene: sceneId,
    text: item.text,
    type: item.type,
    scent: item.scent,
    read: false,
    at: Date.now(),
  };
  if (!window.G) return rec;
  if (!G.echoes) G.echoes = [];
  const dup = G.echoes.find(e => e.key === eventKey && e.text === item.text);
  if (dup) return dup;
  G.echoes.push(rec);
  if (item.type === "BOARD_NOTE" && typeof addEchoBoardNote === "function") {
    addEchoBoardNote(rec);
  }
  return rec;
}

function getEchoesForScene(sceneId) {
  if (!window.G || !G.echoes) return [];
  return G.echoes.filter(e => e.scene === sceneId);
}

function renderEchoLayer(sceneId) {
  const layer = document.getElementById("echo-layer");
  if (!layer) return;
  layer.replaceChildren();
  const echoes = getEchoesForScene(sceneId);
  if (!echoes.length) return;
  echoes.forEach((echo, i) => {
    const anchor = ECHO_ANCHORS[sceneId];
    const orb = document.createElement("button");
    orb.type = "button";
    orb.className = "echo-orb color-" + (echo.scent === "新鲜血" || echo.scent === "热铁" ? "blood" : (anchor && anchor.color) || "green");
    const ax = anchor ? anchor.x + (i * 4) : 48 + (i * 6);
    const ay = anchor ? anchor.y - (i * 3) : 40 + (i * 4);
    orb.style.left = ax + "%";
    orb.style.top = ay + "%";
    orb.title = "查看这条遗味残响";
    orb.setAttribute("aria-label", `查看遗味残响：${echo.text || "未知残响"}`);
    orb.addEventListener("click", ev => {
      ev.stopPropagation();
      if (typeof openPhone === "function") openPhone("death");
      echo.read = true;
      if (window.Aud) Aud.sfx("smellFound");
      orb.classList.add("read");
      if (typeof saveGame === "function") saveGame();
    });
    orb.classList.toggle("read", Boolean(echo.read));
    layer.appendChild(orb);
  });
}
