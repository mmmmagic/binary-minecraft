#!/usr/bin/env node
// 命令行版“二分 Minecraft”：候选 = 全部物品形态（1686）+ 全部方块状态（37840）。
// 直接读 public/data/{tree,candidates,bases,state-labels}.json。
//
// 用法：
//   node scripts/play-cli.mjs                             交互式游玩
//   node scripts/play-cli.mjs --auto item:oak_stairs      按“物品形态”候选自动走一遍
//   node scripts/play-cli.mjs --auto 'oak_stairs[facing=east,half=bottom,shape=straight,waterlogged=true]'
//   node scripts/play-cli.mjs --auto 橡木楼梯              基础名对应多个候选时会列出候选
//   node scripts/play-cli.mjs --stats                     打印树的统计信息

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { hydrateCandidates, findCandidates } from '../public/hydrate.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const tree = readJson('public/data/tree.json');
const bases = readJson('public/data/bases.json');
const labels = readJson('public/data/state-labels.json');
const cands = hydrateCandidates(bases, readJson('public/data/candidates.json'), labels);
const META = tree.meta;
const GROUP = META.groupLabels || {};

const RARITY_ZH = { common: '普通', uncommon: '罕见', rare: '稀有', epic: '史诗' };
const RECIPE_ZH = {
  all: '有配方', crafting: '合成', craftingTable: '工作台', cooking: '烹饪', smelting: '烧炼',
  blasting: '高炉', smoking: '烟熏', stonecutting: '切石', smithing: '锻造', brewing: '酿造',
};
const KIND_ZH = { both: '物品 + 方块', item: '仅物品', block: '仅方块（只能作为方块存在）' };
const bar = (yes, no, width = 24) => {
  const n = yes + no;
  const y = Math.round((yes / n) * width);
  return '█'.repeat(y) + '░'.repeat(width - y);
};
const pct = (a, n) => `${((a / n) * 100).toFixed(1)}%`;

function candidateLabel(c) {
  return c.form === 'item' ? `${c.zh}（物品形态 · ${c.uid}）` : `${c.displayName}（${c.uid}）`;
}

function questionText(node) {
  if (node.q === '@list') {
    const names = node.li.map((i) => cands[i].compactName).join('、');
    return `它是以下之一吗：${names}？`;
  }
  if (node.q === '@letter') return node.t;
  if (node.q === '@property') return node.t;
  return tree.questions[node.q].t;
}
function questionGroup(node) {
  if (node.q === '@list') return 'list';
  if (node.q === '@letter') return 'letter';
  if (node.q === '@property') return node.g || 'prop';
  return tree.questions[node.q].g;
}

// 回答某个节点：c 为目标候选（idx = c.idx），bits 为静态语义题位图（可选）。
function answerNode(node, c, bits) {
  const idx = c.idx;
  if (node.q === '@list') return node.li.includes(idx);
  if (node.q === '@letter') return c.id.charCodeAt(0) >= node.lo.charCodeAt(0) && c.id.charCodeAt(0) <= node.cut.charCodeAt(0);
  if (node.q === '@property') return !!(c.props && node.vals.includes(c.props[node.p]));
  const arr = bits.get(node.q);
  if (!arr) throw new Error('缺少问题位图：' + node.q);
  return ((arr[idx >>> 5] >>> (idx & 31)) & 1) === 1;
}

function factLines(c) {
  const f = c.facts || {};
  const lines = [
    `基础类型：${KIND_ZH[c.kind] || c.kind}　候选形态：${c.form === 'item' ? '物品形态' : '方块状态'}`,
    `标识：${c.uid}`,
  ];
  if (c.form === 'state') {
    lines.push(`状态属性：${c.propsText || '无属性（此方块只有一个状态）'}${c.isDefault ? '　（默认状态）' : ''}`);
  }
  if (c.form === 'item') {
    if (f.stack != null) lines.push(`最大堆叠：${f.stack}${f.rarity ? `　稀有度：${RARITY_ZH[f.rarity] || f.rarity}` : ''}`);
    if (f.maxDamage != null) lines.push(`最大耐久：${f.maxDamage}`);
    if (f.food) lines.push(`食物：恢复 ${f.food.nutrition} 点饥饿值 / ${f.food.saturation} 饱和度${f.food.always ? '（随时可吃）' : ''}`);
    const flags = [];
    if (f.tool) flags.push('工具');
    if (f.fuel) flags.push('熔炉燃料');
    if (f.compostable) flags.push('可堆肥');
    if (f.enchantable) flags.push('可附魔');
    if (f.container) flags.push('容器');
    if (f.jukebox) flags.push('唱片');
    if (f.equipSlot) flags.push('可装备：' + f.equipSlot);
    if (flags.length) lines.push('物品特性：' + flags.join('、'));
    if (f.recipes && f.recipes.length) lines.push('配方：' + f.recipes.map((r) => RECIPE_ZH[r] || r).join('、'));
  } else if (c.hasItem) {
    lines.push(`对应物品形态：${c.zh}（item:${c.baseId}，是另一个候选）`);
  }
  if (c.hasBlock && c.propOrder.length) lines.push('该方块的全部状态属性：' + c.propOrder.join('、'));
  if (f.hardness != null) lines.push(`方块硬度：${f.hardness}　爆炸抗性：${f.resistance}　亮度：${f.light}`);
  return lines;
}

function printStats() {
  const itemForms = cands.filter((c) => c.form === 'item').length;
  const states = cands.length - itemForms;
  const baseIds = new Set(cands.map((c) => c.baseId)).size;
  const blocksWithProps = new Set(cands.filter((c) => c.form === 'state' && c.propOrder.length).map((c) => c.baseId)).size;
  const kinds = META.nodeKinds;
  console.log(`Minecraft ${META.mcVersion} · ${META.N} 个候选 = 物品形态 ${itemForms} + 方块状态 ${states}`);
  console.log(`基础 ID ${baseIds} 个（有属性方块 ${blocksWithProps} 个；同一基础 ID 的物品形态与方块状态是两个不同候选）`);
  console.log(`最坏情况：${META.actualMaxDepth} 问（信息论下界 ${META.lowerBoundWorst} 问）`);
  console.log(`平均情况：${META.avgDepth.toFixed(3)} 问（理论最优平均 ${META.lowerBoundAvg.toFixed(3)} 问）`);
  console.log(`节点类型：语义 ${kinds.semantic} · 属性值 ${kinds.property} · 字母 ${kinds.letter} · 名单 ${kinds.list}（名单最大 ${META.maxListSize} 人）`);
  console.log('深度分布：' + Object.entries(META.histogram).sort((a, b) => a[0] - b[0]).map(([d, n]) => `${d} 问:${n} 个`).join('  '));
}

// ---------------------------------------------------------------------------
// --auto：用 data/build/questions.json 的位图回答语义问题
// ---------------------------------------------------------------------------
async function runAuto(query) {
  const buildPath = path.join(ROOT, 'data/build/questions.json');
  if (!fs.existsSync(buildPath)) {
    console.error('缺少 data/build/questions.json，请先运行 npm run build');
    process.exit(1);
  }
  const bq = JSON.parse(fs.readFileSync(buildPath, 'utf8'));
  const bits = new Map();
  for (const q of bq.questions) {
    const buf = Buffer.from(q.bits, 'base64');
    const arr = new Uint32Array(bq.words);
    for (let i = 0; i < bq.words; i++) arr[i] = buf.readUInt32LE(i * 4);
    bits.set(q.id, arr);
  }
  const res = findCandidates(cands, query);
  if (res.hit == null) {
    const list = (res.matches.length ? res.matches : res.loose).slice(0, 12).map((i) => `  ${cands[i].compactName}    ${cands[i].uid}`);
    if (list.length) console.error(`“${query}”匹配到多个候选（${(res.matches.length || res.loose.length)} 个），请用完整状态键或 item:<id> 指定：\n${list.join('\n')}`);
    else console.error(`找不到候选：${query}`);
    process.exit(1);
  }
  const c = cands[res.hit];
  const idx = c.idx;
  console.log(`自动演示：目标 = ${candidateLabel(c)}\n`);
  let node = tree.root;
  let step = 0;
  while (node.l === undefined) {
    step++;
    const group = questionGroup(node);
    const ans = answerNode(node, c, bits);
    console.log(`${String(step).padStart(2)}. [${GROUP[group] || group}] ${questionText(node)}`);
    console.log(`    是 ${node.sy} / 否 ${node.sn}　[${bar(node.sy, node.sn)}]　→ ${ans ? '是' : '否'}`);
    node = ans ? node.y : node.n;
  }
  const got = cands[node.l];
  console.log(`\n结果：${candidateLabel(got)}，共 ${step} 问。`);
  console.log(factLines(got).join('\n'));
  if (node.l !== idx) {
    console.error('❌ 走到的叶子与目标不一致');
    process.exit(1);
  }
}

// ---------------------------------------------------------------------------
// 交互模式
// ---------------------------------------------------------------------------
async function runInteractive() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise((resolve) => rl.question(q, resolve));
  let node = tree.root;
  const stack = [];
  let step = 0;

  const printQuestion = () => {
    const n = node.sy + node.sn;
    const group = GROUP[questionGroup(node)] || questionGroup(node);
    console.log('');
    console.log(`── 第 ${step + 1} 问 · 还剩 ${n} 个候选 · [${group}] ──`);
    console.log(questionText(node));
    console.log(`   是 ${node.sy}（${pct(node.sy, n)}） ${bar(node.sy, node.sn)} 否 ${node.sn}（${pct(node.sn, n)}）`);
  };

  console.log(`二分 Minecraft · 命令行版（MC ${META.mcVersion}，${META.N} 个候选 = 物品形态 + 方块状态，最多 ${META.actualMaxDepth} 问，平均 ${META.avgDepth.toFixed(2)} 问）`);
  console.log('心里想一个物品形态或方块状态，然后如实回答 y（是）/ n（否）。可以随时 u 撤销上一步、q 退出、r 重开。');

  for (;;) {
    if (node.l !== undefined) {
      const c = cands[node.l];
      console.log(`\n🎉 猜到了：${candidateLabel(c)}！用了 ${step} 问（全库平均 ${META.avgDepth.toFixed(2)} 问）。`);
      console.log(factLines(c).join('\n'));
      const again = (await ask('\n再来一局？(y/n) ')).trim().toLowerCase();
      if (again === 'y' || again === 'yes' || again === '是') {
        node = tree.root;
        stack.length = 0;
        step = 0;
        continue;
      }
      break;
    }
    printQuestion();
    const raw = await ask('回答 [y=是 / n=否 / u=撤销 / r=重开 / q=退出]: ');
    if (raw === null) break;
    const a = raw.trim().toLowerCase();
    if (a === 'q' || a === 'quit' || a === 'exit') break;
    if (a === 'r' || a === 'restart') {
      node = tree.root;
      stack.length = 0;
      step = 0;
      continue;
    }
    if (a === 'u' || a === 'undo') {
      if (!stack.length) console.log('已经在最开始了，无法撤销。');
      else {
        node = stack.pop();
        step--;
      }
      continue;
    }
    if (['y', 'yes', '是', '1'].includes(a)) {
      stack.push(node);
      node = node.y;
      step++;
    } else if (['n', 'no', '否', '0'].includes(a)) {
      stack.push(node);
      node = node.n;
      step++;
    } else {
      console.log('没有听懂，请输入 y / n / u / r / q。');
    }
  }
  rl.close();
  console.log('再见！');
}

// ---------------------------------------------------------------------------
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(`用法：node scripts/play-cli.mjs [--auto <目标> | --stats]

--auto 目标写法：
  item:oak_stairs                    指定“物品形态”的橡木楼梯
  oak_stairs[facing=east,half=bottom,shape=straight,waterlogged=true]
                                     指定橡木楼梯的一个方块状态（属性顺序不限）
  diamond_pickaxe / 钻石镐            精确匹配唯一候选
  oak_stairs / 橡木楼梯               基础名对应多个候选时，会列出候选清单
--stats                            打印候选构成、深度分布与节点统计`);
} else if (args.includes('--stats')) {
  printStats();
} else if (args.includes('--auto')) {
  const i = args.indexOf('--auto');
  const target = args[i + 1];
  if (!target) {
    console.error('--auto 后面需要提供目标，例如 --auto diamond_pickaxe 或 --auto "oak_stairs[facing=east,half=bottom,shape=straight,waterlogged=true]"');
    process.exit(1);
  }
  await runAuto(target);
} else {
  await runInteractive();
}
