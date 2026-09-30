/* ============================================================
   热点布局单一数据源
   - 场景故事数据里的 rect 为初稿；此处为评审校准后的权威坐标。
   - renderHotspots 只通过 resolveHotspotRect 取矩形，不再维护双层 overrides。
   - S03 电梯键额外由 CSS 做靠右轨道贴合（right/clamp）；纵向 top 以本表为准。
   ============================================================ */
"use strict";

const HOTSPOT_LAYOUT = Object.freeze({
  S01: Object.freeze({
    myportraits: [53, 48, 18, 24],
    censer: [0, 55, 10, 25],
    phone: [72, 52, 12, 22],
    ash: [40, 72, 23, 18],
  }),
  S02: Object.freeze({
    portrait2: [66, 54, 18, 34],
    chestflower: [84, 45, 8, 15],
    corridor2: [34, 20, 23, 40],
  }),
  S03: Object.freeze({
    // top 与 overrides.css 电梯轨一致；left/width 会被轨道样式覆写为靠右贴合
    b1: [70, 44.5, 10, 9.5],
    openbtn: [70, 55, 10, 14],
    floorNum: [44, 34, 12, 10],
    mirror: [1, 8, 43, 26],
  }),
  S04: Object.freeze({
    papercar: [42, 43, 52, 31],
    water: [17, 77, 24, 18],
    vent: [73, 15, 19, 27],
  }),
  S05: Object.freeze({
    // 调查时实际停留在 010 对峙画面：叶源在左、短发男在右。
    man: [62, 24, 34, 48],
    reardoor: [48, 44, 20, 20],
  }),
  S08: Object.freeze({
    // 揭露前底图：电梯门、门边反光、右侧伤者和车门分区互不重叠。
    elevdoor: [3, 17, 22, 12],
    hand: [5, 29, 20, 11],
    man8: [62, 46, 36, 49],
    cardoor8: [55, 33, 24, 18],
  }),
  S09: Object.freeze({
    // 2026-09-27 重绘底图后校准：前排向后看视角，顶部横带为袖罩后窗+缝隙，
    // 左为黄发青年，右下为空驾驶位方向盘，中部为短发女，底部为后排座椅。
    rearwin: [15, 17, 75, 16],
    passenger9: [3, 36, 30, 24],
    driver9: [70, 55, 28, 32],
    woman9: [31, 40, 25, 18],
    seat9: [18, 58, 58, 14],
  }),
  S10: Object.freeze({
    rec10: [9, 51, 24, 23],
    handle10: [86, 49, 13, 25],
  }),
  S11: Object.freeze({
    voice: [21, 44, 30, 23],
    window11: [0, 18, 42, 24],
  }),
});


const HOTSPOT_LAYOUT_PORTRAIT = Object.freeze({
  S01: Object.freeze({
    myportraits: [48, 52, 30, 18],
    censer: [0, 62, 27, 22],
    phone: [84, 54, 14, 17],
    ash: [35, 76, 30, 18],
  }),
  S02: Object.freeze({
    portrait2: [49, 54, 39, 25],
    chestflower: [72, 43, 15, 10],
    corridor2: [18, 24, 31, 38],
  }),
});

function portraitHotspotLayout() {
  try {
    const stage = document.querySelector("#stage");
    if (stage) {
      const rect = stage.getBoundingClientRect();
      if (rect.width && rect.height) return rect.height >= rect.width;
    }
    return window.matchMedia("(orientation: portrait)").matches;
  } catch (_) {
    return false;
  }
}

function compactLandscapeHotspot() {
  try {
    return window.matchMedia("(orientation: landscape) and (max-height: 620px)").matches;
  } catch (_) {
    return false;
  }
}

function resolveHotspotRect(sceneId, hotspot) {
  const id = hotspot && hotspot.id;
  const portraitLayout = portraitHotspotLayout() && sceneId && HOTSPOT_LAYOUT_PORTRAIT[sceneId];
  const layout = portraitLayout || (sceneId && HOTSPOT_LAYOUT[sceneId]);
  let rect = (layout && id && layout[id]) || (hotspot && hotspot.rect) || [0, 0, 10, 10];
  // S03 矮屏横屏：纵向间距收紧（原 overrides.css media query）
  if (sceneId === "S03" && compactLandscapeHotspot()) {
    const compactTop = { floorNum: 27, b1: 42, openbtn: 57 };
    if (id && compactTop[id] != null) rect = [rect[0], compactTop[id], rect[2], rect[3]];
  }
  return rect;
}
