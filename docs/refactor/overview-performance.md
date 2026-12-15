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

## 追加优化：室内剔除、学生合批与组内静态合批

以 `efe5cba` 为基线，在同一台机器（Apple M4、Chrome 159、ANGLE Metal、`env=off&detail=off`、`?still=1`）继续降低两区总览的绘制调用。树冠、树干等数据结构与随机种子未改，`vegetation()` 的布局哈希与上一轮保持一致。

| 指标 | 优化前 | 优化后 | 变化 |
| --- | ---: | ---: | ---: |
| 桌面 1160 × 792 draw calls | 5,020 | 1,857 | −63.0% |
| 触屏 390 × 844 draw calls | 5,020 | 1,857 | −63.0% |
| 桌面单次渲染耗时中位数 | 10.8 ms | 4.9 ms | −54.6% |
| 触屏单次渲染耗时中位数 | 10.8 ms | 4.7 ms | −56.5% |
| 三角面数 | 1,017,809 | 1,011,177 | 室内房间不再提交 |

耗时取每次运行预热后 9 个样本的中位数，再汇总 3–5 次运行的中位值；draw calls 与三角面数在各次运行中一致。

三项改动都保留原有视觉与编辑语义：

1. **室内按房间可见性剔除**：室内网格位于实体外壳内部，只在相机进入房间包围盒（外扩 2 场景单位）时显示；点光保留在场景中，室外照明不变。主循环、工作模式渲染和 `view.render()` 都走同一入口。
2. **学生按着色签名合批**：`createStudent` 把身体、每条腿和每条手臂内的静态网格按粗糙度、金属度等着色签名合并为带顶点色的网格，同类颜色仍取原材质的线性色值。每个学生的可见网格从约 35 个降到 6 个左右（含徽章独立材质）。
3. **组内静态合批**：`mergeStaticSiblingMeshes` 只合并同一 group 下材质、阴影标记、拾取 ID 和顶点属性布局一致的直接子网格，保留 group 变换、名字、动画节点和 `userData`；随后重新生成 `pickables`。`world` 与 `senior` 自身不参与合并，避免打乱编辑器注册的通用楼栋根节点。`flagWavers` 驱动的几何单独排除。前景树的地面接触阴影另合并为每档透明度一个 `InstancedMesh`。

固定机位用同一环境的旧基准逐像素对照：25 张全部通过阈值；除雨雪粒子机位外最大差异为 0.048%，`snow` 为 0.325%（已按粒子时间步给该机位 1% 容差），`heavy-rain` 为 1.822%（沿用 5% 容差）。`npm run test:browser`、`npm run test:mobile-map`、`npm test` 与单文件构建检查均通过。`tests/overview-perf.mjs` 的 draw calls 门槛从 5,500 收紧到 2,050，并断言室外视图不显示室内网格。

复现同一组数据：

```bash
git worktree add --detach /tmp/atlas-before efe5cba
ATLAS_PROFILE_ROOT=/tmp/atlas-before ATLAS_MEASURE_ONLY=1 npm run test:overview
npm run test:overview
```
