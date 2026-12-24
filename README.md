<div align="center">

# ✦ Aurora Particle Christmas Tree · 3D 星尘冬夜粒子圣诞树贺卡 ✦

**一棵藏在极光冬夜里的 3D 粒子圣诞树互动网页贺卡（含本地隔空手势 & 哈尔滨冬夜隐藏彩蛋）**

*基于 Three.js + 自定义 GLSL 着色器 + 纯 Web Audio 八音盒 + 本地托管 MediaPipe 手势识别构建 · 零外部 CDN 依赖 · 桌面端与手机微信丝滑体验*

[![CI](https://github.com/Noah-Wei/Aurora-Particle-Christmas-Tree/actions/workflows/ci.yml/badge.svg)](https://github.com/Noah-Wei/Aurora-Particle-Christmas-Tree/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.174-000000?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-6.2-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-Local_WASM-0097A7?style=flat-square)](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker)
[![License: MIT](https://img.shields.io/badge/License-MIT-e8cfa0?style=flat-square)](./LICENSE)

</div>

---

## ✨ 视觉与交互亮点

- **双主题 GPU 实时渐变 3D 粒子圣诞树**
  - **经典翠绿金彩（默认）**：22 层羽状冷杉松枝微粒、5.4 圈暖琥珀金螺旋花环灯带、8 芒棱面冰金树顶星、红宝石 / 暖金 / 冰珍珠三色高光圆球挂饰与极光镜面湖；
  - **冰霜银蓝蕾丝雪（一键切换）**：平滑过渡为银蓝霜雪树冠、双流光外环丝带与旋转飘落的六瓣冰晶蕾丝雪花。
- **四幕电影级开场仪式 & 永恒星夜定格（13.8 秒）**
  - **第一幕（0–6.8s）**：双流光丝带与彗星光头沿螺旋轨迹自底向上丝滑织出圣诞树与挂饰；
  - **第二幕（6.35–8.65s）**：「摘星」金色许愿星自冬夜湖面盘旋升起，轻吻树顶星绽放星瀑；
  - **第三幕**：树顶上方凌空盛放始终面向镜头的 **3D 鎏金粒子爱心**，同时 2D 星尘光笔在夜空书写流光花体 `Merry Christmas`；
  - **第四幕**：专属中文祝福语（`致 小铄同学` / `—— Noah`）伴随对称夜空烟花柔和渐显；横屏自动采用左树右字零遮挡构图，竖屏自动下移树体留出上空星幕。
- **本地化 MediaPipe 隔空手势交互（零外链）**
  - WASM 运行时与 `hand_landmarker.task` 模型完全打包在本地 `public/mediapipe/` 内，仅在点击底部「`✦ 开启手势`」时按需懒加载，不影响首屏加载速度：
    - **单手轻捏（Pinch）**：拆开指尖瞄准的星光签挂球，或在空旷夜空绽放指尖烟花；
    - **单手张掌平移**：丝滑操控 3D 视角环视圣诞树；
    - **双手张掌保持**：定格当前星光瞬间或恢复缓缓流转。
- **8 枚治愈系圣诞星光签 & 收集进度**
  - 树身藏有 8 枚可点击 / 可隔空捏合拆开的星光许愿挂球，支持实时记录「已点亮 `X / 8`」进度。
- **❄ 隐藏彩蛋 · 哈尔滨冬夜限定**
  - 默认首屏与定格画面保持纯粹克制；点击左上角 **`Noah / 星尘圣诞夜 ❄`** 徽标，或找到躲在树底雪地边缘的**微缩红围巾大雪人**，即可唤醒：
    - 远景右侧 `—— Noah` 下方湖岸线上浮现哈尔滨**圣索菲亚教堂**星尘轮廓（5 座雪霜碧绿洋葱穹顶、金色十字架、暖金拱窗与湖面倒影）并绽放穹顶烟花；
    - 奏响纯代码合成的冬夜教堂钟声与霜雪晶铃；
    - 弹出内置手绘矢量徽章与 `45.75°N, 126.63°E` 坐标的**冰城限定冬夜珍藏卡**。
- **纯 Web Audio 冰晶八音盒 & 双主题高清纪念图**
  - 零外部 MP3 文件，纯代码实时合成三声部水晶八音盒与算法混响（内置 *We Wish You a Merry Christmas*、*Silent Night*、*Jingle Bells* 三首曲目，且树体不随节拍跳动）；
  - 一键离屏合成 `1080 × 1620` 双主题竖版高清纪念海报 PNG，桌面端直接下载，手机/微信支持弹窗长按保存相册。

---

## 🎮 互动指南

| 交互方式 | 效果说明 |
| :--- | :--- |
| **点击「点亮圣诞树」** | 启动 13.8 秒四幕电影级点亮与星穹书写仪式，同步奏响八音盒 |
| **拖拽 / 滚轮 / 双指缩放** | 360° 自由环视与缩放欣赏 3D 圣诞树，松手后迅速平稳恢复轻缓自转 |
| **点击树上 8 枚微光挂球** | 拆开隐藏的治愈系圣诞星光签文并累计点亮进度 |
| **点击树顶 8 芒星 / 夜空** | 在树顶或点击处绽放大范围流星拖尾星光烟花 |
| **双击画布 / 右侧星云按钮** | 将整棵圣诞树丝滑散作漫天 3D 星河，再次操作重新凝聚 |
| **点击底部「✦ 开启手势」** | 开启本地摄像头隔空手势（单手捏合拆签/放烟花、张掌旋转、双手定格） |
| **点击左上角 `Noah` 或树底红围巾雪人** | 解锁隐藏的**哈尔滨冬夜彩蛋**（圣索菲亚教堂星尘轮廓 + 教堂钟声 + 冰城寄语卡） |
| **快捷键** | `Space` 定格 / 恢复流动 · `R` 重播完整点亮仪式 · `H` 切换纯净无 UI 赏树模式 · `Esc` 关闭弹窗 |

---

## 🛠️ 技术栈与项目结构

- **核心框架**：Vite 6 + TypeScript 5 + Three.js (`OrbitControls` + `EffectComposer` + `UnrealBloomPass`)
- **图形渲染**：全自定义 GLSL 顶点 / 片元着色器（全链路禁用高危 `pow(<=0)` 与未保护 `atan`，确保 Windows ANGLE / macOS / iOS Safari / 微信内核零黑块）+ 2D 星尘书写画布 + 程序化纹理贴图
- **音频合成**：Web Audio API 实时多声部乐谱调度 + 谐波八音盒音色 + 冰城教堂钟声 + 立体声算法混响
- **隔空手势**：`@mediapipe/tasks-vision`（自托管本地 WASM + `hand_landmarker.task`，懒加载）

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/             # Bug 反馈与功能建议模板
│   ├── pull_request_template.md
│   └── workflows/
│       ├── ci.yml                  # Push / PR 自动类型检查与构建验证
│       └── deploy.yml              # GitHub Pages 自动构建与部署工作流
├── public/
│   └── mediapipe/                  # 自托管隔空手势模型与精简 WASM 运行时（零外链）
│       ├── hand_landmarker.task
│       └── wasm/
├── index.html                      # 页面入口与微信/社交分享 Meta 信息
├── package.json
├── tsconfig.json
├── vite.config.ts                  # 相对路径构建与 Three.js 独立分包配置
├── CHANGELOG.md                    # 版本变更记录
├── CONTRIBUTING.md                 # 贡献指南与 GLSL 编写规范
├── LICENSE                         # MIT 开源协议
└── src/
    ├── main.ts                     # 应用初始化与场景 / 音频 / 手势 / UI 联结
    ├── cardConfig.ts               # 收件人、主祝福语、署名、曲目与 8 条星光签配置
    ├── audioEngine.ts              # 纯 Web Audio 冰晶八音盒、交互音效与哈尔滨教堂钟声
    ├── gestureController.ts        # 本地 MediaPipe 摄像头隔空手势控制器
    ├── snapshot.ts                 # 1080×1620 双主题高清纪念图海报离屏合成器
    ├── ui.ts                       # 开场仪式、工具栏、星光签、哈尔滨彩蛋卡与纪念图弹窗
    ├── styles.css                  # 极光冬夜毛玻璃样式与移动端安全区适配
    └── scene/
        ├── shaders.ts              # 粒子树、爱心、教堂剪影、双光丝、极光夜空、冰湖与雪花着色器
        ├── treeGeometry.ts         # 圣诞树、3D 爱心、圣索菲亚教堂轮廓与雪花几何构建
        ├── starWriting.ts          # 2D 星尘光笔书写 Merry Christmas 与中文祝福定格叠加层
        └── ChristmasScene.ts       # Three.js 场景管理、四幕编排、微缩雪人、射线交互与烟花系统
```

---

## 🚀 本地开发与构建

> 环境要求：Node.js `>= 18`（推荐 `20` / `22`）

```bash
# 1. 安装依赖
npm install

# 2. 启动本地开发服务器
npm run dev

# 3. 仅运行 TypeScript 类型检查
npm run typecheck

# 4. 类型检查并打包生产静态文件（输出至 dist/）
npm run build

# 5. 本地预览生产构建效果
npm run preview
```

---

## 💌 自定义专属祝福（Fork 自用指南）

如果你想把这张贺卡改写成送给自己朋友的专属版本，只需修改两处文件：

1. 打开 [`src/cardConfig.ts`](./src/cardConfig.ts)，修改 `CARD_CONFIG` 与 `WISH_SLIPS`：
   ```ts
   export const CARD_CONFIG: CardConfig = {
     to: '你的朋友称呼',
     msg: '写下你想送给 TA 的圣诞祝福。',
     from: '你的署名',
     song: 'wish', // 可选: 'wish' | 'silent' | 'jingle'
   };
   ```
2. 按需在 [`index.html`](./index.html) 中更新 `<title>` / `og:title`，并在 [`src/ui.ts`](./src/ui.ts) 与 [`src/snapshot.ts`](./src/snapshot.ts) 中调整左上角署名与隐藏彩蛋文案。

---

## 🌐 部署上线指南

### 方式一：GitHub Pages 自动部署（免费）

本项目已内置 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) 与相对路径构建配置（`base: './'`），推送到 `main` 分支即可自动上线：

1. 进入 GitHub 仓库页面：**Settings → Pages → Build and deployment → Source**，选择 **`GitHub Actions`**。
2. 每次推送到 `main` 后，等待 **Deploy to GitHub Pages** 工作流完成（约 1 分钟），即可通过 HTTPS 访问（摄像头隔空手势需要 HTTPS 环境）：
   ```text
   https://noah-wei.github.io/Aurora-Particle-Christmas-Tree/
   ```

### 方式二：个人云服务器 + 1Panel 面板部署（推荐国内访问）

1. 在本地执行 `npm run build` 生成 `dist/` 静态产物目录。
2. 在 1Panel 面板中确认已安装 **OpenResty**，进入 **「网站」→「网站」→「创建网站」→「静态网站」**，填写你的域名（或 `公网IP:端口`）与站点代号。
3. 点击新站点的 **「网站目录」**，删除默认文件后将本地 `dist/` 内的 `index.html`、`assets/` 与 **`mediapipe/`** 一并上传至站点根目录（确保 `index.html` 直接位于根目录）。
4. 在 1Panel **「网站」→「证书」** 申请免费 Let's Encrypt 证书并开启 **HTTPS**（开启 HTTPS 后浏览器才能正常授权摄像头体验隔空手势），并确认云服务器安全组放行 `80` / `443` 端口。

---

## 🙏 致谢与灵感

- 核心 3D 渲染由 [Three.js](https://threejs.org/) 驱动，隔空手势基于 [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) 本地运行。
- 翠绿松枝造型、树顶粒子爱心、星穹花体书写与隔空手势交互的视觉构想参考了开源项目 [heydongai/stardust-christmas](https://github.com/heydongai/stardust-christmas) 的优秀创意，并在此基础上独立重写了 TypeScript 架构、双主题实时切换、8 枚星光签系统、纯 Web Audio 八音盒以及哈尔滨冬夜彩蛋。

---

## 🤝 参与贡献与变更记录

- 贡献流程与着色器开发规范请查阅 [CONTRIBUTING.md](./CONTRIBUTING.md)
- 完整更新历史请查阅 [CHANGELOG.md](./CHANGELOG.md)

## 📄 License

本项目基于 [MIT License](./LICENSE) 开源。
