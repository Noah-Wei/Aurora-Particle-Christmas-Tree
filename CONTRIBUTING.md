# Contributing Guide · 贡献指南

感谢你关注这个 3D 冬夜极光粒子圣诞树贺卡项目！无论你是想修复一个小问题、优化着色器表现，还是 Fork 改造成送给自己朋友的专属贺卡，都非常欢迎。

## 本地开发流程

1. Fork 本仓库并克隆到本地：
   ```bash
   git clone https://github.com/<你的用户名>/<仓库名>.git
   cd <仓库名>
   npm install
   ```
2. 启动开发服务器：
   ```bash
   npm run dev
   ```
3. 提交代码前，请确保类型检查和生产构建全部通过：
   ```bash
   npm run typecheck
   npm run build
   ```

## 提交规范（Conventional Commits）

建议使用清晰的提交前缀：
- `feat:` 新增功能或视觉效果
- `fix:` 修复问题（如 WebGL / 着色器 / 移动端适配问题）
- `perf:` 渲染或打包性能优化
- `docs:` 文档与 README 更新
- `chore:` 构建配置、依赖或工作流调整

## 着色器开发注意事项

为保证在 Windows（ANGLE / Direct3D11）、macOS、iOS Safari 与微信内置 WebView 均不产生黑块或渲染异常：
- GLSL 中禁止对可能 `<= 0` 的值调用 `pow(x, y)`，优先使用多项式乘法（如 `x * x`）或先 `max(0.0001, x)` 保护；
- 调用 `atan(y, x)` 前需避免 `(0.0, 0.0)` 输入。
