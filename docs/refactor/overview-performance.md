# 两校区一览的树木网格合批

每棵程序化树木内部按材质、投射和接收阴影标记、索引布局合并兼容的不透明网格。树干和摇摆的树冠各自合批，保留树冠动画轴和逐树视锥剔除。接地半透明阴影继续单独绘制。

## 固定机位对照

以含手机地图布局修复的 `7d0fd7b` 为基线。两次检出均使用 Chrome Headless Shell 158.0.8127.18、Linux SwiftShader、相同的两校区总览机位，并关闭环境反射和细节纹理。

| 视口 | 绘制调用 | 单次渲染耗时中位数 | 差异像素 |
| --- | ---: | ---: | ---: |
| 桌面 1160 × 792 | 6,148 → 5,020（−18.3%） | 27.9 → 20.7 ms | 0.021% |
| 触屏模拟 390 × 844 | 6,148 → 5,020（−18.3%） | 46.4 → 35.2 ms | 0.014% |

两组机位的三角面数均为 1,017,809，树木位置数据的 SHA-256 一致。截图使用仓库的逐像素比较工具，差异比例低于 0.2% 阈值。耗时在预热 3 次后连续采样 9 次，涵盖单次 `renderer.render()` 到 WebGL `finish()` 的时间。这个测试的范围是固定场景的软件渲染，实际设备上的整页帧率需要单独测量。

## 复现

准备同一个 Chromium 可执行文件。在合批后的检出中运行以下命令。

```bash
npm ci
export CHROME_PATH=/path/to/chromium
git worktree add --detach /tmp/atlas-baseline 7d0fd7b
ATLAS_PROFILE_ROOT=/tmp/atlas-baseline ATLAS_MEASURE_ONLY=1 \
  ATLAS_OVERVIEW_SHOTS=/tmp/atlas-before npm run test:overview
ATLAS_OVERVIEW_SHOTS=/tmp/atlas-after npm run test:overview
for viewport in desktop touch; do
  node tools/imagediff.mjs "/tmp/atlas-before-$viewport.png" "/tmp/atlas-after-$viewport.png"
done
```
