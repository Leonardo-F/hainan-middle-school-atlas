# 视觉回归

`tools/shots.mjs` 保留高中部、天气、室内、宠物和原手机视角，并增加初中部总览、校门、中庭、田径场、两区关系、编辑器与取景簿机位。固定时间、随机种子、画幅和硬件路径后比较 PNG。核心交互和相册完成态由 `npm run test:browser` 验证。

```bash
npm ci
CHROME_PATH=/path/to/chromium npm run shots -- --init
CHROME_PATH=/path/to/chromium npm run shots
CHROME_PATH=/path/to/chromium npm run shots -- --only=gate,junior-teaching
```

- `--init` 只补不存在的基准。普通比较模式遇到缺失基准、未捕获异常、关键资源失败或超过阈值会失败。
- 可用 `ATLAS_BASELINE_DIR` 指定审查前准备好的基准目录。历史对比时把旧分支取景保留在独立目录。输出在 `tools/shots/current` 与 `tools/shots/diff`。
- 显式运行 `npm run shots:update` 才会替换既有基准。先查看像素差异及对应场景，记录批准替换的理由。新增机位先用 `--init`。
- 与基准对齐 Chromium 版本、设备像素比、字体、色彩和 WebGL 驱动。像素差异来自范围按钮、地图及已批准的场景修正时，也需检查布局和可读性。
- `ATLAS_SCREENSHOTS=./captures npm run test:browser` 输出真实交互截图。屏幕截图及运行数据见 [最终审查](refactor/final-review.md)。

默认比较阈值为 0.2% 差异像素，每个机位可指定阈值。WebGL 或字体不同的环境应建立独立基准，不与原目录混用。

雨、雪机位的粒子由时间驱动，冻结前主循环可能多推进若干帧，因此 `heavy-rain` 保留 5%、`snow` 保留 1% 的机位容差。

可以复查仓库保留的三个 Chromium 158 / Linux SwiftShader 参考机位。其他环境可用独立基准。

```bash
ATLAS_BASELINE_DIR=assets/preview/refactor/chromium-reference \
  CHROME_PATH=/path/to/chromium npm run shots -- \
  --only=campus-relationship,editor,game-mobile-landscape '--extra=env=off&detail=off'
```
