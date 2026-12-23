// 读取 data/raw 下的 Minecraft 26.4.1 原始数据，构建候选集合（物品形态 + 全部方块状态）
// 与全部语义问题的成员位图。
// 输出：
//   data/build/candidates.json     （精简候选表，供建树/校验使用）
//   data/build/questions.json      （问题列表 + 每个问题的成员位图，base64）
//   data/build/summary.json        （数据统计）
//   public/data/bases.json         （1843 个基础 ID 的资料与方块属性定义）
//   public/data/candidates.json    （39526 个候选的紧凑编码）
//   public/data/state-labels.json  （方块状态的属性 / 取值中文标签）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildQuestions, GROUP_LABELS, COLOR_NAME_ZH } from './questions.mjs';
import { PROP_ZH, VALUE_ZH, stateKey } from './state-labels.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, 'data/raw');
const BUILD = path.join(ROOT, 'data/build');
const PUBLIC = path.join(ROOT, 'public/data');

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const writeJson = (p, v) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(v));
};

if (!fs.existsSync(path.join(RAW, 'sources.json'))) {
  console.error('未找到 data/raw，请先运行 `npm run fetch`（或从仓库附带的 raw 快照恢复）。');
  process.exit(1);
}

const sources = readJson(path.join(RAW, 'sources.json'));
const registries = readJson(path.join(RAW, 'mcmeta/registries.json'));
const rawComps = readJson(path.join(RAW, 'mcmeta/item_components.json'));
const rawBlocks = readJson(path.join(RAW, 'mcmeta/blocks.json'));
const zh = readJson(path.join(RAW, 'mcmeta/lang_zh_cn.json'));
const prismBlocks = readJson(path.join(RAW, 'prismarine/blocks.json'));
const prismItems = readJson(path.join(RAW, 'prismarine/items.json'));

// ---------------------------------------------------------------------------
// 工具
// ---------------------------------------------------------------------------
function walkFiles(dir, base = '', ext = '.json') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) out.push(...walkFiles(path.join(dir, e.name), base + e.name + '/', ext));
    else if (e.name.endsWith(ext)) out.push([base + e.name, path.join(dir, e.name)]);
  }
  return out;
}

function loadTags(kind) {
  const dir = path.join(RAW, 'mcmeta/data/minecraft/tags', kind);
  const raw = {};
  for (const [rel, p] of walkFiles(dir)) {
    raw[rel.slice(0, -5)] = readJson(p).values || [];
  }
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

const tagsI = loadTags('item');
const tagsB = loadTags('block');

function stripNs(s) {
  return typeof s === 'string' ? s.replace(/^minecraft:/, '') : s;
}

// 物品组件：顶层键去掉 minecraft: 命名空间
const comps = {};
for (const [id, obj] of Object.entries(rawComps)) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) out[stripNs(k)] = v;
  comps[stripNs(id)] = out;
}

// ---------------------------------------------------------------------------
// 配方：按产物归类
// ---------------------------------------------------------------------------
const RECIPE_KEYS = ['all', 'crafting', 'craftingTable', 'cooking', 'smelting', 'blasting', 'smoking', 'stonecutting', 'smithing', 'brewing'];
const recipeSets = Object.fromEntries(RECIPE_KEYS.map((k) => [k, new Set()]));
const recipeTypeCount = {};
const recipeDir = path.join(RAW, 'mcmeta/data/minecraft/recipe');
for (const [, p] of walkFiles(recipeDir)) {
  const j = readJson(p);
  const type = stripNs(j.type || '');
  recipeTypeCount[type] = (recipeTypeCount[type] || 0) + 1;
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

// ---------------------------------------------------------------------------
// 基础 ID（物品注册表 ∪ 方块注册表）与反向标签表
// ---------------------------------------------------------------------------
const itemSet = new Set(registries.item);
const blockSet = new Set(registries.block);
const baseIds = [...new Set([...itemSet, ...blockSet])].sort(); // ASCII 字典序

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

const missingZh = [];
function zhName(id, isBlock) {
  let n;
  if (isBlock) n = zh['block.minecraft.' + id];
  if (!n) n = zh['item.minecraft.' + id];
  if (!n) {
    const m = id.match(/^(.+)_wall_banner$/);
    if (m && COLOR_NAME_ZH[m[1]]) n = '墙上的' + COLOR_NAME_ZH[m[1]] + '旗帜';
  }
  if (!n) {
    missingZh.push(id);
    n = id;
  }
  return n;
}

const titleCase = (id) => id.split('_').map((t) => t.charAt(0).toUpperCase() + t.slice(1)).join(' ');
function enName(id, isBlock) {
  return prismItemMap.get(id)?.displayName || (isBlock ? prismBlockMap.get(id)?.displayName : null) || titleCase(id);
}

// 数据完整性检查
for (const id of baseIds) {
  if (blockSet.has(id) && !rawBlocks[id]) throw new Error('方块状态数据缺失：' + id);
}

const EMPTY_COMP = Object.freeze({});

function enumerateStateValues(propMap, propOrder) {
  const k = propOrder.length;
  if (k === 0) return [[]];
  let total = 1;
  for (const p of propOrder) total *= propMap[p].length;
  const out = new Array(total);
  for (let n = 0; n < total; n++) {
    let rem = n;
    const values = new Array(k);
    for (let i = k - 1; i >= 0; i--) {
      const arr = propMap[propOrder[i]];
      values[i] = arr[rem % arr.length];
      rem = Math.floor(rem / arr.length);
    }
    out[n] = values;
  }
  return out;
}

// ---------------------------------------------------------------------------
// 构建 1843 个基础 ID 的描述，再展开为 1686 物品形态 + 37840 方块状态候选
// ---------------------------------------------------------------------------
const bases = [];
const candidates = [];
const publicBases = {};
let idx = 0;
let stateCountTotal = 0;

for (const id of baseIds) {
  const hasItem = itemSet.has(id);
  const hasBlock = blockSet.has(id);
  const tokens = id.split('_');
  const tset = new Set(tokens);
  const comp = hasItem ? (comps[id] || EMPTY_COMP) : EMPTY_COMP;
  const tagsI = revTagsI.get(id) || new Set();
  const tagsB = revTagsB.get(id) || new Set();
  const recipes = new Set(RECIPE_KEYS.filter((k) => k !== 'all' && recipeSets[k].has(id)));
  if (recipeSets.all.has(id)) recipes.add('all');
  const block = prismBlockMap.get(id) || null;
  const rawBlock = hasBlock ? rawBlocks[id] : null;
  const propMap = rawBlock ? rawBlock[0] || {} : null;
  const propOrder = propMap ? Object.keys(propMap).sort() : [];
  const propValues = {};
  for (const p of propOrder) propValues[p] = [...propMap[p]];
  const defaultStateRaw = rawBlock ? rawBlock[1] || {} : null;
  const defaultProps = hasBlock ? {} : null;
  if (hasBlock) for (const p of propOrder) defaultProps[p] = String(defaultStateRaw[p]);
  const stateVals = hasBlock ? enumerateStateValues(propMap, propOrder) : [];
  const stateSet = new Set(propOrder);
  const zh_ = zhName(id, hasBlock);
  const en_ = enName(id, hasBlock);
  const baseZh = zh_;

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

  const base = { id, zh: baseZh, en: en_, tokens, tset, hasItem, hasBlock, comp, tagsI, tagsB, recipes, block, propOrder, propMap, propValues, defaultProps, facts, stateCount: stateVals.length, stateSet };
  bases.push(base);

  publicBases[id] = {
    id,
    zh: baseZh,
    en: en_,
    kind: hasItem && hasBlock ? 'both' : hasItem ? 'item' : 'block',
    hasItem,
    hasBlock,
    propOrder,
    propValues,
    defaultProps,
    stateCount: stateVals.length,
    facts,
  };

  const shared = { baseId: id, id, tokens, tset, zh: baseZh, en: en_, tagsI, tagsB, states: stateSet, recipes, block };
  let defaultKey = null;

  if (hasItem) {
    // 物品形态：在每种基础 ID 下排第一，随后是它的方块状态
    candidates.push({
      ...shared,
      idx: idx++,
      form: 'item',
      uid: 'item:' + id,
      isItem: true,
      isBlock: hasBlock,
      comp,
      props: null,
    });
  }

  if (hasBlock) {
    for (const values of stateVals) {
      const props = {};
      for (let i = 0; i < propOrder.length; i++) props[propOrder[i]] = values[i];
      const key = stateKey(id, props, propOrder);
      const isDefault = propOrder.every((p) => props[p] === defaultProps[p]);
      if (isDefault) defaultKey = key;
      candidates.push({
        ...shared,
        idx: idx++,
        form: 'state',
        uid: key,
        isItem: false,
        isBlock: true,
        comp: EMPTY_COMP,
        props,
        values,
        isDefault,
      });
      stateCountTotal++;
    }
    publicBases[id].defaultKey = defaultKey;
  }
}

const N = candidates.length;
if (N !== 39526) throw new Error(`候选总数异常：${N}（预期 39526）`);
if (stateCountTotal !== 37840) throw new Error(`方块状态总数异常：${stateCountTotal}（预期 37840）`);
if (candidates.some((c, i) => c.idx !== i)) throw new Error('候选 idx 不连续');

const baseStats = {
  baseIds: bases.length,
  both: bases.filter((b) => b.hasItem && b.hasBlock).length,
  itemOnly: bases.filter((b) => b.hasItem && !b.hasBlock).length,
  blockOnly: bases.filter((b) => !b.hasItem && b.hasBlock).length,
  blockItems: bases.filter((b) => b.hasItem && b.hasBlock).length,
  blocksWithProps: bases.filter((b) => b.hasBlock && b.propOrder.length > 0).length,
  stateCandidates: candidates.filter((c) => c.form === 'state').length,
  itemCandidates: candidates.filter((c) => c.form === 'item').length,
  blocksWithoutStateProps: bases.filter((b) => b.hasBlock && b.propOrder.length === 0).length,
};
const topStateBlocks = bases
  .filter((b) => b.hasBlock)
  .map((b) => ({ id: b.id, states: b.stateCount }))
  .sort((a, b) => b.states - a.states)
  .slice(0, 12);

const missingPrismBlocks = bases.filter((b) => b.hasBlock && !b.block).map((b) => b.id);
const newItems = bases.filter((b) => b.hasItem && !prismItemMap.has(b.id)).length;
const propNames = new Set();
const propValuePairs = new Set();
for (const b of bases) {
  if (!b.hasBlock) continue;
  for (const p of b.propOrder) {
    propNames.add(p);
    for (const v of b.propValues[p]) propValuePairs.add(p + '=' + v);
  }
}

// ---------------------------------------------------------------------------
// 问题库 → 位图
// ---------------------------------------------------------------------------
const rawQuestions = buildQuestions(candidates);
const words = (N + 31) >>> 5;

const qById = new Map();
const tagsMissing = [];
for (const q of rawQuestions) {
  if (qById.has(q.id)) throw new Error('问题 ID 重复：' + q.id);
  qById.set(q.id, q);
  if (q.id.startsWith('itag:')) {
    const t = q.id.slice(5);
    if (!tagsI.raw[t]) tagsMissing.push(q.id);
  }
  if (q.id.startsWith('btag:')) {
    const t = q.id.slice(5);
    if (!tagsB.raw[t]) tagsMissing.push(q.id);
  }
}
if (tagsMissing.length) throw new Error('问题引用了不存在的标签：' + tagsMissing.join(', '));

const questions = [];
const seenBits = new Map();
const deduped = [];
const emptyQuestions = [];
for (const q of rawQuestions) {
  const bits = new Uint32Array(words);
  let yes = 0;
  for (const c of candidates) {
    if (q.fn(c)) {
      yes++;
      bits[c.idx >>> 5] |= 1 << (c.idx & 31);
    }
  }
  if (yes === 0 || yes === N) {
    emptyQuestions.push({ id: q.id, yes });
    continue;
  }
  const b64 = Buffer.from(bits.buffer, 0, bits.byteLength).toString('base64');
  if (seenBits.has(b64)) {
    deduped.push({ id: q.id, sameAs: seenBits.get(b64) });
    continue;
  }
  seenBits.set(b64, q.id);
  questions.push({ id: q.id, group: q.group, text: q.text, yes, partial: !!q.known, bits, bitsB64: b64 });
}

// ---------------------------------------------------------------------------
// 写出文件
// ---------------------------------------------------------------------------
// 1) 建树/校验用精简候选表
writeJson(path.join(BUILD, 'candidates.json'), candidates.map((c) => ({
  idx: c.idx,
  id: c.id,
  form: c.form,
  props: c.props,
  hasBlock: !!c.block,
})));

// 2) 问题位图
writeJson(path.join(BUILD, 'questions.json'), {
  n: N,
  words,
  groups: GROUP_LABELS,
  questions: questions.map((q) => ({ id: q.id, group: q.group, text: q.text, yes: q.yes, partial: q.partial, bits: q.bitsB64 })),
});

// 3) 公开：基础 ID 资料/属性定义
writeJson(path.join(PUBLIC, 'bases.json'), {
  version: 1,
  mcVersion: sources.minecraftVersion,
  bases: publicBases,
});
writeJson(path.join(PUBLIC, 'state-labels.json'), {
  version: 1,
  props: PROP_ZH,
  values: VALUE_ZH,
});

// 4) 公开：紧凑候选表（数组下标即候选 idx）
writeJson(path.join(PUBLIC, 'candidates.json'), candidates.map((c) => (
  c.form === 'item'
    ? { form: 'item', base: c.id }
    : { form: 'state', base: c.id, values: c.values }
)));

// 5) 统计摘要
const balance = questions
  .map((q) => ({ id: q.id, yes: q.yes, no: N - q.yes, group: q.group, text: q.text }))
  .sort((a, b) => Math.abs(a.yes - a.no) - Math.abs(b.yes - b.no));

const summary = {
  version: sources.minecraftVersion,
  generatedAt: new Date().toISOString(),
  candidates: {
    total: N,
    itemForms: baseStats.itemCandidates,
    blockStates: baseStats.stateCandidates,
    baseIds: baseStats.baseIds,
    baseBoth: baseStats.both,
    baseItemOnly: baseStats.itemOnly,
    baseBlockOnly: baseStats.blockOnly,
    items: registries.item.length,
    blocks: registries.block.length,
    blocksWithProps: baseStats.blocksWithProps,
    blocksWithoutStateProps: baseStats.blocksWithoutStateProps,
    distinctStateProps: propNames.size,
    distinctPropValues: propValuePairs.size,
    topStateBlocks,
    newItemsNotInPrismarine: newItems,
    blocksWithoutPrismarineProps: missingPrismBlocks.length,
    missingPrismarineBlocks: missingPrismBlocks,
    missingZh,
  },
  recipes: Object.fromEntries(RECIPE_KEYS.map((k) => [k, recipeSets[k].size])),
  recipeFiles: recipeTypeCount,
  questions: {
    defined: rawQuestions.length,
    kept: questions.length,
    deduped,
    emptyQuestions,
  },
  mostBalanced: balance.slice(0, 15),
};
writeJson(path.join(BUILD, 'summary.json'), summary);

// ---------------------------------------------------------------------------
// 控制台报告
// ---------------------------------------------------------------------------
console.log(`基础 ID ${bases.length} 个（两者皆是 ${baseStats.both}，仅物品 ${baseStats.itemOnly}，仅方块 ${baseStats.blockOnly}）`);
console.log(`候选 ${N} 个 = 物品形态 ${baseStats.itemCandidates} + 方块状态 ${baseStats.stateCandidates}（有属性方块 ${baseStats.blocksWithProps} 个，无属性方块 ${baseStats.blocksWithoutStateProps} 个）`);
console.log(`不同状态属性 ${propNames.size} 种，属性取值对 ${propValuePairs.size} 个；状态最多的方块：${topStateBlocks.slice(0, 5).map((b) => `${b.id}(${b.states})`).join(', ')}`);
console.log(`位图 words=${words}，候选总数校验通过（39526 / 37840）`);
console.log(`配方结果数：`, Object.fromEntries(RECIPE_KEYS.map((k) => [k, recipeSets[k].size])));
console.log(`问题：定义 ${rawQuestions.length}，保留 ${questions.length}，位图等价去重 ${deduped.length}，空/全集 ${emptyQuestions.length}`);
if (deduped.length) console.log('  去重：', deduped.map((d) => `${d.id}=${d.sameAs}`).join(', '));
if (emptyQuestions.length) console.log('  空问题：', emptyQuestions.map((d) => `${d.id}(${d.yes})`).join(', '));
console.log('最平衡的静态问题：');
for (const b of balance.slice(0, 10)) console.log(`  ${b.yes} / ${b.no}  ${b.id}  ${b.text}`);
console.log(`Prismarine 26.1 缺少方块属性：${missingPrismBlocks.length} 个；zh_cn 缺译名：${missingZh.length} 个 ${missingZh.slice(0, 10).join(', ')}`);
console.log('已写出 data/build/{candidates,questions,summary}.json 与 public/data/{bases,candidates,state-labels}.json');
