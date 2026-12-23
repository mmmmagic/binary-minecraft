// 二分树构建器：在每个候选子集上挑选“切得最均匀”的下一问。
//
// 问题来源（按优先级/平衡度竞争）：
//   1. questions.mjs 生成的静态语义题（标签、组件、配方、族类、方块属性……），存成位图。
//   2. 动态状态属性题：当子集全部是方块状态时，取所有候选共有的状态属性，
//      尝试单值、定义顺序前缀、数值阈值、按人数贪心分组等切法，选最平衡的一个。
//   3. 字母定位题：按英文 ID 首字母动态找一个尽量对半的阈值（A–X）。
//   4. 候选名单题：仅用于 <= smallN 的小子集，把候选对半列出，保证严格均分。
//
// 完整结果写入 public/data/tree.json，统计另写 data/build/tree-stats.json。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { propDisplay, valueDisplay } from './state-labels.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(ROOT, 'data', 'build');
const PUBLIC = path.join(ROOT, 'public', 'data');

// 网格搜索后的最终参数（见 README）。
const OPT = {
  rootOk: 0.56,
  semOk: 0.55,
  smallN: 20,
  smallRatio: 0.5,
  letOk: 0.6,
};

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function decodeBitset(b64, words) {
  const buf = Buffer.from(b64, 'base64');
  const out = new Uint32Array(words);
  for (let i = 0; i < words; i++) out[i] = buf.readUInt32LE(i * 4);
  return out;
}

export function minPath(m) {
  if (m <= 1) return 0;
  const h = Math.floor(Math.log2(m));
  return m * (h + 2) - 2 ** (h + 1);
}

const SCORE_IMBALANCE = 1000;
const SCORE_BASE = 1e6;

function splitScore(yes, no) {
  const mx = yes > no ? yes : no;
  const imb = Math.abs(yes - no);
  return mx * SCORE_BASE + imb * SCORE_IMBALANCE;
}

function propertyQuestionText(p, vals, mixed = false) {
  const disp = propDisplay(p);
  const lead = mixed ? '它是方块状态，且' : '';
  const allInt = vals.length >= 4 && vals.every((v) => /^-?\d+$/.test(v));
  if (allInt) {
    const nums = vals.map(Number).sort((a, b) => a - b);
    const contiguous = nums.every((v, i) => i === 0 || v === nums[i - 1] + 1);
    if (contiguous) {
      return `${lead}它的“${disp}”属性在 ${nums[0]}–${nums[nums.length - 1]} 之间吗（含两端）？`;
    }
  }
  const labels = vals.map((v) => valueDisplay(p, v));
  if (vals.length === 1) return `${lead}它的“${disp}”属性是 ${labels[0]} 吗？`;
  if (vals.length === 2) return `${lead}它的“${disp}”属性是 ${labels[0]} 或 ${labels[1]} 吗？`;
  return `${lead}它的“${disp}”属性是以下之一吗：${labels.join('、')}？`;
}

function main() {
  const rawCands = readJson(path.join(BUILD, 'candidates.json'));
  const rawQuestions = readJson(path.join(BUILD, 'questions.json'));
  const N = rawCands.length;
  const WORDS = rawQuestions.words;
  if (N !== rawQuestions.n) throw new Error(`候选数不一致: ${N} vs ${rawQuestions.n}`);
  const cands = rawCands;
  const hasBlock = new Uint8Array(N);
  for (let i = 0; i < N; i++) hasBlock[i] = cands[i].hasBlock ? 1 : 0;

  const questions = rawQuestions.questions.map((q) => ({
    id: q.id,
    group: q.group,
    text: q.text,
    partial: !!q.partial,
    yes: q.yes,
    bits: decodeBitset(q.bits, WORDS),
  }));
  const qById = new Map(questions.map((q) => [q.id, q]));

  const getBit = (arr, idx) => (arr[idx >>> 5] >>> (idx & 31)) & 1;

  // ---------- 静态语义题 ----------
  function bestSemantic(subset) {
    const n = subset.length;
    let best = null;
    let allHaveBlock = -1;
    for (const q of questions) {
      if (q.partial) {
        if (allHaveBlock === -1) {
          allHaveBlock = 1;
          for (let i = 0; i < n; i++) {
            if (!hasBlock[subset[i]]) { allHaveBlock = 0; break; }
          }
        }
        if (!allHaveBlock) continue;
      }
      const bits = q.bits;
      let yes = 0;
      for (let i = 0; i < n; i++) {
        const idx = subset[i];
        yes += (bits[idx >>> 5] >>> (idx & 31)) & 1;
      }
      if (yes === 0 || yes === n) continue;
      const no = n - yes;
      const mx = yes > no ? yes : no;
      const score = splitScore(yes, no);
      if (!best || score < best.score) {
        best = { kind: 'q', q, yes, no, mx, score };
      }
    }
    return best;
  }

  // ---------- 动态状态属性题 ----------
  function bestProperty(subset) {
    const n = subset.length;
    // 物品形态没有方块状态属性：只统计状态候选，物品候选永远回答“否”。
    // 这样混合子集（少数物品 + 大量状态）也能用状态属性题平衡切分。
    const stateIdxs = [];
    for (let i = 0; i < n; i++) {
      if (cands[subset[i]].form === 'state') stateIdxs.push(subset[i]);
    }
    const ms = stateIdxs.length;
    if (ms < 2) return null;
    const mixed = ms !== n;
    const first = cands[stateIdxs[0]];
    // 所有状态候选共有的属性。
    const common = [];
    for (const p of Object.keys(first.props)) {
      let ok = true;
      for (let i = 1; i < ms; i++) {
        if (!Object.prototype.hasOwnProperty.call(cands[stateIdxs[i]].props, p)) { ok = false; break; }
      }
      if (ok) common.push(p);
    }
    let best = null;
    for (const p of common) {
      const counts = new Map();
      const order = [];
      for (let i = 0; i < ms; i++) {
        const v = cands[stateIdxs[i]].props[p];
        if (!counts.has(v)) { counts.set(v, 0); order.push(v); }
        counts.set(v, counts.get(v) + 1);
      }
      if (order.length < 2) continue;
      const idxOf = new Map(order.map((v, i) => [v, i]));
      const norm = (vals) => order.filter((v) => vals.includes(v));
      const seen = new Set();
      const options = [];
      const addOption = (vals) => {
        const v = norm(vals);
        if (v.length === 0 || v.length === order.length) return;
        const key = v.join('\u0001');
        if (seen.has(key)) return;
        seen.add(key);
        let yes = 0;
        for (const x of v) yes += counts.get(x);
        const no = n - yes;
        if (yes === 0 || no === 0) return;
        const mx = yes > no ? yes : no;
        options.push({ vals: v, yes, no, mx, score: splitScore(yes, no) });
      };
      // 单个取值。
      for (const v of order) addOption([v]);
      // 定义顺序前缀。
      for (let k = 1; k < order.length; k++) addOption(order.slice(0, k));
      // 数值排序前缀（阈值切法）。
      if (order.every((v) => /^-?\d+$/.test(v))) {
        const sorted = [...order].sort((a, b) => Number(a) - Number(b));
        for (let k = 1; k < sorted.length; k++) addOption(sorted.slice(0, k));
      }
      // 按人数从多到少贪心凑近一半。
      const byCount = [...order].sort((a, b) => counts.get(b) - counts.get(a) || idxOf.get(a) - idxOf.get(b));
      for (let k = 1; k < byCount.length; k++) addOption(byCount.slice(0, k));

      let bestOpt = null;
      for (const o of options) {
        if (!bestOpt) { bestOpt = o; continue; }
        if (o.score < bestOpt.score) { bestOpt = o; continue; }
        if (o.score === bestOpt.score && o.vals.length < bestOpt.vals.length) { bestOpt = o; continue; }
        if (o.score === bestOpt.score && o.vals.length === bestOpt.vals.length) {
          // 字典序（按定义顺序下标）稳定决胜。
          for (let i = 0; i < o.vals.length; i++) {
            const a = idxOf.get(o.vals[i]);
            const b = idxOf.get(bestOpt.vals[i]);
            if (a !== b) { if (a < b) bestOpt = o; break; }
          }
        }
      }
      if (!bestOpt) continue;
      const candidate = { kind: 'prop', p, vals: bestOpt.vals, yes: bestOpt.yes, no: bestOpt.no, mx: bestOpt.mx, score: bestOpt.score, mixed };
      if (!best || candidate.score < best.score ||
          (candidate.score === best.score && candidate.vals.length < best.vals.length)) {
        best = candidate;
      }
    }
    return best;
  }

  // 静态语义题与动态属性题竞争；同分时优先静态题（更贴近“先认方块，再认状态”）。
  function bestCut(subset) {
    const sem = bestSemantic(subset);
    const prop = bestProperty(subset);
    if (prop && (!sem || prop.score < sem.score)) return prop;
    return sem || prop;
  }

  // ---------- 动态字母题（英文 ID 首字母在 [lo, cut] 之间） ----------
  function bestLetter(subset) {
    const n = subset.length;
    const counts = new Array(26).fill(0);
    for (let i = 0; i < n; i++) {
      const k = cands[subset[i]].id.charCodeAt(0) - 97;
      if (k >= 0 && k < 26) counts[k]++;
    }
    // 当前子集里实际存在的最小首字母：题目下界必须从这里开始，
    // 否则“A–O”这种已经排除过的前缀会在后续追问里反复出现。
    let loIdx = -1;
    for (let i = 0; i < 26; i++) {
      if (counts[i] > 0) { loIdx = i; break; }
    }
    if (loIdx < 0) return null;
    const lo = String.fromCharCode(97 + loIdx);
    let best = null;
    let acc = 0;
    for (let i = loIdx; i < 25; i++) {
      acc += counts[i];
      if (acc === 0 || acc === n) continue;
      const yes = acc, no = n - acc;
      const mx = yes > no ? yes : no;
      const score = splitScore(yes, no);
      if (!best || score < best.score) {
        const cut = String.fromCharCode(97 + i);
        best = { kind: 'letter', lo, cut, yes, no, mx, score };
      }
    }
    return best;
  }

  // ---------- 动态名单题（严格对半） ----------
  function makeList(subset) {
    const n = subset.length;
    const sorted = subset.length && subset[0] < subset[subset.length - 1]
      ? subset
      : [...subset].sort((a, b) => a - b);
    const half = Math.floor(n / 2);
    const li = sorted.slice(0, half);
    const yes = li.length;
    const no = n - yes;
    const mx = yes > no ? yes : no;
    return { kind: 'list', li, yes, no, mx, score: splitScore(yes, no) };
  }

  function chooseCut(subset, depth) {
    const n = subset.length;
    const sem = bestCut(subset);
    const letter = bestLetter(subset);
    const threshold = depth === 0 ? OPT.rootOk : OPT.semOk;
    const half = Math.ceil(n / 2);
    const semMax = sem ? sem.mx : Infinity;
    const letMax = letter ? letter.mx : Infinity;
    const letterOk = letter && letMax <= Math.ceil(n * OPT.letOk);

    if (sem && semMax <= Math.ceil(n * threshold)) return sem;
    if (OPT.smallN > 0 && n <= OPT.smallN && sem &&
        semMax > Math.floor(n * OPT.smallRatio) && semMax > half &&
        (!letterOk || half < letMax)) {
      return makeList(subset);
    }
    if (letterOk) return letter;
    if (OPT.smallN > 0 && n <= OPT.smallN) return makeList(subset);
    if (sem) return sem;
    if (letter) return letter;
    return makeList(subset);
  }

  // ---------- 建树 ----------
  function buildNode(subset, depth) {
    const n = subset.length;
    if (n === 1) return { kind: 'leaf', idx: subset[0] };
    if (n === 0) throw new Error('空子集进入建树');
    const pick = chooseCut(subset, depth);
    const ys = [], ns = [];
    if (pick.kind === 'q') {
      const bits = pick.q.bits;
      for (let i = 0; i < n; i++) {
        const idx = subset[i];
        if ((bits[idx >>> 5] >>> (idx & 31)) & 1) ys.push(idx); else ns.push(idx);
      }
    } else if (pick.kind === 'prop') {
      const set = new Set(pick.vals);
      for (let i = 0; i < n; i++) {
        const idx = subset[i];
        const props = cands[idx].props;
        if (props && set.has(props[pick.p])) ys.push(idx); else ns.push(idx);
      }
    } else if (pick.kind === 'letter') {
      const lo = pick.lo.charCodeAt(0);
      const cut = pick.cut.charCodeAt(0);
      for (let i = 0; i < n; i++) {
        const idx = subset[i];
        const ch = cands[idx].id.charCodeAt(0);
        if (ch >= lo && ch <= cut) ys.push(idx); else ns.push(idx);
      }
    } else if (pick.kind === 'list') {
      // li 本身就是 YES 侧；NO 侧为其余候选（保持原顺序）。
      const yesSet = new Set(pick.li);
      for (let i = 0; i < n; i++) {
        const idx = subset[i];
        if (yesSet.has(idx)) ys.push(idx); else ns.push(idx);
      }
    } else {
      throw new Error('未知切分类型 ' + pick.kind);
    }
    if (ys.length === 0 || ns.length === 0) {
      throw new Error(`切分产生空分支: kind=${pick.kind} n=${n} yes=${ys.length}`);
    }
    let node;
    if (pick.kind === 'q') {
      node = { kind: 'q', q: pick.q.id, sy: ys.length, sn: ns.length };
    } else if (pick.kind === 'prop') {
      node = {
        kind: 'prop', p: pick.p, vals: pick.vals,
        t: propertyQuestionText(pick.p, pick.vals, pick.mixed),
        sy: ys.length, sn: ns.length,
      };
    } else if (pick.kind === 'letter') {
      node = {
        kind: 'letter', lo: pick.lo, cut: pick.cut,
        t: pick.lo === pick.cut
          ? `它英文 ID 的首字母是 ${pick.cut.toUpperCase()} 吗？`
          : `它英文 ID 的首字母在 ${pick.lo.toUpperCase()}–${pick.cut.toUpperCase()} 之间吗？`,
        sy: ys.length, sn: ns.length,
      };
    } else {
      node = { kind: 'list', li: pick.li, sy: ys.length, sn: ns.length };
    }
    node.y = buildNode(ys, depth + 1);
    node.n = buildNode(ns, depth + 1);
    return node;
  }

  const t0 = Date.now();
  const root = buildNode(Array.from({ length: N }, (_, i) => i), 0);
  const buildMs = Date.now() - t0;

  // ---------- 统计 & 序列化 ----------
  const stats = {
    maxDepth: 0, totalDepth: 0, leafCount: 0, internal: 0,
    semanticNodes: 0, propertyNodes: 0, letterNodes: 0, listNodes: 0,
    hist: {}, groups: {}, quse: {}, propUse: {}, usedListSizes: {},
    listAtDepth: {}, maxListSize: 0, maxListAtDepth: null, listNodeCount: 0,
  };
  const deepLeaves = [];

  function countGroup(g) { stats.groups[g] = (stats.groups[g] || 0) + 1; }

  function walk(node, depth, pathDesc) {
    if (node.kind === 'leaf') {
      stats.maxDepth = Math.max(stats.maxDepth, depth);
      stats.totalDepth += depth;
      stats.leafCount++;
      stats.hist[depth] = (stats.hist[depth] || 0) + 1;
      if (depth >= 17) deepLeaves.push({ depth, idx: node.idx, id: cands[node.idx].id, form: cands[node.idx].form, path: pathDesc.slice() });
      return;
    }
    stats.internal++;
    if (node.kind === 'q') {
      stats.semanticNodes++;
      stats.quse[node.q] = (stats.quse[node.q] || 0) + 1;
      countGroup(qById.get(node.q).group);
    } else if (node.kind === 'prop') {
      stats.propertyNodes++;
      stats.propUse[node.p] = (stats.propUse[node.p] || 0) + 1;
      countGroup('prop');
    } else if (node.kind === 'letter') {
      stats.letterNodes++;
      countGroup('letter');
    } else if (node.kind === 'list') {
      stats.listNodes++;
      countGroup('list');
      const size = node.li.length;
      stats.usedListSizes[size] = (stats.usedListSizes[size] || 0) + 1;
      if (size > stats.maxListSize) { stats.maxListSize = size; stats.maxListAtDepth = depth; }
      stats.listAtDepth[depth] = (stats.listAtDepth[depth] || 0) + 1;
    }
    const label = node.kind === 'q' ? node.q : node.kind === 'prop' ? `prop:${node.p}=${node.vals.join('|')}` : node.kind === 'letter' ? (node.lo === node.cut ? `letter==${node.cut}` : `letter ${node.lo}..${node.cut}`) : `list(${node.li.length}/${node.sn})`;
    if (depth < 40) pathDesc.push(label);
    walk(node.y, depth + 1, pathDesc);
    walk(node.n, depth + 1, pathDesc);
    if (depth < 40) pathDesc.pop();
  }
  walk(root, 0, []);

  // 只保留被用到的静态题（按使用次数降序）。
  const usedStatic = Object.entries(stats.quse).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const usedQuestions = {};
  for (const [id] of usedStatic) {
    const q = qById.get(id);
    usedQuestions[id] = { t: q.text, g: q.group };
  }

  function serialize(node) {
    if (node.kind === 'leaf') return { l: node.idx };
    let out;
    if (node.kind === 'q') out = { q: node.q, sy: node.sy, sn: node.sn };
    else if (node.kind === 'prop') out = { q: '@property', g: 'prop', p: node.p, vals: node.vals, t: node.t, sy: node.sy, sn: node.sn };
    else if (node.kind === 'letter') out = { q: '@letter', t: node.t, lo: node.lo, cut: node.cut, sy: node.sy, sn: node.sn };
    else out = { q: '@list', g: 'list', li: node.li, sy: node.sy, sn: node.sn };
    out.y = serialize(node.y);
    out.n = serialize(node.n);
    return out;
  }

  const lowerBoundWorst = Math.ceil(Math.log2(N));
  const lowerBoundAvg = (() => {
    const d = Math.floor(Math.log2(N));
    const x = 2 ** (d + 1) - N; // leaves that can sit at depth d
    return (x * d + (N - x) * (d + 1)) / N;
  })();

  const meta = {
    version: 1,
    mcVersion: '26.4.1',
    generatedAt: new Date().toISOString(),
    N,
    lowerBoundWorst,
    lowerBoundAvg,
    targetD: null,
    actualMaxDepth: stats.maxDepth,
    avgDepth: stats.totalDepth / stats.leafCount,
    totalDepth: stats.totalDepth,
    histogram: stats.hist,
    internalNodes: stats.internal,
    leafCount: stats.leafCount,
    nodeKinds: { semantic: stats.semanticNodes, property: stats.propertyNodes, letter: stats.letterNodes, list: stats.listNodes },
    groups: stats.groups,
    groupLabels: rawQuestions.groups,
    listCountBySize: stats.usedListSizes,
    maxListSize: stats.maxListSize,
    questionsCount: Object.keys(usedQuestions).length,
  };
  const tree = { meta, questions: usedQuestions, root: serialize(root) };
  fs.writeFileSync(path.join(PUBLIC, 'tree.json'), JSON.stringify(tree));
  const outStats = {
    options: OPT,
    buildMs,
    lowerBoundWorst,
    lowerBoundAvg,
    ...stats,
    deepLeaves: deepLeaves.sort((a, b) => b.depth - a.depth).slice(0, 30),
  };
  fs.writeFileSync(path.join(BUILD, 'tree-stats.json'), JSON.stringify(outStats, null, 2));

  const histStr = Object.keys(stats.hist).sort((a, b) => a - b).map((k) => `${k}:${stats.hist[k]}`).join(' ');
  console.log(`构建完成：${buildMs} ms，N=${N}`);
  console.log(`最大深度 ${stats.maxDepth}（理论下限 ${lowerBoundWorst}），平均 ${(stats.totalDepth / stats.leafCount).toFixed(4)}（下限 ${lowerBoundAvg.toFixed(4)}）`);
  console.log(`节点：语义 ${stats.semanticNodes} / 属性值 ${stats.propertyNodes} / 字母 ${stats.letterNodes} / 名单 ${stats.listNodes}；最大名单 ${stats.maxListSize}`);
  console.log(`深度分布：${histStr}`);
  console.log(`根问题：${root.kind === 'q' ? qById.get(root.q).text : root.kind === 'prop' ? root.t : root.kind}  (${root.sy}/${root.sn})`);
  console.log(`静态题使用种类：${Object.keys(usedQuestions).length}`);
}

main();
