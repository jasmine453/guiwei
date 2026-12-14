# 诡味 · 商场篇

**[在线试玩](https://jasmine453.github.io/guiwei/)** · [玩法设计与项目复盘](https://jasmine453.github.io/#project/guiwei) · [林中小屋原型](https://github.com/jasmine453/Triple-J)

四个人的手机同时响了。没有发件人，只有一句话。

> 请在窦苞商场里面存活二十四小时。

这是一款中式悬疑文字冒险游戏。你需要在闭店后的商场里找出规则。看见的线索可能互相矛盾，闻到的气味也许会让你改变主意。

## 第一次调查

1. 点击场景里可疑的物件，留意人物的反应和手机里的任务。
2. 遇到气味时，试试轻闻、深闻或吹散。留心每次操作后多出来的信息。
3. 如果判断错了，先看看死亡档案，带着新的线索再试一次。

[![《诡味》项目实机画面 · 线索墙](https://jasmine453.github.io/projects/guiwei-board.webp)](https://jasmine453.github.io/#project/guiwei)

*项目实机画面 · 线索墙。作品集记录了不同开发阶段，当前网页可体验的章节以游戏菜单为准。*

## 从玩法找到实现

我负责产品、玩法设计与 H5 开发。这个项目里，我把一次调查拆成场景探索、感官判断和失败复盘。

| 想了解的问题 | 代码入口 |
| --- | --- |
| 场景里的选择如何推进剧情？ | [剧情数据](./js/content/story.js) · [节拍执行](./js/core/beat-runner.js) |
| 轻闻、深闻和吹散如何改变调查结果？ | [嗅觉交互](./js/features/smell.js) · [热点布局](./js/features/hotspot-layout.js) |
| 失败后能带走哪些线索？ | [死亡反馈](./js/ui/death-ui.js) · [存档管理](./js/core/save-state.js) |
| 追逐时怎么响应操作？ | [追逐事件](./js/features/qte-chase.js) · [输入处理](./js/core/input.js) |

## 本地预览

仓库保存由开发工程 `npm run build:web` 生成的 `dist-web` 发布文件。下载仓库并解压后，在包含 `index.html` 的目录运行以下命令。无需安装 Node.js 依赖。

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

打开 [本地游戏](http://127.0.0.1:8000/)。支持桌面和手机浏览器，手机建议横屏体验。保留 `manifest.webmanifest` 和 `.nojekyll`，以便从 GitHub Pages 直接加载资源。
