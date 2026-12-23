// 二分方块前端：候选墙、猜谜流程、结果卡、整棵树统计。
// 数据（39,526 个候选）在启动时载入并校验；所有界面数字都从树元数据动态计算。
import { hydrateCandidates } from './hydrate.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const fmt = (n) => Number(n).toLocaleString('en-US');
const pct = (part, whole) => (whole ? (part / whole) * 100 : 0);
const nodeSize = (node) => (node.l !== undefined ? 1 : node.sy + node.sn);

// ---------------------------------------------------------------------------
// 候选墙配色：按基础方块 / 物品 ID 归类
// ---------------------------------------------------------------------------
const COLOR_ORDER = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'];
const DYE = {
  white: '#E6EAE8', orange: '#E07B39', magenta: '#C05AA6', light_blue: '#6FB7D9', yellow: '#E8C84A',
  lime: '#8CC84B', pink: '#E08AA6', gray: '#6E7773', light_gray: '#A8B2AD', cyan: '#2E8C99',
  purple: '#7C4EA8', blue: '#3B5FB8', brown: '#7A5433', green: '#4C7A34', red: '#B83A34', black: '#2B2F2E',
};
const COLOR_PREFIXES = [...COLOR_ORDER].sort((a, b) => b.length - a.length);
const WOODS = [
  ['pale_oak', '#D8CDB4'], ['dark_oak', '#4B3521'], ['mangrove', '#7C3B37'], ['crimson', '#8C3A5A'],
  ['warped', '#2A8C86'], ['bamboo', '#8FA244'], ['cherry', '#D9A5B0'], ['spruce', '#6B5235'],
  ['birch', '#C9BD8F'], ['jungle', '#A2774C'], ['acacia', '#B4653A'], ['oak', '#A07B4C'],
];
const MATERIALS = [
  [['netherite'], '#4A4048'], [['diamond'], '#5CB8B2'], [['emerald'], '#3F9B5A'], [['lapis'], '#3056A0'],
  [['redstone'], '#B23A32'], [['amethyst'], '#7651BA'], [['quartz'], '#DAD3C3'], [['purpur'], '#8D629B'],
  [['prismarine'], '#4C9E8F'], [['obsidian'], '#2D2340'], [['crying'], '#5B4AA0'], [['blackstone'], '#3A353B'],
  [['deepslate'], '#4E5358'], [['tuff'], '#6E6A62'], [['calcite'], '#D5D0C0'], [['granite'], '#A9765F'],
  [['diorite'], '#C9C9C4'], [['andesite'], '#8A8F8A'], [['cobbled'], '#7B827F'], [['cobblestone'], '#7B827F'],
  [['brick'], '#A3533D'], [['sandstone'], '#C9B27A'], [['sand'], '#D6C68A'], [['gravel'], '#8B8784'],
  [['terracotta'], '#B06A48'], [['mud'], '#5A4238'], [['resin'], '#C26A2E'], [['sulfur'], '#C9B03A'],
  [['cinnabar'], '#A83A3A'], [['basalt'], '#4C4A4E'], [['nether'], '#5A2A2E'], [['end_stone'], '#C9C58A'],
  [['stone'], '#8C9693'], [['iron'], '#B8BCB9'], [['golden'], '#D9A928'], [['gold'], '#D9A928'],
  [['copper'], '#C26F40'], [['leather'], '#9A6B43'], [['chainmail'], '#9AA3A8'], [['turtle'], '#4E8F5E'],
  [['sculk'], '#163B3E'],
];
const PLANT_TOKENS = ['sapling', 'leaves', 'flower', 'tulip', 'orchid', 'allium', 'bluet', 'daisy', 'cornflower', 'lily', 'rose', 'peony', 'sunflower', 'lilac', 'azalea', 'moss', 'fern', 'grass', 'vine', 'kelp', 'seagrass', 'cactus', 'bamboo', 'mushroom', 'fungus', 'roots', 'sprouts', 'coral', 'lily_pad', 'dripleaf', 'pitcher', 'torchflower', 'crop', 'wheat', 'carrot', 'potato', 'beetroot', 'berries', 'chorus', 'spore', 'petals', 'bush', 'cactus', 'reed', 'sugar', 'cocoa', 'wart'];
const FOOD_TOKENS = ['apple', 'bread', 'beef', 'porkchop', 'chicken', 'mutton', 'rabbit', 'cod', 'salmon', 'cookie', 'cake', 'pie', 'stew', 'soup', 'honey_bottle', 'milk_bucket', 'egg', 'melon', 'pumpkin', 'berries', 'chorus_fruit', 'dried_kelp', 'rotten_flesh', 'spider_eye', 'glow_berries'];
const FUNC_TOKENS = ['observer', 'repeater', 'comparator', 'piston', 'dispenser', 'dropper', 'hopper', 'rail', 'torch', 'lever', 'button', 'pressure_plate', 'tripwire', 'tripwire_hook', 'daylight_detector', 'target', 'lectern', 'beacon', 'conduit', 'command_block', 'structure_block', 'jigsaw', 'barrier', 'light', 'chest', 'barrel', 'shulker_box', 'shulker', 'furnace', 'smoker', 'crafting_table', 'anvil', 'grindstone', 'smithing_table', 'loom', 'cartography_table', 'fletching_table', 'stonecutter', 'composter', 'cauldron', 'enchanting_table', 'brewing_stand', 'respawn_anchor', 'bed', 'door', 'trapdoor', 'fence', 'gate', 'sign', 'banner', 'ladder', 'chain', 'lantern', 'campfire', 'bell', 'candle', 'skull', 'head', 'spawner', 'trapped', 'note_block', 'jukebox', 'decorated_pot', 'vault', 'crafter', 'sculk_catalyst', 'sculk_sensor', 'sculk_shrieker', 'calibrated_sculk_sensor', 'bell'];
const EQUIP_TOKENS = ['helmet', 'chestplate', 'leggings', 'boots', 'sword', 'pickaxe', 'shovel', 'hoe', 'bow', 'crossbow', 'arrow', 'shield', 'elytra', 'shears', 'flint_and_steel', 'fishing_rod', 'trident', 'mace', 'horse_armor', 'wolf_armor', 'harness', 'armor', 'spear'];
const MAGIC_TOKENS = ['enchanted', 'ender', 'dragon', 'blaze', 'ghast', 'wither', 'experience', 'bottle', 'nether_star', 'end_crystal', 'chorus_flower', 'totem', 'echo_shard', 'disc_fragment'];

function wallStyle(base) {
  const id = base.id;
  const ts = new Set(id.split('_'));
  const has = (...a) => a.some((t) => ts.has(t));
  const ret = (rank, key, color) => ({ rank, key, color });
  if (id.endsWith('spawn_egg') || id === 'spawn_egg') return ret(6, 'spawn_egg', '#5B8C5A');
  for (const c of COLOR_PREFIXES) {
    if (id.startsWith(c + '_')) return ret(0, c + '_' + id, DYE[c]);
  }
  if (id.startsWith('potted_')) return ret(5, 'potted_' + id, '#2E9460');
  if (base.food) return ret(4, 'food_' + id, '#E58B3A');
  if (ts.has('copper')) {
    if (id.includes('oxidized')) return ret(3, 'copper_3', '#3F8F7E');
    if (id.includes('weathered')) return ret(3, 'copper_2', '#62A48C');
    if (id.includes('exposed')) return ret(3, 'copper_1', '#C08B63');
    return ret(3, 'copper_0', '#C26F40');
  }
  if (has('ice', 'snow') || id.includes('snow')) return ret(3, 'ice', '#9CC7DD');
  if (has(...PLANT_TOKENS)) return ret(5, 'plant_' + id, '#2E9460');
  if (has(...FOOD_TOKENS)) return ret(4, 'food_' + id, '#E58B3A');
  for (const [tok, color] of WOODS) {
    if (ts.has(tok)) return ret(1, `wood_${tok}_${id}`, color);
  }
  for (const [toks, color] of MATERIALS) {
    if (toks.every((t) => ts.has(t))) return ret(2, `mat_${toks.join('_')}_${id}`, color);
  }
  if (has(...EQUIP_TOKENS)) return ret(8, 'equip_' + id, '#3B5FB8');
  if (has(...FUNC_TOKENS)) return ret(7, 'func_' + id, '#1D979E');
  if (has(...MAGIC_TOKENS)) return ret(9, 'magic_' + id, '#7651BA');
  if (base.kind === 'both') return ret(10, 'both_' + id, '#1F805B');
  if (base.kind === 'block') return ret(10, 'block_' + id, '#7C8A8F');
  return ret(10, 'item_' + id, '#3D8FA3');
}

// ---------------------------------------------------------------------------
// 全局状态
// ---------------------------------------------------------------------------
const state = {
  tree: null, meta: null, bases: null, basesData: null, labels: null, candidates: null,
  counts: null, wall: null, wallBase: null,
  route: 'home', node: null, path: [], remaining: null, leaf: undefined, lock: false,
  homeProgress: 1, homeHover: null, homeAnimated: false, playHover: null,
  treeDrawn: false, crownDraft: null, treeStatsRendered: false,
};
let toastTimer = null;
let resizeTimer = null;

// ---------------------------------------------------------------------------
// 候选墙
// ---------------------------------------------------------------------------
const WSTEP = 8;
const WTILE = 7;
const WALL_BG = '#0F211A';
const WALL_GHOST = '#142820';

function buildWall(cands) {
  const items = cands.map((c) => {
    const st = wallStyle({ id: c.baseId, food: c.facts.food, kind: c.kind });
    return {
      idx: c.idx, rank: st.rank, key: st.key, color: st.color, baseId: c.baseId, form: c.form,
      displayName: c.displayName, uid: c.uid, zh: c.zh,
    };
  });
  items.sort((a, b) => a.rank - b.rank || a.key.localeCompare(b.key) || a.baseId.localeCompare(b.baseId) || a.idx - b.idx);
  const cols = Math.ceil(Math.sqrt(items.length));
  const rows = Math.ceil(items.length / cols);
  const posOf = new Int32Array(cands.length);
  const grid = new Array(cols * rows).fill(null);
  items.forEach((it, i) => {
    it.col = i % cols;
    it.row = Math.floor(i / cols);
    posOf[it.idx] = i;
    grid[it.row * cols + it.col] = it;
  });
  return { items, posOf, grid, cols, rows, span: cols * WSTEP, spanH: rows * WSTEP };
}

function paintWallBase() {
  const wall = state.wall;
  const c = document.createElement('canvas');
  c.width = wall.span; c.height = wall.spanH;
  const ctx = c.getContext('2d');
  ctx.fillStyle = WALL_BG;
  ctx.fillRect(0, 0, c.width, c.height);
  for (const it of wall.items) {
    ctx.fillStyle = it.color;
    ctx.fillRect(it.col * WSTEP, it.row * WSTEP, WTILE, WTILE);
  }
  return c;
}

function renderWall(canvas, opt = {}) {
  const wall = state.wall;
  if (!wall || !canvas) return;
  if (canvas.width !== wall.span || canvas.height !== wall.spanH) {
    canvas.width = wall.span; canvas.height = wall.spanH;
  }
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = WALL_BG;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const progress = opt.progress ?? 1;
  if (progress < 1) {
    const cutRows = Math.max(1, Math.floor(wall.rows * progress));
    ctx.drawImage(state.wallBase, 0, 0, wall.span, cutRows * WSTEP, 0, 0, wall.span, cutRows * WSTEP);
    return;
  }
  if (!opt.active) {
    ctx.drawImage(state.wallBase, 0, 0);
  } else {
    const rem = opt.remaining;
    const leaf = opt.leafIdx;
    for (const it of wall.items) {
      let color;
      if (rem && rem.has(it.idx)) color = it.color;
      else if (leaf !== undefined && it.idx === leaf) color = it.color;
      else color = WALL_GHOST;
      ctx.fillStyle = color;
      ctx.fillRect(it.col * WSTEP, it.row * WSTEP, WTILE, WTILE);
    }
    if (leaf !== undefined) {
      const it = wall.items[wall.posOf[leaf]];
      if (it) {
        ctx.strokeStyle = '#F2BE4B'; ctx.lineWidth = 2;
        ctx.strokeRect(it.col * WSTEP - 0.5, it.row * WSTEP - 0.5, WSTEP + 1, WSTEP + 1);
        ctx.strokeStyle = '#FFF3C4'; ctx.lineWidth = 1;
        ctx.strokeRect(it.col * WSTEP + 1.5, it.row * WSTEP + 1.5, WTILE - 3, WTILE - 3);
      }
    }
  }
  const hov = opt.hoverIdx;
  if (hov !== undefined && hov !== null) {
    const it = wall.items[wall.posOf[hov]];
    if (it) {
      ctx.strokeStyle = '#FFF3C4'; ctx.lineWidth = 2;
      ctx.strokeRect(it.col * WSTEP + 0.5, it.row * WSTEP + 0.5, WTILE - 1, WTILE - 1);
      ctx.strokeStyle = '#13251E'; ctx.lineWidth = 1;
      ctx.strokeRect(it.col * WSTEP - 0.5, it.row * WSTEP - 0.5, WSTEP, WSTEP);
    }
  }
}

function wallHit(canvas, ev) {
  const wall = state.wall;
  if (!wall) return -1;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return -1;
  const fx = (ev.clientX - rect.left) / rect.width;
  const fy = (ev.clientY - rect.top) / rect.height;
  if (fx < 0 || fy < 0 || fx >= 1 || fy >= 1) return -1;
  const col = Math.floor(fx * wall.cols);
  const row = Math.floor(fy * wall.rows);
  const it = wall.grid[row * wall.cols + col];
  return it ? it.idx : -1;
}

function readoutFor(idx) {
  if (idx === null || idx === undefined) return null;
  const c = state.candidates[idx];
  if (!c) return null;
  return c.form === 'item'
    ? `${c.zh} · 物品形态 · ${c.baseId}`
    : `${c.displayName} · ${c.uid}`;
}

function updateHomeReadout() {
  const el = $('#home-wall-readout');
  el.textContent = readoutFor(state.homeHover) || '把鼠标放到格子上，看看它是什么';
}

function animateHomeWall() {
  const canvas = $('#home-wall');
  if (!canvas || !state.wall) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || state.homeAnimated) {
    state.homeProgress = 1; state.homeAnimated = true;
    renderWall(canvas, { progress: 1, hoverIdx: state.homeHover });
    return;
  }
  const t0 = performance.now();
  const duration = 850;
  const step = (now) => {
    if (state.route !== 'home') return;
    const t = Math.min(1, (now - t0) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    state.homeProgress = t >= 1 ? 1 : 0.001 + eased * 0.999;
    if (t >= 1) state.homeAnimated = true;
    renderWall(canvas, { progress: state.homeProgress, hoverIdx: state.homeAnimated ? state.homeHover : null });
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---------------------------------------------------------------------------
// 通用小工具
// ---------------------------------------------------------------------------
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

const groupLabel = (g) => (state.meta.groupLabels && state.meta.groupLabels[g]) || g;

const GROUP_COLORS = {
  prop: '#5B93D6', tag: '#1F805B', data: '#3D8FA3', list: '#D08A34', family: '#B07C4F',
  state: '#C56A52', variant: '#5B7BB5', color: '#C95E7C', recipe: '#D9A72B', letter: '#7B8580',
  block: '#7651BA', other: '#8C9A93',
};

// ---------------------------------------------------------------------------
// 问题与流程
// ---------------------------------------------------------------------------
function questionInfo(node) {
  if (node.q === '@list') {
    return { group: 'list', text: `它是以下之一吗：${node.li.map((i) => state.candidates[i].compactName).join('、')}？`, isList: true };
  }
  if (node.q === '@letter') return { group: 'letter', text: node.t || '它英文 ID 的首字母靠前吗？' };
  if (node.q === '@property') return { group: node.g || 'prop', text: node.t || '它的方块状态属性符合吗？' };
  const q = state.tree.questions[node.q];
  return { group: q ? q.g : (node.g || 'other'), text: q ? q.t : (node.t || node.q) };
}

function shortStep(node) {
  const info = questionInfo(node);
  if (node.q === '@list') return `候选名单（${node.sy} : ${node.sn}）`;
  if (node.q === '@letter') {
    const cut = String(node.cut || '').toUpperCase();
    const lo = String(node.lo || 'a').toUpperCase();
    return lo === cut ? `首字母是 ${cut}` : `首字母 ${lo}–${cut}`;
  }
  return info.text.replace(/[？?]\s*$/, '');
}

function collectLeaves(node, out) {
  if (node.l !== undefined) { out.add(node.l); return; }
  collectLeaves(node.y, out);
  collectLeaves(node.n, out);
}

function ensureRemaining() {
  if (state.remaining) return state.remaining;
  const set = new Set();
  collectLeaves(state.node, set);
  state.remaining = set;
  return set;
}

function renderProgress(depth, done) {
  const el = $('#progress');
  const maxD = state.meta.actualMaxDepth;
  if (el.children.length !== maxD) {
    el.innerHTML = Array.from({ length: maxD }, (_, i) => `<span class="seg" title="第 ${i + 1} 问"></span>`).join('');
  }
  [...el.children].forEach((seg, i) => {
    seg.classList.toggle('done', done ? true : i < depth);
    seg.classList.toggle('now', !done && i === depth);
  });
}

function renderHistory() {
  const el = $('#history-list');
  if (!state.path.length) {
    el.innerHTML = '<span class="history-empty">还没有作答，第一问在等你。</span>';
    return;
  }
  el.innerHTML = state.path.map((p) => `<span class="history-chip" title="${esc(questionInfo(p.node).text)}"><span class="hq">${esc(p.text)}</span><span class="ha ${p.dir === 'yes' ? 'y' : 'n'}">${p.dir === 'yes' ? '是' : '否'}</span></span>`).join('');
}

function playReadoutDefault(atLeaf) {
  return atLeaf ? '金色描边就是答案' : '亮色为剩余候选';
}

function updatePlayReadout(atLeaf = state.leaf !== undefined) {
  const el = $('#play-wall-readout');
  const hoverText = readoutFor(state.playHover);
  const text = hoverText || playReadoutDefault(atLeaf);
  el.textContent = text;
  el.title = hoverText || '';
}

function renderPlayWall() {
  const atLeaf = state.leaf !== undefined;
  renderWall($('#play-wall'), {
    active: true,
    remaining: atLeaf ? null : (state.remaining || new Set()),
    leafIdx: atLeaf ? state.leaf : undefined,
    hoverIdx: state.playHover,
  });
}

function renderSidebar(atLeaf) {
  const remaining = state.remaining || new Set();
  const total = state.meta.N;
  const count = atLeaf ? 1 : remaining.size;
  const ratio = count / total;
  $('#side-count').classList.toggle('is-done', !!atLeaf);
  $('#side-count-num').textContent = fmt(count);
  $('#side-bar-fill').style.width = `${Math.max(atLeaf ? 100 : ratio * 100, 0.7).toFixed(2)}%`;
  let note;
  if (atLeaf) note = '锁定答案。这一问不用再答，答案卡就在上方。';
  else if (count === total) note = '从全库出发，每一问都会砍掉一部分。';
  else if (ratio < 0.001) note = `只剩 ${fmt(count)} 个候选，占全库约 ${(ratio * 100).toFixed(3)}%。`;
  else note = `剩下 ${fmt(count)} 个候选，占全库 ${(ratio * 100).toFixed(ratio < 0.1 ? 2 : 1)}%。`;
  $('#side-note').textContent = note;

  updatePlayReadout(atLeaf);
  renderPlayWall();
  $('#btn-undo').disabled = state.path.length === 0;
}

const RARITY_ZH = { common: '普通', uncommon: '少见', rare: '稀有', epic: '史诗' };
const SLOT_ZH = { head: '头部', chest: '胸部', legs: '腿部', feet: '脚部', body: '身体', mainhand: '主手', offhand: '副手', hand: '手', saddle: '鞍' };
const RECIPE_TYPES = [
  ['craftingTable', '工作台合成'], ['crafting', '合成'], ['stonecutting', '切石机'], ['cooking', '烧炼'],
  ['smelting', '熔炼'], ['smoking', '烟熏'], ['blasting', '高炉'], ['smithing', '锻造台'],
  ['brewing', '酿造台'], ['all', '有配方'],
];

function recipeSummary(facts) {
  const list = facts.recipes || [];
  const hasConcrete = RECIPE_TYPES.some(([k, n]) => k !== 'all' && list.includes(k));
  const names = RECIPE_TYPES.filter(([k]) => list.includes(k) && !(k === 'all' && hasConcrete)).map(([, n]) => n);
  return [...new Set(names)].join('、');
}

function factRows(c) {
  const f = c.facts;
  const rows = [];
  if (c.form === 'state') {
    rows.push(['形态', `方块状态（${c.base.zh}）`]);
    rows.push(['状态属性', c.propOrder.length ? c.propsText : '无属性（只有一种状态）']);
    if (c.propOrder.length) rows.push(['是否默认', c.isDefault ? '是 · 默认状态' : '否']);
  } else {
    rows.push(['形态', c.hasBlock ? '物品形态（可放置为方块）' : '物品形态']);
    if (f.stack !== null && f.stack !== undefined) rows.push(['堆叠上限', `${f.stack} 个`]);
    rows.push(['稀有度', RARITY_ZH[f.rarity] || f.rarity || '普通']);
    if (f.maxDamage !== null && f.maxDamage !== undefined) rows.push(['最大耐久', `${fmt(f.maxDamage)}`]);
    if (f.food) rows.push(['食物', `回复 ${f.food.nutrition} 点饥饿值 · 饱和度 ${f.food.saturation}${f.food.always ? ' · 随时可吃' : ''}`]);
    if (f.equipSlot) rows.push(['装备栏位', SLOT_ZH[f.equipSlot] || f.equipSlot]);
  }
  const rs = recipeSummary(f);
  if (rs) rows.push(['配方来源', rs]);
  if (c.hasBlock) {
    if (f.hardness !== null && f.hardness !== undefined) rows.push(['硬度', String(f.hardness)]);
    if (f.resistance !== null && f.resistance !== undefined) rows.push(['抗爆', String(f.resistance)]);
    if (f.light !== null && f.light !== undefined) rows.push(['发光等级', f.light ? String(f.light) : '不发光']);
    if (c.propOrder.length) rows.push(['方块状态数', `${fmt(c.stateCount)} 种${c.form === 'item' ? '（放置后）' : ''}`]);
  }
  return rows;
}

function factChips(c) {
  const f = c.facts;
  const chips = [];
  if (c.form === 'state') chips.push('方块状态');
  else chips.push(c.hasBlock ? '物品形态 · 可放置' : '物品形态');
  if (f.tool) chips.push('工具');
  if (f.fuel) chips.push('可作燃料');
  if (f.compostable) chips.push('可堆肥');
  if (f.enchantable) chips.push('可附魔');
  if (f.container) chips.push('容器');
  if (f.jukebox) chips.push('唱片机');
  return chips;
}

function sigilSvg(c) {
  const st = wallStyle({ id: c.baseId, food: c.facts.food, kind: c.kind });
  let h = 2166136261;
  for (const ch of c.uid) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1000) / 1000; };
  const cells = [];
  const color = st.color;
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 4; x++) {
      if (x === 3 && rnd() < 0.5) continue;
      if (rnd() < 0.46) continue;
      const op = 0.72 + rnd() * 0.28;
      cells.push([x, y, op]);
      if (x < 3) cells.push([6 - x, y, op]);
    }
  }
  const rects = cells.map(([x, y, op]) => `<rect x="${x * 2}" y="${y * 2}" width="2" height="2" fill="${color}" opacity="${op.toFixed(2)}"/>`).join('');
  return `<svg viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true"><rect width="14" height="14" fill="#0F211A"/>${rects}<rect x="6" y="6" width="2" height="2" fill="#F2BE4B"/></svg>`;
}

function renderReveal() {
  const c = state.candidates[state.leaf];
  const m = state.meta;
  const depth = state.path.length;
  const lb = m.lowerBoundWorst;
  const diff = depth - lb;
  const verdict = diff <= 0 ? '追平信息论下限' : `比信息论下限多 ${diff} 问`;
  const rows = factRows(c).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  const chips = factChips(c).map((x) => `<span class="fact-chip">${esc(x)}</span>`).join('');
  const path = state.path.map((p) => `<li><span class="ans-${p.dir}">${p.dir === 'yes' ? '是' : '否'}</span> ${esc(questionInfo(p.node).text)}</li>`).join('');
  const kicker = c.form === 'state'
    ? `方块状态 · ${c.kind === 'both' ? '该方块也有物品形态' : c.kind === 'block' ? '该方块没有对应物品' : '方块'}`
    : `物品形态 · ${c.hasBlock ? '可放置为方块' : '没有方块形态'}`;
  const stateLine = c.form === 'state' && c.propOrder.length
    ? `<p class="reveal-state">${esc(c.propsText)}</p>` : '';
  $('#reveal-card').innerHTML = `
    <div class="reveal-top">
      <span class="reveal-badge">找到了</span>
      <span class="reveal-count">第 <strong>${depth}</strong> 问锁定 · ${verdict}（全库平均 ${m.avgDepth.toFixed(2)} 问）</span>
    </div>
    <div class="reveal-main">
      <div class="reveal-sigil">${sigilSvg(c)}</div>
      <div class="reveal-info">
        <span class="reveal-kicker">${esc(kicker)}</span>
        <h2 class="reveal-name" id="reveal-name" tabindex="-1">${esc(c.zh)}</h2>
        ${stateLine}
        <p class="reveal-id"><span class="rid">${esc(c.uid)}</span> · <span class="ren">${esc(c.en)}</span></p>
      </div>
    </div>
    <dl class="reveal-facts">${rows}</dl>
    <div class="fact-chips">${chips}</div>
    <details class="reveal-path" open>
      <summary>这 ${depth} 问是怎么走过来的</summary>
      <ol>${path}</ol>
    </details>
    <div class="reveal-actions">
      <button type="button" class="btn btn-primary" id="btn-again">再猜一次</button>
      <button type="button" class="btn btn-ghost" id="btn-copy">复制结果</button>
      <a class="text-link" href="#/tree">去看整棵树 →</a>
    </div>`;
}

function renderGame(anim) {
  const node = state.node;
  if (!node) return;
  const qCard = $('#q-card');
  const reveal = $('#reveal-card');
  const info = questionInfo(node);
  const depth = state.path.length;

  if (node.l !== undefined) {
    state.leaf = node.l;
    state.remaining = new Set([node.l]);
    const c = state.candidates[state.leaf];
    qCard.hidden = true;
    reveal.hidden = false;
    $('#q-index').textContent = '锁定答案';
    const gb = $('#q-group');
    gb.textContent = c.form === 'state' ? '方块状态' : '物品形态';
    gb.dataset.g = c.form === 'state' ? 'state' : 'data';
    gb.hidden = false;
    $('#q-remaining').textContent = `第 ${depth} 问完成 · 1 个候选`;
    renderProgress(depth, true);
    renderReveal();
    renderHistory();
    renderSidebar(true);
    return;
  }

  state.leaf = undefined;
  const rem = ensureRemaining();
  qCard.hidden = false;
  reveal.hidden = true;
  reveal.innerHTML = '';
  $('#q-index').textContent = `第 ${depth + 1} 问`;
  const gb = $('#q-group');
  gb.textContent = groupLabel(info.group);
  gb.dataset.g = info.group;
  gb.hidden = false;
  $('#q-remaining').textContent = `还有 ${fmt(rem.size)} 个候选`;

  const body = $('#q-body');
  if (info.isList) {
    body.innerHTML = `<p class="q-lead" id="q-text">它是以下之一吗？</p><div class="name-chips">${node.li.map((i) => `<span class="name-chip">${esc(state.candidates[i].compactName)}</span>`).join('')}</div>`;
  } else {
    body.innerHTML = `<p class="q-text" id="q-text">${esc(info.text)}</p>`;
  }

  const sy = node.sy, sn = node.sn, n = sy + sn;
  const py = pct(sy, n), pn = pct(sn, n);
  $('#split-y').style.width = `${py}%`;
  $('#split-n').style.width = `${pn}%`;
  $('#split-bar').setAttribute('aria-label', `是 ${sy} 个候选，占 ${py.toFixed(1)}%；否 ${sn} 个候选，占 ${pn.toFixed(1)}%`);
  $('#split-yes').textContent = `是 · ${fmt(sy)} 个（${py.toFixed(1)}%）`;
  $('#split-no').textContent = `否 · ${fmt(sn)} 个（${pn.toFixed(1)}%）`;
  $('#yes-sub').textContent = `剩 ${fmt(sy)} 个候选`;
  $('#no-sub').textContent = `剩 ${fmt(sn)} 个候选`;

  qCard.classList.remove('swap-yes', 'swap-no');
  if (anim) {
    void qCard.offsetWidth;
    qCard.classList.add(anim === 'yes' ? 'swap-yes' : 'swap-no');
  }
  renderProgress(depth, false);
  renderHistory();
  renderSidebar(false);
}

function resetGame() {
  state.node = state.tree.root;
  state.path = [];
  state.remaining = null;
  state.leaf = undefined;
  state.lock = false;
  state.playHover = null;
}

function startGame() {
  resetGame();
  renderGame();
}

function answer(dir) {
  if (state.route !== 'play' || state.lock) return;
  const node = state.node;
  if (!node || node.l !== undefined) return;
  const next = dir === 'yes' ? node.y : node.n;
  if (!next) return;
  state.path.push({ node, dir, group: questionInfo(node).group, text: shortStep(node), remaining: nodeSize(next) });
  state.node = next;
  state.remaining = null;
  state.leaf = undefined;
  state.playHover = null;
  state.lock = true;
  renderGame(dir);
  setTimeout(() => { state.lock = false; }, 110);
  if (next.l !== undefined) {
    const h = $('#reveal-name');
    if (h) h.focus({ preventScroll: true });
  }
}

function undo() {
  if (state.route !== 'play' || !state.path.length) return;
  const step = state.path.pop();
  state.node = step.node;
  state.remaining = null;
  state.leaf = undefined;
  state.playHover = null;
  renderGame();
}

// ---------------------------------------------------------------------------
// 整棵树分析（一次 DFS）：统计 + 树冠绘制所需的边与叶子
// ---------------------------------------------------------------------------
function kindOfNode(node) {
  if (node.q === '@letter') return 'letter';
  if (node.q === '@list') return 'list';
  if (node.q === '@property') return 'property';
  return 'semantic';
}

function analyzeTree() {
  const tree = state.tree;
  const d = {
    hist: {}, use: new Map(), totalDepth: 0, internal: 0, leafCount: 0,
    kinds: { semantic: 0, property: 0, letter: 0, list: 0 },
    balance: { total: 0, exact: 0, diff1: 0, le60: 0, mid: 0, gt70: 0, worst: null },
    edges: { semantic: [], property: [], letter: [], list: [] },
    leaves: [], minD: 0, maxD: 0, avg: 0, top: [], rootInfo: null,
  };
  let leafPos = 0;
  function walk(node, depth) {
    if (node.l !== undefined) {
      d.hist[depth] = (d.hist[depth] || 0) + 1;
      d.totalDepth += depth;
      d.leafCount++;
      d.leaves.push({ x: leafPos++, depth, idx: node.l });
      return leafPos - 1;
    }
    d.internal++;
    const kind = kindOfNode(node);
    d.kinds[kind]++;
    if (kind === 'semantic') d.use.set(node.q, (d.use.get(node.q) || 0) + 1);
    const n = nodeSize(node), sy = node.sy, sn = node.sn;
    const diff = Math.abs(sy - sn), mx = Math.max(sy, sn), r = mx / n;
    const b = d.balance;
    b.total++;
    if (diff === 0) b.exact++;
    else if (diff === 1) b.diff1++;
    if (r <= 0.6 + 1e-12) b.le60++;
    else if (r <= 0.7 + 1e-12) b.mid++;
    else b.gt70++;
    if (!b.worst || r > b.worst.r + 1e-12 || (Math.abs(r - b.worst.r) <= 1e-12 && mx > b.worst.mx)) {
      b.worst = { r, mx, sy, sn, text: questionInfo(node).text };
    }
    const x1 = walk(node.y, depth + 1);
    const x2 = walk(node.n, depth + 1);
    const x = (x1 + x2) / 2;
    d.edges[kind].push(x1, depth + 1, x, depth, x2, depth + 1, x, depth);
    return x;
  }
  walk(tree.root, 0);
  const depths = Object.keys(d.hist).map(Number);
  d.minD = Math.min(...depths); d.maxD = Math.max(...depths);
  d.avg = d.totalDepth / d.leafCount;
  d.rootInfo = questionInfo(tree.root);
  d.top = [...d.use.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10);
  return d;
}

// ---------------------------------------------------------------------------
// 首页 / 树页文案与统计
// ---------------------------------------------------------------------------
function fillHomeStats() {
  const m = state.meta, d = state.crownDraft, b = d.balance, cnt = state.counts;
  const okSplits = b.exact + b.diff1;
  const balPct = (100 * okSplits / b.total).toFixed(1);

  $('#home-count').textContent = fmt(m.N);
  $('#home-avg').textContent = m.avgDepth.toFixed(2);
  $('#home-max').textContent = String(m.actualMaxDepth);
  $('#hero-note').textContent = `每一格就是一个候选：${fmt(cnt.items)} 个物品形态与 ${fmt(cnt.states)} 个方块状态都单独成格，同一种方块的各个状态排在一起；亮色小格只占整面候选墙的一点点。`;
  $('#home-wall-count').textContent = `${fmt(m.N)} 个候选 · 一格一位 · ${state.wall.cols} × ${state.wall.rows} 格`;
  $('#home-wall').setAttribute('aria-label', `候选墙：${fmt(m.N)} 个候选（${fmt(cnt.items)} 个物品形态 + ${fmt(cnt.states)} 个方块状态），一格一位`);

  $('#sb-n').textContent = fmt(m.N);
  $('#sb-n-sub').textContent = `${fmt(cnt.items)} 物品形态 + ${fmt(cnt.states)} 方块状态`;
  $('#sb-avg').textContent = m.avgDepth.toFixed(2);
  $('#sb-avg-sub').textContent = `理论下限 ${m.lowerBoundAvg.toFixed(2)} · 仅高 ${(m.avgDepth - m.lowerBoundAvg).toFixed(2)}`;
  $('#sb-max').textContent = String(m.actualMaxDepth);
  $('#sb-max-sub').textContent = `信息论下限 ${m.lowerBoundWorst} 问 · 多 ${m.actualMaxDepth - m.lowerBoundWorst} 问`;
  $('#sb-bal').textContent = `${balPct}%`;
  $('#sb-bal-sub').textContent = `${fmt(b.exact)} 刀完全对半 · ${fmt(b.diff1)} 刀差 1 个`;

  $('#step1-n').textContent = fmt(m.N);
  $('#step1-detail').textContent = `${fmt(cnt.items)} 个物品形态（能拿在手上的那个“东西”）+ ${fmt(cnt.states)} 个方块状态（${fmt(cnt.blocksWithProps)} 个有属性方块的每一种朝向、含水、强度、年龄等组合，每一种都单独算一个答案）。`;
  $('#step2-detail').textContent = `题库里有 299 道不重复的静态语义题（标签、配方、组件、颜色、系列、方块状态存在性……），这棵树实际用到 ${m.questionsCount} 道；建树时还会针对当前剩下的状态现场生成属性取值题，比如“朝向是东吗？”“红石强度在 0–7 之间吗？”。`;
  $('#step3-detail').textContent = `每个节点都在所有可用问题里挑“较大一侧最小、其次差值最小”的那个；小集合切不匀时用候选名单兜底。结果：最多 ${m.actualMaxDepth} 问，平均 ${m.avgDepth.toFixed(2)} 问，距平均信息论下限仅 ${(m.avgDepth - m.lowerBoundAvg).toFixed(2)} 问。`;
  $('#cta-title').textContent = `最多 ${m.actualMaxDepth} 个问题，见分晓。`;
  $('#cta-sub').textContent = `想一个物品形态或方块状态，从第一问开始回答“是 / 否”。全库平均 ${m.avgDepth.toFixed(2)} 问。`;
}

function fillTreeStatic() {
  const m = state.meta, d = state.crownDraft, b = d.balance, cnt = state.counts, k = d.kinds;
  $('#tree-kicker-n').textContent = fmt(m.N);
  $('#tree-lede').textContent = `${fmt(m.N)} 个候选（${fmt(cnt.items)} 个物品形态 + ${fmt(cnt.states)} 个方块状态）被 ${fmt(d.internal)} 次提问分到各自的叶子上。每个节点的问题，都是当时能让最大一侧候选数最小的那一问。`;
  $('#stamp-ver').textContent = m.mcVersion;
  $('#stamp-n').textContent = fmt(m.N);
  $('#stamp-max').textContent = String(m.actualMaxDepth);
  $('#crown-title').textContent = `${fmt(m.N)} 个叶子，一张图看完`;
  $('#crown-sub').textContent = `从上到下按问题分层，横轴是候选顺序，每个叶子按类别着色。${fmt(m.N)} 个叶子压到一张图里，${fmt(k.semantic)} 次静态语义题是淡绿色主干，${fmt(k.property)} 次属性值题是蓝色细枝，金色是字母定位，橙色是候选名单。`;
  $('#lg-sem-n').textContent = `×${fmt(k.semantic)}`;
  $('#lg-prop-n').textContent = `×${fmt(k.property)}`;
  $('#lg-let-n').textContent = `×${fmt(k.letter)}`;
  $('#lg-list-n').textContent = `×${fmt(k.list)}`;

  $('#hist-title').textContent = `${d.minD}–${d.maxD} 问：大部分候选落在哪一层`;
  $('#hist-sub').textContent = `平均 ${m.avgDepth.toFixed(2)} 问（信息论下限 ${m.lowerBoundAvg.toFixed(2)}），最多 ${m.actualMaxDepth} 问（下限 ${m.lowerBoundWorst} 问）。`;
  $('#types-title').textContent = `${fmt(d.internal)} 次分割都在切什么`;
  $('#types-sub').textContent = `静态语义题 ${fmt(k.semantic)} 次 · 动态属性值题 ${fmt(k.property)} 次 · 字母定位 ${fmt(k.letter)} 次 · 候选名单 ${fmt(k.list)} 次。`;
  $('#bal-sub').textContent = `以较大一侧占本节点候选数的比例衡量，共 ${fmt(b.total)} 个内部节点。`;
  $('#fineprint').textContent = `名单题只在子集 ≤ 20 个候选时兜底，所以最大名单只有 ${m.maxListSize} 个（YES 侧）。理论上最坏情况至少要 ceil(log₂ ${fmt(m.N)}) = ${m.lowerBoundWorst} 问，平均至少 ${m.lowerBoundAvg.toFixed(2)} 问；本树的平均与最大深度分别是 ${m.avgDepth.toFixed(2)} 和 ${m.actualMaxDepth} 问。`;

  $('#m1a').textContent = `Minecraft ${m.mcVersion} 注册表给出 ${fmt(cnt.items)} 个物品形态与 ${fmt(cnt.baseBlocks)} 个方块；把每个方块的属性取值做笛卡尔积，得到 ${fmt(cnt.states)} 个方块状态，合计 ${fmt(m.N)} 个候选。`;
  $('#m1b').textContent = '299 道静态语义题各自展开成一条 39,526 位的位图（1,236 个 32 位字）；建树时只数位，不必逐个重算属性。';
  $('#m2a').textContent = '当剩余候选里都是方块状态（或混有少量物品形态）时，取状态候选共有的属性，尝试单值、前缀、数值区间、按人数贪心分组等切法，题目文字自动生成。';
  $('#m2b').textContent = '例如“它的‘朝向（facing）’属性是东吗？”或“它是方块状态，且它的‘红石强度（power）’属性在 0–7 之间吗？”。物品形态对属性题永远回答“否”。';
  $('#m3a').textContent = '每个节点让静态题与动态属性题同台竞争，按“较大一侧 × 10⁶ + 两边差 × 10³”打分取最小者；根节点允许略偏到 56%，其余节点默认 55% 以内。';
  $('#m3b').textContent = '仍不满足时，先用英文 ID 首字母切分（最大边 ≤ 60%）兜底；集合不超过 20 个候选且切不匀时，改出严格对半的候选名单题，保证两边人数差 ≤ 1。';
}

function renderTreeStats() {
  const m = state.meta, d = state.crownDraft, b = d.balance;

  // 深度直方图
  const histEl = $('#depth-hist');
  const maxCount = Math.max(...Object.values(d.hist));
  let peakD = d.minD;
  for (const [dep, c] of Object.entries(d.hist)) if (Number(dep) !== d.maxD && c > (d.hist[peakD] || 0)) peakD = Number(dep);
  let histHtml = '';
  for (let dep = d.minD; dep <= d.maxD; dep++) {
    const count = d.hist[dep] || 0;
    const h = Math.max(2, (count / maxCount) * 100);
    const cls = dep === d.maxD ? ' is-max' : dep === d.minD ? ' is-min' : dep === peakD ? ' is-peak' : '';
    histHtml += `<div class="hist-col${cls}" title="${dep} 问：${fmt(count)} 个候选">
      <div class="hist-track"><div class="hist-bar" style="height:${h.toFixed(1)}%"><span class="hist-val">${fmt(count)}</span></div></div>
      <span class="hist-num">${fmt(count)}</span><span class="hist-d">${dep} 问</span>
    </div>`;
  }
  histEl.innerHTML = histHtml;

  // 节点类型
  const groups = Object.entries(m.groups || {}).sort((a, b2) => b2[1] - a[1]);
  const totalInternal = groups.reduce((s, [, v]) => s + v, 0) || 1;
  $('#type-bar').innerHTML = groups.map(([g, v]) => `<span style="width:${(100 * v / totalInternal).toFixed(2)}%;background:${GROUP_COLORS[g] || '#8C9A93'}" title="${esc(groupLabel(g))}：${fmt(v)} 个节点（${(100 * v / totalInternal).toFixed(1)}%）"></span>`).join('');
  $('#type-legend').innerHTML = groups.map(([g, v]) => `<li><i style="background:${GROUP_COLORS[g] || '#8C9A93'}"></i><span>${esc(groupLabel(g))}</span><span class="tl-n">${fmt(v)} <span class="tl-p">${(100 * v / totalInternal).toFixed(1)}%</span></span></li>`).join('');

  // 静态题 Top 10
  const topMax = d.top.length ? d.top[0][1] : 1;
  $('#topq-list').innerHTML = d.top.map(([qid, count], i) => {
    const q = state.tree.questions[qid] || { t: qid, g: 'other' };
    return `<li class="topq-row">
      <span class="topq-rank">${String(i + 1).padStart(2, '0')}</span>
      <div class="topq-main"><div class="topq-text">${esc(q.t)}</div><div class="topq-meta"><span class="group-badge" data-g="${esc(q.g)}">${esc(groupLabel(q.g))}</span><span class="topq-bar"><i style="width:${(100 * count / topMax).toFixed(1)}%"></i></span></div></div>
      <span class="topq-count">×${fmt(count)}</span>
    </li>`;
  }).join('');

  // 平衡度
  const rows = [
    ['完全对半', b.exact], ['只差 1 个候选', b.diff1], ['较大一侧 ≤ 60%', b.le60],
    ['60% – 70%', b.mid], ['差于 70 : 30', b.gt70],
  ];
  $('#bal-pct').textContent = `${(100 * (b.exact + b.diff1) / b.total).toFixed(1)}%`;
  $('#balance-list').innerHTML = rows.map(([label, v]) => `<div><dt>${label}</dt><dd>${fmt(v)} <small>${(100 * v / b.total).toFixed(1)}%</small></dd></div>`).join('');

  // 根节点
  const root = state.tree.root;
  $('#root-q').textContent = d.rootInfo.text;
  const ry = pct(root.sy, root.sy + root.sn);
  $('#root-sb-y').style.width = `${ry}%`;
  $('#root-sb-n').style.width = `${100 - ry}%`;
  $('#root-yes').textContent = `是 · ${fmt(root.sy)} 个（${ry.toFixed(1)}%）`;
  $('#root-no').textContent = `否 · ${fmt(root.sn)} 个（${(100 - ry).toFixed(1)}%）`;
}

// ---------------------------------------------------------------------------
// 树冠绘制
// ---------------------------------------------------------------------------
const EDGE_STYLE = {
  semantic: 'rgba(143, 212, 178, 0.11)',
  property: 'rgba(124, 172, 234, 0.13)',
  letter: 'rgba(232, 170, 43, 0.36)',
  list: 'rgba(214, 140, 80, 0.42)',
};

function drawCrown() {
  const canvas = $('#tree-crown');
  const d = state.crownDraft;
  if (!canvas || !d) return;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(300, Math.round(rect.width || 1000));
  const h = Math.max(240, Math.round(rect.height || 520));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = WALL_BG;
  ctx.fillRect(0, 0, w, h);

  const m = state.meta;
  const padL = w < 520 ? 26 : 36, padR = 12, padT = 20, padB = 22;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const maxD = m.actualMaxDepth;
  const xOf = (lx) => padL + ((lx + 0.5) / d.leafCount) * plotW;
  const yOf = (dep) => padT + (dep / maxD) * plotH;

  // 深度参考线
  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.textBaseline = 'middle';
  for (let dep = 0; dep <= maxD; dep++) {
    const y = yOf(dep);
    ctx.strokeStyle = 'rgba(143, 212, 178, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, y + 0.5); ctx.lineTo(w - padR, y + 0.5); ctx.stroke();
    if (dep % 2 === 0 || w >= 720) {
      ctx.fillStyle = 'rgba(199, 218, 208, 0.62)';
      ctx.fillText(String(dep), 6, y);
    }
  }

  // 边：按节点类型分四批，一次 path 画完
  for (const kind of ['semantic', 'property', 'letter', 'list']) {
    const arr = d.edges[kind];
    if (!arr.length) continue;
    ctx.strokeStyle = EDGE_STYLE[kind];
    ctx.lineWidth = kind === 'semantic' || kind === 'property' ? 0.55 : 0.75;
    ctx.beginPath();
    for (let i = 0; i < arr.length; i += 4) {
      ctx.moveTo(xOf(arr[i]), yOf(arr[i + 1]));
      ctx.lineTo(xOf(arr[i + 2]), yOf(arr[i + 3]));
    }
    ctx.stroke();
  }

  // 叶子：按候选墙的类别色点上去
  const wall = state.wall;
  const leafSize = w >= 720 ? 2.4 : 2;
  ctx.globalAlpha = 0.88;
  for (const lf of d.leaves) {
    const wi = wall.items[wall.posOf[lf.idx]];
    if (!wi) continue;
    ctx.fillStyle = wi.color;
    ctx.fillRect(xOf(lf.x) - leafSize / 2, yOf(lf.depth) - leafSize / 2, leafSize, leafSize);
  }
  ctx.globalAlpha = 1;

  // 根节点标记
  const ry = yOf(0);
  ctx.fillStyle = '#F2BE4B';
  ctx.fillRect(padL - 3, ry - 3, 6, 6);
  ctx.fillStyle = 'rgba(250, 252, 249, 0.78)';
  ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillText('根', padL + 8, ry);
  canvas._crownReady = true;
}

function initTreeView() {
  if (!state.crownDraft) state.crownDraft = analyzeTree();
  if (!state.treeStatsRendered) {
    renderTreeStats();
    state.treeStatsRendered = true;
  }
  requestAnimationFrame(() => drawCrown());
}

// ---------------------------------------------------------------------------
// 路由
// ---------------------------------------------------------------------------
const ROUTE_TITLES = {
  home: '二分方块 — 想一个物品或方块状态，让问题减半',
  play: '开始二分 — 二分方块',
  tree: '树与数据 — 二分方块',
};

function parseRoute() {
  const raw = (location.hash || '#/').replace(/^#\/?/, '').split('?')[0].toLowerCase();
  return raw === 'play' || raw === 'tree' ? raw : 'home';
}

function applyRoute() {
  const route = parseRoute();
  state.route = route;
  for (const r of ['home', 'play', 'tree']) {
    const v = $('#view-' + r);
    if (v) v.hidden = r !== route;
  }
  $$('.site-nav a').forEach((a) => {
    if (a.dataset.nav === route) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.title = ROUTE_TITLES[route];
  if (route === 'play') {
    if (!state.node) resetGame();
    renderGame();
  } else if (route === 'tree') {
    initTreeView();
  } else {
    state.homeHover = null;
    updateHomeReadout();
    if (!state.homeAnimated) animateHomeWall();
    else renderWall($('#home-wall'), { progress: 1, hoverIdx: state.homeHover });
  }
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------------------
// 事件绑定与启动
// ---------------------------------------------------------------------------
function bindWallHover(canvas, which) {
  canvas.addEventListener('pointermove', (ev) => {
    const idx = wallHit(canvas, ev);
    if (which === 'home') {
      if (!state.homeAnimated && state.homeProgress < 1) return;
      const next = idx >= 0 ? idx : null;
      if (next === state.homeHover) return;
      state.homeHover = next;
      updateHomeReadout();
      renderWall(canvas, { progress: 1, hoverIdx: state.homeHover });
    } else {
      const next = idx >= 0 ? idx : null;
      if (next === state.playHover) return;
      state.playHover = next;
      // 只更新读数与候选墙本身；不要重排整个侧栏（否则长状态名会触发指针进出闪烁）。
      updatePlayReadout();
      renderPlayWall();
    }
  });
  canvas.addEventListener('pointerleave', () => {
    if (which === 'home') {
      if (state.homeHover === null) return;
      state.homeHover = null;
      updateHomeReadout();
      renderWall(canvas, { progress: 1, hoverIdx: null });
    } else {
      if (state.playHover === null) return;
      state.playHover = null;
      updatePlayReadout();
      renderPlayWall();
    }
  });
}

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
  }
  return Promise.resolve(false);
}

function bindEvents() {
  $('#btn-yes').addEventListener('click', () => answer('yes'));
  $('#btn-no').addEventListener('click', () => answer('no'));
  $('#btn-undo').addEventListener('click', undo);
  $('#btn-restart').addEventListener('click', startGame);

  $('#reveal-card').addEventListener('click', (ev) => {
    const t = ev.target.closest('button');
    if (!t) return;
    if (t.id === 'btn-again') {
      startGame();
      window.scrollTo(0, 0);
    } else if (t.id === 'btn-copy') {
      const c = state.candidates[state.leaf];
      if (!c) return;
      const m = state.meta;
      const text = `我选了「${c.displayName}」（${c.uid}），二分方块用 ${state.path.length} 问猜中了。全库 ${fmt(m.N)} 个候选，平均 ${m.avgDepth.toFixed(2)} 问、最多 ${m.actualMaxDepth} 问。`;
      copyText(text).then((ok) => toast(ok ? '已复制到剪贴板' : '复制失败，请手动选择文字复制'));
    }
  });

  window.addEventListener('keydown', (ev) => {
    if (state.route !== 'play') return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const tag = (ev.target && ev.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (ev.target && ev.target.isContentEditable)) return;
    const k = ev.key.toLowerCase();
    if (k === 'y') { ev.preventDefault(); answer('yes'); }
    else if (k === 'n') { ev.preventDefault(); answer('no'); }
    else if (k === 'u') { ev.preventDefault(); undo(); }
    else if (k === 'r') { ev.preventDefault(); startGame(); }
  });

  bindWallHover($('#home-wall'), 'home');
  bindWallHover($('#play-wall'), 'play');

  window.addEventListener('hashchange', applyRoute);
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (state.route === 'tree' && state.crownDraft) drawCrown();
    }, 140);
  });
}

function validateData(tree, basesData, labelsData, candidates) {
  if (!tree || !tree.meta || !tree.root || !tree.questions) throw new Error('tree.json 结构不完整');
  if (!basesData || !basesData.bases) throw new Error('bases.json 结构不完整');
  if (!labelsData || !labelsData.props || !labelsData.values) throw new Error('state-labels.json 结构不完整');
  if (!Array.isArray(candidates)) throw new Error('candidates.json 不是数组');
  if (candidates.length !== tree.meta.N) throw new Error(`候选数不一致：tree.meta.N=${tree.meta.N}，candidates=${candidates.length}`);
  if (tree.root.l === undefined && typeof tree.root.sy !== 'number') throw new Error('根节点缺少 sy 计数');
  if (tree.meta.actualMaxDepth == null || typeof tree.meta.avgDepth !== 'number') throw new Error('tree.meta 缺少深度统计');
}

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.json();
}

async function boot() {
  bindEvents();
  try {
    const [tree, basesData, labelsData, compact] = await Promise.all([
      fetchJson('data/tree.json'),
      fetchJson('data/bases.json'),
      fetchJson('data/state-labels.json'),
      fetchJson('data/candidates.json'),
    ]);
    validateData(tree, basesData, labelsData, compact);
    const candidates = hydrateCandidates(basesData, compact, labelsData);
    if (candidates.length !== tree.meta.N) throw new Error('候选 hydration 数量不一致');

    const bases = basesData.bases;
    let nItems = 0, nStates = 0, nBlocksWithProps = 0;
    const baseSet = new Set();
    for (const c of candidates) {
      baseSet.add(c.baseId);
      if (c.form === 'item') nItems++; else nStates++;
    }
    for (const b of Object.values(bases)) {
      if (b.hasBlock && b.stateCount > 1) nBlocksWithProps++;
    }

    state.tree = tree;
    state.meta = tree.meta;
    state.basesData = basesData;
    state.bases = bases;
    state.labels = labelsData;
    state.candidates = candidates;
    state.counts = {
      items: nItems, states: nStates, bases: baseSet.size,
      blocksWithProps: nBlocksWithProps, baseBlocks: Object.values(bases).filter((b) => b.hasBlock).length,
    };
    state.wall = buildWall(candidates);
    state.wallBase = paintWallBase();
    state.crownDraft = analyzeTree();

    fillHomeStats();
    fillTreeStatic();
    applyRoute();
  } catch (err) {
    console.error(err);
    const box = $('#load-error');
    box.hidden = false;
    $('#load-error-detail').textContent = String(err && err.message ? err.message : err);
    for (const r of ['home', 'play', 'tree']) {
      const v = $('#view-' + r);
      if (v) v.hidden = true;
    }
  }
}

boot();
