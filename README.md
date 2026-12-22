<div align="center">

# ✦ Aurora Particle Christmas Tree · 3D 冬夜极光粒子圣诞树贺卡 ✦

**一棵藏在极光冬夜里的 3D 粒子圣诞树互动网页贺卡**

*基于 Three.js + 自定义 GLSL 着色器 + 纯 Web Audio 八音盒构建 · 零外部 CDN 依赖 · 手机微信与桌面端双端丝滑体验*

[![CI](https://github.com/Noah-Wei/Aurora-Particle-Christmas-Tree/actions/workflows/ci.yml/badge.svg)](https://github.com/Noah-Wei/Aurora-Particle-Christmas-Tree/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.174-000000?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-6.2-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-e8cfa0?style=flat-square)](./LICENSE)

</div>

---

## ✨ 视觉与体验亮点

- **浪漫冬夜 3D 粒子圣诞树**
  - 由 1.3 万～2.3 万颗高密微粒构成的银蓝雪霜树冠，枝梢轻染微粉晚霞霜色与淡薰衣草紫，树心透出温柔烛光暖晕；
  - 枝桠间垂坠暖香槟金波浪花环灯串与柔焦暖光球（Bokeh），搭配香槟金、冰蓝玻璃与柔雾玫瑰粉三色高光圆球挂饰和 14 枚迷你十字星芒挂坠；
  - 树身外侧悬浮环绕银白与香槟粉金双丝带光轨，树顶缀以精致纤细的银白十字星芒。
- **自底向上丝滑螺旋点亮仪式**
  - 打开贺卡后轻触「点击点亮圣诞树」，两缕流光细丝与彗星光头沿 6.25 圈螺旋轨迹由树底向树顶从容攀升（约 8.6s 余弦缓动），沿途柔缓织出整棵圣诞树与挂饰，抵达树顶后点亮树顶星并绽放全屏放射流星烟花。
- **沉浸式冬夜场景**
  - 青碧、暮紫与微玫瑰粉柔和过渡的极光夜空、持续旋转飘落的六瓣冰晶雪花与景深大雪点、缓缓盘旋上升的冬日星萤、树底极光暖光冰湖倒影，以及不定时划过远空的浪漫流星。
- **纯 Web Audio 冬夜八音盒**
  - 无需加载任何外部 MP3 音频文件，纯代码实时合成晶莹八音盒音色与算法混响，内置 3 首经典圣诞曲目并支持随时切换：
    1. *We Wish You a Merry Christmas*（圣诞祝福曲）
    2. *Silent Night*（平安夜）
    3. *Jingle Bells*（铃儿响叮当）
  - 所有互动（点亮、点击星光签、树顶烟花、夜空流星、星云变换）均配有定制水晶音效；页面切至后台时自动静音休眠。
- **丰富互动与高清纪念图**
  - 支持单指/鼠标 360° 拖拽旋转、双指/滚轮缩放，操作结束后快速平稳恢复柔和自转；
  - **一键定格 `1080 × 1620` 高清圣诞纪念图**：将当前 3D 视角与祝福语合成为竖版海报，桌面端一键下载 PNG，手机/微信内支持弹窗长按保存相册。
- **零外链 · 国内与微信秒开**
  - 全部 3D 引擎、着色器、纹理、音频与字体栈均打包在本地静态产物内，零外部 CDN 与字体请求，无国内访问超时风险。

---

## 🎮 互动指南

| 交互方式 | 效果说明 |
| :--- | :--- |
| **点击「点击点亮圣诞树」** | 启动约 8.6 秒自底向上螺旋点亮仪式，同步开启八音盒背景音乐 |
| **拖拽 / 双指缩放** | 360° 自由环视并缩放欣赏 3D 圣诞树细节 |
| **双击屏幕 / 点击星云图标** | 将整棵圣诞树丝滑散开为漫天 3D 冬夜星河，再次操作重新凝聚成树 |
| **点击树顶十字星** | 向整片夜空绽放大范围流星拖尾星光烟花与二次星爆 |
| **点击树上微光圆球挂饰** | 拆开隐藏在树上的 8 枚治愈系圣诞星光签文 |
| **轻点夜空任意处** | 在夜空中唤起一道流星与星尘涟漪 |
| **右上角工具栏** | 依次提供：八音盒切歌与静音、星云变换、生成高清纪念图、纯净赏树模式 |

---

## 🛠️ 技术栈与项目结构

- **核心框架**：Vite 6 + TypeScript 5 + Three.js (`OrbitControls` + `EffectComposer` + `UnrealBloomPass`)
- **图形渲染**：全自定义 GLSL 顶点/片元着色器（全链路无 `pow(<=0)` 风险，兼容 Windows ANGLE / iOS Safari / 微信内置内核）+ 离屏 Canvas 程序化星芒、六瓣雪花与高光球环境贴图
- **音频合成**：Web Audio API 实时多声部乐谱调度 + 谐波八音盒音色 + 立体声算法混响

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/         # Bug 反馈与功能建议模板
│   ├── pull_request_template.md
│   └── workflows/
│       ├── ci.yml              # Push / PR 自动类型检查与构建验证
│       └── deploy.yml          # GitHub Pages 自动构建与部署工作流
├── index.html                  # 页面入口与微信/社交分享 Meta 信息
├── package.json
├── tsconfig.json
├── vite.config.ts              # 相对路径构建与 Three.js 独立分包配置
├── CHANGELOG.md                # 版本变更记录
├── CONTRIBUTING.md             # 贡献指南与 GLSL 编写规范
├── LICENSE                     # MIT 开源协议
└── src/
    ├── main.ts                 # 应用初始化与场景/音频/UI 联结
    ├── cardConfig.ts           # 收件人、主祝福语、署名、曲目与 8 条星光签配置
    ├── audioEngine.ts          # 纯 Web Audio 冰晶八音盒与交互音效合成器
    ├── snapshot.ts             # 1080×1620 高清纪念图海报离屏合成器
    ├── ui.ts                   # 开场仪式、悬浮毛玻璃祝福卡、签文与纪念图弹窗
    ├── styles.css              # 极光冬夜毛玻璃样式与移动端安全区适配
    └── scene/
        ├── shaders.ts          # 粒子树、双光丝、极光夜空、冰湖、雪花与星萤 GLSL 着色器
        ├── treeGeometry.ts     # 圣诞树粒子、暖金灯串、悬浮螺旋丝带与雪花几何构建
        └── ChristmasScene.ts   # Three.js 场景管理、螺旋点亮编排、射线交互与烟花粒子池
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

如果你想把这张贺卡改写成送给自己朋友的专属版本，只需要修改两处文件：

1. 打开 [`src/cardConfig.ts`](./src/cardConfig.ts)，修改 `CARD_CONFIG` 与 `WISH_SLIPS`：
   ```ts
   export const CARD_CONFIG: CardConfig = {
     to: '你的朋友称呼',
     msg: '写下你想送给 TA 的圣诞祝福。',
     from: '你的署名',
     song: 'wish', // 可选: 'wish' | 'silent' | 'jingle'
   };
   ```
2. 打开 [`index.html`](./index.html)，按需同步更新 `<title>` 和 `og:title` 中的收件人标题，方便微信发链接时显示专属标题。

---

## 🌐 部署上线指南

### 方式一：GitHub Pages 自动部署（免费）

本项目已内置 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) 与相对路径构建配置（`base: './'`），推送到 GitHub 即可免费自动上线：

1. 将代码推送到仓库 `main` 分支：
   ```bash
   git init -b main
   git add .
   git commit -m "feat: initial 3D aurora particle christmas card"
   git remote add origin https://github.com/Noah-Wei/Aurora-Particle-Christmas-Tree.git
   git push -u origin main
   ```
2. 进入 GitHub 仓库页面：**Settings → Pages → Build and deployment → Source**，选择 **`GitHub Actions`**。
3. 等待 Actions 中的 **Deploy to GitHub Pages** 工作流运行完成（约 1 分钟），即可获得永久可访问的 HTTPS 链接：
   ```text
   https://noah-wei.github.io/Aurora-Particle-Christmas-Tree/
   ```

### 方式二：个人云服务器 + 1Panel 面板部署（推荐国内访问）

1. 在本地执行 `npm run build` 生成 `dist/` 静态产物目录。
2. 在 1Panel 面板中确认已安装 **OpenResty**，进入 **「网站」→「网站」→「创建网站」→「静态网站」**，填写你的域名（或 `公网IP:端口`）与站点代号。
3. 点击新站点的 **「网站目录」**，删除默认文件后将本地 `dist/` 内的 `index.html` 与 `assets/` 上传至站点根目录（确保 `index.html` 直接位于根目录，而非嵌套在 `dist/` 子目录下）。
4. 如使用域名，建议在 1Panel **「网站」→「证书」** 申请免费 Let's Encrypt 证书并在站点配置中开启 **HTTPS 跳转**，同时确认云安全组与防火墙已放行 `80` / `443` 端口。

---

## 🤝 参与贡献与变更记录

- 贡献流程与着色器开发规范请查阅 [CONTRIBUTING.md](./CONTRIBUTING.md)
- 完整更新历史请查阅 [CHANGELOG.md](./CHANGELOG.md)

## 📄 License

本项目基于 [MIT License](./LICENSE) 开源。
