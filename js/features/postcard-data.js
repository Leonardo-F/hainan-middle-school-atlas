import { LANDMARKS_BY_ID } from '../campus-data.js';

export const POSTCARDS = [
  {
    id: 'gate', title: '门额与檐口', hint: '找高中部西北边界上的入口。它与主教学楼之间有一条斜向校道。',
    composition: '让门额和两侧屋檐一起进入取景框。', width: 23,
    subjects: [[-43.2, 4.4, -76.2], [-35.8, 3.4, -72.7]]
  },
  {
    id: 'fengqi', title: '树影中的绿瓦', hint: '沿北门进校后，找运动场北侧、主教学楼西侧的历史建筑。',
    composition: '把绿瓦屋脊与堂前入口放在同一张照片里。', width: 25,
    subjects: [[-48, 5.4, -51.4], [-43.5, 1.2, -46.9]]
  },
  {
    id: 'junior-teaching', title: '两翼之间', hint: '到初中部，找田径场东侧、临街校门内侧的两翼建筑。',
    composition: '让前翼梯间和后翼屋面一起出现在框内。', width: 48,
    subjects: [[-141, 8, 159], [-151, 9, 140]]
  }
];

export const MAP_SPOTS = ['gate', 'hall1', 'fengqi', 'field', 'junior-gate', 'junior-teaching', 'junior-field']
  .map((id) => LANDMARKS_BY_ID.get(id));
