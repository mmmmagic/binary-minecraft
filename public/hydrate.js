// 紧凑候选表 + 基础资料 + 中文标签 → 可直接展示的候选对象。
// 浏览器（public/app.js）与命令行（scripts/play-cli.mjs）共用这一份逻辑。

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

export function makeLabels(labels) {
  const propsZh = (labels && labels.props) || {};
  const valuesZh = (labels && labels.values) || {};
  const propLabel = (p) => propsZh[p] || p;
  const valueLabel = (p, v) => {
    const m = valuesZh[p];
    if (m && hasOwn(m, v)) return m[v];
    if (v === 'true') return '是';
    if (v === 'false') return '否';
    return v;
  };
  const stateKey = (baseId, propOrder, values) => {
    if (!propOrder.length) return baseId;
    return `${baseId}[${propOrder.map((p, i) => `${p}=${values[i]}`).join(',')}]`;
  };
  return { propLabel, valueLabel, stateKey };
}

export function hydrateCandidates(basesData, compact, labelsData) {
  const bases = basesData.bases || basesData;
  const { propLabel, valueLabel, stateKey } = makeLabels(labelsData);
  const out = new Array(compact.length);
  for (let idx = 0; idx < compact.length; idx++) {
    const cc = compact[idx];
    const base = bases[cc.base];
    if (!base) throw new Error(`候选 #${idx} 引用了不存在的基础 ID：${cc.base}`);
    const isState = cc.form === 'state';
    const values = isState ? (cc.values || []) : null;
    let props = null;
    let uid;
    let isDefault = false;
    let propsText = '';
    if (isState) {
      props = {};
      for (let i = 0; i < base.propOrder.length; i++) props[base.propOrder[i]] = values[i];
      uid = stateKey(base.id, base.propOrder, values);
      isDefault = base.propOrder.every((p) => props[p] === base.defaultProps[p]);
      propsText = base.propOrder.map((p, i) => `${propLabel(p)}=${valueLabel(p, values[i])}`).join('、');
    } else {
      uid = 'item:' + base.id;
    }
    const state = isState;
    const displayName = state
      ? (base.propOrder.length ? `${base.zh}（${propsText}）` : `${base.zh}（默认状态）`)
      : base.zh;
    const compactName = state
      ? (base.propOrder.length ? `${base.zh}〔${propsText}〕` : `${base.zh}〔默认状态〕`)
      : `${base.zh}〔物品形态〕`;
    out[idx] = {
      idx,
      form: cc.form,
      baseId: base.id,
      base,
      id: base.id,
      zh: base.zh,
      en: base.en,
      kind: base.kind,
      hasItem: base.hasItem,
      hasBlock: base.hasBlock,
      facts: base.facts,
      propOrder: base.propOrder,
      propValues: base.propValues,
      defaultProps: base.defaultProps,
      stateCount: base.stateCount,
      values,
      props,
      uid,
      isDefault,
      propsText,
      displayName,
      compactName,
    };
  }
  return out;
}

// 按用户输入定位候选：物品形态、状态键、中文/英文名、模糊片段。
// 返回 { hit, matches, loose }，hit 仅在唯一精确匹配或唯一模糊匹配时有值。
export function findCandidates(cands, rawQuery) {
  const query = String(rawQuery || '').trim();
  const q = query.toLowerCase();
  const qNoNs = q.replace(/^minecraft:/, '');
  const qTight = qNoNs.replace(/\s+/g, '');
  const exactUids = [];
  const exactBase = [];
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    const uidL = c.uid.toLowerCase();
    if (uidL === q || uidL === qNoNs || uidL.replace(/\s+/g, '') === qTight) { exactUids.push(i); continue; }
    if (c.form === 'item' && c.baseId.toLowerCase() === qNoNs) { exactUids.push(i); continue; }
    if (c.form === 'item' && (c.zh === query || c.en.toLowerCase() === q || c.displayName === query)) { exactBase.push(i); continue; }
    if (c.form === 'state' && (c.displayName === query || c.compactName === query)) { exactBase.push(i); continue; }
  }
  if (exactUids.length + exactBase.length === 1) {
    const idx = exactUids.length ? exactUids[0] : exactBase[0];
    return { hit: idx, matches: [idx], loose: [] };
  }
  if (exactUids.length + exactBase.length > 1) {
    return { hit: null, matches: [...new Set([...exactUids, ...exactBase])], loose: [] };
  }
  // 以“基础 ID / 中文名 / 英文名”定位某个基础的所有候选
  const baseHits = [];
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    if (c.baseId.toLowerCase() === qNoNs || c.zh === query || c.en.toLowerCase() === q) baseHits.push(i);
  }
  if (baseHits.length === 1) return { hit: baseHits[0], matches: [baseHits[0]], loose: [] };
  if (baseHits.length > 1) return { hit: null, matches: baseHits, loose: [] };
  const loose = [];
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    if (c.uid.toLowerCase().includes(qTight) || c.baseId.toLowerCase().includes(qNoNs) ||
        c.zh.includes(query) || c.displayName.includes(query) || c.en.toLowerCase().includes(q)) {
      loose.push(i);
    }
  }
  if (loose.length === 1) return { hit: loose[0], matches: [], loose };
  return { hit: null, matches: [], loose };
}
