/**
 * 海南中学 · 府城校区（高中部）
 * 地景索引与叙事文本 —— 府城校区的「内容层」数据。
 *
 * 数据分层（多校区扩展约定）：
 *   1. 本文件 = 某个校区的叙事与元信息（校区身份、地标、导览顺序、文献来源、取景与主题）。
 *      可从纯数据的空间层读取地标锚点，仍可在 Node 中直接 import 做校验。
 *   2. js/site.js = 同一校区的空间数据（OSM 轮廓、建筑、道路、运动场；1 场景单位 ≈ 2 米，北 = -z）。
 *   3. js/campuses.js = 校区注册表：把内容层 + 空间层 + 场景声明组装成 campus 条目，
 *      并负责 ?campus=<id> 解析、默认回退与 validateCampus 校验。
 *   4. js/campus-accurate.js = 当前唯一的场景构建器（仍硬编码府城校区内容，解耦步骤见 docs/campuses.md）。
 *
 * 空间骨架参考 OpenStreetMap 建筑轮廓、运动场与出入口数据（ODbL），
 * 在本地场景坐标中重建；部分建筑体量与细部为写意简化，不是测绘成果。
 *
 * 兼容性：main.js 目前仍直接 import { CAMPUS, LANDMARKS, TOUR_ORDER, SOURCES }，
 * 这些旧导出保持不变；新增的 FUCHENG_CAMPUS 是「campus 条目」数据（缺 site / scene，
 * 由 js/campuses.js 注入），CAMPUS_META 是校区身份字段的单一来源。
 */
import { ART_BUILDING, TAORAN_LOCATION } from './site.js';
import { JUNIOR_GATE, JUNIOR_SITE, JUNIOR_TRACK } from './fucheng-districts.js';

const [juniorX, juniorZ] = JUNIOR_SITE.center;
const [juniorGateX, juniorGateZ] = JUNIOR_GATE.point;
const [juniorTeachingX, juniorTeachingZ] = JUNIOR_SITE.buildings.find(({ id }) => id === 'teaching').obb.center;
const [juniorFieldX, juniorFieldZ] = JUNIOR_TRACK.center;
const juniorExamPhotos = {
  label: '海拔新闻：2026 年中考现场（题字墙、临街立面）',
  url: 'https://newscdn.hndnews.com/hb/html/mobile/750833.html'
};
const juniorArrivalPhotos = {
  label: '海拔新闻：2026 年新生报到（照片及短视频入口）',
  url: 'https://www.hndnews.com/p/757535.html'
};
const juniorArrivalGuide = {
  label: '海南中学 2026 级初一入学指南（海口本地宝转载）',
  url: 'https://haikou.bendibao.com/news/2026824/84871.shtm'
};
const juniorGateDonation = {
  label: '海南中学官网：【2013感动海中人物奖】许书新（捐建初中部校门与围墙）',
  url: 'https://www.haizhong.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=61e2363dd40e49f09935ec9d26f2e80e&columnId=d59138bf276547b798d94379ae4ce06d'
};
const juniorExamPlan = {
  label: '中国计算机学会 2021 年考点平面图：府城初、高中部及当年通道示意',
  url: 'https://noi.ccf.org.cn/gs/xw/hn/2021-10-22/745653.shtml'
};
const juniorSchoolCharter = {
  label: '海南中学学校章程：校训「尚德、睿智、唯实、创新」',
  url: 'https://www.haizhong.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=f0f8f90020884bd1a546b590d86747d5&columnId=bb39a64e6d4445d988a5f58de947ff9c'
};
const juniorImagery = {
  label: 'Esri World Imagery：府城初中部田径场、活动带与坡屋顶附属楼影像',
  url: 'https://doc.arcgis.com/en/data-appliance/latest/imagery-elevation/world-imagery.htm'
};
const taoranReport = {
  label: '海南中学《校园文化景观》：一池两馆三园、陶然亭与各园（2013-10-28 校园网原文，公众号转载）',
  url: 'https://mp.weixin.qq.com/s?__biz=MzA3Njc3NTkzOA==&mid=2651134334&idx=2&sn=27a422563d90a714846bdd0971957efb'
};
const taoranPhotoSource = {
  label: '海南中学官网《学校简介》：府城校区陶然亭',
  url: 'https://www.haizhong.edu.cn/haizhong/xxgk/xxjj/index.html'
};
const taoranGpsPhoto = {
  label: '2023 年校友实拍（美篇）：陶然亭亭额、楹联与亭前植物，照片 GPS 用于近似定位',
  url: 'https://www.meipian.cn/4xrhbcab'
};
const openDayPlan2024 = {
  label: '海南中学 2024 年中考招生开放日公告：府城校区参观地点与活动地点平面图',
  url: 'https://www.haizhong.edu.cn/haizhong/2024-06/25/article_2024062517592495788.html'
};
const landscape2024 = {
  label: '海南中学校园景观简介：一池两馆三园、榄仁树与太湖石（2024-03-12）',
  url: 'https://www.haizhong.edu.cn/haizhong/2024-03/12/article_2024031210465816950.html'
};
const linYuhao2021 = {
  label: '海南日报《雕塑大师林毓豪与海南中学的往事》（2021-10-18）：三件校园雕塑的名称与作者',
  url: 'https://www.hinews.cn/news/system/2021/10/18/032633202.shtml'
};

/* ------------------------------------------------------------------ */
/*  校区身份（campus identity）                                        */
/*  所有「校区级」元信息的单一来源；新增校区时复制本结构即可。          */
/* ------------------------------------------------------------------ */

export const CAMPUS_META = {
  /** URL slug：?campus=fucheng。小写字母 / 数字 / 连字符，全局唯一。 */
  id: 'fucheng',
  /** active = 已上线可渲染；planned = 仅有元数据（明确未上线）。 */
  status: 'active',
  /** 校区切换器中的排序（府城 = 1，未来新校区依次递增）。 */
  order: 1,
  /** 学校名（跨校区共享）。 */
  school: '海南中学',
  /** 校区名（同一学校下的区分名）。 */
  name: '府城校区',
  division: '初中部与高中部',
  /** 大字标题 / 小地图标注用的短名。 */
  shortName: '府城',
  schoolEn: 'HAINAN MIDDLE SCHOOL',
  en: 'FUCHENG CAMPUS',
  shortEn: 'FUCHENG',
  address: '海口市琼山区府城街道大路街 187 号',
  founded: '1923',
  /** 地理定位；与 js/site.js 的 SITE.center（[lng, lat]）保持一致。 */
  location: {
    city: '海口',
    district: '琼山',
    lng: 110.342611,
    lat: 19.9978342
  },
  summary: '海南中学府城校区的高中部与初中部沿高登西街展开。初中部可独立查看校门、教学楼中庭与田径场。'
};

/* ------------------------------------------------------------------ */
/*  旧版兼容导出（main.js 仍在直接使用）                               */
/* ------------------------------------------------------------------ */

export const CAMPUS = {
  name: CAMPUS_META.school,
  campus: CAMPUS_META.name,
  en: CAMPUS_META.schoolEn,
  enCampus: CAMPUS_META.en,
  address: CAMPUS_META.address,
  founded: CAMPUS_META.founded,
  overview: {
    // 场景卡片（设计画幅 1151×842 ≈ 1.371）中的概览取景：校园占宽约 88%、
    // 垂直居中，顶部留白给场景标题，底部不被控制条压住。
    position: [-150, 260, -230],
    target: [0, 0, -12],
    fov: 34
  },
  top: {
    position: [0, 390, 45],
    target: [0, 0, 0],
    fov: 39
  }
};

export const LANDMARKS = [
  {
    id: 'gate',
    index: '01',
    name: '校门',
    en: 'THE NORTH GATE',
    kind: '西北门 · 牌楼',
    year: '1988 / 按原貌扩建',
    anchor: [-39.3, 5.6, -74.31],
    camera: { position: [-50.9, 9.3, -91.8], target: [-39, 2.4, -74], fov: 38 },
    map: [-39.3, -74.31],
    diagram: 'gate',
    photo: {
      src: 'assets/photos/gate.jpg',
      kind: 'photo',
      caption: '校门 · 大路街一侧的四柱三间绿瓦牌楼。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '四柱三间，绿瓦飞檐。',
    description:
      '牌楼式校门位于校园西北侧、大路街入口附近，与凤栖堂、衍林堂所在的历史建筑片区相邻。四柱三间、绿瓦飞檐，门额上的「海南中学」四字出自古文字学家、书法家商承祚之手。1988 年海南建省后，校门按原有风貌扩建，成为府城校园最凝练的门面。',
    facts: [
      ['形制', '四柱三间 · 牌楼'],
      ['题额', '商承祚'],
      ['沿革', '1988 按原貌扩建']
    ]
  },
  {
    id: 'fengqi',
    index: '02',
    name: '凤栖堂',
    en: 'FENGQI HALL',
    kind: '省级文保 · 1934',
    year: '1934',
    anchor: [-46.3, 5.25, -50.2],
    camera: { position: [-34, 8.8, -32.1], target: [-46.2, 2.2, -50.5], fov: 38 },
    map: [-46.3, -50.2],
    diagram: 'fengqi',
    photo: {
      src: 'assets/photos/fengqi.jpg',
      kind: 'photo',
      caption: '凤栖堂 · 绿琉璃瓦、红柱白墙与两层前廊。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '红柱白墙，绿琉璃瓦，夫子像静立庭前。',
    description:
      '凤栖堂建成于 1934 年 9 月，由旅泰华侨韩裕准捐资，以其父韩凤栖之名命名。建筑面宽 22.1 米、进深 12.5 米，绿琉璃瓦、红黄檐柱、白色墙面与黄色琉璃透花栏板相映，是一座融合海南传统与上世纪二三十年代南洋风格的中西合璧建筑。庭前立夫子像，地面为灰色石板铺装。2015 年被公布为海南省文物保护单位。',
    facts: [
      ['建成', '1934 年 9 月'],
      ['尺度', '面宽 22.1 m'],
      ['庭前', '夫子像 · 灰石铺地']
    ]
  },
  {
    id: 'yanlin',
    index: '03',
    name: '衍林堂',
    en: 'YANLIN HALL',
    kind: '纪念 · 公共集会',
    year: '北门内侧',
    anchor: [-0.3, 7.3, -80.7],
    camera: { position: [14.3, 7.6, -65], target: [0, 2.2, -81], fov: 43.8 },
    map: [-0.3, -80.7],
    diagram: 'yanlin',
    photo: {
      src: 'assets/photos/yanlin.jpg',
      kind: 'photo',
      caption: '衍林堂 · 二层绿瓦屋顶、红柱廊与门前铜像。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '以首任校长钟衍林为名。',
    description:
      '衍林堂位于校园北门内侧，与凤栖堂同处府城校园的历史建筑片区。堂名取自海南中学首任校长钟衍林；校史中，堂前的「春风化雨——钟衍林和学生们」铜像定格了这位教育家与学生亲切交谈的场景。从开学典礼到校内公共事务，这里承载着一代代海中人关于仪式与共同记忆的片段。',
    facts: [
      ['命名', '首任校长钟衍林'],
      ['门前', '钟衍林与学生们铜像'],
      ['功能', '集会 · 讲演']
    ]
  },
  {
    id: 'hall1',
    index: '04',
    name: '主教学楼',
    en: 'MAIN TEACHING HALL',
    kind: '教学主楼 · 连廊',
    year: '校园中部',
    anchor: [-0.4, 8.1, -30.7],
    camera: { position: [-46, 29, -79], target: [-0.4, 5.8, -34.1], fov: 47 },
    map: [-0.4, -30.7],
    diagram: 'teaching',
    photo: {
      src: 'assets/photos/hall1-aerial.jpg',
      kind: 'photo',
      caption: '主教学楼与楼前广场俯拍 · 太湖石位于中轴前场。',
      credit: '图：用户提供的航拍照片，2026'
    },
    summary: '五段红瓦屋面、三间石柱门廊。前有太湖石与榄仁树，后接学园。',
    description:
      '主教学楼（一号教学楼）朝向北门，前立面由白墙、深色石材基座和两座带拱窗的竖塔组成。中央红瓦门廊前是宽阶和嵌红砖边线的广场。沿校门至主楼的轴线可看到「虎踞龙盘」太湖石，旁边是百年大叶榄仁。楼后两侧连廊通往办公楼，之间围出学园。2024 年开放日平面图把主楼一层两端标为校史馆与国粹馆。',
    facts: [
      ['类型', '教学主楼'],
      ['层数', '五层'],
      ['一层', '校史馆 · 国粹馆（2024 平面图标注）'],
      ['标志', '虎踞龙盘太湖石 · 学园']
    ],
    references: [openDayPlan2024]
  },
  {
    id: 'science',
    index: '05',
    name: '科学馆',
    en: 'SCIENCE HALL',
    kind: '教学实验 · 弧形窗带',
    year: '教学组团',
    anchor: [37.3, 11.2, -15.8],
    camera: { position: [32.6, 12.4, -32.7], target: [35, 4.3, -13.8], fov: 59 },
    map: [37.3, -15.8],
    diagram: 'footprint',
    photo: {
      src: 'assets/photos/science.jpg',
      kind: 'photo',
      caption: '科学馆弧面与绿色入口雨棚，摄于 2013 年。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '弧形横窗、贯通的玻璃楼梯间和绿色雨棚。',
    description:
      '科学馆位于办公楼东南侧，可由连廊到达。弧形立面由浅色横带与深色窗带交替组成，正面玻璃楼梯间上方有凸出的梯房，入口有低矮的绿色雨棚。艺术楼在东南侧，三号教学楼在南侧。',
    facts: [
      ['功能', '实验教学'],
      ['立面', '弧形横窗 · 玻璃楼梯间'],
      ['位置', '教学组团中部']
    ]
  },
  {
    id: 'gym',
    index: '06',
    name: '体育馆',
    en: 'GYMNASIUM',
    kind: '体育 · 大跨度屋盖',
    year: '校园西南',
    anchor: [-49.3, 7.4, 29.1],
    camera: { position: [-20, 10.6, 1.6], target: [-42, 2.6, 19], fov: 52 },
    map: [-49.3, 29.1],
    diagram: 'gym',
    photo: {
      src: 'assets/photos/gym.jpg',
      kind: 'photo',
      caption: '从篮球场看体育馆，蓝色横窗下能看到一排斜撑。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '篮球场侧有一整道蓝色横窗，窗台下是一排斜撑。',
    description:
      '体育馆位于运动场与篮球场之间。球场侧参考 2013 年校园照片，表现浅色外墙、蓝色连续窗带、突出的窗台和下方斜撑。另一侧的入口雨棚、台阶与门额可从运动场方向看见。整体采用近似矩形的平屋面表现。',
    facts: [
      ['类型', '大跨平屋面体育馆'],
      ['位置', '运动场与球类场之间'],
      ['记忆', '华侨兴学的体育传统']
    ]
  },
  {
    id: 'field',
    index: '07',
    name: '运动场',
    en: 'SPORTS FIELD',
    kind: '奔跑 · 校园西侧',
    year: '校园西侧',
    anchor: [-84.4, 1.2, -12.2],
    camera: { position: [-124, 10, -26], target: [-92, 0.8, -11], fov: 48.3 },
    map: [-84.4, -12.2],
    diagram: 'field',
    photo: {
      src: 'assets/photos/field.jpg',
      kind: 'photo',
      caption: '运动场 · 红色环形跑道与中央球场。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '一圈红土色，收住校园的呼吸。',
    description:
      '运动场沿校园西侧展开，是府城校区最大的一片开阔地。环形跑道围住中央球场，四周被教学楼、体育馆与树木环绕。场边直道上是主席台与长条看台，校运会与校庆的主会场就在这里；主席台前缘外侧立着一根国旗旗杆（位置与高度无影像证据，为写意布置）。清晨的列队、傍晚的慢跑、球场边的欢呼都在这里发生；它也是整个校园图景中最容易辨认的一块颜色。',
    facts: [
      ['类型', '环形跑道 · 球场'],
      ['场边', '主席台与看台 · 校庆主会场'],
      ['时刻', '清晨与傍晚']
    ]
  },
  {
    id: 'tree',
    index: '08',
    name: '百年古树',
    en: 'CENTENNIAL TREE',
    kind: '古树 · 石桌石凳',
    year: '逾百年',
    anchor: [-1.41, 7.2, -48.44],
    camera: { position: [12, 8, -62], target: [-2, 2.2, -47], fov: 42.7 },
    map: [-1.41, -48.44],
    diagram: 'tree',
    photo: {
      src: 'assets/photos/tree.jpg',
      kind: 'photo',
      caption: '百年大叶榄仁 · 树下石桌石凳与主楼前广场。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '巨大树冠下，石桌石凳围成一处阴凉。',
    description:
      '这株百年古树与 主教学楼前的「虎踞龙盘」太湖石排在同一行，位于校门左侧、主楼的右前方。校史资料曾记为「大叶榄仁」；现场树冠巨大、气根垂落，许多校友把它看作校园里的大榕树。树下围着石桌石凳，是课间与傍晚最自然的一处停留。三维模型按巨大榕状古树表现，并补上石桌石凳。',
    facts: [
      ['树龄', '逾百年'],
      ['形态', '巨大榕状树冠'],
      ['树下', '石桌石凳']
    ]
  },
  {
    id: 'hall2',
    index: '09',
    name: '办公楼',
    en: 'OFFICE BUILDING',
    kind: '教师办公 · 原2号教学楼',
    year: '校园中部',
    anchor: [11.3, 7.0, -15.5],
    camera: { position: [-14, 29, 15], target: [9, 3.2, -17], fov: 49 },
    map: [11.3, -15.5],
    diagram: 'footprint',
    photo: {
      src: 'assets/photos/hall2.jpg',
      kind: 'photo',
      caption: '办公楼在画面右侧。白色连廊横跨庭院，通往主教学楼。',
      credit: '图：B站《海南中学！！来自上帝视角》，2018，00:34',
      source: 'https://www.bilibili.com/video/BV16W411N7iR/?t=34'
    },
    summary: '主教学楼东南侧的长条建筑，现作教师办公楼。',
    description:
      '办公楼（原 2 号教学楼）与主教学楼平行。朝学园的一侧设有开敞外廊，连续的浅色柱列和栏板遮住后退的房间外墙。两条浅色平顶连廊跨过学园接向主教学楼，另一条连廊通往科学馆。校友提供的三维漫游视频显示前两条为多层开敞柱廊；模型按现有办公楼四层估绘，不代表精确层数。',
    facts: [
      ['类型', '教师办公楼'],
      ['前身', '原2号教学楼'],
      ['位置', '主教学楼东南侧']
    ]
  },
  {
    id: 'hall3',
    index: '10',
    name: '3号教学楼',
    en: 'TEACHING HALL 03',
    kind: '教学组团 · 三列横翼',
    year: '校园南侧',
    anchor: [38.2, 7.6, 29.4],
    camera: { position: [17, 43, 68], target: [27, 3.2, 30], fov: 47 },
    map: [38.2, 29.4],
    diagram: 'footprint',
    photo: {
      src: 'assets/photos/hall3.jpg',
      kind: 'reference',
      caption: '教学区旧照。三号教学楼的平面见上方轮廓图。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '长廊串起三列横翼，三面屋顶俯瞰可辨。',
    description:
      '三号教学楼位于科学馆南侧、艺术楼西侧。OpenStreetMap 和卫星图上可见一条纵向长廊连着三个向西伸出的横翼。模型采用浅色平屋面，外窗与层高为近似表现。',
    facts: [
      ['布局', '三列横翼 · 一条长廊'],
      ['屋面', '浅色平屋面'],
      ['位置', '科学馆南侧']
    ]
  },
  {
    id: 'art',
    index: '11',
    name: '艺术楼',
    en: 'ART BUILDING',
    kind: '艺术教育 · 多翼建筑',
    year: '2015 / 设计',
    anchor: [ART_BUILDING.center[0], 11.9, ART_BUILDING.center[1]],
    camera: { position: [43, 31, -29], target: [61.2, 4.1, 18.7], fov: 49 },
    map: ART_BUILDING.center,
    diagram: 'footprint',
    photo: {
      src: 'assets/photos/art.jpg',
      kind: 'photo',
      caption: '艺术楼航拍。红瓦环绕平顶，多翼围出凹入的前庭。',
      credit: '图：B站《海南中学！！来自上帝视角》，2018，01:39',
      source: 'https://www.bilibili.com/video/BV16W411N7iR/?t=99'
    },
    summary: '高低错落的浅色楼翼，红瓦沿平屋面收边。',
    description:
      '艺术楼位于科学馆东南侧、三号教学楼东侧。卫星图与航拍可辨认四段屋面和凹入的前庭。三维模型据此组织体量，再参考设计方案表现浅色饰面、挑高竖窗和红瓦入口。设计单位公布的建筑面积约 7000 平方米、高约 23.5 米，现状具体层数与细部尺寸有待核实。',
    facts: [
      ['设计', '2015'],
      ['设计指标', '约 7000 m² · 高约 23.5 m'],
      ['平面', '航拍与卫星图估绘']
    ]
  },
  {
    id: 'stream',
    index: '12',
    name: '砚池',
    en: 'INKSTONE POND',
    kind: '水庭 · 一池两馆三园',
    year: '校园文化景观',
    anchor: [ART_BUILDING.garden.center[0], 2.6, ART_BUILDING.garden.center[1]],
    camera: { position: [71, 9, -17], target: [59.3, 1.0, -8.0], fov: 44 },
    map: ART_BUILDING.garden.center,
    diagram: 'water',
    photo: {
      src: 'assets/photos/stream.jpg',
      kind: 'photo',
      caption: '砚池 · 池畔「砚池」题石与水庭。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '科学馆东南侧的水庭；池畔立石题「砚池」，寄意流觞曲水。',
    description:
      '砚池是海南中学「一池两馆三园」中的「一池」，位于科学馆实验大楼东南侧、艺术楼旁。2013 年的校方文章记它由一处旧喷泉改造，参照砚台形状；池边配镶《兰亭序》「流觞曲水」图案，池畔立石题刻「砚池」（见左侧 2013 年照片）。三维场景以五段蜿蜒水面、石岸、小石桥与题石表现这处水庭；水形、题石位置与植物为写意。',
    facts: [
      ['类别', '一池两馆三园 · 一池'],
      ['位置', '科学馆东南侧 · 艺术楼旁'],
      ['由来', '旧喷泉改造 · 仿砚台形状'],
      ['题名', '砚池 · 流觞曲水纹样']
    ],
    references: [taoranReport, landscape2024]
  },
  {
    id: 'hand',
    index: '13',
    name: '摇篮·爱',
    en: 'CRADLE OF LOVE',
    kind: '校园雕塑 · 林毓豪',
    year: '建校 70 周年',
    anchor: [21, 2.05, -8],
    camera: { position: [17.5, 1.8, -4], target: [21, 0.9, -8], fov: 40 },
    map: [21, -8],
    diagram: 'sculpture',
    photo: {
      src: 'assets/photos/hand.jpg',
      kind: 'photo',
      caption: '《摇篮·爱》· 一双巨手托起读书的学生。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '一双巨手托起读书的学生；林毓豪为建校七十周年所作。',
    description:
      '这组曾被称为「手形雕塑」的作品，是雕塑家林毓豪为海南中学建校 70 周年创作的《摇篮·爱》。两只向上的手掌围成一个小小的空间，中间坐着读书的学生。2021 年海南日报报道把它与《文化·春天》《大脑·感觉》并列为林毓豪留在海中的三件作品。雕塑周围是低矮花坛与步道，位于主楼到 3 号教学楼之间的教学庭院。',
    facts: [
      ['作者', '林毓豪'],
      ['缘起', '建校 70 周年（1993）'],
      ['类型', '石雕 · 巨手与读书学生'],
      ['同批作品', '《文化·春天》《大脑·感觉》']
    ],
    references: [linYuhao2021]
  },
  {
    id: 'study',
    index: '14',
    name: '学园',
    en: 'STUDY GARDEN',
    kind: '校园文化景观',
    year: '2015 校园景观',
    anchor: [7.0, 2.6, -25.6],
    camera: { position: [30, 26, -36], target: [7, 0, -25.6], fov: 45 },
    map: [7.0, -25.6],
    diagram: 'garden',
    photo: {
      src: 'assets/photos/study.jpg',
      kind: 'photo',
      caption: '学园 · 1、2 号教学楼之间的浅色铺地与双红环图案。',
      credit: '图：B站《航拍海中》截图，2023',
      source: 'https://www.bilibili.com/video/BV1uC4y1J7jR'
    },
    summary: '主教学楼与办公楼之间的「学」字铺地庭院。',
    description:
      '学园位于主教学楼与办公楼之间，是 2015 年校园文化景观改造形成的「一池两馆三园」之一。庭院以大面积的浅色铺地为主，中央是一方写有「学」字的方场；此处没有建筑与乔木，只用铺地和压边石界出安静的一方院落，是从主楼穿向后侧建筑的一处停留（形制据用户 2026-11 的现场描述；铺地「学」字沿用项目既有的程序化贴图，非测绘）。',
    facts: [
      ['类型', '文化庭院'],
      ['铺地', '「学」字方场'],
      ['环境', '无建筑、无乔木'],
      ['位置', '主教学楼与办公楼之间']
    ]
  },
  {
    id: 'taoran',
    index: '15',
    name: '陶然亭',
    en: 'TAORAN PAVILION',
    kind: '校园亭 · 思园',
    year: '校园景观',
    anchor: [TAORAN_LOCATION[0], 2.9, TAORAN_LOCATION[1]],
    camera: { position: [-15.84, 2.0, -58.22], target: [-12.78, 1.5, -52.83], fov: 40 },
    map: TAORAN_LOCATION,
    diagram: 'pavilion',
    photo: {
      src: 'assets/photos/taoranting.jpg',
      kind: 'photo',
      caption: '陶然亭 · 一号教学楼与北门之间的思园方亭。',
      credit: '图：海南中学官网《学校简介》，2024',
      source: taoranPhotoSource.url
    },
    summary: '思园里的方亭，绿瓦红柱，亭额与柱联相映。',
    description:
      '陶然亭位于一号教学楼与北门之间、校门东侧的思园里。2013 年的校园文化景观报道记它「是海中校园里唯一的一个亭子」，亭上悬两幅对联；2023 年校友实拍中，正面柱上可辨「自古無邪以養正氣 / 迄今有心而育真人」，亭额由右至左题「陶然亭」。模型按 2023 年照片与学校简介照片表现方亭、绿琉璃瓦攒尖顶、红柱、坐凳、柱联与台阶；位置取照片 GPS 的近似值，柱距、亭高、题字笔形与周边植栽为写意，不是测绘。',
    facts: [
      ['位置', '一号教学楼与北门之间 · 思园'],
      ['形制', '方亭 · 绿琉璃瓦攒尖顶'],
      ['亭额', '陶然亭（右读）'],
      ['柱联', '自古無邪以養正氣 / 迄今有心而育真人']
    ],
    references: [taoranReport, taoranGpsPhoto, taoranPhotoSource]
  },
  {
    id: 'southgate',
    index: '16',
    name: '南门',
    en: 'THE SOUTH GATE',
    kind: '南入口 · 日常通行',
    year: '2015 落成',
    anchor: [57.13, 4.5, 84.34],
    camera: { position: [71, 7, 99], target: [57, 2.6, 84], fov: 39.3 },
    map: [57.13, 84.34],
    diagram: 'gate',
    photo: {
      src: 'assets/photos/southgate.jpg',
      kind: 'reference',
      caption: '南门按北门同款形制推定；图为北门实景。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '南侧的城市界面，也是日常出入的一侧。',
    description:
      '南门位于校园南侧，开向海中后街，往南接入高登西街，2015 年 5 月 30 日竣工落成。与作为历史门面的西北门相比，南门更接近日常：上学、通勤、搬运与离校，都在这条更生活化的入口上发生。其形制参照北门（四柱三间、绿瓦顶）推定，不设石狮；目前没有公开影像可供核对，三维表现为写意呈现。',
    facts: [
      ['方位', '校园南侧'],
      ['落成', '2015-05-30'],
      ['形制', '参照北门 · 无石狮（写意）']
    ]
  },
  {
    id: 'stone',
    index: '17',
    name: '虎踞龙盘',
    en: 'TIGER-DRAGON STONE',
    kind: '太湖石 · 2012',
    year: '2012',
    anchor: [-11.49, 1.9, -43.24],
    camera: { position: [-19.5, 4.5, -51.5], target: [-11.49, 1.8, -43.24], fov: 42 },
    map: [-11.49, -43.24],
    diagram: 'stone',
    photo: {
      src: 'assets/photos/stone.jpg',
      kind: 'photo',
      caption: '「虎踞龙盘」太湖石 · 主教学楼前广场。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '九十三吨太湖石，虎踞龙盘，捷报频传。',
    description:
      '主教学楼前广场上的太湖石，由82届初中、85届高中校友捐赠，重约93吨。石形如虎似龙，题字「虎踞龙盘，捷报频传」出自书法家吴东民之手。它与同一排的百年古树、石桌石凳一起，构成主楼前最重要的一处校园文化景观。',
    facts: [
      ['捐赠', '82届初中 · 85届高中校友'],
      ['重量', '约 93 吨'],
      ['题字', '虎踞龙盘 · 捷报频传']
    ]
  },
  {
    id: 'confucius',
    index: '18',
    name: '夫子像',
    en: 'CONFUCIUS STATUE',
    kind: '凤栖堂前 · 雕像',
    year: '凤栖堂前',
    anchor: [-42.08, 2.5, -45.1],
    camera: { position: [-35.0, 3.2, -38.0], target: [-42.08, 1.2, -45.1], fov: 46.1 },
    map: [-42.08, -45.1],
    diagram: 'statue',
    photo: {
      src: 'assets/photos/confucius.jpg',
      kind: 'photo',
      caption: '夫子像 · 凤栖堂前庭院中轴。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '凤栖堂前中轴，双手交叠、长须垂胸的夫子像。',
    description:
      '凤栖堂庭院中轴、台基之外的步道上立一尊夫子像，距建筑门口约 10 米（2026-11 按用户要求再后移），是 2023 年百年校庆影像中位置与朝向最清晰的一处雕像：双手交叠于胸前，长须垂落，深色铜质，面朝庭院方向，背后是绿琉璃瓦和红柱白墙。庭院采用灰色石板铺地，与塑像、修剪整齐的灌木共同形成一处安静的纪念空间。凤栖堂与校门之间还留有球场活动场地（《凤栖堂修缮工程方案设计》总平面图 1:500）。',
    facts: [
      ['位置', '凤栖堂前中轴 · 台基外'],
      ['形象', '双手交叠 · 长须'],
      ['庭院', '灰色石板铺地']
    ]
  },
  {
    id: 'bronze',
    index: '19',
    name: '春风化雨铜像',
    en: 'SPRING BREEZE BRONZE',
    kind: '衍林堂前 · 群像',
    year: '衍林堂前',
    anchor: [6.6, 2.4, -72.3],
    camera: { position: [13, 3.2, -64.5], target: [6.6, 1.2, -72.3], fov: 46.1 },
    map: [6.6, -72.3],
    diagram: 'statue',
    photo: {
      src: 'assets/photos/bronze.jpg',
      kind: 'photo',
      caption: '「春风化雨」铜像 · 衍林堂前。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '钟衍林校长与学生们的一组铜像。',
    description:
      '衍林堂前中轴、台阶外广场上的「春风化雨——钟衍林和学生们」群像，由 5 人坐立组合而成，定格了海南中学首任校长钟衍林与学生亲切交谈的场景。铜像立在灰色石质基座上，面朝庭院，背后是衍林堂的柱廊和绿瓦屋顶。',
    facts: [
      ['人物', '钟衍林与学生们'],
      ['构成', '5 人群像'],
      ['题名', '春风化雨']
    ]
  },
  {
    id: 'stand',
    index: '20',
    name: '主席台与看台',
    en: 'GRANDSTAND',
    kind: '操场 · 蓝黄阶梯',
    year: '校庆主会场',
    anchor: [-60, 5.5, 2],
    camera: { position: [-76, 9, -2], target: [-60, 2, 2], fov: 44 },
    map: [-60, 2],
    diagram: 'field',
    photo: {
      src: 'assets/photos/stand.jpg',
      kind: 'photo',
      caption: '主席台与看台 · 下蓝上黄的阶梯与白色顶棚。',
      credit: '图：B站《百年校庆宣传片》截图，2023',
      source: 'https://www.bilibili.com/video/BV1dh4y117nV'
    },
    summary: '操场东南直道边的长条看台，主席台居中。',
    description:
      '看台沿操场东南直道布置，位于体育馆与跑道之间：阶梯坐席下段蓝色、上段黄色，共 10 级台阶，上方是白色薄顶棚与细柱；主席台居中，与看台连成一体，校运会与校庆时作为主会场。国旗（仅国旗）立在主席台前缘外（旗杆位置无影像证据，为写意布置）。三维形制按 2023 年校庆影像与卫星复核重建，尺度为场景推演。',
    facts: [
      ['位置', '操场东南直道 · 体育馆与跑道之间'],
      ['看台', '下蓝上黄 · 白顶棚 · 10 级台阶'],
      ['主席台', '居中 · 校庆主会场'],
      ['旗杆', '仅国旗（写意）']
    ]
  },
  {
    id: 'library',
    index: '21',
    name: '图书馆',
    en: 'LIBRARY',
    kind: '文化建筑 · 穹顶',
    year: '校园北缘',
    anchor: [24, 7.0, -72],
    camera: { position: [-2, 13, -44], target: [24, 3, -72], fov: 42 },
    map: [24, -72],
    diagram: 'main',
    photo: {
      src: 'assets/photos/library.jpg',
      kind: 'reference',
      caption: '图书馆一带实景参考；白瓷砖、绿色窗带与雨棚。',
      credit: '图：海南中学官网校园风景图集，2013（陈小雄 摄）',
      source: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
    },
    summary: '三层白瓷砖、银色穹顶的图书馆。',
    description:
      '图书馆位于校园北缘偏东、衍林堂以东一带，是一座三层白瓷砖建筑：横向通长的绿色玻璃窗带、首层绿色雨棚柱廊、入口拱形门斗与宽台阶，屋顶右端有一座银色金属穹顶圆塔。该建筑未见于 OpenStreetMap 建筑轮廓，当前三维位置与轮廓为根据 2023 年校庆影像与卫星图推测的写意位置（置信度中低，非测绘）；馆舍年代、面积与馆藏等信息尚无可靠公开资料，未在文案中编造。',
    facts: [
      ['形制', '白瓷砖 · 绿色玻璃窗带'],
      ['标志', '银色穹顶圆塔'],
      ['位置', '校园北缘 · 衍林堂以东（推测）']
    ]
  },
  {
    id: 'classroom',
    index: '22',
    name: '高三拾伍班',
    en: 'SENIOR 3 · CLASS 15',
    kind: '室内 · 主教学楼顶楼',
    year: '日常',
    indoor: true,
    marker: false,
    anchor: [11.39, 8.04, -39.7],
    cameraKey: 'mainHallClassroomBack',
    camera: { position: [10.03, 7.93, -40.32], target: [13.24, 7.73, -41.23], fov: 62 },
    map: [11.39, -39.7],
    diagram: 'main',
    photo: {
      src: 'assets/photos/classroom.jpg',
      kind: 'photo',
      caption: '高三拾伍班 · 后排储物柜、海洋主题壁画、蓝色课桌与长方体木书柜。',
      credit: '图：用户提供的教室实景照片，2026'
    },
    summary: '顶楼左翼的教室；后排一整面储物柜，课桌面向黑板。',
    description:
      '主教学楼顶楼、面向大门左侧的一间标准教室，班牌为高三拾伍班。后排沿墙是一整排白色储物柜，柜门上有校徽圆标；柜顶是学生手绘的海洋主题壁画，尽头立着一座长方体木书柜，正面中央有一个三角形装饰。蓝色课桌按顺时针 90° 朝向黑板一侧，桌上堆着课本与练习册；窗边挂着绿色窗帘，午后的光落在浅色地砖上。站在教室前侧回看，正好看见这一排属于「十五班」的日常。',
    facts: [
      ['班级', '高三拾伍班'],
      ['位置', '主教学楼顶楼 · 面向大门左侧'],
      ['后排', '储物柜 · 海洋壁画 · 木书柜'],
      ['观察', '定点环视 · 拖动 360°']
    ]
  },
  {
    id: 'junior',
    index: '23',
    name: '初中部',
    en: 'JUNIOR DIVISION',
    kind: '府城校区 · 教学区与田径场',
    anchor: [juniorX, 7, juniorZ],
    camera: {
      position: [juniorX - 15, 190, juniorZ + 151],
      target: [juniorX, 0, juniorZ + 8],
      fov: 39
    },
    map: JUNIOR_SITE.center,
    diagram: 'junior',
    summary: '初中部在高中部西南侧，主入口朝向高登西街。',
    description: '从临街题字墙进入，前方是教学楼与中庭，田径场在教学楼西侧。校界与建筑轮廓综合公开地图、影像与 2021 年考点图；考点图在初中部列出两处「初中部教学区」、办公楼、实验楼、学生宿舍与第二食堂。两区总览中的「高初中通道」取意于历史考点图，轴线为示意，实际走向与通行现状待核实。',
    facts: [
      ['位置', '高中部西南侧'],
      ['参观节点', '初中部大门 · 教学楼与中庭 · 田径场'],
      ['2021 考点图', '初中部教学区（两处）· 办公楼 · 实验楼 · 学生宿舍 · 第二食堂'],
      ['待核实', '各楼层数、三栋坡屋顶附属楼与宿舍/第二食堂的对应关系、跑道道数与通道现状']
    ],
    references: [juniorExamPlan, juniorArrivalPhotos, juniorExamPhotos, juniorImagery]
  },
  {
    id: 'junior-gate',
    index: '24',
    name: '初中部大门',
    en: 'JUNIOR ENTRANCE',
    kind: '高登西街 · 校门',
    anchor: [juniorGateX, 2.8, juniorGateZ],
    camera: {
      position: [juniorGateX + 7, 7, juniorGateZ + 20],
      target: [juniorGateX, 1.1, juniorGateZ - 1.7],
      fov: 38
    },
    map: JUNIOR_GATE.point,
    diagram: 'junior',
    summary: '临街浅色照壁上的红字「夢中南海」，旁边是伸缩门与门卫房。',
    description: '校门与围墙于 2013 年由 66 届校友许书新个人全资捐建，配合高登西街规划改造重建（海南中学官网报道）。2026 年中考与报到照片可辨认低矮的浅色题字墙、右侧门卫房与伸缩门；本模型所建照壁从校园一侧看题「夢中南海」，与 1988 年高中部老校门额题一致。2026 年中考现场照片里另有一处高石墙题「學中南海」，与本模型所建的低矮照壁不是同一处。模型依据卫星影像把入口对准教学楼前的铺装广场，并用伸缩门、墙帽和柱墩表现临街界面。',
    facts: [
      ['入口', '高登西街'],
      ['题字', '照壁「夢中南海」'],
      ['沿革', '2013 年 66 届校友许书新捐建校门与围墙'],
      ['尺寸', '由影像估绘']
    ],
    references: [juniorExamPhotos, juniorGateDonation, juniorExamPlan]
  },
  {
    id: 'junior-teaching',
    index: '25',
    name: '教学楼与中庭',
    en: 'TEACHING WINGS & COURTYARD',
    kind: '教学区 · 架空柱廊',
    anchor: [juniorTeachingX, 12, juniorTeachingZ],
    camera: {
      position: [juniorTeachingX + 22, 22, juniorTeachingZ + 47],
      target: [juniorTeachingX, 4.2, juniorTeachingZ],
      fov: 38
    },
    map: [juniorTeachingX, juniorTeachingZ],
    diagram: 'junior',
    summary: '两排教学翼围合中庭，首层架空柱廊通向院内，檐下红字校训「尚德 睿智 唯实 创新」。',
    description: '2026 年报到与中考照片可见开放的首层柱廊、米色小方砖柱与墙面、白色井格梁、白框洞口窗，以及临街一翼两处出屋面的梯间体量；檐下红字为校训「尚德、睿智、唯实、创新」。报到照片还拍到中庭草坪上的白色抽象石雕与深绿色石座（基座铭文仅局部可辨「向桂……」，全称与作者待核）。模型依据这些照片细化立面与庭院，以卫星影像约束教学翼、连廊和庭院的相对位置。',
    facts: [
      ['公开资料', '2026 年初一注册地点为教学楼一楼中庭'],
      ['校训', '尚德 · 睿智 · 唯实 · 创新（檐下红字）'],
      ['中庭', '白色抽象石雕 · 深绿色石座；基座铭文仅局部可辨'],
      ['待核实', '各翼的准确层数、连廊尺寸及石雕名称与作者']
    ],
    references: [juniorArrivalPhotos, juniorExamPhotos, juniorArrivalGuide, juniorSchoolCharter]
  },
  {
    id: 'junior-field',
    index: '26',
    name: '初中部田径场',
    en: 'JUNIOR ATHLETICS FIELD',
    kind: '校园西侧 · 体育',
    anchor: [juniorFieldX, 1.5, juniorFieldZ],
    camera: {
      position: [juniorFieldX - 8, 63, juniorFieldZ + 35],
      target: [juniorFieldX + 4, 0, juniorFieldZ],
      fov: 41
    },
    map: JUNIOR_TRACK.center,
    diagram: 'junior',
    summary: '绿色内场、红色跑道和东侧带涂装圆环的青绿色活动带。',
    description: '田径场位于初中部西侧。用 OSM 足球场轮廓绘制绿色内场，按卫星影像重画红色外圈及旁边带涂装圆环的狭长青绿色活动带；分道线与两端球门为示意性补充，跑道实际道数与活动带图案仍待核实。',
    facts: [
      ['跑道外包', '约 109 m × 53 m，影像估绘'],
      ['场地标线', '分道线、起终点线与球门为示意，道数待核'],
      ['数据', 'OpenStreetMap · Esri World Imagery']
    ],
    references: [juniorImagery]
  },
  {
    id: 'jackfruit',
    index: '27',
    name: '菠萝蜜树下',
    en: 'BENEATH THE JACKFRUIT TREES',
    kind: '北门主路 · 校园风景',
    anchor: [-30.64, 4.0, -60.06],
    camera: { position: [-35.5, 1.7, -70.3], target: [-22, 2.0, -56], fov: 55 },
    map: [-30.64, -60.06],
    diagram: 'jackfruit',
    summary: '校门至主教学楼的绿荫道，树干上结着菠萝蜜。',
    description: '参考校友提供的小红书三维漫游视频（Cyber Duskbin，约00:12–00:36），在既有主路两侧布置菠萝蜜树，独立程序化建模表现树干挂果和树荫。道路及建筑轮廓保持原样；树木数量、位置和尺寸是示意性园林布置，未实测。',
    facts: [['景观','菠萝蜜树与校道'], ['来源','校友提供的三维漫游参考'], ['精度','树位、数量与果实形态为估绘']]
  }
];

export const TOUR_ORDER = ['gate', 'jackfruit', 'fengqi', 'yanlin', 'hall1', 'science', 'art', 'hall3', 'gym', 'field', 'tree'];

export const SOURCES = [
  {
    label: '海南中学校徽原图：海南日报《百年海中恰芳华》（学校供图）',
    url: 'https://news.hndaily.cn/h5/html5/2023-10/30/content_58477_16668430.htm'
  },
  {
    label: '海南中学官网《[多图]校园美景》校园风景图集（2013，实景照片来源之一）',
    url: 'https://www.haizhong.edu.cn/eportal/ui?pageId=db1485012de84281993fd96f0c31e340&articleKey=db7aa27feeb74681a19dd966317744d3&columnId=8e153c4caa2f4f03b152da17e025da81'
  },
  {
    label: '2018 航拍：00:08–00:25 主楼正面，00:29–00:37 教学楼连廊，01:39 艺术楼',
    url: 'https://www.bilibili.com/video/BV16W411N7iR'
  },
  {
    label: 'OpenStreetMap：海南中学高中部及周边建筑轮廓（ODbL）',
    url: 'https://www.openstreetmap.org/way/1127981105'
  },
  {
    label: 'OpenStreetMap：府城初中部边界及周边街道（ODbL）',
    url: 'https://www.openstreetmap.org/way/1013477322'
  },
  juniorExamPlan,
  juniorExamPhotos,
  juniorArrivalPhotos,
  juniorArrivalGuide,
  juniorGateDonation,
  juniorSchoolCharter,
  juniorImagery,
  taoranReport,
  taoranPhotoSource,
  taoranGpsPhoto,
  openDayPlan2024,
  {
    label: '海南日报：《一所中学的一个世纪 百年海中恰芳华》，2023-10-30',
    url: 'https://www.hinews.cn/news/system/2023/10/30/033065555.shtml'
  },
  {
    label: '海南中学凤栖堂修缮工程方案设计（官方公示 PDF）',
    url: 'https://www.haizhong.edu.cn/haizhong/2026-09/30/93b940346c1646f7914f3a66fa3f229d/2026100122220326696.pdf'
  },
  {
    label: '海南中学 2020 年高一新生入学须知（南门 / 北门）',
    url: 'https://www.haizhong.cn/haizhong/2022-12/19/article_2022121915013633139.html'
  },
  landscape2024,
  linYuhao2021,
  {
    label: '艺术楼公开设计图及指标：中国标准院项目资料，2015 设计',
    url: 'https://www.thepaper.cn/newsDetail_forward_7416470'
  },
  {
    label: 'Bilibili：海南中学百年校庆宣传片《赓续百年初心，逐梦教育新程》，2023',
    url: 'https://www.bilibili.com/video/BV1dh4y117nV'
  },
  {
    label: 'Bilibili：《航拍海中》海南中学高二四班百年校庆翻拍，2023',
    url: 'https://www.bilibili.com/video/BV1uC4y1J7jR'
  },
  {
    label: 'Bilibili：海南中学百年校庆 VLOG《做一回校园溜子》，2023',
    url: 'https://www.bilibili.com/video/BV13z4y1N7EH'
  },
  {
    label: 'Esri World Imagery：人工对照艺术楼屋面和周边关系',
    url: 'https://doc.arcgis.com/en/data-appliance/latest/imagery-elevation/world-imagery.htm'
  }
];

/* ------------------------------------------------------------------ */
/*  校区条目数据（campus entry）                                       */
/*  这是 js/campuses.js 组装 campus 条目的内容层；site（js/site.js 的  */
/*  SITE）与 scene（场景构建器声明）由注册表注入，因此本文件不依赖     */
/*  空间数据模块，可在 Node 中直接 import。                            */
/* ------------------------------------------------------------------ */

/**
 * 手机端取景覆盖（布局/取景参数，供 main.js 的 getOverviewView /
 * getTopView / getSpotView 使用；未提供时回退桌面取景）。
 * frameWidth 是 main.js 中 MOBILE_FRAME_WIDTH 表的等价数据：
 * 竖屏下希望地标在画面里占多少世界宽度（场景单位）。
 */
const FUCHENG_MOBILE = {
  overview: {
    position: [-230, 215, -390],
    target: [0, 0, -4],
    fov: 52
  },
  top: {
    position: [0, 720, 55],
    target: [0, 0, 0],
    fov: 52
  },
  frameWidth: {
    gate: 21,
    fengqi: 21,
    yanlin: 21,
    hall1: 65,
    science: 26,
    gym: 44,
    field: 115,
    tree: 23,
    hall2: 56,
    hall3: 52,
    art: 53,
    stream: 38,
    hand: 16,
    study: 16,
    southgate: 18,
    stone: 15,
    confucius: 11,
    bronze: 13,
    library: 34,
    stand: 42
  }
};

/**
 * 页面 / 小地图主题色。前 8 个键与 css/style.css 的 CSS 变量同名同值，
 * 供「切换校区时重写主题」或「按校区生成小地图」使用；
 * map 子对象保存当前 main.js drawMap() 里硬编码的小地图专用色。
 */
const FUCHENG_THEME = {
  paper: '#f2e9da',
  paperDeep: '#e7dcc9',
  ink: '#18261f',
  muted: '#677067',
  accent: '#b34c31',
  accentSoft: '#c98c68',
  gold: '#bd9b5a',
  forest: '#244a3b',
  map: {
    campus: '#738d65',
    track: '#9d5a43',
    court: '#64838a',
    courtAlt: '#769064',
    historic: '#9d5b43'
  }
};

export const FUCHENG_CAMPUS = {
  ...CAMPUS_META,
  /** 桌面端取景（沿用旧 CAMPUS 的同一个对象，避免两份相机参数漂移）。 */
  overview: CAMPUS.overview,
  top: CAMPUS.top,
  mobile: FUCHENG_MOBILE,
  theme: FUCHENG_THEME,
  /** 能力位：main.js 据此决定是否启用漫游 / 日照 / 导览 / 小地图 / 标注。 */
  features: {
    walk: true,
    weather: true,
    tour: true,
    minimap: true,
    labels: true
  },
  landmarks: LANDMARKS,
  tourOrder: TOUR_ORDER,
  sources: SOURCES,
  /** 数据与素材署名（active 校区必须保留 ODbL 署名）。 */
  license: {
    id: 'ODbL-1.0',
    attribution: '© OpenStreetMap contributors',
    url: 'https://www.openstreetmap.org/copyright',
    notice: '建筑轮廓、运动场与出入口来自 OpenStreetMap（ODbL 1.0）；高度、立面、植被与部分公共空间为艺术化推演，不是测绘成果。图志中的实景照片来自海南中学官网公开图集与公开校庆影像，版权归原作者与学校所有，仅作校园阅读；如涉版权请联系删除。'
  }
};
