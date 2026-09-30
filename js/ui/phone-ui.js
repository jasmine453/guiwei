/* 札记：只展示当前剧情已取得的证据，描述以 STORY_FLAGS 为准。 */
"use strict";

const PHONE_TABS = new Set(["task", "rec", "death"]);
let phoneTab = "task";
function openPhone(tab) {
  const requestedTab = tab || phoneTab;
  phoneTab = PHONE_TABS.has(requestedTab) ? requestedTab : "task";
  renderPhone();
  const veil = $("#phone-veil");
  veil.classList.add("open", "story-notebook");
  veil.setAttribute("aria-hidden", "false");
  requestAnimationFrame(() => $("#phone-close")?.focus({ preventScroll: true }));
  Aud.sfx("phoneOpen");
}
function closePhone() {
  $("#phone-veil").classList.remove("open");
  $("#phone-veil").setAttribute("aria-hidden", "true");
}

function phoneText(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}
function phoneCard(label, main, detail = "") {
  return `<div class="p-card"><div class="pc-tag">${phoneText(label)}</div><div class="pc-main">${phoneText(main)}</div>${detail ? `<div class="pc-sub">${phoneText(detail)}</div>` : ""}</div>`;
}

function renderPhone() {
  document.querySelectorAll(".ptab").forEach(b => b.classList.toggle("on", b.dataset.tab === phoneTab));
  const scr = $("#phone-screen");
  const flags = new Set(Array.isArray(G.flags) ? G.flags : []);
  const events = G.eventOnce || {};
  const hasCall = flags.has("boss_call") || events.boss_call_answered || events.boss_call_declined;
  const cleared = flags.has("chapter_clear") || flags.has("mall_clear");
  const inMall = Boolean(G.phoneAbyss || flags.has("task_voice") || flags.has("task_start") || cleared);
  const evidence = typeof STORY_FLAGS === "object" && STORY_FLAGS ? STORY_FLAGS : {};
  scr.classList.toggle("phone-task-local", phoneTab === "task" && !inMall);
  let markup = "";
  if (phoneTab === "task") {
    if (cleared) {
      markup = phoneCard("第一章 · 已完成", "五人已从独立防火通道离开海潮百货。", "叶源、短发女、黄发青年、微胖女人、吴岚，五个人都在。")
        + phoneCard("尚未解释", "应到六人，离岗五人；第六栏仍然空白。", "可能是旧表、填报错误，也可能另有其人。空白格本身还不能证明有人滞留。");
    } else if (inMall) {
      markup = phoneCard("第一章 · 窦苞商场", evidence.task_voice?.desc || "查看手机上的任务，核对商场里的出口。", flags.has("task_start") ? "任务已开始。核对走过的标记，与同伴保持联络。" : "先核对任务和所在地点。")
        + (flags.has("mall_roster")
          ? phoneCard("同行的五人", "叶源、短发女、黄发青年、微胖女人、吴岚。", "吴岚是商场电工。名单上另有第六栏，仍未填上名字。")
          : phoneCard("同行者", "和车上的三个人一起，先确认周围的情况。", "其他人的身份与商场里的实际人数，需当面核对。"))
        + phoneCard("使用嗅觉", "先分辨味道从哪里来，再判断它能说明什么。", "气流会带走气味，清洁剂会遮盖气味；闻不到，不等于不存在。");
    } else {
      if (flags.has("memory_back") || flags.has("no_car")) {
        markup = phoneCard("序章 · 车里的真相", "那通催你去公司的电话有问题。先弄清这辆车要去哪儿。", "听完同行者的解释，再核对手机记录与车门。");
      } else if (flags.has("no_driver") || flags.has("self_drive")) {
        markup = phoneCard("序章 · 无人驾驶", "驾驶位上没有人，车却自己发动了。", "留意后窗，也留意车里三个陌生人的反应。");
      } else {
        markup = phoneCard("序章 · 本地待办", hasCall ? "老板催你去公司办理离职，先到负一层找车。" : "殡仪馆的手续已经办完。先离开这里。", hasCall ? "电话里说了什么，和实际发生了什么，需要分开核对。" : "看清周围，记住这里正常的气味。");
      }
    }
  } else if (phoneTab === "rec") {
    const callMissing = flags.has("call_norecord");
    markup = phoneCard(callMissing ? "核对结果 · 通话记录" : "来电经过", callMissing
      ? (evidence.call_norecord?.desc || "通话记录里没有刚才那通老板来电。")
      : hasCall ? (events.boss_call_declined ? "你按掉了来电，随后读到一条催你去公司的短信。" : "你接到一通显示为老板的电话，对方催你去公司办理离职。") : "尚未记下新的来电。", hasCall && !callMissing ? "这只是刚才的经历，手机记录还没有核对。" : "");
    const known = Object.entries(evidence).filter(([id, entry]) => flags.has(id) && entry && id !== "call_norecord");
    for (const [id, entry] of known) {
      markup += phoneCard(entry.name || id, entry.desc || "已记录。", entry.conf ? `记录性质：${entry.conf}` : "");
    }
    if (!known.length) markup += phoneCard("现场笔记", "尚未记录现场证据。", "调查后再下结论。");
  } else {
    const deaths = Array.isArray(G.deaths) ? G.deaths : [];
    markup = flags.has("man_death") && evidence.man_death
      ? phoneCard("现场死亡记录 · 短发男", evidence.man_death.desc || "你从后窗看见了他的遭遇。", evidence.man_death.conf || "") : "";
    markup += deaths.length ? deaths.map((d, i) => phoneCard(
      `玩家失败尝试 · 第 ${i + 1} 次`, d.cause || "这次尝试中断。",
      `最后行为：${d.lastAct || "未记下"}；最后气味：${d.lastSmell || "未记下"}${d.hint ? `。下一次：${d.hint}` : ""}`,
    )).join("") : phoneCard("玩家失败尝试", "暂无失败记录。", "供重新尝试时复盘，不表示角色在故事中复活，也不据此推定同行者的生死。");
  }
  GuiweiSafeDom.setMarkup(scr, markup);
}
