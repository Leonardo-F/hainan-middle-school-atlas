# 运行架构

`index.html` 与 `css/style.css` 延续原有纸面版式。GitHub Pages 从仓库根目录发布开发入口。`build.mjs` 用 Rollup 将同一模块入口和本地字体、照片、样式写入 `hainan-middle-school.html`，`--check` 可逐字节复验。

| 层 | 模块与责任 |
| --- | --- |
| 原始校园资料 | `js/site.js` 保留高中部轮廓和地图数据，`js/fucheng-districts.js` 提供初中部的 WGS84 局部投影、模型尺寸和取景，`js/data.js` 提供地景叙事。 |
| 共享校园数据 | `js/campus-data.js` 统一两个学段的 ID、证据、道路、建筑多边形和可行走范围。X 向东，Z 向南，1 单位约 2 米。 |
| 计算与场景 | `js/core/geometry.js` 提供相交、净距、缓冲和导航校验。`core/campus-check.js` 汇总问题。`campus-accurate.js` 渲染高中部和公共照明，`features/junior-scene.js` 渲染初中部。`core/building-instances.js` 管理模型草稿变换。 |
| 交互与生命周期 | `js/main.js` 管理相机、校园范围和功能模式。`features/campus-map.js` 绘制地图，`features/diagrams.js` 显示地景示意，编辑器与取景簿各自维护交互状态。 |
| 校园体验 | `pet.js`、`weather.js`、`interiors.js`、`film.js` 继续提供原有体验。 |

切换学段通过同一个场景根节点的可见性完成。两个模式共用画布并保存原相机和操作状态；桌面端面板停靠在场景右侧，场景保持可见，竖屏手机在品牌栏下使用场景在上、面板在下的分栏。模式内切换学段同步按钮、索引、地图与编辑器选择，但不移动相机。编辑器预览只变换现有模型。关闭编辑器恢复矩阵，局部草稿仍留在编辑器内。新增校区时在 `campuses.js` 注册校园资料和场景构建器。府城的特殊建筑、室内和影片仍用专用模型，可以逐栋迁移。
