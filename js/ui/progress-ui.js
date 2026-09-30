/* ============================================================
   内部剧情标记、嗅觉笔记
   依赖：G, $, Aud, saveGame, envToast
   ============================================================ */
"use strict";

/* ------------------ 札记内容 ------------------ */
function addSmellNote(sceneId, smell, deep, options = {}) {
  const key = sceneId + "_" + smell.label;
  if (G.smellNotes.find(n => n.key === key && n.deep === deep)) return;
  G.smellNotes.push({
    key, scene: sceneId, label: smell.label, text: deep ? (smell.deepText || smell.text) : smell.text,
    deep: !!deep, at: Date.now(),
  });
  if (options.save !== false) saveGame();
}

/* 剧情分支只保留不可见的内部标记，不生成额外界面或提示。 */
function markStoryFlag(id, options = {}) {
  if (!id || G.flags.includes(id)) return;
  G.flags.push(id);
  if (typeof refreshSceneFlagArt === "function") refreshSceneFlagArt(id);
  if (options.save !== false) saveGame();
}
