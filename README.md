# 蛇域争锋 · Serpent Arena

> 单机 HTML5 Canvas 贪吃蛇竞技游戏  
> 版本 **v0.46** · 支持 Web / Windows WebView2 / Android / 微信小程序

从一条普通的小蛇开始，吞食光孢、珍珠与遗骸成长，经历体型阶段与龙脉觉醒，在五系终极技能的碰撞中成为场上唯一的真神龙。

截图：`docs/screenshots/gameplay.png`

![游戏画面](docs/screenshots/gameplay.png)

## 立即体验

| 方式 | 入口 |
| --- | --- |
| 电脑浏览器直接玩 | [在线试玩（GitHub Pages）](https://ini-cyber.github.io/serpent-arena/) |
| 单文件离线版 | [Releases · v0.46](https://github.com/INI-cyber/serpent-arena/releases/tag/v0.46) 下载 `SerpentArena-v0.46.html` |
| Android 手机 | 同上，下载 `SerpentArena-v0.46-android.apk`（允许安装未知来源应用） |
| 微信小程序 | 用微信开发者工具导入 `wechat-miniprogram/` |

手机端默认 **1080P / 60 FPS**，设置页仍可切换 720P–2K、30–120 FPS；桌面端与 Android 宿主共用同一份游戏逻辑。

## 核心亮点

- **完整对局**：单机大逃杀、敌方复活队列、蛇王与食物潮事件、7 档体型阶段、4 档觉醒阶段，10 万分进入真神龙形态。
- **五系元素**：木（万木盘根）、火（焚天火球）、雷（雷霆锁链）、幽（虚空分身）、原（原子吐息），各有独立终极与被动。
- **智能 NPC**：同系技能、复活队列、72%–80% 强度，并随玩家分数成长。
- **跨端输入**：键盘 / 鼠标 / 触屏摇杆 / 手柄，支持全键位重绑与本地存档。
- **移动端性能**：21 个 JS 模块、单源构建 Web、Windows WebView2 与 Android APK；Android 宿主通过 `SAAndroid.setTargetFps` 桥接刷新率，支持后台恢复与自动降载。

## 操作

| 操作 | 键盘 / 鼠标 | 手柄 |
| --- | --- | --- |
| 转向 | 鼠标 / W A S D / 方向键 | 左摇杆 / 十字键 |
| 加速 | 左 Shift / 空格 | RT |
| 终极技能 | R / 鼠标右键 | X |
| 暂停 | Esc / P | Start |
| 确认 | Enter | A |
| 重新开始 | N | Y |
| 静音 | M | Back |

## 游戏规则

- 目标：存活、敌方全灭，且敌方复活队列为空。
- 蛇头撞上敌方身体死亡；蛇头相撞互相弹开并受伤；撞边界每秒损失 400 积分。
- 体型阶段：`2,000 / 6,000 / 10,000 / 15,000 / 22,000 / 30,000 / 40,000` 分。
- 觉醒阶段：`12,000 / 18,000 / 26,000 / 36,000` 分；按历史最高分永久保留，依次解锁终极 I–IV 阶。
- `100,000` 分进入真神龙形态；任意技能击杀 NPC 会永久阻止其复活。
- 敌方 NPC 拥有同样的五系终极与觉醒条件，威力与范围约为玩家的 `72%–80%`。
- 蛇王与食物潮会不定时降临，出现时全屏播报并在地图标记位置。

| 属性 | 终极 | 被动 |
| --- | --- | --- |
| 木 | 万木盘根 | 近身缠斗每秒回复少量积分 |
| 火 | 焚天火球 | 终极命中附带 4 秒灼烧 |
| 雷 | 雷霆锁链 | 疾冲体力消耗降低 20% |
| 幽 | 虚空分身 | 每局一次濒死免死 |
| 原 | 原子吐息 | 蓄力更快，转向更慢 |

## 仓库结构

```text
src/                  游戏源码（21 个 JS 模块、样式与页面模板）
tools/                构建脚本与 Windows / WebView2 启动器
mobile-apk/           Android WebView 宿主源码（不含签名密钥）
wechat-miniprogram/   微信小程序壳
docs/screenshots/     项目截图
index.html            在线试玩入口（构建后的单文件 HTML）
```

## 本地构建

需要 Python 3.10+ 与 Pillow：

```bash
python -m pip install pillow
python tools/build.py              # 生成单文件 HTML
python tools/build_webview2.py     # 生成 PC WebView2 目录与压缩包
python tools/build_apk.py          # 生成 Android APK
python tools/build_standalone.py   # 生成 PC 单文件独立版
```

Android 构建需要 JDK 17 与 Android SDK build-tools（`aapt2`、`d8`、`zipalign`、`apksigner`）。
`tools/build_apk.py` 顶部的 `JAVA_HOME`、`PROJECT` 为构建者本机路径，可按环境修改；SDK 路径可用 `ANDROID_SDK_1_11` 覆盖。
仓库不包含签名密钥，首次构建前需在 `mobile-apk/` 生成自己的 keystore，并通过环境变量 `SERPENT_KEY_PASS` 提供密码。
WebView2 构建使用 `tools/webview2-sdk/` 中的 SDK，该目录未提交到仓库。

## 版本摘要

- **v0.46**：移动端默认 1080P / 60 FPS，支持 720P–2K 与 30–120 FPS；Android 宿主新增刷新率桥接与后台恢复；低帧自动降载。
- **v0.45**：火球滞留伤害只灼烧头部，原子吐息可穿透多个目标，食物随机密度与增益刷新提升，手感与命中反馈优化。
- **v0.44**：Android 2K / 90 FPS；高分辨率高帧率下自动减负，性能自适应按目标帧率运行。
- **v0.33 → v0.46**：持续迭代玩法、五系技能、觉醒形态、手柄与多端构建。

## 说明

- 游戏内所有规则与数值以 `src/js/` 中实际实现为准。
- 本仓库不包含签名密钥、临时构建目录与旧版 APK；可运行产物见 Releases。

## License

[MIT](LICENSE)
