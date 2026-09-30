/* ============================================================
   《诡味》A0 —— 场景 SVG 库
   全部程序化 SVG，恐怖基调：冷白灯、灰绿尸气、暗红高危。
   viewBox 统一 1600x900，热区坐标按此换算为百分比。
   ============================================================ */
"use strict";

const SVG_DEFS = `
<defs>
  <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="3"/></filter>
  <filter id="paperWrinkle"><feTurbulence type="fractalNoise" baseFrequency="0.04 0.09" numOctaves="3" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="10"/></filter>
  <filter id="softBlur"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="heavyBlur"><feGaussianBlur stdDeviation="14"/></filter>
  <filter id="grainy"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" result="n"/>
    <feComposite operator="in" in="n" in2="SourceGraphic" result="g"/>
    <feBlend in="SourceGraphic" in2="g" mode="multiply"/></filter>
  <radialGradient id="coldLamp" cx="50%" cy="30%" r="70%">
    <stop offset="0%" stop-color="#cfd8cf" stop-opacity="0.9"/>
    <stop offset="35%" stop-color="#9fb0a4" stop-opacity="0.35"/>
    <stop offset="100%" stop-color="#0a0a0e" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="ghostGlow" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#8fae95" stop-opacity="0.55"/>
    <stop offset="60%" stop-color="#5f7a63" stop-opacity="0.22"/>
    <stop offset="100%" stop-color="#5f7a63" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="bloodGlow" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#b03a3a" stop-opacity="0.5"/>
    <stop offset="100%" stop-color="#7a2020" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#15161a"/><stop offset="100%" stop-color="#08080b"/>
  </linearGradient>
  <linearGradient id="wallGrad" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#0d0e12"/><stop offset="60%" stop-color="#12141a"/><stop offset="100%" stop-color="#0a0b0f"/>
  </linearGradient>
  <linearGradient id="paperRed" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#8c3030"/><stop offset="45%" stop-color="#6e2222"/>
    <stop offset="70%" stop-color="#7d2a2a"/><stop offset="100%" stop-color="#521a1a"/>
  </linearGradient>
  <linearGradient id="carWindow" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#0c0f14"/><stop offset="100%" stop-color="#05060a"/>
  </linearGradient>
</defs>`;

/* 一盏冷白吊灯 */
function lampAt(x, y, w = 260, dim = 1) {
  return `
  <g>
    <rect x="${x - 3}" y="${y - 60}" width="6" height="52" fill="#1a1b20"/>
    <path d="M ${x - 34} ${y} L ${x + 34} ${y} L ${x + 22} ${y - 16} L ${x - 22} ${y - 16} Z" fill="#20222a"/>
    <ellipse cx="${x}" cy="${y + 6}" rx="26" ry="7" fill="#d8e2d6" opacity="${0.75 * dim}"/>
    <ellipse cx="${x}" cy="${y + 150}" rx="${w}" ry="230" fill="url(#coldLamp)" opacity="${0.5 * dim}"/>
  </g>`;
}

/* 人形剪影：站姿，可调整姿态 */
function figureSil(x, y, h, color, opacity, pose = "stand") {
  const s = h / 300;
  let body = "";
  if (pose === "stand") {
    body = `<ellipse cx="0" cy="-262" rx="30" ry="38"/>
      <path d="M -38 -224 C -46 -160 -44 -90 -40 0 L 40 0 C 44 -90 46 -160 38 -224 C 20 -238 -20 -238 -38 -224 Z"/>`;
  } else if (pose === "sit") {
    body = `<ellipse cx="0" cy="-198" rx="28" ry="35"/>
      <path d="M -36 -162 C -42 -120 -40 -70 -44 -20 L -60 0 L 60 0 L 44 -20 C 40 -70 42 -120 36 -162 C 18 -176 -18 -176 -36 -162 Z"/>`;
  } else if (pose === "lunge") {
    body = `<ellipse cx="18" cy="-250" rx="29" ry="36"/>
      <path d="M -20 -214 C -40 -150 -60 -70 -76 0 L -30 0 C -16 -60 0 -110 12 -150 L 60 -80 L 92 -96 L 40 -190 C 30 -212 0 -222 -20 -214 Z"/>`;
  } else if (pose === "cower") {
    body = `<ellipse cx="-8" cy="-186" rx="27" ry="33"/>
      <path d="M -34 -152 C -52 -110 -56 -60 -50 0 L 44 0 C 50 -66 44 -120 22 -152 C 6 -166 -18 -166 -34 -152 Z"/>`;
  }
  return `<g transform="translate(${x},${y}) scale(${s})" fill="${color}" opacity="${opacity}">${body}</g>`;
}

/* 车窗上的手印 */
function palmPrint(x, y, scale = 1, opacity = 0.5) {
  return `
  <g transform="translate(${x},${y}) scale(${scale})" opacity="${opacity}" filter="url(#softBlur)">
    <ellipse cx="0" cy="0" rx="16" ry="20" fill="#9aa898"/>
    <ellipse cx="-11" cy="-24" rx="4" ry="10" fill="#9aa898"/>
    <ellipse cx="-3" cy="-28" rx="4" ry="12" fill="#9aa898"/>
    <ellipse cx="5" cy="-27" rx="4" ry="11" fill="#9aa898"/>
    <ellipse cx="13" cy="-22" rx="3.5" ry="9" fill="#9aa898"/>
  </g>`;
}

/* ============ S01/S02 殡仪馆长廊 ============ */
function sceneFuneral() {
  return `<svg class="scene-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
  ${SVG_DEFS}
  <rect width="1600" height="900" fill="#08090c"/>
  <rect width="1600" height="620" fill="url(#wallGrad)"/>
  <rect y="620" width="1600" height="280" fill="url(#floorGrad)"/>
  <!-- 透视走廊 -->
  <path d="M 0 620 L 620 470 L 980 470 L 1600 620" fill="none" stroke="#1c1e24" stroke-width="2"/>
  <path d="M 620 470 L 620 120 M 980 470 L 980 120" stroke="#181a20" stroke-width="2"/>
  <path d="M 0 900 L 620 470 M 1600 900 L 980 470" stroke="#14161b" stroke-width="2"/>
  <!-- 地面反光条 -->
  <path d="M 540 900 L 660 470 L 700 470 L 640 900 Z" fill="#171920" opacity="0.5"/>
  <path d="M 1030 900 L 940 470 L 965 470 L 1100 900 Z" fill="#15171d" opacity="0.4"/>
  <!-- 尽头白布门帘 -->
  <g>
    <rect x="640" y="150" width="320" height="330" fill="#0b0c10"/>
    <path d="M 660 160 C 668 300 655 400 662 475 L 700 475 C 706 380 700 260 706 160 Z" fill="#b9bdb4" opacity="0.16" filter="url(#paperWrinkle)"/>
    <path d="M 712 160 C 718 320 708 420 715 475 L 762 475 C 766 360 758 250 764 160 Z" fill="#c4c8bf" opacity="0.20" filter="url(#paperWrinkle)"/>
    <path d="M 772 160 C 780 300 768 410 776 475 L 826 475 C 830 380 822 240 828 160 Z" fill="#b9bdb4" opacity="0.17" filter="url(#paperWrinkle)"/>
    <path d="M 836 160 C 842 320 832 430 840 475 L 888 475 C 892 350 884 250 890 160 Z" fill="#c4c8bf" opacity="0.21" filter="url(#paperWrinkle)"/>
    <path d="M 898 160 C 904 290 894 400 902 475 L 942 475 C 946 370 938 260 944 160 Z" fill="#b9bdb4" opacity="0.15" filter="url(#paperWrinkle)"/>
    <animateTransform attributeName="transform" type="translate" values="0 0; 3 0; 0 0; -2 0; 0 0" dur="9s" repeatCount="indefinite"/>
  </g>
  <!-- 吊灯序列 -->
  ${lampAt(320, 190, 300, 1)}
  ${lampAt(800, 230, 240, 0.85)}
  ${lampAt(1280, 190, 300, 0.9)}
  <!-- 遗像（双联） -->
  <g id="p-portrait">
    <rect x="1150" y="255" width="150" height="195" rx="4" fill="#050506" stroke="#2a2c33" stroke-width="7"/>
    <rect x="1163" y="268" width="124" height="150" fill="#101318"/>
    <ellipse cx="1225" cy="322" rx="30" ry="36" fill="#20242c"/>
    <path d="M 1188 418 C 1196 380 1254 380 1262 418 Z" fill="#1b1f26"/>
    <ellipse cx="1214" cy="318" rx="4.5" ry="3.5" fill="#0a0c10"/>
    <ellipse cx="1236" cy="318" rx="4.5" ry="3.5" fill="#0a0c10"/>
    <rect x="1320" y="255" width="150" height="195" rx="4" fill="#050506" stroke="#2a2c33" stroke-width="7"/>
    <rect x="1333" y="268" width="124" height="150" fill="#101318"/>
    <ellipse cx="1395" cy="324" rx="28" ry="34" fill="#22262e"/>
    <path d="M 1360 418 C 1368 382 1422 382 1430 418 Z" fill="#1d2128"/>
    <ellipse cx="1385" cy="320" rx="4" ry="3.2" fill="#0a0c10"/>
    <ellipse cx="1405" cy="320" rx="4" ry="3.2" fill="#0a0c10"/>
    <!-- 玻璃反光 -->
    <path d="M 1160 262 L 1230 262 L 1178 444 L 1157 444 Z" fill="#cfd8cf" opacity="0.05"/>
    <path d="M 1330 262 L 1400 262 L 1348 444 L 1327 444 Z" fill="#cfd8cf" opacity="0.05"/>
  </g>
  <!-- 供桌 白花 香炉 -->
  <g>
    <rect x="1140" y="560" width="350" height="18" fill="#191b21"/>
    <rect x="1160" y="578" width="14" height="120" fill="#131519"/>
    <rect x="1450" y="578" width="14" height="120" fill="#131519"/>
    <!-- 香炉 -->
    <path d="M 1275 522 C 1268 548 1272 558 1300 560 C 1328 558 1332 548 1325 522 C 1310 514 1290 514 1275 522 Z" fill="#23262d" stroke="#31343d" stroke-width="2"/>
    <rect x="1296" y="470" width="3" height="50" fill="#3a3228"/>
    <rect x="1304" y="478" width="3" height="42" fill="#3a3228"/>
    <path d="M 1297 470 C 1294 450 1301 440 1298 424" stroke="#8d948a" stroke-width="2.5" fill="none" opacity="0.35" filter="url(#softBlur)">
      <animate attributeName="opacity" values="0.35;0.15;0.35" dur="5s" repeatCount="indefinite"/>
    </path>
    <!-- 白花 -->
    <g id="p-flower">
      <path d="M 1385 520 C 1380 545 1385 556 1395 560 L 1420 560 C 1428 554 1432 542 1428 520" fill="#1e2126"/>
      ${[0,1,2,3,4,5].map(i => {
        const a = i * 60, cx = 1406 + Math.cos(a * Math.PI/180) * 17, cy = 505 + Math.sin(a * Math.PI/180) * 17;
        return `<ellipse cx="${cx}" cy="${cy}" rx="12" ry="8" fill="#c9cfc6" opacity="0.82" transform="rotate(${a} ${cx} ${cy})"/>`;
      }).join("")}
      <circle cx="1406" cy="505" r="7" fill="#a8ad9f"/>
      <path d="M 1398 540 L 1390 528 M 1416 540 L 1424 526" stroke="#6a6f62" stroke-width="2"/>
    </g>
  </g>
  <!-- 地面纸灰 -->
  <g id="p-ash" opacity="0.85">
    <path d="M 420 800 C 560 780 700 792 830 776 C 940 764 1020 774 1090 760"
          stroke="#8d948a" stroke-width="3" fill="none" stroke-dasharray="6 22" opacity="0.4" filter="url(#rough)"/>
    ${[ [460,812],[540,790],[640,798],[760,782],[880,772],[980,776],[1060,764] ].map(([x,y]) =>
      `<ellipse cx="${x}" cy="${y}" rx="${6 + Math.random()*8}" ry="3" fill="#9aa094" opacity="${0.2 + Math.random()*0.25}" filter="url(#rough)"/>`).join("")}
  </g>
  <!-- 叶源剪影（前景左） -->
  ${figureSil(300, 900, 560, "#020204", 0.96)}
  <ellipse cx="300" cy="898" rx="150" ry="14" fill="#000" opacity="0.5"/>
  </svg>`;
}

/* ============ S03 电梯 ============ */
function sceneElevator() {
  return `<svg class="scene-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
  ${SVG_DEFS}
  <rect width="1600" height="900" fill="#07080b"/>
  <!-- 电梯轿厢内部：三面墙 -->
  <path d="M 0 0 L 260 130 L 260 760 L 0 900 Z" fill="#101218"/>
  <path d="M 1600 0 L 1340 130 L 1340 760 L 1600 900 Z" fill="#0e1015"/>
  <rect x="260" y="130" width="1080" height="630" fill="#13151b"/>
  <rect y="760" width="1600" height="140" fill="url(#floorGrad)"/>
  <path d="M 260 760 L 0 900 L 1600 900 L 1340 760 Z" fill="#0c0d11"/>
  <!-- 后壁金属拉丝 -->
  ${[0,1,2,3,4,5,6,7,8].map(i => `<rect x="${300 + i * 115}" y="150" width="2" height="590" fill="#1c1f27" opacity="0.7"/>`).join("")}
  <!-- 电梯门缝（后壁映出的门是关着的） -->
  <rect x="792" y="150" width="6" height="590" fill="#05060a"/>
  <!-- 顶灯 -->
  <rect x="600" y="130" width="400" height="16" rx="4" fill="#c9d2c7" opacity="0.75">
    <animate attributeName="opacity" values="0.75;0.75;0.2;0.7;0.1;0.75" keyTimes="0;0.9;0.92;0.94;0.96;1" dur="6s" repeatCount="indefinite"/>
  </rect>
  <ellipse cx="800" cy="360" rx="520" ry="330" fill="url(#coldLamp)" opacity="0.35"/>
  <!-- 楼层显示 -->
  <g id="p-floor">
    <rect x="700" y="52" width="200" height="58" rx="5" fill="#050607" stroke="#22252d" stroke-width="2"/>
    <text x="780" y="94" font-size="38" fill="#8fae95" font-family="monospace" text-anchor="middle" opacity="0.9">B1</text>
    <text x="852" y="94" font-size="38" fill="#31363d" font-family="monospace" text-anchor="middle">▮</text>
  </g>
  <!-- 按钮面板 -->
  <g id="p-panel">
    <rect x="1370" y="330" width="130" height="330" rx="8" fill="#0d0f14" stroke="#22252d" stroke-width="2"/>
    ${[0,1,2,3].map(i => `<circle cx="1435" cy="${380 + i * 62}" r="19" fill="#14171d" stroke="#2c2f38" stroke-width="2"/>`).join("")}
    <circle cx="1435" cy="566" r="19" fill="#1a2a20" stroke="#5f7a63" stroke-width="2.5">
      <animate attributeName="fill" values="#1a2a20;#2c4534;#1a2a20" dur="2.6s" repeatCount="indefinite"/>
    </circle>
    <text x="1435" y="573" font-size="16" fill="#a9c3ae" text-anchor="middle" font-family="monospace">B1</text>
    <circle cx="1435" cy="628" r="13" fill="#241414" stroke="#5a2a2a" stroke-width="2"/>
    <text x="1435" y="633" font-size="11" fill="#8a5555" text-anchor="middle" font-family="monospace">SOS</text>
  </g>
  <!-- 镜面（左壁）映出的模糊人影和身后的白布 -->
  <g id="p-mirror">
    <path d="M 40 200 L 220 260 L 220 700 L 40 800 Z" fill="#0a0d12" stroke="#1e222a" stroke-width="3"/>
    <path d="M 55 230 L 120 255 L 90 720 L 55 760 Z" fill="#cfd8cf" opacity="0.035"/>
    ${figureSil(140, 740, 330, "#171b22", 0.8)}
    <path d="M 168 430 C 172 500 166 580 172 660 L 196 655 C 200 570 194 490 198 428 Z" fill="#b9bdb4" opacity="0.07" filter="url(#paperWrinkle)"/>
  </g>
  <!-- 叶源背影 -->
  ${figureSil(800, 910, 600, "#020204", 0.97)}
  <ellipse cx="800" cy="898" rx="170" ry="14" fill="#000" opacity="0.55"/>
  </svg>`;
}

/* ============ S04 地下车库 ============ */
function sceneGarage(paperMode = false) {
  const carBody = paperMode ? "url(#paperRed)" : "#8c2828";
  return `<svg class="scene-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
  ${SVG_DEFS}
  <rect width="1600" height="900" fill="#06070a"/>
  <rect width="1600" height="560" fill="#0b0d12"/>
  <rect y="560" width="1600" height="340" fill="url(#floorGrad)"/>
  <!-- 天花板管线 -->
  <rect x="0" y="60" width="1600" height="10" fill="#14161c"/>
  <rect x="0" y="96" width="1600" height="6" fill="#111318"/>
  ${[180, 560, 1000, 1420].map(x => `<rect x="${x}" y="60" width="8" height="42" fill="#181a21"/>`).join("")}
  <!-- 柱子 -->
  <g id="p-pillar">
    <rect x="330" y="120" width="110" height="520" fill="#15171e"/>
    <rect x="330" y="120" width="20" height="520" fill="#1c1f27"/>
    <rect x="352" y="300" width="70" height="46" fill="#c9b269" opacity="0.75"/>
    <text x="387" y="333" font-size="30" font-family="monospace" fill="#241f10" text-anchor="middle" font-weight="bold">B1-C06</text>
    <path d="M 356 358 C 380 356 400 362 418 358" stroke="#8d948a" stroke-width="4" opacity="0.3" filter="url(#rough)" fill="none"/>
  </g>
  <rect x="1210" y="140" width="100" height="480" fill="#13151b"/>
  <rect x="1210" y="140" width="16" height="480" fill="#191c23"/>
  <!-- 灯 -->
  ${lampAt(240, 130, 260, 0.9)}
  ${lampAt(720, 150, 240, 0.55)}
  <g>${lampAt(1180, 130, 260, 0.8)}
    <animate attributeName="opacity" values="1;1;0.2;1;0.15;1" keyTimes="0;0.86;0.89;0.92;0.95;1" dur="7s" repeatCount="indefinite"/>
  </g>
  <!-- 车位线 -->
  ${[420, 640, 860, 1080].map(x =>
    `<path d="M ${x} 640 L ${x - 60} 830" stroke="#3a3e34" stroke-width="7" opacity="0.5"/>`).join("")}
  <!-- 积水 -->
  <g id="p-water">
    <ellipse cx="620" cy="790" rx="200" ry="34" fill="#0d1016" opacity="0.9"/>
    <ellipse cx="620" cy="790" rx="200" ry="34" fill="#cfd8cf" opacity="0.03"/>
    <ellipse cx="960" cy="742" rx="90" ry="30" fill="#8c2828" opacity="0.18" filter="url(#softBlur)"/>
  </g>
  <!-- 红车（远景，右侧） -->
  <g id="p-redcar" ${paperMode ? 'filter="url(#paperWrinkle)"' : ""}>
    <ellipse cx="1020" cy="686" rx="235" ry="22" fill="#000" opacity="0.55"/>
    <path d="M 810 660 L 815 596 C 818 570 838 556 872 552 L 902 512 C 912 496 934 488 962 488 L 1088 488 C 1116 488 1136 496 1148 512 L 1178 552 C 1214 556 1232 570 1236 596 L 1240 660 C 1240 672 1230 678 1216 678 L 834 678 C 820 678 810 672 810 660 Z"
          fill="${carBody}" stroke="${paperMode ? "#a05050" : "#5a1818"}" stroke-width="3"/>
    <path d="M 916 516 L 1010 516 L 1010 552 L 896 552 Z" fill="url(#carWindow)"/>
    <path d="M 1026 516 L 1122 516 L 1142 552 L 1026 552 Z" fill="url(#carWindow)"/>
    <circle cx="898" cy="676" r="34" fill="#0a0a0d" stroke="#1e2026" stroke-width="6"/>
    <circle cx="1152" cy="676" r="34" fill="#0a0a0d" stroke="#1e2026" stroke-width="6"/>
    ${paperMode ? `
    <path d="M 850 580 L 1200 574 M 870 620 L 1180 616 M 940 490 L 946 676 M 1080 492 L 1074 676"
          stroke="#c98080" stroke-width="1.6" opacity="0.5" stroke-dasharray="14 8"/>
    <rect x="962" y="560" width="120" height="34" rx="4" fill="#d8d2b8" opacity="0.9"/>
    <text x="1022" y="586" font-size="26" font-family="monospace" fill="#54430f" text-anchor="middle" font-weight="bold">TAXI</text>
    ` : `
    <rect x="985" y="640" width="86" height="24" rx="3" fill="#1a1c22" stroke="#31343d" stroke-width="1.5"/>
    <text x="1028" y="658" font-size="15" font-family="monospace" fill="#7d8577" text-anchor="middle" opacity="0.85">赣A·8C24</text>
    `}
    <ellipse cx="1030" cy="600" rx="260" ry="140" fill="#8c2828" opacity="${paperMode ? 0.10 : 0.06}" filter="url(#heavyBlur)"/>
  </g>
  <!-- 纸灰拖痕：电梯到红车 -->
  <g id="p-trail">
    <path d="M 240 856 C 420 830 600 838 760 800 C 880 772 940 740 986 700"
          stroke="#9aa094" stroke-width="4" fill="none" stroke-dasharray="10 26" opacity="0.4" filter="url(#rough)"/>
    ${[ [300,846],[430,832],[560,830],[690,806],[810,780],[905,748] ].map(([x,y]) =>
      `<ellipse cx="${x}" cy="${y}" rx="${5 + Math.random()*7}" ry="2.6" fill="#a8ae9f" opacity="${0.22 + Math.random()*0.2}"/>`).join("")}
  </g>
  <!-- 电梯口（左侧） -->
  <g id="p-elev">
    <rect x="120" y="330" width="190" height="330" fill="#0a0b0f" stroke="#1c1e25" stroke-width="4"/>
    <rect x="212" y="336" width="5" height="318" fill="#04050a"/>
    <rect x="150" y="300" width="130" height="22" rx="3" fill="#101218"/>
    <circle cx="215" cy="311" r="6" fill="#5f7a63" opacity="0.7">
      <animate attributeName="opacity" values="0.7;0.25;0.7" dur="3.4s" repeatCount="indefinite"/>
    </circle>
  </g>
  <!-- 通风口 -->
  <g id="p-vent">
    <rect x="1380" y="210" width="150" height="90" rx="6" fill="#0d0f14" stroke="#22252d" stroke-width="2"/>
    ${[0,1,2,3,4].map(i => `<rect x="1392" y="${222 + i * 15}" width="126" height="6" rx="3" fill="#1a1d24"/>`).join("")}
  </g>
  <!-- 叶源剪影 -->
  ${figureSil(430, 908, 540, "#020204", 0.96)}
  <ellipse cx="430" cy="896" rx="140" ry="13" fill="#000" opacity="0.5"/>
  </svg>`;
}

/* ============ S06 短发男争位（纸车前 + 人影对峙） ============ */
function sceneConflict() {
  return `<svg class="scene-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
  ${SVG_DEFS}
  <rect width="1600" height="900" fill="#06070a"/>
  <rect width="1600" height="580" fill="#0a0c10"/>
  <rect y="580" width="1600" height="320" fill="url(#floorGrad)"/>
  ${lampAt(300, 110, 280, 0.45)}
  <g>${lampAt(1280, 120, 280, 0.7)}
    <animate attributeName="opacity" values="1;0.3;1;0.2;1" keyTimes="0;0.05;0.1;0.15;0.2" dur="8s" repeatCount="indefinite"/>
  </g>
  <!-- 背景纸车 -->
  <g filter="url(#paperWrinkle)" opacity="0.96">
    <ellipse cx="900" cy="732" rx="520" ry="34" fill="#000" opacity="0.6"/>
    <path d="M 420 700 L 430 540 C 436 490 476 464 540 458 L 600 372 C 620 340 662 324 720 324 L 1090 324 C 1148 324 1190 340 1210 372 L 1268 458 C 1332 464 1370 490 1376 540 L 1386 700 C 1386 720 1368 730 1340 730 L 466 730 C 438 730 420 720 420 700 Z"
          fill="url(#paperRed)" stroke="#a85555" stroke-width="3.5"/>
    <path d="M 620 380 L 880 374 L 884 462 L 604 468 Z" fill="url(#carWindow)" stroke="#5a2020" stroke-width="2.5"/>
    <path d="M 930 374 L 1180 380 L 1198 462 L 926 462 Z" fill="url(#carWindow)" stroke="#5a2020" stroke-width="2.5"/>
    <g transform="translate(840, 282)"><rect width="120" height="42" rx="5" fill="#d8d2b8"/><text x="60" y="31" font-size="26" font-family="monospace" fill="#54430f" text-anchor="middle" font-weight="bold">TAXI</text></g>
    ${figureSil(700, 466, 128, "#0f1319", 0.9, "sit")}
    ${figureSil(810, 464, 120, "#11151b", 0.85, "sit")}
    ${figureSil(1060, 464, 126, "#0e1218", 0.88, "sit")}
    <path d="M 905 374 L 900 726" stroke="#772a2a" stroke-width="4"/>
    <circle cx="590" cy="716" r="52" fill="#101014" stroke="#3a3230" stroke-width="8"/>
    <circle cx="1230" cy="716" r="52" fill="#101014" stroke="#3a3230" stroke-width="8"/>
  </g>
  <!-- 短发男：挡在车门前，前倾姿态 -->
  <g id="p-man">
    ${figureSil(880, 880, 500, "#0a0b0d", 0.98, "lunge")}
    <!-- 头发的短碎剪影 -->
    <path d="M 862 460 C 872 442 906 440 918 456 C 924 448 930 452 928 462" fill="#0a0b0d"/>
    <!-- 手上纸灰 -->
    <ellipse cx="948" cy="748" rx="20" ry="7" fill="#9aa094" opacity="0.3" filter="url(#rough)"/>
    <ellipse cx="880" cy="892" rx="130" ry="12" fill="#000" opacity="0.5"/>
  </g>

  <!-- 叶源前景剪影（左） -->
  ${figureSil(330, 910, 590, "#020204", 0.97)}
  <!-- 相框在叶源手中 -->
  <g id="p-frame">
    <rect x="380" y="620" width="86" height="112" rx="4" fill="#08080a" stroke="#3a3d45" stroke-width="6" transform="rotate(-10 423 676)"/>
    <rect x="394" y="634" width="58" height="72" fill="#15181e" transform="rotate(-10 423 670)"/>
  </g>
  <!-- 远处电梯灯一节节暗 -->
  <g id="p-elevlight">
    ${[0,1,2,3].map(i => `<rect x="${80 + i * 54}" y="300" width="34" height="9" fill="#5f7a63" opacity="${0.55 - i * 0.13}">
      <animate attributeName="opacity" values="${0.55 - i*0.13};0.05;${0.55 - i*0.13}" dur="${5 + i}s" repeatCount="indefinite"/>
    </rect>`).join("")}
  </g>
  </svg>`;
}

/* ============ S07/S09/S10 车内 ============ */
function sceneCarInterior(mode = "parked") {
  /* mode: parked=车库里(能看见外面车库), moving=行驶(窗外黑), task=任务弹出 */
  const winOut = mode === "parked"
    ? `<rect x="150" y="130" width="1300" height="290" fill="#0a0c11"/>
       ${lampAt(500, 160, 200, 0.5)}
       <rect x="1000" y="240" width="150" height="180" fill="#0c0e13"/>`
    : `<rect x="150" y="130" width="1300" height="290" fill="#020204"/>
       <g opacity="0.5" filter="url(#softBlur)">
         <path d="M 300 420 C 320 320 300 220 330 140 M 340 420 C 360 340 350 240 380 150" stroke="#141a16" stroke-width="14" fill="none">
           <animateTransform attributeName="transform" type="translate" values="1300 0; -400 0" dur="3.2s" repeatCount="indefinite"/>
         </path>
         <path d="M 600 420 C 610 330 590 230 620 150 M 680 420 C 690 320 670 220 700 140" stroke="#10150f" stroke-width="18" fill="none">
           <animateTransform attributeName="transform" type="translate" values="1500 0; -500 0" dur="2.1s" repeatCount="indefinite"/>
         </path>
       </g>`;
  return `<svg class="scene-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
  ${SVG_DEFS}
  <rect width="1600" height="900" fill="#08080b"/>
  <!-- 窗外 -->
  ${winOut}
  <!-- 车厢框架 -->
  <path d="M 0 0 L 1600 0 L 1600 160 L 1450 128 L 150 128 L 0 160 Z" fill="#100f12"/>
  <path d="M 0 160 L 150 128 L 150 430 L 0 520 Z" fill="#131217"/>
  <path d="M 1600 160 L 1450 128 L 1450 430 L 1600 520 Z" fill="#121116"/>
  <!-- 窗框和立柱 -->
  <rect x="140" y="120" width="1320" height="14" fill="#1a191f"/>
  <rect x="140" y="420" width="1320" height="16" fill="#1a191f"/>
  <rect x="470" y="126" width="18" height="300" fill="#17161c"/>
  <rect x="1120" y="126" width="18" height="300" fill="#17161c"/>
  <!-- 玻璃反光 -->
  <path d="M 200 140 L 420 140 L 300 416 L 170 416 Z" fill="#cfd8cf" opacity="0.028"/>
  <path d="M 1180 140 L 1330 140 L 1420 416 L 1260 416 Z" fill="#cfd8cf" opacity="0.02"/>
  <!-- 驾驶位：空的 -->
  <g id="p-driverseat">
    <path d="M 190 560 C 182 460 200 420 250 414 C 302 420 318 462 312 560 L 322 700 L 180 700 Z" fill="#191d24" stroke="#242a33" stroke-width="4"/>
    <ellipse cx="252" cy="446" rx="52" ry="20" fill="#12151b"/>
    <!-- 方向盘：无人 -->
    <ellipse cx="360" cy="560" rx="90" ry="34" fill="none" stroke="#2b2f38" stroke-width="12" transform="rotate(-12 360 560)"/>
    <ellipse cx="360" cy="560" rx="12" ry="7" fill="#2b2f38" transform="rotate(-12 360 560)">
      ${mode !== "parked" ? `<animateTransform attributeName="transform" type="rotate" values="-12 360 560; -9 360 560; -14 360 560; -12 360 560" dur="4s" repeatCount="indefinite"/>` : ""}
    </ellipse>
  </g>
  <!-- 旧公交布椅（后排三座+空座） -->
  <g id="p-seats">
    ${[ [590, "#1b2027"], [880, "#1a1e25"], [1170, "#1b2027"] ].map(([x, c], i) => `
      <path d="M ${x - 105} 700 C ${x - 112} 560 ${x - 100} 490 ${x - 60} 478 L ${x + 60} 478 C ${x + 100} 490 ${x + 112} 560 ${x + 105} 700 L ${x + 118} 860 L ${x - 118} 860 Z"
            fill="${c}" stroke="#262c36" stroke-width="4"/>
      <path d="M ${x - 78} 520 C ${x - 40} 508 ${x + 40} 508 ${x + 78} 520" stroke="#12151a" stroke-width="5" fill="none"/>
      <path d="M ${x - 84} 590 C ${x - 40} 578 ${x + 40} 578 ${x + 84} 590" stroke="#12151a" stroke-width="5" fill="none"/>`).join("")}
  </g>
  <!-- 乘客：方寸(左) 谨言慎(中) 沉默乘客(右暗处) -->
  <g id="p-fangcun">${figureSil(590, 830, 430, "#0c0e13", 0.97, "sit")}
    <path d="M 556 428 C 566 400 616 400 626 424 C 630 452 628 470 622 486 L 560 486 C 554 468 552 450 556 428 Z" fill="#0c0e13"/>
  </g>
  <g id="p-jin">${figureSil(880, 832, 410, "#0d0f14", 0.96, "sit")}
    <ellipse cx="880" cy="700" rx="60" ry="46" fill="#131720"/>
  </g>
  <g id="p-silent" opacity="0.85">${figureSil(1170, 830, 420, "#0a0c10", 0.9, "sit")}</g>
  <!-- 空座（前景右下，纸灰） -->
  <g id="p-emptyseat">
    <path d="M 1330 900 C 1322 760 1334 690 1380 676 L 1520 676 C 1566 690 1580 760 1572 900 Z" fill="#1d222b" stroke="#2a303b" stroke-width="4"/>
    <ellipse cx="1450" cy="742" rx="66" ry="16" fill="#9aa094" opacity="0.22" filter="url(#rough)"/>
    <ellipse cx="1450" cy="746" rx="40" ry="9" fill="#a8ae9f" opacity="0.18" filter="url(#rough)"/>
  </g>
  <!-- 车门（右） -->
  <g id="p-door">
    <rect x="1462" y="430" width="138" height="470" fill="#15141a" stroke="#23222a" stroke-width="3"/>
    <rect x="1488" y="600" width="76" height="17" rx="8" fill="#2c2b33"/>
    ${palmPrint(1510, 520, 0.6, 0.22)}
    ${palmPrint(1544, 556, 0.45, 0.18)}
  </g>
  <!-- 车顶灯：昏黄 -->
  <ellipse cx="800" cy="70" rx="120" ry="22" fill="#b8a06a" opacity="0.5">
    <animate attributeName="opacity" values="0.5;0.42;0.5;0.28;0.5" keyTimes="0;0.3;0.6;0.62;1" dur="7s" repeatCount="indefinite"/>
  </ellipse>
  <ellipse cx="800" cy="330" rx="560" ry="300" fill="#b8a06a" opacity="0.05" filter="url(#heavyBlur)"/>
  ${mode === "task" ? `
  <!-- 弹出任务的手机(在叶源手中发光) -->
  <g id="p-hand-phone">
    <rect x="700" y="680" width="200" height="130" rx="12" fill="#050608" stroke="#2b3542" stroke-width="4" transform="rotate(-58 800 745)"/>
    <ellipse cx="800" cy="740" rx="180" ry="120" fill="#6b7a8c" opacity="0.16" filter="url(#heavyBlur)">
      <animate attributeName="opacity" values="0.16;0.3;0.16" dur="2.6s" repeatCount="indefinite"/>
    </ellipse>
  </g>` : ""}
  </svg>`;
}

// 当前前段怪物的程序化兜底；不复用旧多臂造型。
function sceneSlitWoman() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" role="img" aria-label="电梯门口站着一个长发女人，嘴角向两侧异常拉长">
    ${SVG_DEFS}
    <rect width="1600" height="900" fill="#080c10"/>
    <path d="M 0 900 L 575 630 H 1025 L 1600 900 Z" fill="#172027"/>
    <rect x="552" y="100" width="496" height="565" fill="#253037" stroke="#566068" stroke-width="9"/>
    <rect x="585" y="125" width="430" height="535" fill="#050609"/>
    <path d="M 565 137 H 596 V 635 H 565 M 1004 137 H 1035 V 635 H 1004" fill="#4c555b" opacity=".65"/>
    ${lampAt(800, 122, 430, .55)}
    <ellipse cx="800" cy="725" rx="152" ry="30" fill="#000" opacity=".6"/>
    <path d="M 774 327 Q 729 344 720 411 L 702 706 Q 799 729 899 706 L 880 410 Q 871 344 826 327 Z" fill="#24292c" stroke="#4a4f4f" stroke-width="2"/>
    <path d="M 728 370 L 694 548 L 711 557 L 750 398 M 868 370 L 906 548 L 889 557 L 846 398" fill="#949993"/>
    <path d="M 745 283 Q 728 223 758 185 Q 800 150 842 185 Q 872 223 855 283 L 875 390 L 835 359 H 765 L 725 390 Z" fill="#080a0d"/>
    <path d="M 761 222 Q 800 200 839 222 L 834 287 Q 800 325 766 287 Z" fill="#a0a59e"/>
    <path d="M 759 217 Q 787 205 778 267 M 816 210 Q 847 226 837 276" stroke="#11151a" stroke-width="14" fill="none"/>
    <path d="M 774 260 l 11 1 M 815 261 l 11 -1" stroke="#20262a" stroke-width="4"/>
    <path d="M 758 278 Q 800 304 842 278 Q 804 322 758 278 Z" fill="#1b1216"/>
    <path d="M 766 282 Q 800 301 834 282" stroke="#bdbdb0" stroke-width="2" fill="none"/>
    <defs><radialGradient id="slit-vignette"><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></radialGradient></defs>
    <rect width="1600" height="900" fill="url(#slit-vignette)"/>
  </svg>`;
}

const SCENE_ART = {
  funeral: sceneFuneral,
  elevator: sceneElevator,
  garagePaper: () => sceneGarage(true),
  conflict: sceneConflict,
  slitWoman: sceneSlitWoman,
  carParked: () => sceneCarInterior("parked"),
  carMoving: () => sceneCarInterior("moving"),
  carTask: () => sceneCarInterior("task"),
};
