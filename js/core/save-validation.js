/* ============================================================
   《诡味》v6 存档校验、旧版本迁移与最近有效备份
   ============================================================ */
"use strict";

(function exposeSaveValidation(root, factory) {
  const api = factory();
  Object.assign(root, api);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function createSaveValidation() {
  const SAVE_SCHEMA_VERSION = 6;
  const A0_SCENE_COMPAT_ALIASES = Object.freeze({
    S00: "S01",
    "A0-S00": "S01",
    S06: "S08",
    "A0-S06": "S08",
    S07: "S09",
    "A0-S07": "S09",
    SCENE_0: "S01",
    SCENE_1: "S02",
    SCENE_2: "S03",
    SCENE_3: "S04",
    SCENE_5: "S05",
    SCENE_6: "S08",
    SCENE_7: "S09",
    SCENE_8: "S10",
    SCENE_9: "S11",
    S12: "S11",
    "A0-S12": "S11",
    SCENE_10: "S11",
    // The mall continuation was removed; reopen old mall saves at the final
    // chapter page so they can reach the restored cutoff ending.
    C101: "S11",
    C102: "S11",
    C103: "S11",
    C104: "S11",
    C105: "S11",
    C106: "S11",
    C107: "S11",
  });

  function normalizeA0SceneId(value) {
    if (typeof value !== "string" || !value.trim()) return null;
    const key = value.trim().toUpperCase();
    if (A0_SCENE_COMPAT_ALIASES[key]) return A0_SCENE_COMPAT_ALIASES[key];
    const prefixed = key.match(/^A0-(S\d{2})$/);
    if (prefixed) return A0_SCENE_COMPAT_ALIASES[prefixed[1]] || prefixed[1];
    if (/^(?:S\d{2}|P\d{2}|C1\d{2})$/.test(key)) return key;
    return null;
  }

  function resolveSceneIndex(raw, story, chapter) {
    const numeric = Number(raw.sceneIdx);
    if (Number.isInteger(numeric) && numeric >= 0 && numeric < story.length) {
      return { sceneIdx: numeric, aliasMigrated: false, aliasFrom: null };
    }
    if (chapter === "a0") {
      for (const candidate of [raw.sceneId, raw.currentScene, raw.sceneKey]) {
        const canonical = normalizeA0SceneId(candidate);
        const index = canonical ? story.findIndex(scene => scene && scene.id === canonical) : -1;
        if (index >= 0) return { sceneIdx: index, aliasMigrated: true, aliasFrom: candidate };
      }
    }
    return { sceneIdx: numeric, aliasMigrated: false, aliasFrom: null };
  }
  const ARRAY_LIMITS = Object.freeze({
    flags: 512,
    deaths: 128,
    echoes: 256,
    smellNotes: 512,
    photos: 256,
    phoneNotes: 512,
  });
  const OBJECT_FIELDS = [
    "eventOnce",
    "sensorState",
    "visited",
    "smelled",
    "deepSmelled",
    "scatterSmelled",
    "sceneTimings",
  ];

  function isPlainObject(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
  }

  function finiteNumber(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function safePrimitive(value) {
    if (value === null || typeof value === "boolean" || typeof value === "string") return value;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    return undefined;
  }

  function sanitizeStateObject(value, depth = 0) {
    if (!isPlainObject(value) || depth > 3) return {};
    const out = {};
    for (const [key, raw] of Object.entries(value).slice(0, 512)) {
      if (!/^[a-zA-Z0-9_-]{1,80}$/.test(key)) continue;
      const primitive = safePrimitive(raw);
      if (primitive !== undefined) {
        out[key] = primitive;
      } else if (Array.isArray(raw)) {
        out[key] = raw.slice(0, 64).map(safePrimitive).filter(item => item !== undefined);
      } else if (isPlainObject(raw)) {
        out[key] = sanitizeStateObject(raw, depth + 1);
      }
    }
    return out;
  }

  function collectCheckpointIds(story) {
    const ids = new Set();
    const seen = new Set();
    function walk(value) {
      if (!value || typeof value !== "object" || seen.has(value)) return;
      seen.add(value);
      if (typeof value.id === "string" && value.type === "checkpoint") ids.add(value.id);
      if (Array.isArray(value)) value.forEach(walk);
      else Object.values(value).forEach(walk);
    }
    for (const scene of story || []) {
      if (scene && typeof scene.id === "string") ids.add(scene.id);
      walk(scene && scene.beats);
      walk(scene && scene.branches);
    }
    return ids;
  }

  function fail(code, message, details) {
    return { ok: false, code, message, details: details || null };
  }

  function validateAndMigrateSave(raw, options = {}) {
    if (!isPlainObject(raw)) return fail("save_not_object", "存档格式损坏，已停止读取。" );
    const version = Math.trunc(finiteNumber(raw.version, 1));
    if (version < 1 || version > SAVE_SCHEMA_VERSION) {
      return fail("save_version_unsupported", "存档版本无法识别，已停止读取。", { version });
    }
    const chapter = raw.chapter;
    const expectedChapter = options.chapter || chapter;
    if (chapter !== "a0" || chapter !== expectedChapter) {
      return fail("save_chapter_invalid", "存档章节与槽位不匹配，已停止读取。", { chapter, expectedChapter });
    }
    const story = options.storyA0;
    if (!Array.isArray(story) || story.length === 0) return fail("save_story_missing", "无法核对存档场景。" );
    const sceneResolution = resolveSceneIndex(raw, story, chapter);
    const sceneIdx = sceneResolution.sceneIdx;
    if (!Number.isInteger(sceneIdx) || sceneIdx < 0 || sceneIdx >= story.length) {
      return fail("save_scene_out_of_range", "存档场景越界，已阻止跳转。", { sceneIdx, max: story.length - 1 });
    }

    const checkpointIds = collectCheckpointIds(story);
    const rawCheckpoint = raw.checkpoint == null ? null : String(raw.checkpoint);
    const checkpointAlias = chapter === "a0" ? normalizeA0SceneId(rawCheckpoint) : null;
    const checkpoint = checkpointAlias && checkpointIds.has(checkpointAlias)
      ? checkpointAlias
      : rawCheckpoint;
    if (checkpoint && !checkpointIds.has(checkpoint)) {
      return fail("save_checkpoint_invalid", "存档检查点无效，已阻止跳转。", { checkpoint });
    }

    const checkpointAliasMigrated = checkpoint !== rawCheckpoint;

    const allowedFlags = options.allowedFlagIds ? new Set(options.allowedFlagIds) : null;
    const legacyFlags = raw.flags ?? raw.clues ?? [];
    if (!Array.isArray(legacyFlags)) return fail("save_flags_invalid", "存档剧情标记列表损坏。" );
    const flags = [...new Set(legacyFlags.filter(id => typeof id === "string" && (!allowedFlags || allowedFlags.has(id))))]
      .slice(0, ARRAY_LIMITS.flags);

    const save = { ...raw };
    save.version = SAVE_SCHEMA_VERSION;
    save.migratedFromVersion = version < SAVE_SCHEMA_VERSION ? version : (raw.migratedFromVersion || null);
    save.sceneAliasMigratedFrom = sceneResolution.aliasMigrated ? String(sceneResolution.aliasFrom) : null;
    save.chapter = chapter;
    save.sceneIdx = sceneIdx;
    save.sceneId = story[sceneIdx].id;
    const sceneBeats = Array.isArray(story[sceneIdx].beats) ? story[sceneIdx].beats : [];
    // Expanded scenes cannot reuse an old numeric beat index: it may now point
    // past a required interaction. Keep the slot, but replay its current scene.
    const contentRevision = Number(story[sceneIdx].contentRevision) || 1;
    const contentChanged = (Number(raw.sceneContentRevision) || 1) !== contentRevision;
    save.sceneContentRevision = contentRevision;
    const rawResumeSceneId = chapter === "a0"
      ? normalizeA0SceneId(raw.resumeSceneId)
      : raw.resumeSceneId;
    const rawResumeBeatIdx = Number(raw.resumeBeatIdx);
    const hasMatchingResumeScene = rawResumeSceneId === story[sceneIdx].id;
    const removedMallResume = chapter === "a0"
      && /^C10[1-7]$/u.test(String(raw.resumeSceneId || ""));
    save.resumeSceneId = story[sceneIdx].id;
    save.resumeBeatIdx = !removedMallResume && !contentChanged && hasMatchingResumeScene
      && Number.isInteger(rawResumeBeatIdx)
      && rawResumeBeatIdx >= 0
      && rawResumeBeatIdx <= sceneBeats.length
        ? rawResumeBeatIdx
        : 0;
    save.resumeBeatType = save.resumeBeatIdx < sceneBeats.length
      ? (typeof sceneBeats[save.resumeBeatIdx]?.type === "string"
          ? sceneBeats[save.resumeBeatIdx].type
          : null)
      : null;
    save.slot = Math.max(1, Math.min(3, Math.trunc(finiteNumber(raw.slot, options.slot || 1))));
    save.savedAt = Math.max(0, finiteNumber(raw.savedAt, Date.now()));
    save.checkpoint = checkpoint;
    save.checkpointAliasMigrated = checkpointAliasMigrated;
    save.flags = flags;
    [
      "clues", "connections", "clueState", "boardWallLayout", "boardNotes",
      "truthCompletion", "boardPick", "boardGateWait", "boardGateResolve",
      "boardGateHighlight", "boardGateShowAll",
    ].forEach(key => delete save[key]);
    for (const key of Object.keys(save)) {
      if (key.toLowerCase().startsWith("san" + "ity")) delete save[key];
    }
    save.playSeconds = Math.max(0, finiteNumber(raw.playSeconds, 0));
    save.controlledActor = typeof raw.controlledActor === "string" ? raw.controlledActor.slice(0, 40) : null;

    for (const [field, limit] of Object.entries(ARRAY_LIMITS)) {
      if (field === "flags") continue;
      save[field] = Array.isArray(raw[field]) ? raw[field].slice(0, limit) : [];
    }
    for (const field of OBJECT_FIELDS) save[field] = sanitizeStateObject(raw[field]);
    if (contentChanged || removedMallResume) {
      const replayScenes = story.slice(sceneIdx);
      const replayIds = new Set(replayScenes.map(scene => scene.id));
      const replayFlags = new Set();
      function collectFlags(value) {
        if (!value || typeof value !== "object") return;
        if (value.type === "flag" && typeof value.id === "string") replayFlags.add(value.id);
        if (typeof value.flag === "string") replayFlags.add(value.flag);
        if (Array.isArray(value)) value.forEach(collectFlags);
        else Object.values(value).forEach(collectFlags);
      }
      replayScenes.forEach(collectFlags);
      save.flags = save.flags.filter(id => !replayFlags.has(id));
      for (const field of ["visited", "smelled", "deepSmelled", "scatterSmelled"]) {
        for (const id of replayIds) delete save[field][id];
        for (const id of Object.keys(save[field])) {
          if (/^C10[1-7]$/u.test(id)) delete save[field][id];
        }
      }
      save.smellNotes = save.smellNotes.filter(note => !replayIds.has(note?.scene)
        && !/^C10[1-7]$/u.test(String(note?.scene || "")));
      save.checkpoint = story[sceneIdx].id;
    }
    const migrated = version < SAVE_SCHEMA_VERSION || raw.clues != null
      || sceneResolution.aliasMigrated || checkpointAliasMigrated || contentChanged || removedMallResume;
    return {
      ok: true,
      save,
      migrated,
      fromVersion: version,
      sceneAliasMigrated: sceneResolution.aliasMigrated || checkpointAliasMigrated,
      contentMigrated: contentChanged,
    };
  }

  function parseStoredSave(text) {
    if (typeof text !== "string" || !text.trim()) return fail("save_missing", "没有存档记录。" );
    try {
      return { ok: true, value: JSON.parse(text) };
    } catch (error) {
      return fail("save_json_invalid", "存档内容损坏，正在尝试恢复备份。", { error: String(error && error.message || error) });
    }
  }

  function saveBackupKey(key) {
    return `${key}:backup`;
  }

  function readValidatedSave(storage, key, options = {}) {
    let primaryText;
    try {
      primaryText = storage.getItem(key);
    } catch (error) {
      return fail("storage_read_failed", "浏览器拒绝读取存档。", { error: String(error && error.message || error) });
    }
    const primaryParsed = parseStoredSave(primaryText);
    if (primaryParsed.ok) {
      const primary = validateAndMigrateSave(primaryParsed.value, options);
      if (primary.ok) return { ...primary, source: "primary" };
    }
    let backupText;
    try {
      backupText = storage.getItem(saveBackupKey(key));
    } catch (error) {
      return fail("storage_backup_read_failed", "主存档损坏，且浏览器拒绝读取备份。" );
    }
    const backupParsed = parseStoredSave(backupText);
    if (backupParsed.ok) {
      const backup = validateAndMigrateSave(backupParsed.value, options);
      if (backup.ok) {
        try { storage.setItem(key, JSON.stringify(backup.save)); } catch (_) {}
        return { ...backup, source: "backup", recovered: true };
      }
    }
    if (primaryText == null && backupText == null) return fail("save_missing", "没有存档记录。" );
    return fail("save_unrecoverable", "主存档与备份均不可用，请新建存档。", {
      primary: primaryParsed.code || "save_schema_invalid",
      backup: backupParsed.code || "save_schema_invalid",
    });
  }

  function writeValidatedSave(storage, key, raw, options = {}) {
    const checked = validateAndMigrateSave(raw, options);
    if (!checked.ok) return checked;
    const serialized = JSON.stringify(checked.save);
    try {
      const currentText = storage.getItem(key);
      if (currentText) {
        const parsed = parseStoredSave(currentText);
        const current = parsed.ok ? validateAndMigrateSave(parsed.value, options) : parsed;
        if (current.ok) storage.setItem(saveBackupKey(key), JSON.stringify(current.save));
      }
      storage.setItem(key, serialized);
      return { ok: true, save: checked.save };
    } catch (error) {
      return fail("storage_write_failed", "自动保存失败：浏览器存储空间不可用。请先不要关闭页面。", {
        error: String(error && error.message || error),
      });
    }
  }

  return {
    A0_SCENE_COMPAT_ALIASES,
    SAVE_SCHEMA_VERSION,
    collectCheckpointIds,
    normalizeA0SceneId,
    readValidatedSave,
    saveBackupKey,
    validateAndMigrateSave,
    writeValidatedSave,
  };
});
