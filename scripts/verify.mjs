#!/usr/bin/env node
// 独立验证：不信任构建产物里的统计数字，从原始数据（注册表、方块属性、组件、标签、配方）
// 重建 39,526 个候选（1,686 物品形态 + 37,840 方块状态）→ 逐位核对问题位图 →
// 逐节点/逐叶重放决策树，检查每个候选恰好对应一片叶子，元数据与实测自洽。
// 用法：node scripts/verify.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildQuestions, GROUP_LABELS, COLOR_NAME_ZH } from './questions.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

const errors = [];
let checks = 0;
function ok(cond, msg) {
  checks++;
  if (!cond) errors.push(msg);
  return !!cond;
}
function finish() {
  if (errors.length) {
    console.error(`❌ 验证失败：${errors.length} 项错误（共检查 ${checks} 项）`);
    for (const e of errors.slice(0, 40)) console.error('  - ' + e);
    if (errors.length > 40) console.error(`  … 另有 ${errors.length - 40} 项`);
    process.exit(1);
  }
  console.log(`✅ 验证通过（共 ${checks} 项检查）`);
}
function sortObj(o) { return Object.fromEntries(Object.entries(o || {}).sort(([a], [b]) => a.localeCompare(b))); }
function minPath(m) {
  if (m <= 1) return 0;
  const h = Math.floor(Math.log2(m));
  return m * (h + 2) - 2 ** (h + 1);
}

// ---------------------------------------------------------------------------
// 0. 读取原始数据并独立重建派生结构
// ---------------------------------------------------------------------------
const rawReg = readJson('data/raw/mcmeta/registries.json');
const rawBlocks = readJson('data/raw/mcmeta/blocks.json');
const rawComps = readJson('data/raw/mcmeta/item_components.json');
const zhLang = readJson('data/raw/mcmeta/lang_zh_cn.json');
const prismBlocks = readJson('data/raw/prismarine/blocks.json');
const prismItems = readJson('data/raw/prismarine/items.json');

const buildCands = readJson('data/build/candidates.json');
const qraw = readJson('data/build/questions.json');
const summary = readJson('data/build/summary.json');
const tree = readJson('public/data/tree.json');
const pubCands = readJson('public/data/candidates.json');
const pubBasesFile = readJson('public/data/bases.json');
const pubLabels = readJson('public/data/state-labels.json');
const N = buildCands.length;
const META = tree.meta;

function walkFiles(dir, base = '', ext = '.json') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) out.push(...walkFiles(path.join(dir, e.name), base + e.name + '/', ext));
    else if (e.name.endsWith(ext)) out.push([base + e.name, path.join(dir, e.name)]);
  }
  return out;
}
function loadTags(kind) {
  const dir = path.join(ROOT, 'data/raw/mcmeta/data/minecraft/tags', kind);
  const raw = {};
  for (const [rel, p] of walkFiles(dir)) raw[rel.slice(0, -5)] = JSON.parse(fs.readFileSync(p, 'utf8')).values || [];
  const resolved = {};
  const resolve = (name, stack = new Set()) => {
    if (resolved[name]) return resolved[name];
    if (stack.has(name)) return [];
    stack.add(name);
    const out = [];
    for (const entry of raw[name] || []) {
      if (typeof entry === 'string') {
        if (entry.startsWith('#')) out.push(...resolve(entry.slice(1).replace(/^minecraft:/, ''), stack));
        else out.push(entry.replace(/^minecraft:/, ''));
      } else if (entry && entry.id && entry.required !== false) {
        out.push(entry.id.replace(/^minecraft:/, ''));
      }
    }
    stack.delete(name);
    return (resolved[name] = [...new Set(out)]);
  };
  for (const name of Object.keys(raw)) resolve(name);
  return { raw, resolved };
}
const stripNs = (s) => (typeof s === 'string' ? s.replace(/^minecraft:/, '') : s);
const titleCase = (id) => id.split('_').map((t) => t.charAt(0).toUpperCase() + t.slice(1)).join(' ');

const tagsI = loadTags('item');
const tagsB = loadTags('block');
const comps = {};
for (const [id, obj] of Object.entries(rawComps)) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) out[stripNs(k)] = v;
  comps[stripNs(id)] = out;
}
const RECIPE_KEYS = ['all', 'crafting', 'craftingTable', 'cooking', 'smelting', 'blasting', 'smoking', 'stonecutting', 'smithing', 'brewing'];
const recipeSets = Object.fromEntries(RECIPE_KEYS.map((k) => [k, new Set()]));
for (const [, p] of walkFiles(path.join(ROOT, 'data/raw/mcmeta/data/minecraft/recipe'))) {
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  const type = stripNs(j.type || '');
  let res = j.result ?? j.output;
  if (Array.isArray(res)) res = res[0];
  const id = typeof res === 'string' ? stripNs(res) : stripNs(res && res.id);
  if (!id) continue;
  recipeSets.all.add(id);
  if (type.startsWith('crafting')) recipeSets.crafting.add(id);
  if (type === 'crafting_shaped' || type === 'crafting_shapeless') recipeSets.craftingTable.add(id);
  if (['smelting', 'blasting', 'smoking', 'campfire_cooking'].includes(type)) recipeSets.cooking.add(id);
  if (type === 'smelting') recipeSets.smelting.add(id);
  if (type === 'blasting') recipeSets.blasting.add(id);
  if (type === 'smoking') recipeSets.smoking.add(id);
  if (type === 'stonecutting') recipeSets.stonecutting.add(id);
  if (type.startsWith('smithing')) recipeSets.smithing.add(id);
  if (type === 'brewing') recipeSets.brewing.add(id);
}

const itemSet = new Set(rawReg.item);
const blockSet = new Set(rawReg.block);
const baseIds = [...new Set([...itemSet, ...blockSet])].sort();
const prismBlockMap = new Map(prismBlocks.map((b) => [b.name, b]));
const prismItemMap = new Map(prismItems.map((b) => [b.name, b]));

const revTagsI = new Map();
const revTagsB = new Map();
for (const [tag, arr] of Object.entries(tagsI.resolved)) {
  for (const id of arr) {
    if (!revTagsI.has(id)) revTagsI.set(id, new Set());
    revTagsI.get(id).add(tag);
  }
}
for (const [tag, arr] of Object.entries(tagsB.resolved)) {
  for (const id of arr) {
    if (!revTagsB.has(id)) revTagsB.set(id, new Set());
    revTagsB.get(id).add(tag);
  }
}

function zhName(id, isBlock) {
  let n;
  if (isBlock) n = zhLang['block.minecraft.' + id];
  if (!n) n = zhLang['item.minecraft.' + id];
  if (!n) {
    const m = id.match(/^(.+)_wall_banner$/);
    if (m && COLOR_NAME_ZH[m[1]]) n = '墙上的' + COLOR_NAME_ZH[m[1]] + '旗帜';
  }
  return n || null;
}
function enName(id, isBlock) {
  return prismItemMap.get(id)?.displayName || (isBlock ? prismBlockMap.get(id)?.displayName : null) || titleCase(id);
}
function propsKey(id, props, order) {
  const keys = order || Object.keys(props);
  const pairs = keys.filter((k) => Object.prototype.hasOwnProperty.call(props, k)).map((k) => `${k}=${props[k]}`);
  return pairs.length ? `${id}[${pairs.join(',')}]` : id;
}

// ---------------------------------------------------------------------------
// 1. 候选集合：从原始数据独立展开，与 build / public 产物逐项比对
// ---------------------------------------------------------------------------
ok(rawReg.item.length === 1686 && itemSet.size === 1686, `原始物品注册表数异常：${rawReg.item.length}/${itemSet.size}`);
ok(rawReg.block.length === 1311 && blockSet.size === 1311, `原始方块注册表数异常：${rawReg.block.length}/${blockSet.size}`);
ok(baseIds.length === 1843, `基础 ID 并集应为 1843，实际 ${baseIds.length}`);

const hydrated = []; // 独立重建的完整候选对象（同时用于问题谓词验证）
const expectedPub = []; // 预期的公开紧凑候选表
const expectedBases = {};
const rawPropValuesGlobal = new Map(); // prop -> Set(全局出现过的取值)
let stateTotal = 0;
let itemTotal = 0;
let baseBoth = 0, baseItemOnly = 0, baseBlockOnly = 0, blocksWithProps = 0, blocksWithoutProps = 0;
const topStates = [];

const EMPTY_COMP = {};

for (const id of baseIds) {
  const hasItem = itemSet.has(id);
  const hasBlock = blockSet.has(id);
  if (hasItem && hasBlock) baseBoth++;
  else if (hasItem) baseItemOnly++;
  else baseBlockOnly++;
  const tokens = id.split('_');
  const tset = new Set(tokens);
  const comp = hasItem ? (comps[id] || EMPTY_COMP) : EMPTY_COMP;
  const tI = revTagsI.get(id) || new Set();
  const tB = revTagsB.get(id) || new Set();
  const recipes = new Set(RECIPE_KEYS.filter((k) => k !== 'all' && recipeSets[k].has(id)));
  if (recipeSets.all.has(id)) recipes.add('all');
  const block = prismBlockMap.get(id) || null;

  let propOrder = [];
  let propValues = {};
  let defaultProps = null;
  let defaultKey = null;
  let stateCount = 0;
  let statesSet = new Set();
  const stateList = [];
  if (hasBlock) {
    const rb = rawBlocks[id];
    if (!ok(Array.isArray(rb), `原始 blocks.json 缺少方块 ${id}`)) continue;
    const pm = rb[0] || {};
    const ds = rb[1] || {};
    propOrder = Object.keys(pm).sort();
    for (const p of propOrder) {
      propValues[p] = [...pm[p]];
      if (!rawPropValuesGlobal.has(p)) rawPropValuesGlobal.set(p, new Set());
      for (const v of pm[p]) rawPropValuesGlobal.get(p).add(v);
    }
    defaultProps = {};
    for (const p of propOrder) defaultProps[p] = String(ds[p]);
    statesSet = new Set(propOrder);
    if (propOrder.length) blocksWithProps++; else blocksWithoutProps++;
    // 笛卡尔积
    const combos = [[]];
    for (const p of propOrder) {
      const next = [];
      for (const prefix of combos) for (const v of propValues[p]) next.push([...prefix, v]);
      combos.splice(0, combos.length, ...next);
    }
    stateCount = combos.length;
    for (const values of combos) {
      const props = {};
      for (let i = 0; i < propOrder.length; i++) props[propOrder[i]] = values[i];
      stateList.push({ values, props });
      if (propOrder.every((p) => props[p] === defaultProps[p])) defaultKey = propsKey(id, props, propOrder);
    }
    stateTotal += stateCount;
    topStates.push({ id, states: stateCount });
  }

  // 资料卡（公开 bases.json）
  const facts = {
    stack: hasItem ? (comp.max_stack_size ?? null) : null,
    rarity: hasItem ? (comp.rarity ?? 'common') : null,
    maxDamage: comp.max_damage ?? null,
    food: comp.food ? {
      nutrition: comp.food.nutrition ?? 0,
      saturation: comp.food.saturation ?? 0,
      always: !!comp.food.can_always_eat,
    } : null,
    tool: !!comp.tool,
    fuel: !!comp.cooking_fuel,
    compostable: !!comp.compostable,
    enchantable: !!comp.enchantable,
    container: !!comp.container,
    jukebox: !!comp.jukebox_playable,
    equipSlot: comp.equippable?.slot ? stripNs(comp.equippable.slot) : null,
    recipes: [...recipes].sort(),
    hardness: block ? block.hardness : null,
    resistance: block ? block.resistance : null,
    light: block ? block.emitLight : null,
    enNameFromPrismarine: prismItemMap.has(id) || prismBlockMap.has(id),
  };
  const zh = zhName(id, hasBlock);
  const en = enName(id, hasBlock);
  expectedBases[id] = {
    id, zh, en,
    kind: hasItem && hasBlock ? 'both' : hasItem ? 'item' : 'block',
    hasItem, hasBlock, propOrder, propValues, defaultProps, stateCount, facts,
    ...(hasBlock ? { defaultKey } : {}),
  };
  if (hasItem) {
    hydrated.push({
      baseId: id, id, tokens, tset, zh, en, tagsI: tI, tagsB: tB, states: statesSet, recipes, block,
      idx: hydrated.length, form: 'item', uid: 'item:' + id, isItem: true, isBlock: hasBlock, comp, props: null,
    });
    expectedPub.push({ form: 'item', base: id });
    itemTotal++;
  }
  if (hasBlock) {
    for (const st of stateList) {
      hydrated.push({
        baseId: id, id, tokens, tset, zh, en, tagsI: tI, tagsB: tB, states: statesSet, recipes, block,
        idx: hydrated.length, form: 'state', uid: propsKey(id, st.props, propOrder), isItem: false, isBlock: true,
        comp: EMPTY_COMP, props: st.props, values: st.values,
      });
      expectedPub.push({ form: 'state', base: id, values: st.values });
    }
  }
}

ok(N === 39526, `候选数应为 39526，实际 ${N}`);
ok(hydrated.length === N, `独立重建候选数 ${hydrated.length} ≠ 构建候选数 ${N}`);
ok(itemTotal === 1686, `物品形态候选应为 1686，实际 ${itemTotal}`);
ok(stateTotal === 37840, `方块状态候选应为 37840，实际 ${stateTotal}`);
ok(baseBoth === 1154 && baseItemOnly === 532 && baseBlockOnly === 157, `基础 ID 分类异常：${baseBoth}/${baseItemOnly}/${baseBlockOnly}`);
ok(blocksWithProps === 903 && blocksWithoutProps === 408, `方块属性统计异常：${blocksWithProps}/${blocksWithoutProps}`);
ok(rawPropValuesGlobal.size === 94, `不同状态属性应为 94，实际 ${rawPropValuesGlobal.size}`);
{
  let pairs = 0;
  for (const s of rawPropValuesGlobal.values()) pairs += s.size;
  ok(pairs === 437, `属性取值对应为 437，实际 ${pairs}`);
}

// 1a. data/build/candidates.json 与重建结果一致
ok(Array.isArray(buildCands) && buildCands.length === N, 'data/build/candidates.json 长度异常');
let candFieldErr = 0, candMismatch = 0, candIdxErr = 0;
const uidSet = new Set();
for (let i = 0; i < N && i < hydrated.length; i++) {
  const a = buildCands[i];
  const b = hydrated[i];
  if (a.idx !== i) candIdxErr++;
  if (a.id !== b.id || a.form !== b.form || !!a.hasBlock !== !!b.block || JSON.stringify(a.props) !== JSON.stringify(b.props)) candMismatch++;
  if (b.uid && uidSet.has(b.uid)) candFieldErr++;
  uidSet.add(b.uid);
}
ok(candIdxErr === 0, `build/candidates.json 有 ${candIdxErr} 条 idx 不连续`);
ok(candMismatch === 0, `build/candidates.json 有 ${candMismatch} 条与原始数据重建结果不一致`);
ok(candFieldErr === 0, '候选 UID（baseId + 状态属性）存在重复');

// 1b. public/data/candidates.json 与重建结果一致
ok(Array.isArray(pubCands) && pubCands.length === N, `public/data/candidates.json 应有 ${N} 条，实际 ${pubCands.length}`);
{
  let bad = 0;
  for (let i = 0; i < N && i < expectedPub.length && i < pubCands.length; i++) {
    const a = pubCands[i];
    const e = expectedPub[i];
    if (!a || a.form !== e.form || a.base !== e.base) { bad++; continue; }
    if (e.form === 'item') {
      if (a.values !== undefined || Object.keys(a).length !== 2) bad++;
    } else if (JSON.stringify(a.values) !== JSON.stringify(e.values)) bad++;
  }
  ok(bad === 0, `public/data/candidates.json 有 ${bad} 条与重建结果不一致`);
  // 按公开候选 + 公开 bases 也能还原出每个候选的唯一 UID
  let keyErr = 0;
  const seen = new Set();
  for (let i = 0; i < pubCands.length; i++) {
    const c = pubCands[i];
    const base = pubBasesFile.bases[c.base];
    if (!base) { keyErr++; continue; }
    const key = c.form === 'item'
      ? 'item:' + c.base
      : (c.values.length
        ? `${c.base}[${base.propOrder.map((p, j) => `${p}=${c.values[j]}`).join(',')}]`
        : c.base);
    if (seen.has(key)) keyErr++;
    seen.add(key);
  }
  ok(keyErr === 0, `公开候选表按 bases 还原 UID 时发现 ${keyErr} 个冲突/缺失`);
}

// 1c. public/data/bases.json（资料卡与属性定义）
ok(pubBasesFile && pubBasesFile.version === 1, 'public/data/bases.json 缺少 version');
ok(pubBasesFile.mcVersion === summary.version, 'bases.json 的 mcVersion 与 summary 不一致');
ok(Object.keys(pubBasesFile.bases).length === baseIds.length, `bases.json 基础 ID 数 ${Object.keys(pubBasesFile.bases).length} ≠ ${baseIds.length}`);
{
  let bad = 0;
  let zhMissing = 0;
  for (const id of baseIds) {
    const e = expectedBases[id];
    const a = pubBasesFile.bases[id];
    if (!a) { bad++; continue; }
    if (a.id !== id || a.hasItem !== e.hasItem || a.hasBlock !== e.hasBlock || a.kind !== e.kind) { bad++; continue; }
    if (typeof a.zh !== 'string' || !a.zh || a.zh === id) { bad++; zhMissing++; continue; }
    if (typeof a.en !== 'string' || !a.en) { bad++; continue; }
    if (JSON.stringify(a.propOrder) !== JSON.stringify(e.propOrder)) { bad++; continue; }
    if (JSON.stringify(a.propValues) !== JSON.stringify(e.propValues)) { bad++; continue; }
    if (JSON.stringify(a.defaultProps) !== JSON.stringify(e.defaultProps)) { bad++; continue; }
    if (a.stateCount !== e.stateCount) { bad++; continue; }
    if (e.hasBlock && a.defaultKey !== e.defaultKey) { bad++; continue; }
    if (JSON.stringify(a.facts && sortObj(a.facts)) !== JSON.stringify(sortObj(e.facts))) { bad++; continue; }
    if (a.zh !== e.zh || a.en !== e.en) { bad++; continue; }
  }
  ok(zhMissing === 0, `有 ${zhMissing} 个基础 ID 缺少中文译名`);
  ok(bad === 0, `public/data/bases.json 有 ${bad} 个基础 ID 与原始数据重建结果不一致`);
}

// 1d. public/data/state-labels.json
ok(pubLabels && pubLabels.version === 1 && pubLabels.props && pubLabels.values, 'state-labels.json 结构异常');
{
  let missing = 0;
  for (const p of rawPropValuesGlobal.keys()) {
    if (!Object.prototype.hasOwnProperty.call(pubLabels.props, p) || !pubLabels.props[p]) missing++;
  }
  ok(missing === 0, `state-labels.json 缺少 ${missing} 个属性标签`);
}

// 1e. summary.json 候选计数与原始推导一致
{
  const c = summary.candidates;
  ok(c.total === N && c.itemForms === 1686 && c.blockStates === 37840, 'summary 候选总数/物品形态/方块状态计数错误');
  ok(c.baseIds === 1843 && c.baseBoth === 1154 && c.baseItemOnly === 532 && c.baseBlockOnly === 157, 'summary 基础 ID 分类计数错误');
  ok(c.items === rawReg.item.length && c.blocks === rawReg.block.length, 'summary 注册表计数错误');
  ok(c.blocksWithProps === 903 && c.blocksWithoutStateProps === 408, 'summary 方块属性统计错误');
  ok(c.distinctStateProps === 94 && c.distinctPropValues === 437, 'summary 状态属性统计错误');
  ok(Array.isArray(c.missingZh) && c.missingZh.length === 0, 'summary 报告存在缺失译名');
  const top = topStates
    .map((x, i) => ({ ...x, i }))
    .sort((a, b) => b.states - a.states || a.i - b.i)
    .slice(0, 12)
    .map(({ id, states }) => ({ id, states }));
  ok(JSON.stringify(c.topStateBlocks) === JSON.stringify(top), 'summary.topStateBlocks 与原始状态空间排序不一致');
}

// ---------------------------------------------------------------------------
// 2. 问题库：独立重建谓词并逐位核对位图
// ---------------------------------------------------------------------------
const qDefs = buildQuestions(hydrated);
const qDefById = new Map();
for (const q of qDefs) {
  ok(!qDefById.has(q.id), `问题 ID 重复：${q.id}`);
  ok(typeof q.text === 'string' && q.text.length > 0, `问题 ${q.id} 缺少文本`);
  ok(Object.hasOwn(GROUP_LABELS, q.group), `问题 ${q.id} 分组 ${q.group} 未在 GROUP_LABELS 注册`);
  qDefById.set(q.id, q);
}

const words = Math.ceil(N / 32);
ok(qraw.n === N, 'questions.json 的 n 与候选数不一致');
ok(qraw.words === words, `questions.json 的 words 应为 ${words}，实际 ${qraw.words}`);
ok(qraw.questions.length === summary.questions.kept, `questions.json 保留数 ${qraw.questions.length} ≠ summary ${summary.questions.kept}`);
ok(summary.questions.defined === qDefs.length, `summary 定义问题数 ${summary.questions.defined} ≠ 实际 ${qDefs.length}`);
ok(summary.questions.defined - summary.questions.deduped.length - summary.questions.emptyQuestions.length === qraw.questions.length, 'summary 问题计数（定义-去重-空）与保留数不闭合');
ok(JSON.stringify(sortObj(qraw.groups)) === JSON.stringify(sortObj(GROUP_LABELS)), 'questions.json 的 groups 与 GROUP_LABELS 不一致');

const bitsByQ = new Map();
const keptDefs = new Map();
const seenIds = new Set();
const seenBitmaps = new Map();
for (const q of qraw.questions) {
  ok(!seenIds.has(q.id), `questions.json 中问题 ID 重复：${q.id}`);
  seenIds.add(q.id);
  const def = qDefById.get(q.id);
  if (!ok(!!def, `保留的问题 ${q.id} 不在问题定义中`)) continue;
  keptDefs.set(q.id, def);
  ok(def.text === q.text, `问题 ${q.id} 文本与定义不一致`);
  ok(def.group === q.group, `问题 ${q.id} 分组与定义不一致`);
  ok(!!def.known === !!q.partial, `问题 ${q.id} 的 partial 标记与 known 不一致`);
  const buf = Buffer.from(q.bits, 'base64');
  if (!ok(buf.length === words * 4, `问题 ${q.id} 位图长度应为 ${words * 4} 字节，实际 ${buf.length}`)) continue;
  ok(!seenBitmaps.has(q.bits), `问题 ${q.id} 的位图与 ${seenBitmaps.get(q.bits)} 完全重复（应已去重）`);
  seenBitmaps.set(q.bits, q.id);
  const arr = new Uint32Array(words);
  for (let w = 0; w < words; w++) arr[w] = buf.readUInt32LE(w * 4);
  bitsByQ.set(q.id, arr);
  let pop = 0;
  let mismatch = 0;
  for (let i = 0; i < N; i++) {
    const bit = ((arr[i >>> 5] >>> (i & 31)) & 1) === 1;
    if (bit) pop++;
    if (bit !== !!def.fn(hydrated[i])) mismatch++;
  }
  ok(mismatch === 0, `问题 ${q.id} 位图与谓词有 ${mismatch} 位不一致`);
  ok(pop === q.yes, `问题 ${q.id} 的 yes 统计 ${q.yes} ≠ 位图 1 的个数 ${pop}`);
  ok(pop > 0 && pop < N, `问题 ${q.id} 是空问题或全集问题`);
  let padBad = false;
  for (let i = N; i < words * 32; i++) {
    if (((arr[i >>> 5] >>> (i & 31)) & 1) === 1) { padBad = true; break; }
  }
  ok(!padBad, `问题 ${q.id} 位图在 N 之后的填充位不为 0`);
}
for (const q of qDefs) {
  if (!keptDefs.has(q.id)) {
    ok(summary.questions.emptyQuestions.some((e) => e.id === q.id) || summary.questions.deduped.some((d) => d.id === q.id),
      `定义的问题 ${q.id} 既未被保留，也未记录为去重/空问题`);
  }
}
// 去重记录必须真实：记录被去重的问题，其位图应与 sameAs 相同
for (const d of summary.questions.deduped) {
  const defD = qDefById.get(d.id);
  const defS = keptDefs.get(d.sameAs);
  if (!ok(!!defD && !!defS, `去重记录引用了不存在的问题：${JSON.stringify(d)}`)) continue;
  let diff = 0;
  const arrS = bitsByQ.get(d.sameAs);
  for (let i = 0; i < N; i++) if (!!defD.fn(hydrated[i]) !== !!defS.fn(hydrated[i])) diff++;
  ok(diff === 0, `去重记录 ${d.id}=${d.sameAs} 实际有 ${diff} 位不同`);
  ok(!bitsByQ.has(d.id), `被去重的问题 ${d.id} 仍出现在 questions.json`);
}
// 抽查配方计数：summary.recipes 是原版配方产物去重计数，应等于候选里带该配方标签的基础 ID 数
// （状态候选与物品形态共享同一个基础 ID 的配方集合）。
for (const k of ['all', 'crafting', 'craftingTable', 'cooking', 'smelting', 'blasting', 'smoking', 'stonecutting', 'smithing', 'brewing']) {
  const ids = new Set();
  for (const c of hydrated) if (c.form === 'item' && c.recipes.has(k)) ids.add(c.id);
  ok(summary.recipes[k] === ids.size, `summary.recipes.${k}=${summary.recipes[k]} 与候选基础 ID 计数 ${ids.size} 不一致`);
  const qid = k === 'craftingTable' ? 'recipe:workbench' : 'recipe:' + k;
  const q = qraw.questions.find((x) => x.id === qid);
  if (k === 'smelting') {
    ok(qDefs.some((x) => x.id === 'recipe:smelting') && !q, 'recipe:smelting 应已定义但因与 recipe:cooking 位图相同而被去重');
    ok(summary.questions.deduped.some((d) => d.id === 'recipe:smelting' && d.sameAs === 'recipe:cooking'), '去重记录缺少 recipe:smelting=recipe:cooking');
  } else ok(!!q && q.yes === ids.size + hydrated.filter((c) => c.form === 'state' && c.recipes.has(k)).length,
    `${qid} 位图 yes 计数与基础 ID × 形态展开不一致`);
}

// 状态题语义抽查：物品形态永远回答否；state:* 的 yes 数 = 具有该属性的方块状态数
for (const q of qraw.questions) {
  if (!q.id.startsWith('state:')) continue;
  const prop = q.id.slice(6);
  let expected = 0;
  for (let i = 0; i < N; i++) {
    const c = buildCands[i];
    if (c.form === 'state' && Object.prototype.hasOwnProperty.call(c.props, prop)) expected++;
  }
  ok(q.yes === expected, `状态存在题 ${q.id} 的 yes=${q.yes} 与状态展开计数 ${expected} 不一致`);
}

// ---------------------------------------------------------------------------
// 3. 决策树结构与语义
// ---------------------------------------------------------------------------
ok(tree.meta && tree.root && tree.questions, 'tree.json 缺少 meta/root/questions');
ok(META.N === N, 'tree.meta.N 不一致');
ok(META.mcVersion === summary.version, `tree.meta.mcVersion=${META.mcVersion} 与数据版本 ${summary.version} 不一致`);
ok(META.lowerBoundWorst === Math.ceil(Math.log2(N)), 'tree.meta.lowerBoundWorst 错误');
ok(Math.abs(META.lowerBoundAvg - minPath(N) / N) < 1e-4, 'tree.meta.lowerBoundAvg 错误');
ok(META.leafCount === N, 'tree.meta.leafCount 与 N 不一致');
ok(META.internalNodes === N - 1, 'tree.meta.internalNodes 与 N-1 不一致');
for (const g of Object.values(GROUP_LABELS)) {
  // 确认分组标签覆盖（仅提示性：所有组标签非空）
  ok(typeof g === 'string' && g.length > 0, 'GROUP_LABELS 存在空标签');
}

const stat = {
  maxDepth: 0, totalDepth: 0, internal: 0, sem: 0, prop: 0, letter: 0, list: 0,
  hist: {}, groups: {}, quse: {}, listSizes: {}, maxListSize: 0, maxListAtDepth: null,
};
const leafDepth = new Int16Array(N).fill(-1);
const pathLabel = new Array(N);

function splitYes(node, idx) {
  if (node.q === '@letter') return buildCands[idx].id.charCodeAt(0) <= node.cut.charCodeAt(0);
  if (node.q === '@property') {
    const props = buildCands[idx].props;
    return !!props && node.vals.includes(props[node.p]);
  }
  if (node.q === '@list') {
    // li 很短，直接线性查找
    for (let i = 0; i < node.li.length; i++) if (node.li[i] === idx) return true;
    return false;
  }
  return keptDefs.get(node.q).fn(hydrated[idx]);
}

function walk(node, subset, depth, pathIds) {
  if (node === null || typeof node !== 'object') {
    ok(false, `深度 ${depth} 遇到非对象节点`);
    return 0;
  }
  const n = subset.length;
  if (Object.hasOwn(node, 'l')) {
    ok(Number.isInteger(node.l) && node.l >= 0 && node.l < N, `叶子索引非法：${node.l}`);
    ok(n === 1, `叶子 ${node.l} 对应的候选集合应有 1 个，实际 ${n}`);
    ok(subset[0] === node.l, `叶子 ${node.l} 对应的候选应是 ${subset[0]}（${buildCands[subset[0]]?.id}）`);
    ok(leafDepth[node.l] === -1, `候选 ${buildCands[node.l]?.id} 出现在多片叶子中`);
    ok(Object.keys(node).length === 1, `叶子节点含有多余字段：${JSON.stringify(node)}`);
    leafDepth[node.l] = depth;
    pathLabel[node.l] = pathIds.join(' > ');
    stat.maxDepth = Math.max(stat.maxDepth, depth);
    stat.totalDepth += depth;
    stat.hist[depth] = (stat.hist[depth] || 0) + 1;
    return 1;
  }
  if (!ok(n >= 2, `内部节点 ${node.q} 的候选集合不足 2 个`)) return 0;
  stat.internal++;
  const ys = [];
  const ns = [];
  let tag = '';
  if (node.q === '@list') {
    stat.list++;
    stat.groups.list = (stat.groups.list || 0) + 1;
    ok(node.g === 'list', `名单节点 g 字段应为 list，实际 ${node.g}`);
    ok(Array.isArray(node.li) && node.li.length === Math.floor(n / 2), `名单节点 ${n} 人的 YES 侧应为 ${Math.floor(n / 2)} 人，实际 ${node.li?.length}`);
    const liSize = node.li ? node.li.length : 0;
    stat.listSizes[liSize] = (stat.listSizes[liSize] || 0) + 1;
    if (liSize > stat.maxListSize) { stat.maxListSize = liSize; stat.maxListAtDepth = depth; }
    const k = Math.floor(n / 2);
    let exact = Array.isArray(node.li) && node.li.length === k;
    if (exact) for (let i = 0; i < k; i++) if (node.li[i] !== subset[i]) { exact = false; break; }
    ok(exact, `名单节点未按候选顺序精确对半切分（深度 ${depth}，n=${n}）`);
    ok(Array.isArray(node.li) && new Set(node.li).size === node.li.length, '名单节点 li 有重复');
    const yesSet = new Set(node.li || []);
    for (const idx of subset) (yesSet.has(idx) ? ys : ns).push(idx);
    ok(node.li && node.li.every((idx) => subset.includes(idx)), '名单节点 li 含有不属于当前子集的候选');
    tag = `list(${liSize}/${n - liSize})`;
  } else if (node.q === '@letter') {
    stat.letter++;
    stat.groups.letter = (stat.groups.letter || 0) + 1;
    const lo = node.lo, cut = node.cut;
    const loCode = typeof lo === 'string' ? lo.charCodeAt(0) : NaN;
    const cutCode = typeof cut === 'string' ? cut.charCodeAt(0) : NaN;
    ok(typeof lo === 'string' && typeof cut === 'string' &&
       /^[a-y]$/.test(lo) && /^[a-y]$/.test(cut) && loCode <= cutCode,
       `字母节点 lo/cut 非法：${lo}–${cut}`);
    const expectedText = lo === cut
      ? `它英文 ID 的首字母是 ${String(cut).toUpperCase()} 吗？`
      : `它英文 ID 的首字母在 ${String(lo).toUpperCase()}–${String(cut).toUpperCase()} 之间吗？`;
    let hasLo = false;
    let belowLo = false;
    for (const idx of subset) {
      const ch = buildCands[idx].id.charCodeAt(0);
      if (ch === loCode) hasLo = true;
      if (ch < loCode) belowLo = true;
    }
    ok(node.t === expectedText && hasLo && !belowLo,
       `字母节点文本或下界与子集不一致：${node.t}（lo=${lo}, cut=${cut}）`);
    for (const idx of subset) {
      const ch = buildCands[idx].id.charCodeAt(0);
      (ch >= loCode && ch <= cutCode ? ys : ns).push(idx);
    }
    tag = lo === cut ? `letter==${cut}` : `letter ${lo}..${cut}`;
  } else if (node.q === '@property') {
    stat.prop++;
    stat.groups.prop = (stat.groups.prop || 0) + 1;
    ok(node.g === 'prop', `属性节点 g 字段应为 prop，实际 ${node.g}`);
    const validP = typeof node.p === 'string' && rawPropValuesGlobal.has(node.p);
    ok(validP, `属性节点 p 非法：${node.p}`);
    const vals = node.vals;
    ok(Array.isArray(vals) && vals.length >= 1 && vals.every((v) => typeof v === 'string'), `属性节点 ${node.p} 的 vals 非法`);
    if (validP && Array.isArray(vals)) {
      const globalVals = rawPropValuesGlobal.get(node.p);
      const uniq = new Set(vals);
      ok(uniq.size === vals.length, `属性节点 ${node.p} 的 vals 有重复`);
      ok(vals.every((v) => globalVals.has(v)), `属性节点 ${node.p} 的 vals 含非法取值`);
      ok(vals.length < globalVals.size || subset.some((idx) => !buildCands[idx].props || !(node.p in buildCands[idx].props)),
        `属性节点 ${node.p} 的 vals 覆盖了全部全局取值（应无意义）`);
    }
    const mixed = subset.some((idx) => buildCands[idx].form !== 'state');
    ok(typeof node.t === 'string' && node.t.length > 0 && node.t.endsWith('？'), `属性节点 ${node.p} 缺少合法问句`);
    if (mixed) ok(typeof node.t === 'string' && node.t.startsWith('它是方块状态，且'), `混合子集的属性节点 ${node.p} 问句应以“它是方块状态，且”开头`);
    else ok(typeof node.t === 'string' && !node.t.startsWith('它是方块状态，且'), `纯状态子集的属性节点 ${node.p} 问句不应重复“它是方块状态”前缀`);
    if (!mixed) {
      let allHave = true;
      for (const idx of subset) if (!buildCands[idx].props || !Object.prototype.hasOwnProperty.call(buildCands[idx].props, node.p)) { allHave = false; break; }
      ok(allHave, `纯状态子集的属性节点 ${node.p} 并非所有候选都具有该属性`);
    }
    const valSet = new Set(Array.isArray(vals) ? vals : []);
    for (const idx of subset) {
      const props = buildCands[idx].props;
      (props && valSet.has(props[node.p]) ? ys : ns).push(idx);
    }
    tag = `prop:${node.p}=${(vals || []).join('|')}`;
  } else if (typeof node.q === 'string' && keptDefs.has(node.q)) {
    stat.sem++;
    const def = keptDefs.get(node.q);
    stat.groups[def.group] = (stat.groups[def.group] || 0) + 1;
    stat.quse[node.q] = (stat.quse[node.q] || 0) + 1;
    if (def.known) ok(subset.every((idx) => buildCands[idx].hasBlock), `局部数据问题 ${node.q} 被用在了缺少 Prismarine 方块数据的集合上`);
    for (const idx of subset) (def.fn(hydrated[idx]) ? ys : ns).push(idx);
    const arr = bitsByQ.get(node.q);
    let mapYes = 0;
    for (const idx of subset) if ((arr[idx >>> 5] >>> (idx & 31)) & 1) mapYes++;
    ok(mapYes === ys.length, `节点 ${node.q} 位图切分结果 ${mapYes} 与谓词切分 ${ys.length} 不一致`);
    tag = node.q;
  } else {
    ok(false, `未知问题节点：${node.q}`);
    return 0;
  }
  ok(ys.length > 0 && ns.length > 0, `节点 ${tag} 存在空分支（${ys.length}/${ns.length}）`);
  ok(node.sy === ys.length, `节点 ${tag} 记录 sy=${node.sy}，实际 ${ys.length}`);
  ok(node.sn === ns.length, `节点 ${tag} 记录 sn=${node.sn}，实际 ${ns.length}`);
  ok(node.sy + node.sn === n, `节点 ${tag} 两侧人数之和 ${node.sy + node.sn} ≠ ${n}`);
  const p = depth < 40 ? [...pathIds, tag] : pathIds;
  const cy = walk(node.y, ys, depth + 1, p);
  const cn = walk(node.n, ns, depth + 1, p);
  ok(cy === ys.length, `节点 ${tag} 的 YES 子树叶子数 ${cy} ≠ 候选数 ${ys.length}`);
  ok(cn === ns.length, `节点 ${tag} 的 NO 子树叶子数 ${cn} ≠ 候选数 ${ns.length}`);
  return cy + cn;
}

const all = Array.from({ length: N }, (_, i) => i);
const totalLeaves = walk(tree.root, all, 0, []);

// 4. 叶覆盖与逐候选重放
ok(totalLeaves === N, `叶子总数 ${totalLeaves} ≠ N=${N}`);
{
  let bad = 0;
  let badDepth = 0;
  for (let i = 0; i < N; i++) {
    if (leafDepth[i] === -1) { bad++; continue; }
    let node = tree.root;
    let d = 0;
    while (!Object.hasOwn(node, 'l')) {
      node = splitYes(node, i) ? node.y : node.n;
      d++;
      if (d > 40) break;
    }
    if (node.l !== i) bad++;
    if (d !== leafDepth[i]) badDepth++;
  }
  ok(bad === 0, `逐候选重放时有 ${bad} 个候选落到错误叶子`);
  ok(badDepth === 0, `逐候选重放时有 ${badDepth} 个候选的深度与遍历深度不一致`);
}

// 5. 元数据与实测统计一致
ok(META.actualMaxDepth === stat.maxDepth, `meta 最大深度 ${META.actualMaxDepth} ≠ 实测 ${stat.maxDepth}`);
ok(META.totalDepth === stat.totalDepth, `meta 总深度 ${META.totalDepth} ≠ 实测 ${stat.totalDepth}`);
ok(Math.abs(META.avgDepth - stat.totalDepth / N) < 6e-5, `meta 平均深度 ${META.avgDepth} 与实测 ${(stat.totalDepth / N).toFixed(4)} 不一致`);
ok(JSON.stringify(sortObj(META.histogram)) === JSON.stringify(sortObj(stat.hist)), 'meta.histogram 与实测不一致');
ok(META.internalNodes === stat.internal, `meta.internalNodes ${META.internalNodes} ≠ 实测 ${stat.internal}`);
ok(META.leafCount === N, `meta.leafCount ${META.leafCount} 与 N=${N} 不一致`);
ok(JSON.stringify(sortObj(META.groups)) === JSON.stringify(sortObj(stat.groups)), `meta.groups 与实测不一致：${JSON.stringify(META.groups)} vs ${JSON.stringify(stat.groups)}`);
ok(JSON.stringify(sortObj(META.nodeKinds)) === JSON.stringify(sortObj({ semantic: stat.sem, property: stat.prop, letter: stat.letter, list: stat.list })), 'meta.nodeKinds 与实测不一致');
ok(META.maxListSize === stat.maxListSize, `meta.maxListSize ${META.maxListSize} ≠ 实测 ${stat.maxListSize}`);
ok(JSON.stringify(sortObj(META.listCountBySize)) === JSON.stringify(sortObj(stat.listSizes)), 'meta.listCountBySize 与实测不一致');
ok(META.questionsCount === Object.keys(stat.quse).length, `meta.questionsCount ${META.questionsCount} ≠ 实测 ${Object.keys(stat.quse).length}`);
for (const qid of Object.keys(stat.quse)) {
  ok(!!tree.questions[qid], `树使用了问题 ${qid}，但 tree.questions 中缺少其文本`);
  if (tree.questions[qid]) {
    const def = keptDefs.get(qid);
    ok(!!def, `tree.questions[${qid}] 不在保留问题中`);
    if (def) ok(tree.questions[qid].t === def.text && tree.questions[qid].g === def.group, `tree.questions[${qid}] 文本/分组错误`);
  }
}
ok(Object.keys(tree.questions).length === Object.keys(stat.quse).length, 'tree.questions 包含未在树中使用的问题');
ok(Object.keys(tree.questions).every((qid) => stat.quse[qid] > 0), 'tree.questions 包含使用次数为 0 的问题');
ok(META.avgDepth <= META.actualMaxDepth, 'meta.avgDepth 不应大于最大深度');
ok(META.histogram[META.actualMaxDepth] > 0, '深度直方图缺少最大深度那一层');
ok(META.groupLabels && JSON.stringify(sortObj(META.groupLabels)) === JSON.stringify(sortObj(GROUP_LABELS)), 'tree.meta.groupLabels 与 GROUP_LABELS 不一致');
for (const g of Object.keys(stat.groups)) ok(Object.hasOwn(GROUP_LABELS, g), `实测分组 ${g} 未在 GROUP_LABELS 中注册`);
ok(summary.candidates.total === N && summary.version === META.mcVersion, 'summary 与 tree 元数据不一致');

if (errors.length === 0) {
  console.log(`候选：N=${N}（物品形态 ${itemTotal} + 方块状态 ${stateTotal}；基础 ID ${baseIds.length}：物品+方块 ${baseBoth}，仅物品 ${baseItemOnly}，仅方块 ${baseBlockOnly}）`);
  console.log(`      有属性方块 ${blocksWithProps} 个 / 无属性 ${blocksWithoutProps} 个；${rawPropValuesGlobal.size} 种属性、共 437 个属性-取值对`);
  console.log(`问题：定义 ${qDefs.length}，保留 ${qraw.questions.length}（去重 ${summary.questions.deduped.length}，空 ${summary.questions.emptyQuestions.length}）；每个位图与谓词逐位一致`);
  console.log(`树：叶 ${totalLeaves}/${N} 全部唯一可达；内部节点 ${stat.internal}（语义 ${stat.sem}、属性值 ${stat.prop}、字母 ${stat.letter}、名单 ${stat.list}，名单最大 ${stat.maxListSize}（YES 侧））`);
  console.log(`深度：最大 ${stat.maxDepth}（下界 ${META.lowerBoundWorst}），平均 ${(stat.totalDepth / N).toFixed(4)}（下界 ${META.lowerBoundAvg.toFixed(4)}）`);
  console.log(`分布：${Object.keys(stat.hist).sort((a, b) => a - b).map((k) => `${k}:${stat.hist[k]}`).join(' ')}`);
}
finish();
