#!/usr/bin/env node
// 重新下载并校验原始数据（Minecraft 26.4.1 的 mcmeta 数据 + PrismarineJS 26.1 方块/物品补充数据）。
// 默认直接使用仓库里已经下载好的 data/raw；只有加 --force 才会联网覆盖。
//
// 用法：
//   node scripts/fetch-data.mjs           # 已有完整数据则跳过，否则下载
//   node scripts/fetch-data.mjs --force   # 强制重新下载
//   node scripts/fetch-data.mjs --check   # 只校验本地 data/raw，不联网

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, 'data', 'raw');
const args = new Set(process.argv.slice(2));
const FORCE = args.has('--force');
const CHECK_ONLY = args.has('--check');

const SOURCES = {
  minecraftVersion: '26.4.1',
  generatedFrom: 'mcmeta branches pinned as of 2026-12-23; PrismarineJS minecraft-data master pinned commit',
  pins: {
    mcmetaData: '93f647598f771018ac698ffdcef9360229ebab57',
    mcmetaSummary: '9c21358fc037157af15c05b7dc73484f2e6cfa2b',
    mcmetaAssetsJson: 'bca30fb35b4f64e0e0874a5039d1868ea62af7ed',
    prismarineData: '0472b895985a7be903a86dfd8ce814c1edb8d8d2',
    prismarineVersion: '26.1',
  },
  urls: {
    registries: 'https://raw.githubusercontent.com/misode/mcmeta/summary/registries/data.min.json',
    itemComponents: 'https://raw.githubusercontent.com/misode/mcmeta/summary/item_components/data.min.json',
    blocks: 'https://raw.githubusercontent.com/misode/mcmeta/summary/blocks/data.min.json',
    langZhCn: 'https://raw.githubusercontent.com/misode/mcmeta/bca30fb35b4f64e0e0874a5039d1868ea62af7ed/assets/minecraft/lang/zh_cn.json',
    dataTar: 'https://codeload.github.com/misode/mcmeta/tar.gz/93f647598f771018ac698ffdcef9360229ebab57',
    prismarineBlocks: 'https://raw.githubusercontent.com/PrismarineJS/minecraft-data/0472b895985a7be903a86dfd8ce814c1edb8d8d2/data/pc/26.1/blocks.json',
    prismarineItems: 'https://raw.githubusercontent.com/PrismarineJS/minecraft-data/0472b895985a7be903a86dfd8ce814c1edb8d8d2/data/pc/26.1/items.json',
  },
};

const FILE_PATHS = {
  registries: 'mcmeta/registries.json',
  itemComponents: 'mcmeta/item_components.json',
  blocks: 'mcmeta/blocks.json',
  langZhCn: 'mcmeta/lang_zh_cn.json',
  prismarineBlocks: 'prismarine/blocks.json',
  prismarineItems: 'prismarine/items.json',
  sources: 'sources.json',
};

const countFiles = (dir) => {
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) n += countFiles(path.join(dir, e.name));
    else if (e.name.endsWith('.json')) n++;
  }
  return n;
};

function validate() {
  const problems = [];
  const need = (rel) => {
    const p = path.join(RAW, rel);
    if (!fs.existsSync(p)) problems.push(`缺少 ${rel}`);
    return p;
  };
  const json = (rel) => {
    try {
      return JSON.parse(fs.readFileSync(need(rel), 'utf8'));
    } catch (e) {
      problems.push(`${rel} 解析失败：${e.message}`);
      return null;
    }
  };
  const reg = json(FILE_PATHS.registries);
  if (reg) {
    if (reg.item?.length !== 1686) problems.push(`registries.item 应有 1686 个，实际 ${reg.item?.length}`);
    if (reg.block?.length !== 1311) problems.push(`registries.block 应有 1311 个，实际 ${reg.block?.length}`);
  }
  const comp = json(FILE_PATHS.itemComponents);
  if (comp && Object.keys(comp).length !== 1686) problems.push(`item_components 应有 1686 个物品，实际 ${Object.keys(comp).length}`);
  const blocks = json(FILE_PATHS.blocks);
  if (blocks && Object.keys(blocks).length !== 1311) problems.push(`blocks 应有 1311 个方块，实际 ${Object.keys(blocks).length}`);
  const zh = json(FILE_PATHS.langZhCn);
  if (zh) {
    if (Object.keys(zh).length < 8000) problems.push(`zh_cn 词条过少：${Object.keys(zh).length}`);
    if (zh['item.minecraft.diamond'] !== '钻石') problems.push('zh_cn 缺少 item.minecraft.diamond=钻石');
  }
  const pBlocks = json(FILE_PATHS.prismarineBlocks);
  if (pBlocks && pBlocks.length !== 1168) problems.push(`Prismarine blocks 应有 1168 个，实际 ${pBlocks.length}`);
  const pItems = json(FILE_PATHS.prismarineItems);
  if (pItems && pItems.length !== 1506) problems.push(`Prismarine items 应有 1506 个，实际 ${pItems.length}`);
  const dataRoot = path.join(RAW, 'mcmeta', 'data', 'minecraft');
  for (const [rel, expected] of [['tags/item', 241], ['tags/block', 318], ['recipe', 2107]]) {
    const d = path.join(dataRoot, rel);
    if (!fs.existsSync(d)) problems.push(`缺少 data/minecraft/${rel}`);
    else {
      const n = countFiles(d);
      if (n !== expected) problems.push(`data/minecraft/${rel} 应有 ${expected} 个 JSON，实际 ${n}`);
    }
  }
  if (problems.length) {
    console.error('❌ data/raw 校验失败：');
    for (const p of problems) console.error('  - ' + p);
    return false;
  }
  console.log(`✅ data/raw 完整：物品 1686 / 方块 1311 / 配方 JSON 2107 / 标签 241+318 / 中文词条 ${Object.keys(zh).length}`);
  return true;
}

function isComplete() {
  if (!fs.existsSync(path.join(RAW, FILE_PATHS.sources))) return false;
  try {
    validate();
    return true;
  } catch {
    return false;
  }
}

async function fetchBuffer(url, label, { retries = 4 } = {}) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'binary-minecraft-data-fetch/1.0' },
        signal: AbortSignal.timeout(90_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      console.log(`  ✓ ${label} (${(buf.length / 1024).toFixed(1)} KB)`);
      return buf;
    } catch (e) {
      lastErr = e;
      if (attempt < retries) {
        console.log(`  … ${label} 第 ${attempt} 次失败（${e.message}），重试中`);
        await new Promise((r) => setTimeout(r, 1200 * attempt));
      }
    }
  }
  throw new Error(`下载 ${label} 失败：${lastErr?.message}`);
}

async function download() {
  console.log('开始下载 Minecraft 26.4.1 原始数据（mcmeta + PrismarineJS 26.1）…');
  fs.mkdirSync(RAW, { recursive: true });
  const put = async (key, label) => {
    const buf = await fetchBuffer(SOURCES.urls[key], label);
    const dest = path.join(RAW, FILE_PATHS[key]);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
  };
  for (const [key, label] of [
    ['registries', 'registries.min.json'],
    ['itemComponents', 'item_components.min.json'],
    ['blocks', 'blocks.min.json'],
    ['langZhCn', 'zh_cn.json'],
    ['prismarineBlocks', 'Prismarine blocks.json'],
    ['prismarineItems', 'Prismarine items.json'],
  ]) {
    await put(key, label);
  }

  // 数据包（标签 + 配方）：下载 tarball 后在系统临时目录解包，只复制需要的目录
  console.log('  … 下载 mcmeta data tarball 并解包');
  const tarBuf = await fetchBuffer(SOURCES.urls.dataTar, 'mcmeta data.tar.gz');
  const tmpDir = path.join(os.tmpdir(), `binary-minecraft-fetch-${process.pid}`);
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  const tarPath = path.join(tmpDir, 'data.tar.gz');
  fs.writeFileSync(tarPath, tarBuf);
  const r = spawnSync('tar', ['-xzf', tarPath, '-C', tmpDir], { encoding: 'utf8' });
  if (r.error || r.status !== 0) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    throw new Error(`解包失败（需要系统自带 tar 命令）：${r.error?.message || r.stderr}`);
  }
  const top = fs.readdirSync(tmpDir).filter((n) => n !== 'data.tar.gz');
  let srcData = null;
  for (const name of top) {
    const cand = path.join(tmpDir, name, 'data', 'minecraft');
    if (fs.existsSync(cand)) {
      srcData = cand;
      break;
    }
  }
  if (!srcData) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    throw new Error('tarball 结构不符合预期（找不到 data/minecraft）');
  }
  const destData = path.join(RAW, 'mcmeta', 'data', 'minecraft');
  fs.rmSync(destData, { recursive: true, force: true });
  for (const rel of ['tags/item', 'tags/block', 'recipe']) {
    const src = path.join(srcData, rel);
    const dest = path.join(destData, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(src, dest, { recursive: true });
    console.log(`  ✓ data/minecraft/${rel} (${countFiles(dest)} 个 JSON)`);
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.writeFileSync(path.join(RAW, FILE_PATHS.sources), JSON.stringify({ ...SOURCES, fetchedAt: new Date().toISOString() }, null, 2) + '\n');
}

if (CHECK_ONLY) {
  process.exit(validate() ? 0 : 1);
} else if (!FORCE && isComplete()) {
  console.log('data/raw 已存在且校验通过，跳过下载（需要重新下载请加 --force）。');
} else {
  try {
    await download();
  } catch (e) {
    console.error('❌ ' + e.message);
    process.exit(1);
  }
  process.exit(validate() ? 0 : 1);
}
