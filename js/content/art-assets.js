/* ============================================================
   正式位图美术挂接表
   - 以场景 ID 挂图，避免同一程序化 art key 在不同桥段误用同一张图。
   - 未覆盖的场景继续使用 scenes.js 的 SVG 灰盒兜底。
   - 角色母版保存在 assets/images/used/scenes。
   ============================================================ */
"use strict";

const SPEAKER_ART_BY_NAME = Object.freeze({
  "旁白": "assets/images/used/components/141.webp?v=1",
  "叶源": "assets/images/used/components/131.png",
  "老板": "assets/images/used/components/130.png",
  "短发女": "assets/images/used/components/104.webp",
  "黄发青年": "assets/images/used/components/106.webp",
  "微胖女人": "assets/images/used/components/102.webp",
  "短发男": "assets/images/used/components/103.webp",
  "语音条": "assets/images/used/components/105.webp",
});
const DIALOG_FRAME_WITH_SPEAKER = "assets/images/used/components/123.png?v=1";

const SCENE_IMAGE_BY_ID = {
  S01: "assets/images/used/scenes/001.webp?v=1",
  S02: "assets/images/used/scenes/002.webp?v=1",
  S03: "assets/images/used/scenes/003.webp?v=1",
  S04: "assets/images/used/scenes/004.webp",
  S05: "assets/images/used/scenes/007.webp?v=6",
  S08: "assets/images/used/scenes/015.webp?v=1",
  S09: "assets/images/used/scenes/018.webp?v=4",
  S10: "assets/images/used/scenes/019.webp?v=2",
  S11: "assets/images/used/scenes/022.webp",
};

const SCENE_FLAG_IMAGE_BY_ID = Object.freeze({});

// S04 正常视觉保留叶源认知中的黄色车；开启嗅觉时显露同机位纸车，关闭后自动恢复。
const SCENE_REVEAL_IMAGE_BY_ID = {
  S04: "assets/images/used/scenes/005.webp",
};

const RAPID_CG_IMAGE_SOURCES = Object.freeze([
  // [0] 现身时戴白口罩的裂口女（电梯门内本体与侧板倒影共用）；[1] 揭面后特写。
  // 文件名沿用历史资源编号，实际为 gpt-image-2.5 写实裂口女两态。
  "assets/images/used/scenes/016.webp?v=2",
  "assets/images/used/scenes/017.webp?v=3",
]);

// 剧情调查揭露：只在玩家真正查看对应热点后覆盖场景底图。
const SCENE_INTERACTION_REVEAL_BY_ID = {
  S09: [{
    hotspot: "rearwin",
    src: "assets/images/used/scenes/025.webp?v=2",
    kind: "rear-window",
    alt: "后窗上半部被遮住，下沿只看到柱边短发男撑地的手与鞋，没有追看反光中的脸",
  }],
  S10: [
    {
      hotspot: "rec10",
      src: "assets/images/used/scenes/020.webp",
      alt: "叶源查看手机，通话记录里没有老板刚才的来电",
    },
    {
      hotspot: "handle10",
      src: "assets/images/used/scenes/021.webp",
      alt: "叶源拉动车门把手，纸皮和竹篾却把车门彻底封死",
    },
  ],
  S11: [
    {
      hotspot: "window11",
      src: "assets/images/used/scenes/024.webp?v=1",
      alt: "雾外的窦苞商场正立面：招牌四个字泛白，入口落闸，员工门旁亮着绿灯",
    },
  ],
};

const SCENE_IMAGE_ALT = {
  S01: "凌晨仍亮着冷白灯的殡仪馆长廊",
  S02: "深夜屏幕亮起老板来电的殡仪馆长廊",
  S03: "冷白灯下叶源与镜中倒影对峙的狭窄电梯",
  S05: "地下车库里叶源抱着父母遗像，发现短发男突然出现在黄色轿车旁",
  S08: "地下车库里电梯门敞开着，门内漆黑，叶源护着遗像站在车旁",
  S09: "纸扎车厢里坐着四名乘客，画面左前方是副驾驶位，右前方驾驶位的方向盘后没有司机",
  S10: "行驶中的车厢破裂露出纸皮与竹篾，四名乘客终于看清纸车真相",
  S11: "叶源在雾中纸车内查看无来源的诡异语音条",
  S04: "昏暗地下车库中的黄色轿车（叶源认知中的正常车辆）",
};

function sceneImageFor(sceneId) {
  return SCENE_IMAGE_BY_ID[sceneId] || "";
}

function sceneFlagImageFor(sceneId, flags = []) {
  const entries = SCENE_FLAG_IMAGE_BY_ID[sceneId] || [];
  return entries.find(entry => Array.isArray(flags) && flags.includes(entry.flag)) || null;
}

function sceneRevealImageFor(sceneId) {
  return SCENE_REVEAL_IMAGE_BY_ID[sceneId] || "";
}

function sceneInteractionRevealFor(sceneId) {
  return SCENE_INTERACTION_REVEAL_BY_ID[sceneId] || null;
}

let chapterSceneArtPrefetched = false;

/** 预取前段场景底图：不进 SW 预缓存，只在开始游戏时后台拉图。 */
function prefetchChapterSceneArt() {
  if (chapterSceneArtPrefetched) return;
  chapterSceneArtPrefetched = true;
  if (window.GuiweiPreloader?.startBackgroundLoading) {
    void window.GuiweiPreloader.startBackgroundLoading();
    return;
  }
  const entries = Object.entries(SCENE_IMAGE_BY_ID);
  // 先预取前半章，降低首包争抢；后半章延迟再拉
  const primary = entries.slice(0, Math.ceil(entries.length / 2));
  const secondary = entries.slice(Math.ceil(entries.length / 2));
  const warm = list => {
    list.forEach(([, src]) => {
      try {
        const img = new Image();
        img.decoding = "async";
        img.src = src;
      } catch (_) {}
    });
  };
  warm(primary);
  if (secondary.length) {
    window.setTimeout(() => warm(secondary), 2800);
  }
  window.setTimeout(() => {
    warm(RAPID_CG_IMAGE_SOURCES.map(src => ["", src]));
  }, 3600);
  if (SCENE_REVEAL_IMAGE_BY_ID.S04) {
    try {
      const img = new Image();
      img.decoding = "async";
      img.src = SCENE_REVEAL_IMAGE_BY_ID.S04;
    } catch (_) {}
  }
}
