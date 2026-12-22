# 海南中学校园图志 · 府城校区

**中文** · [English](README_EN.md)

走进海南中学府城校区，从建筑、地图和校园日常读一座学校。图志由 Three.js 绘制，包含高中部、初中部和两区总览。

[打开在线图志](https://leonardo-f.github.io/hainan-middle-school-atlas/) · [下载单文件离线版](https://raw.githubusercontent.com/Leonardo-F/hainan-middle-school-atlas/main/hainan-middle-school.html)

![府城校区两区总览](assets/preview/refactor/fucheng-overview.jpg)

- **浏览校园**。从封面进入图志，在场景左上切换两学段和总览。用平面图定位校门、教学楼与运动场。
- **看看日常**。打开实景资料、日照和天气、自动导览、室内、学生视角、海海和巡游影片。影片与学生漫游取景位于高中部。
- **府城取景簿**。根据线索找到三个地点，在实时三维场景选角度、调整光线，拍下可下载的个人相册。取景簿停靠在场景右侧，图志不离开页面。[玩法](game/README.md)
- **共建海中（dev 试验）**。提供资料投稿入口；免费后端未配置前明确关闭，不影响离线功能。[部署与审核](docs/community.md)
- **编辑校园**。调整楼栋体量与证据说明，实时查看草稿和空间冲突。编辑器与图志共用学段、索引和机位，退出时回到打开前的状态。[编辑说明](docs/editor.md)

双击下载后的 `hainan-middle-school.html` 即可离线使用。在线版可用 `?part=junior&spot=junior-teaching`、`?part=both`、`?game=1` 或 `?editor=1` 直达。

```bash
npm ci
npm run serve
npm test
npm run build
npm run check:build
```

这是非官方数字文化项目。场景用于校园阅读。请以学校实测和现行规定为实际导航、通行与尺寸依据。两区间虚线示意历史考点图中的联系。

[精度与证据](docs/accuracy.md) · [架构](docs/architecture.md) · [贡献指南](docs/contributing.md) · [视觉回归](docs/visual-regression.md) · [许可与署名](docs/credits.md)
