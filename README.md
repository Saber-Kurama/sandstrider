# 驭沙者 · Sandstrider

骑上巨型沙虫，贴着沙丘漂移，潜入沙下躲避截击，再破沙冲刺。

**[在线试玩](https://saber-kurama.github.io/sandstrider/)** · **[观看 29 秒实机演示](https://saber-kurama.github.io/sandstrider/demo.html)** · [下载单文件版](https://github.com/Saber-Kurama/sandstrider/raw/refs/heads/main/index.html)

[![驭沙者实机片段，点击播放完整视频](media/gameplay.gif)](https://saber-kurama.github.io/sandstrider/demo.html)

点击动图观看完整演示，或[下载 MP4](https://github.com/Saber-Kurama/sandstrider/raw/refs/heads/main/media/sandstrider.mp4)（720p，30 帧，含游戏音效）。

用支持 WebGL 2 的浏览器打开 `index.html` 即可开始。游戏、字体、封面和声音都已嵌入这个文件。无需安装依赖或连接网络。首次生成场景可能需要几秒钟。

## 三种单机玩法

- **沙海乱斗**　与七名电脑骑手争夺金晶。150 秒结束时按得分排名，同分优先比较截击次数。普通金晶 2 分，补给和撞击散落的金晶 5 分。快速连续收集到第 5 颗后，每颗再加 1 分。冲刺会扩大收集范围。看见空中的红翼飞舟时，跟着补给标记走。
- **峡谷竞速**　和五名电脑骑手穿过红旗石门，跑完两圈。留意画面中的目标距离和方向，弯前收速，出弯冲刺。错过石门会被送回赛道。
- **自由骑行**　独自练习漂移或取景。没有倒计时和金晶，掉头辅助会在沙海边缘介入。暂停后选择“结束旅程”可保存里程纪录。

| 骑乘视角 | 电影视角 |
| --- | --- |
| ![骑手与沙海](screenshots/ride.jpg) | ![沙虫破沙而出](screenshots/worm.jpg) |

## 操作

沙虫自动前进。按住方向键会持续转向，小幅修正时轻点即可。

| 键位 | 动作 |
| --- | --- |
| A、D 或 ←、→ | 左转、右转 |
| W、↑ 或 Shift | 消耗能量冲刺 |
| S 或 ↓ | 减速 |
| 空格 + 转向 | 漂移蓄力，转弯约三分之一秒后松开可短暂加速 |
| E | 潜入沙下躲避碰撞，随后自动破沙加速 |
| C | 循环切换骑乘、追逐、高空、第一人称与电影视角 |
| 鼠标或手指拖动 | 环顾，松开回正 |
| V | 隐藏或恢复界面 |
| Esc 或 P | 暂停、继续 |
| R | 竞速中回到上一个石门 |
| F、M | 切换全屏、音效 |

触屏可同时按住方向键和漂移键，右上角相机按钮切换视角。建议横屏。浏览器允许本地存储时，最高分、最佳用时、最远里程和音效设置会保存在当前浏览器。

在乱斗中，设法横切到对手前方，让对方的头部撞上你的虫身。每次截击加 24 分。撞上对方会减速并损失部分分数，之后有短暂保护。不要在没有潜沙机会时从侧面接近长虫身。

## 项目维护

使用 Node.js 和 npm。只有修改源码和运行测试需要安装依赖。

```sh
npm ci
npm run build
npm test
node checks/offline.mjs
```

测试使用本机 Chrome。构建器通过 esbuild 将 `main.js` 及其依赖打包进 `template.html`，生成单文件 `index.html`。修改模板及源码后请重新构建。模拟逻辑位于 `arena.js` 和 `race.js`。骑手、虫身、沙丘、尘幕和镜头分别由 `rider.js`、`worm.js`、`world.js`、`spray.js` 和 `camera.js` 实现。

`checks/capture.mjs` 可用 Chrome 和 FFmpeg 按脚本操作录制实机镜头。它将临时帧写到系统临时目录，生成 `preview.mp4`。预览包含实机操作剪辑，不是在线比赛。

## 素材

实时三维模型、环境、动作和粒子效果均由项目代码生成。封面由内置 imagegen 生成，提示词保存在 `assets/prompt.txt`。风沙与破土素材使用 Sound 生成，经剪辑后与 Web Audio 实时合成的环境和提示音混合。未嵌入参考视频、游戏资源或电影素材。

渲染使用 Three.js，标题使用 Ma Shan Zheng 字体子集。详见 `THREE-LICENSE.txt` 与 `FONT-LICENSE.txt`。
