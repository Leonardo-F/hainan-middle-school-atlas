import { METRES_PER_UNIT, BUILDINGS_BY_ID, DIVISION_NAMES } from '../campus-data.js';
import { originalEdit, validateEdit, previewData, hasGeometryEdit, exportEdits, importEdits } from './editor-data.js';
import { campusConflicts } from '../core/campus-check.js';

const numeric = { x: '东向 X（m）', z: '南向 Z（m）', angle: '朝向（°）', length: '长（m）', width: '宽（m）', height: '模型高（m）' };
const prose = { name: '楼栋名称', landmarkSummary: '地景简述', evidenceNote: '证据说明', evidenceUrl: '证据链接' };
const factor = (key) => key === 'angle' ? (180 / Math.PI) : METRES_PER_UNIT;

export function createEditor(panel, view) {
  const get = (id) => panel.querySelector(`#${id}`);
  const form = get('buildingForm');
  const picker = get('buildingPicker');
  const positions = get('buildingNumbers');
  for (const [name, title] of Object.entries(numeric)) {
    const label = document.createElement('label');
    label.textContent = title;
    const input = document.createElement('input');
    input.type = 'number';
    input.step = 'any';
    input.required = true;
    input.name = name;
    label.append(input);
    positions.append(label);
  }

  let buildings = [];
  let history = [{}];
  let index = 0;
  let draft = {};
  let vegetation = {};
  let edited = false;
  let importRequest = 0;
  const selected = () => BUILDINGS_BY_ID.get(picker.value);
  const firstBuilding = (district) => buildings.find((b) => b.district === district) ?? buildings[0] ?? null;
  const status = (message) => { get('editorStatus').textContent = message; };

  function readForm(commit = false) {
    const building = selected();
    const base = originalEdit(building);
    try {
      const numbers = Object.keys(numeric).map((key) => {
        const input = form.elements.namedItem(key);
        if (!input.value || !input.validity.valid) throw new Error('请输入各项有效数值。');
        const value = Number(input.value);
        const normalized = Math.abs(value - base[key] * factor(key)) <= 0.0001 ? base[key] : value / factor(key);
        return [key, normalized];
      });
      const words = Object.keys(prose).map((key) => [key, form.elements.namedItem(key).value]);
      const data = validateEdit(Object.fromEntries([...numbers, ...words]), building);
      const next = { ...draft, [building.id]: data };
      if (Object.keys(base).every((key) => data[key] === base[key])) delete next[building.id];
      draft = next;
      edited = true;
      if (commit) commitDraft();
      render();
    } catch (error) {
      status(error.message);
    }
  }

  function commitDraft() {
    if (draft === history[index] || JSON.stringify(draft) === JSON.stringify(history[index])) return;
    history = [...history.slice(0, index + 1), draft].slice(-80);
    index = history.length - 1;
  }

  function fillForm() {
    const building = selected();
    if (!building) return;
    const data = draft[building.id] ?? originalEdit(building);
    for (const key of Object.keys(numeric)) form.elements.namedItem(key).value = (data[key] * factor(key)).toFixed(4);
    for (const key of Object.keys(prose)) form.elements.namedItem(key).value = data[key];
    form.elements.namedItem('landmarkSummary').disabled = !building.landmarkId;
    get('buildingId').textContent = building.id;
    get('buildingEvidence').textContent = building.evidence.level === 'mapped' ? '轮廓源自地图 · 模型为估绘' : '影像估绘 · 待实地核查';
  }

  function focusBuilding() {
    const b = selected();
    if (!b) return;
    const picked = draft[b.id] ?? originalEdit(b);
    const span = Math.max(picked.length, picked.width, picked.height * 2);
    view.division(b.district);
    view.point([picked.x + span * 0.8, span * 0.84 + 8, picked.z + span * 1.15], [picked.x, picked.height / 2, picked.z], 42);
  }

  function render() {
    const b = selected();
    const model = previewData(draft);
    const geometryEdits = Object.fromEntries(Object.entries(draft).filter(([id, data]) => hasGeometryEdit(BUILDINGS_BY_ID.get(id), data)));
    view.preview(geometryEdits);
    const issues = campusConflicts(model, vegetation).filter((issue) => issue.ids.some((id) => id in draft) || issue.ids.includes(b?.id));
    const warnings = get('editorWarnings');
    warnings.replaceChildren(...issues.map(({ text }) => {
      const li = document.createElement('li');
      li.textContent = text;
      return li;
    }));
    const active = model.districts[b.district].buildings.find(({ id }) => id === b.id);
    get('buildingArea').textContent = `平面面积约 ${Math.round(active.areaMetres).toLocaleString('zh-CN')} m²`;
    get('editorUndo').disabled = index === 0;
    get('editorRedo').disabled = index === history.length - 1;
    get('editorReset').disabled = Object.keys(draft).length === 0;
    status(issues.length ? `发现 ${issues.length} 处需核查的冲突。` : Object.keys(draft).length
      ? `当前草稿含 ${Object.keys(draft).length} 栋楼的修改。当前几何检查通过。`
      : '正在预览仓库默认数据。');
  }

  function restore(next, { focus = true } = {}) {
    draft = next;
    fillForm();
    render();
    if (focus) focusBuilding();
  }

  picker.addEventListener('change', () => { commitDraft(); fillForm(); render(); focusBuilding(); });
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('input', () => readForm());
  form.addEventListener('change', () => readForm(true));
  get('editorFocus').addEventListener('click', focusBuilding);
  get('editorUndo').addEventListener('click', () => { if (index > 0) restore(history[--index]); });
  get('editorRedo').addEventListener('click', () => { if (index < history.length - 1) restore(history[++index]); });
  get('editorReset').addEventListener('click', () => { draft = {}; commitDraft(); restore(draft); });
  get('editorExport').addEventListener('click', () => {
    commitDraft();
    const url = URL.createObjectURL(new Blob([exportEdits(draft)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'fucheng-building-edits.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status('已导出修改补丁。');
  });
  get('editorImport').addEventListener('change', async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    const before = draft;
    const request = ++importRequest;
    try {
      if (file.size > 400000) throw new Error('文件过大。');
      const next = importEdits(await file.text(), new Set(buildings.map(({ id }) => id)));
      if (request !== importRequest || draft !== before || !view.active('editor')) return;
      draft = next;
      commitDraft();
      restore(draft);
    } catch (error) {
      if (request === importRequest && view.active('editor')) status(`导入失败 · ${error.message}`);
    }
  });
  get('editorExit').addEventListener('click', () => view.close());

  return {
    open() {
      vegetation = view.vegetation();
      buildings = view.ids().map((id) => BUILDINGS_BY_ID.get(id));
      const previous = picker.value;
      picker.replaceChildren(...['senior', 'junior'].map((district) => {
        const group = document.createElement('optgroup');
        group.label = DIVISION_NAMES[district];
        for (const b of buildings.filter((value) => value.district === district)) {
          group.append(new Option(`${b.name} · ${b.sourceId}`, b.id));
        }
        return group;
      }));
      const remembered = buildings.some((b) => b.id === previous) ? previous : '';
      picker.value = remembered || firstBuilding(view.currentDivision())?.id || '';
      if (!picker.value) picker.selectedIndex = 0;
      if (!buildings.length) return view.close();
      // Opening the editor should not move the visitor's camera; the picker
      // still starts on a useful building for the current division.
      restore(draft, { focus: false });
      if (edited) status(get('editorStatus').textContent + ' 草稿保留在当前页面。');
      picker.focus();
    },
    /** Follow a division change made from the atlas picker without moving the
        camera; only the picker selection and its preview form change. */
    onDivisionChange(part) {
      if (!buildings.length || !view.active('editor')) return;
      const current = selected();
      if (part === 'both' || current?.district === part) return;
      const next = firstBuilding(part);
      if (!next || next.id === picker.value) return;
      commitDraft();
      picker.value = next.id;
      fillForm();
      render();
    },
    close() { importRequest += 1; commitDraft(); view.preview({}); }
  };
}
