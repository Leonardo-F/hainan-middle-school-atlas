import { mapTransform } from './campus-map.js';
import { JUNIOR_BOUNDS, JUNIOR_SITE } from '../fucheng-districts.js';
import { SITE } from '../site.js';

export function diagramSVG(type, spot) {
  const frame = `
    <g class="dwg-soft">
      <path d="M0 112H360M18 126H342M18 118V134M342 118V134"/>
      <path d="M28 0V98M345 0V98"/>
    </g>
  `;
  const label = (x, y, text, anchor = 'start') =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`;

  if (type === 'junior') {
    const t = mapTransform(360, 112, JUNIOR_BOUNDS);
    const points = (polygon) => polygon.map(([x, z]) =>
      `${t.px(x).toFixed(1)},${t.py(z).toFixed(1)}`
    ).join(' ');
    return `<svg viewBox="0 0 360 132" aria-label="初中部轮廓平面示意">
      ${frame}
      <polygon class="dwg-line" points="${points(JUNIOR_SITE.outline)}"/>
      <polygon class="dwg-soft" points="${points(JUNIOR_SITE.field)}"/>
      ${JUNIOR_SITE.buildings.map((building) =>
        `<polygon class="dwg-line" points="${points(building.poly)}"/>`
      ).join('')}
      <polygon class="dwg-soft" points="${points(JUNIOR_SITE.activityStrip)}"/>
      <circle cx="${t.px(spot.map[0])}" cy="${t.py(spot.map[1])}" r="3" fill="currentColor"/>
      ${label(20, 126, '初中部平面')}
      ${label(340, 126, 'OPENSTREETMAP', 'end')}
    </svg>`;
  }

  if (type === 'gate') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}
      <g class="dwg-line">
        <path d="M54 112V64M104 112V72M256 112V72M306 112V64"/>
        <path d="M46 64C74 58 92 41 138 41H222C268 41 286 58 314 64"/>
        <path d="M40 70C70 63 88 47 133 47H227C272 47 290 64 320 70"/>
        <path d="M90 64C110 59 126 47 162 47H198C234 47 250 59 270 64"/>
        <path d="M86 52C106 46 122 34 158 34H202C238 34 254 46 274 52"/>
        <path d="M146 73H214V87H146Z"/>
        <path d="M172 87V112M188 87V112"/>
        <path d="M155 98H205"/>
      </g>
      <g class="dwg-soft">
        <path d="M154 73V87M206 73V87M154 78H206"/>
        <path d="M54 104H104M256 104H306M104 104V112M256 104V112"/>
        <path d="M40 123H320" stroke-dasharray="2 3"/>
      </g>
      <g class="dwg-accent">
        <circle cx="180" cy="57" r="2" fill="currentColor" stroke="none"/>
      </g>
      ${label(20, 126, 'ELEVATION / 牌楼式校门')}
      ${label(340, 126, '四柱三间', 'end')}
    </svg>`;
  }

  if (type === 'footprint') {
    const building = SITE.buildings.find((item) => item.name === spot?.name);
    if (building) {
      const xs = building.poly.map(([x]) => x);
      const zs = building.poly.map(([, z]) => z);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
      const scale = Math.min(250 / (Math.max(...xs) - Math.min(...xs)), 85 / (Math.max(...zs) - Math.min(...zs)));
      const points = building.poly.map(([x, z]) => `${(180 + (x - cx) * scale).toFixed(1)},${(63 + (z - cz) * scale).toFixed(1)}`).join(' ');
      return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
        ${frame}
        <polygon class="dwg-line" points="${points}" ${building.source === 'imagery' ? 'stroke-dasharray="3 2"' : ''}/>
        <path class="dwg-soft" d="M305 60V36l-4 7m4-7 4 7"/>
        ${label(305, 31, 'N', 'middle')}
        ${label(20, 126, 'PLAN / ' + spot.name)}
        ${label(340, 126, building.source === 'imagery' ? '影像估绘' : 'OPENSTREETMAP', 'end')}
      </svg>`;
    }
  }

  if (type === 'teaching') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}
      <g class="dwg-line">
        <path d="M39 108h282M51 108V61H309v47M45 61l13-13h33l9 8 17-8h30m66 0h30l17 8 9-8h33l13 13"/>
        <path d="M140 61l13-20h54l13 20zM141 61v47m78-47v47M51 96h258M51 73h258m-258 11h258"/>
        <path d="M152 108V93l8-8h40l8 8v15m-56-15h56M163 93v15m34-15v15M136 82V66a3 3 0 0 1 6 0v16m76 0V66a3 3 0 0 1 6 0v16"/>
      </g>
      <path class="dwg-accent" d="M48 115h264" stroke-dasharray="3 2"/>
      ${label(20, 126, 'ELEVATION / 主教学楼')}
      ${label(340, 126, '五段屋面 · 三间门廊', 'end')}
    </svg>`;
  }

  if (type === 'main') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}
      <g class="dwg-line">
        <path d="M38 112H322"/>
        <path d="M48 109V66M312 109V66M48 99H312"/>
        <path d="M54 66L78 48H282L306 66"/>
        <path d="M62 64L90 52H270L296 64"/>
        <path d="M48 78H312M48 90H312"/>
        <path d="M132 112V74H228V112"/>
        <path d="M142 74V64M158 74V64M202 74V64M218 74V64"/>
        <path d="M136 68H224"/>
        <path d="M136 112V109M224 112V109"/>
        <path d="M162 112V83H198V112M180 83V112"/>
      </g>
      <g class="dwg-soft">
        <path d="M54 58H306M54 52H306M54 72H306"/>
        <path d="M70 79V89M94 79V89M118 79V89M242 79V89M266 79V89M290 79V89"/>
        <path d="M48 118H312M48 123V126M312 123V126"/>
      </g>
      <g class="dwg-accent">
        <path d="M48 118H312" stroke-dasharray="3 3"/>
        <circle cx="180" cy="43" r="1.7" fill="currentColor" stroke="none"/>
      </g>
      ${label(20, 126, 'CENTRAL AXIS / 中央教学大楼')}
      ${label(340, 126, '坡屋面 · 三面围合', 'end')}
    </svg>`;
  }

  if (type === 'fengqi') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}
      <g class="dwg-line">
        <path d="M60 112V72M108 112V79M144 112V79M180 112V79M216 112V79M252 112V79M300 112V72"/>
        <path d="M46 72C77 67 99 45 142 43H218C261 43 283 65 314 72"/>
        <path d="M40 79C74 72 96 51 139 49H221C264 49 286 70 320 79"/>
        <path d="M96 79C124 71 142 60 176 60H184C218 60 236 71 264 79"/>
        <path d="M96 69H264V60H96Z"/>
        <path d="M84 91H276M84 98H276"/>
        <path d="M118 98V112M144 98V112M180 98V112M216 98V112M242 98V112"/>
        <path d="M167 98V84H193V98"/>
      </g>
      <g class="dwg-soft">
        <path d="M60 115C112 105 248 105 300 115"/>
        <path d="M38 88H322M38 83V93M322 83V93"/>
        <path d="M88 82V92M116 82V92M144 82V92M180 82V92M216 82V92M244 82V92M272 82V92"/>
      </g>
      <g class="dwg-accent">
        <path d="M180 119V122M168 121H192" stroke-width="0.8"/>
        <circle cx="180" cy="67" r="1.8" fill="currentColor" stroke="none"/>
      </g>
      ${label(20, 126, 'ELEVATION / 凤栖堂')}
      ${label(342, 126, '22.1 M / 1934', 'end')}
    </svg>`;
  }

  if (type === 'gongzi') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}
      <g class="dwg-line">
        <path d="M112 26H248V50H286V94H248V118H112V94H74V50H112Z"/>
        <path d="M112 50H144V94H112M216 50H248V94H216"/>
        <path d="M144 66H216M144 82H216"/>
      </g>
      <g class="dwg-soft">
        <path d="M94 38H266M94 106H266"/>
        <path d="M83 50V94M277 50V94"/>
        <path d="M124 58H138M124 72H138M124 86H138M222 58H236M222 72H236M222 86H236"/>
        <path d="M30 72H60M300 72H330"/>
        <path d="M180 18V24M172 21H188"/>
      </g>
      <g class="dwg-accent">
        <path d="M74 112V121M286 112V121M74 118H286" stroke-dasharray="3 3"/>
        <circle cx="180" cy="72" r="2" fill="currentColor" stroke="none"/>
      </g>
      ${label(20, 126, 'PLAN / 工字楼')}
      ${label(342, 126, 'H-BLOCK', 'end')}
      <text x="291" y="31">N</text>
    </svg>`;
  }

  if (type === 'yanlin') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}
      <g class="dwg-line">
        <path d="M54 112V50L78 34H282L310 50V112"/>
        <path d="M54 67H306M54 84H306M54 100H306"/>
        <path d="M54 50H306M66 42H294"/>
        <path d="M88 112V67M112 112V67M136 112V67M160 112V67M200 112V67M224 112V67M248 112V67M272 112V67"/>
        <path d="M144 112V80H216V112"/>
        <path d="M154 80V72H206V80"/>
        <path d="M124 112V102H236V112"/>
      </g>
      <g class="dwg-soft">
        <path d="M68 59H292M68 76H292M68 92H292"/>
        <path d="M124 120H236M124 116V124M236 116V124"/>
        <path d="M180 124V128M170 126H190"/>
      </g>
      <g class="dwg-accent">
        <path d="M152 126H208" stroke-width="0.8"/>
        <circle cx="180" cy="62" r="1.8" fill="currentColor" stroke="none"/>
      </g>
      ${label(20, 126, 'ELEVATION / 衍林堂')}
      ${label(342, 126, 'PUBLIC HALL', 'end')}
    </svg>`;
  }

  if (type === 'gym') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}
      <g class="dwg-line">
        <path d="M42 112V64L70 42H290L318 64V112"/>
        <path d="M42 64H318"/>
        <path d="M70 76C82 62 94 56 106 56V96H70ZM254 56C266 56 278 62 290 76V96H254Z"/>
        <path d="M106 96H254V112H106Z"/>
        <path d="M126 112V85C126 75 134 69 144 69M234 112V85C234 75 226 69 216 69"/>
        <path d="M152 77C152 68 160 62 170 62M208 62C218 62 226 68 226 77"/>
        <path d="M158 112V84H202V112"/>
        <path d="M70 92H106M254 92H290"/>
      </g>
      <g class="dwg-soft">
        <path d="M70 50H290M56 58H304M56 70H304"/>
        <path d="M92 78L70 90M268 78L290 90"/>
        <path d="M304 112V118M56 112V118M56 115H304" stroke-dasharray="2 3"/>
      </g>
      <g class="dwg-accent">
        <circle cx="180" cy="52" r="1.8" fill="currentColor" stroke="none"/>
      </g>
      ${label(20, 126, 'ELEVATION / 胡文虎体育馆')}
      ${label(342, 126, 'ARCHED WINDOWS', 'end')}
    </svg>`;
  }

  if (type === 'jackfruit') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}<g class="dwg-line"><path d="M50 109H310M170 109V53L151 38M188 109V53L209 38"/>
      <path d="M112 36Q104 18 143 20Q155 7 180 22Q203 8 218 23Q246 21 248 42Q236 62 213 53Q199 63 178 52Q151 63 132 53Q110 54 112 36Z"/>
      <ellipse cx="164" cy="77" rx="7" ry="12"/><ellipse cx="195" cy="66" rx="7" ry="12"/><ellipse cx="194" cy="94" rx="6" ry="10"/></g>
      ${label(20, 126, 'JACKFRUIT / 菠萝蜜')}${label(340, 126, '树干挂果', 'end')}
    </svg>`;
  }

  if (type === 'tree') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}
      <g class="dwg-line">
        <path d="M178 112C174 95 174 85 166 73C156 59 144 58 132 57M182 112C186 97 194 90 204 78C213 67 225 61 238 59M180 92C166 82 154 78 144 72M180 88C193 78 206 72 220 68"/>
        <path d="M162 91C150 86 141 82 129 81M198 84C210 79 219 75 229 73"/>
      </g>
      <g class="dwg-soft">
        <circle cx="180" cy="54" r="42" />
        <ellipse cx="180" cy="58" rx="73" ry="38" stroke-dasharray="2 4"/>
        <path d="M176 112H184M174 116H186"/>
        <path d="M106 114H254M106 110V118M254 110V118"/>
      </g>
      <g class="dwg-line">
        <path d="M138 64C133 55 136 45 146 39C149 29 161 24 172 29C184 20 200 24 204 36C219 38 228 50 220 60C227 69 218 81 205 80C199 90 186 92 178 84C166 91 149 84 151 73C142 72 134 70 138 64Z"/>
        <circle cx="180" cy="57" r="1.6" fill="currentColor" stroke="none"/>
      </g>
      <g class="dwg-accent">
        <path d="M106 114H254" stroke-dasharray="3 3"/>
      </g>
      ${label(20, 126, 'SITE / 百年榄仁树')}
      ${label(342, 126, 'CENTENNIAL', 'end')}
    </svg>`;
  }

  if (type === 'water') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}
      <g class="dwg-line">
        <path d="M38 62C76 50 92 82 128 70C164 58 174 34 212 44C250 54 254 86 294 72C312 66 322 60 326 56"/>
        <path d="M38 80C78 69 96 99 132 88C168 77 180 52 216 62C252 72 258 103 296 90C312 85 322 78 326 74"/>
        <path d="M154 94C160 86 174 82 184 88M154 94H184"/>
      </g>
      <g class="dwg-soft">
        <path d="M32 112H328M46 114V122M316 114V122"/>
        <path d="M64 60C78 57 88 64 94 72M250 52C264 56 270 66 268 76"/>
        <path d="M114 96C120 104 132 108 144 106M218 92C224 100 236 103 246 100"/>
        <path d="M180 46C174 38 166 34 158 33M182 48C190 40 200 36 210 36"/>
      </g>
      <g class="dwg-accent">
        <path d="M38 70C86 58 98 90 140 78C182 66 186 42 224 52C262 62 264 92 302 80" stroke-dasharray="2 3"/>
        <circle cx="180" cy="63" r="1.6" fill="currentColor" stroke="none"/>
      </g>
      ${label(20, 126, 'COURTYARD WATER / 砚池')}
      ${label(342, 126, 'STONE BRIDGE', 'end')}
    </svg>`;
  }

  if (type === 'sculpture') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}
      <g class="dwg-line">
        <path d="M152 112C138 100 126 84 116 67C108 53 116 42 130 42C140 42 146 50 150 61V112"/>
        <path d="M208 112C222 100 234 84 244 67C252 53 244 42 230 42C220 42 214 50 210 61V112"/>
        <path d="M150 58V83M160 52V81M170 50V80M180 50V80M190 50V80M200 52V81"/>
        <path d="M158 83C170 74 190 74 202 83"/>
        <path d="M174 68V52C174 44 186 44 186 52V68"/>
      </g>
      <g class="dwg-soft">
        <circle cx="180" cy="62" r="13" stroke-dasharray="2 3"/>
        <path d="M142 112H218M152 116V124M208 116V124"/>
        <path d="M120 58C116 50 120 42 128 38M240 58C244 50 240 42 232 38"/>
      </g>
      <g class="dwg-accent">
        <circle cx="180" cy="61" r="2.1" fill="currentColor" stroke="none"/>
      </g>
      ${label(20, 126, 'SCULPTURE / 摇篮·爱')}
      ${label(342, 126, 'HANDS · STUDENT', 'end')}
    </svg>`;
  }

  if (type === 'garden') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}
      <g class="dwg-line">
        <path d="M96 108H264V46H96Z"/>
        <path d="M110 94H250V60H110Z"/>
        <path d="M146 80V72H172V80M188 80V72H214V80"/>
        <path d="M146 80H172M188 80H214"/>
      </g>
      <g class="dwg-soft">
        <path d="M104 108V54H256V108" stroke-dasharray="2 3"/>
        <path d="M128 54V46M160 54V46M200 54V46M232 54V46"/>
        <path d="M86 108H274M86 104V112M274 104V112"/>
        <circle cx="180" cy="70" r="4"/>
      </g>
      <g class="dwg-accent">
        <text x="180" y="100" text-anchor="middle" font-size="11">学</text>
        <path d="M180 52V44M174 48H186"/>
      </g>
      ${label(20, 126, 'COURTYARD / 学园')}
      ${label(342, 126, '「学」字铺地', 'end')}
    </svg>`;
  }

  if (type === 'pavilion') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}
      <g class="dwg-line">
        <path d="M54 115H306"/>
        <path d="M84 115V64M136 115V64M224 115V64M276 115V64"/>
        <path d="M84 93H276M84 115H276"/>
        <path d="M96 56C122 45 148 39 180 39C212 39 238 45 264 56"/>
        <path d="M62 66C96 54 130 43 180 43C230 43 264 54 298 66"/>
        <path d="M180 43V21L175 15H185L180 21"/>
        <path d="M148 74H212V84H148Z"/>
        <path d="M162 115V97H198V115"/>
        <path d="M92 64L84 55M268 64L276 55"/>
      </g>
      <g class="dwg-soft">
        <path d="M70 70C102 59 134 49 180 49C226 49 258 59 290 70"/>
        <path d="M92 101H268M74 108H286"/>
        <path d="M74 121H286" stroke-dasharray="2 3"/>
      </g>
      <g class="dwg-accent">
        <circle cx="180" cy="17" r="2.4" fill="currentColor" stroke="none"/>
        <path d="M84 94H276" stroke-dasharray="3 3"/>
        <path d="M146 79H214"/>
      </g>
      ${label(20, 126, 'ELEVATION / 陶然亭')}
      ${label(340, 126, '方亭 · 绿瓦攒尖', 'end')}
    </svg>`;
  }

  if (type === 'stone') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}
      <g class="dwg-line">
        <path d="M76 112C66 99 71 82 89 73C96 57 117 50 135 59C149 43 176 45 185 64C204 58 220 71 217 89C233 100 225 112 208 112Z"/>
        <path d="M97 90C111 84 120 88 126 99M147 77C158 69 173 72 180 84M183 98C193 91 204 94 208 103"/>
        <path d="M106 112V102H170V112"/>
      </g>
      <g class="dwg-soft">
        <path d="M60 118H246M60 114V122M246 114V122"/>
        <path d="M90 106H214M96 61C88 52 84 43 88 35M207 70C218 63 226 53 225 43"/>
      </g>
      <g class="dwg-accent">
        <path d="M116 78C124 74 132 76 136 82M155 96C162 92 169 93 173 99" stroke-width="0.8"/>
        <text x="180" y="44" text-anchor="middle" font-size="7">虎踞龙盘</text>
      </g>
      ${label(20, 126, 'STONE / 虎踞龙盘太湖石')}
      ${label(342, 126, '93 T · 2012', 'end')}
    </svg>`;
  }

  if (type === 'statue') {
    return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
      ${frame}
      <g class="dwg-line">
        <path d="M124 112H236V104H124Z"/>
        <path d="M160 104V83C148 77 145 64 151 54C157 44 170 40 180 43C192 45 200 54 200 65C200 76 192 82 181 85V104"/>
        <path d="M154 104V90M176 104V90M206 104V90M124 104V92M236 104V92"/>
        <circle cx="181" cy="35" r="10"/>
        <path d="M171 44C175 49 187 49 191 44M176 32C178 27 184 27 186 32"/>
      </g>
      <g class="dwg-soft">
        <path d="M96 112H264M96 108V116M264 108V116"/>
        <path d="M122 54C130 46 139 43 148 43M218 54C210 46 201 43 192 43" stroke-dasharray="2 3"/>
      </g>
      <g class="dwg-accent">
        <circle cx="181" cy="62" r="1.8" fill="currentColor" stroke="none"/>
        <path d="M154 118H208" stroke-dasharray="2 3"/>
      </g>
      ${label(20, 126, 'STATUE / 校园雕像')}
      ${label(342, 126, 'BRONZE · STONE', 'end')}
    </svg>`;
  }

  // field
  return `<svg viewBox="0 0 360 132" preserveAspectRatio="xMidYMid meet">
    ${frame}
    <g class="dwg-line">
      <ellipse cx="180" cy="70" rx="112" ry="45"/>
      <ellipse cx="180" cy="70" rx="93" ry="33"/>
      <path d="M80 70H280M180 37V103"/>
      <circle cx="180" cy="70" r="17"/>
      <path d="M112 53V87H80V53M248 53V87H280V53"/>
      <path d="M292 70C292 90 242 104 180 104C118 104 68 90 68 70C68 50 118 36 180 36C242 36 292 50 292 70Z" stroke-dasharray="2 4"/>
    </g>
    <g class="dwg-soft">
      <path d="M68 118H292M68 114V122M292 114V122"/>
      <path d="M70 78H292M70 70H292M70 62H292"/>
      <path d="M180 116V122M170 119H190"/>
    </g>
    <g class="dwg-accent">
      <path d="M292 54V86" stroke-width="1.4"/>
      <circle cx="180" cy="70" r="1.4" fill="currentColor" stroke="none"/>
    </g>
    ${label(20, 126, 'SITE PLAN / 大运动场')}
    ${label(342, 126, 'TRACK · PITCH', 'end')}
  </svg>`;
}
