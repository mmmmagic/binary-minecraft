// 问题库：二分树可以提出的所有“语义问题”。
// 每个问题都描述候选物品/方块的客观属性（来自 26.4.1 数据文件），
// 不依赖具体某一次对局。动态问题（字母定位、候选名单）由建树脚本即时生成。

export const COLOR_ORDER = [
  'white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink',
  'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black',
];

export const COLOR_NAME_ZH = {
  white: '白色', orange: '橙色', magenta: '品红色', light_blue: '淡蓝色',
  yellow: '黄色', lime: '黄绿色', pink: '粉红色', gray: '灰色', light_gray: '淡灰色',
  cyan: '青色', purple: '紫色', blue: '蓝色', brown: '棕色', green: '绿色',
  red: '红色', black: '黑色',
};

export const GROUP_LABELS = {
  data: '物品属性',
  recipe: '配方来源',
  tag: '标签分类',
  state: '方块状态',
  prop: '方块属性值',
  block: '方块属性',
  family: '主题系列',
  color: '颜色',
  variant: '形态变体',
  other: '其他',
  letter: '字母定位',
  list: '候选名单',
};

const ITEM_TAGS = [
  ['slabs', '它是台阶吗？'],
  ['stairs', '它是楼梯吗？'],
  ['walls', '它是墙吗？'],
  ['fences', '它是栅栏吗？'],
  ['fence_gates', '它是栅栏门吗？'],
  ['doors', '它是门类物品吗？'],
  ['trapdoors', '它是活板门类物品吗？'],
  ['buttons', '它是按钮类物品吗？'],
  ['signs', '它是告示牌物品吗？'],
  ['hanging_signs', '它是悬挂式告示牌物品吗？'],
  ['boats', '它是船或竹筏类物品吗？'],
  ['chest_boats', '它是运输船或运输竹筏吗？'],
  ['planks', '它是木板吗？'],
  ['logs', '它是原木、木头、菌柄或菌核类方块吗？'],
  ['leaves', '它是树叶吗？'],
  ['saplings', '它是树苗吗？'],
  ['flowers', '它是花吗（含高花与花簇）？'],
  ['small_flowers', '它是一格高的小花吗？'],
  ['stone_bricks', '它是某种石砖吗？'],
  ['wooden_buttons', '它是木质按钮吗？'],
  ['wooden_doors', '它是木质门吗？'],
  ['wooden_fences', '它是木质栅栏吗？'],
  ['wooden_pressure_plates', '它是木质压力板吗？'],
  ['wooden_shelves', '它是木质展示架吗？'],
  ['wooden_slabs', '它是木质台阶吗？'],
  ['wooden_stairs', '它是木质楼梯吗？'],
  ['wooden_trapdoors', '它是木质活板门吗？'],
  ['non_flammable_wood', '它是不可燃的木质方块（绯红木或诡异木）吗？'],
  ['logs_that_burn', '它是可燃烧的原木类方块吗？'],
  ['ores', '它是矿石吗？'],
  ['coal_ores', '它是煤矿石吗？'],
  ['iron_ores', '它是铁矿石吗？'],
  ['copper_ores', '它是铜矿石吗？'],
  ['gold_ores', '它是金矿石吗？'],
  ['redstone_ores', '它是红石矿石吗？'],
  ['emerald_ores', '它是绿宝石矿石吗？'],
  ['lapis_ores', '它是青金石矿石吗？'],
  ['diamond_ores', '它是钻石矿石吗？'],
  ['coals', '它是煤或木炭吗？'],
  ['meat', '它是肉类吗？'],
  ['fishes', '它是鱼吗？'],
  ['skulls', '它是头颅或头骨吗？'],
  ['beds', '它是床类物品吗？'],
  ['banners', '它是旗帜物品吗？'],
  ['candles', '它是蜡烛类物品吗？'],
  ['shulker_boxes', '它是潜影盒吗？'],
  ['bundles', '它是收纳袋吗？'],
  ['terracotta', '它是陶瓦吗？'],
  ['glazed_terracotta', '它是带釉陶瓦吗？'],
  ['concrete', '它是混凝土方块吗？'],
  ['concrete_powders', '它是混凝土粉末吗？'],
  ['wool', '它是羊毛吗？'],
  ['wool_carpets', '它是地毯吗？'],
  ['wool_slabs', '它是羊毛台阶吗？'],
  ['wool_stairs', '它是羊毛楼梯吗？'],
  ['concrete_slabs', '它是混凝土台阶吗？'],
  ['concrete_stairs', '它是混凝土楼梯吗？'],
  ['cushions', '它是坐垫吗？'],
  ['harnesses', '它是挽具吗？'],
  ['dyes', '它是染料吗？'],
  ['eggs', '它是鸡蛋类物品吗？'],
  ['arrows', '它是箭类物品吗？'],
  ['rails', '它是铁轨吗？'],
  ['metal_nuggets', '它是金属粒吗？'],
  ['trim_materials', '它可用作盔甲纹饰的染色材料吗？'],
  ['beacon_payment_items', '它能作为信标底座支付材料吗（铁、金、钻石、绿宝石或下界合金锭）？'],
  ['swords', '它是剑吗？'],
  ['pickaxes', '它是镐吗？'],
  ['axes', '它是斧吗？'],
  ['shovels', '它是锹吗？'],
  ['hoes', '它是锄吗？'],
  ['spears', '它是长矛吗？'],
  ['head_armor', '它是头盔吗？'],
  ['chest_armor', '它是胸甲吗？'],
  ['leg_armor', '它是护腿吗？'],
  ['foot_armor', '它是靴子吗？'],
  ['trimmable_armor', '它是可以添加盔甲纹饰的盔甲吗？'],
  ['piglin_loved', '猪灵会喜欢它吗？'],
  ['bookshelf_books', '它能放进书架里吗？'],
  ['lectern_books', '它能放在讲台上吗？'],
  ['decorated_pot_sherds', '它是陶片吗？'],
  ['loom_patterns', '它是织布机用的旗帜图案物品吗？'],
  ['copper', '它是铜块吗（含斑驳、风化、氧化与涂蜡变种）？'],
  ['copper_chests', '它是铜箱子吗？'],
  ['copper_golem_statues', '它是铜傀儡雕像吗？'],
  ['lightning_rods', '它是避雷针吗？'],
  ['dampens_vibrations', '放在地上能减弱幽匿振动吗？'],
  ['villager_plantable_seeds', '村民能种植它吗？'],
  ['creeper_igniters', '它能点燃苦力怕吗（打火石或火焰弹）？'],
  ['lanterns', '它是灯笼类物品吗？'],
];

const BLOCK_TAGS = [
  ['mineable/pickaxe', '它是用镐采集的方块吗？'],
  ['mineable/axe', '它是用斧采集的方块吗？'],
  ['mineable/shovel', '它是用锹采集的方块吗？'],
  ['mineable/hoe', '它是用锄采集的方块吗？'],
  ['needs_stone_tool', '它需要石质或更好的工具采集才会掉落吗？'],
  ['needs_iron_tool', '它需要铁质或更好的工具采集才会掉落吗？'],
  ['needs_diamond_tool', '它需要钻石质或更好的工具采集才会掉落吗？'],
  ['crops', '它是农作物或作物茎方块吗？'],
  ['coral_blocks', '它是活着的珊瑚块吗（管珊瑚、脑纹珊瑚等）？'],
  ['coral_plants', '它是活着的珊瑚丛吗？'],
  ['wall_corals', '它是活着的墙上珊瑚扇吗？'],
  ['ice', '它是冰类方块吗（含浮冰、蓝冰、霜冰等）？'],
  ['fire', '它是火方块吗（普通火或灵魂火）？'],
  ['portals', '它是传送门类方块吗（下界传送门、末地传送门或末地折跃门）？'],
  ['beacon_base_blocks', '它能作为信标基座方块吗（铁块、金块、钻石块、绿宝石块或下界合金块）？'],
  ['pressure_plates', '它是压力板方块吗？'],
  ['all_signs', '它是告示牌方块吗（含立式、墙式与悬挂式）？'],
  ['standing_signs', '它是立在地上的告示牌方块吗？'],
  ['wall_signs', '它是墙上的告示牌方块吗？'],
  ['ceiling_hanging_signs', '它是挂在天花板下的悬挂式告示牌方块吗？'],
  ['wall_hanging_signs', '它是挂在墙上的悬挂式告示牌方块吗？'],
  ['anvil', '它是铁砧类方块吗？'],
  ['cauldrons', '它是炼药锅类方块吗？'],
  ['campfires', '它是营火方块吗？'],
  ['replaceable', '它是可以被直接替换掉的方块吗（如空气、草、雪层）？'],
  ['climbable', '它是可以攀爬的方块吗（如梯子、藤蔓、脚手架）？'],
  ['dragon_immune', '它是末影龙无法破坏的方块吗？'],
  ['wither_immune', '它是凋灵无法破坏的方块吗？'],
  ['flower_pots', '它是花盆或盆栽方块吗？'],
  ['candle_cakes', '它是插着蜡烛的蛋糕方块吗？'],
  ['beds', '它是床方块吗？'],
  ['banners', '它是旗帜方块吗（含立式与墙式）？'],
  ['dirt', '它是泥土类方块吗（泥土、沙土或缠根泥土）？'],
  ['sand', '它是沙子类方块吗（沙子、红沙或可疑的沙）？'],
  ['snow', '它是雪类方块吗（雪、雪块或细雪）？'],
  ['mud', '它是泥巴类方块吗（泥巴或沾泥的红树根）？'],
];

const WOODS = [
  ['oak', '橡木', (c, has) => has('oak') && !has('dark') && !has('pale')],
  ['dark_oak', '深色橡木', (c, has) => has('dark') && has('oak')],
  ['pale_oak', '苍白橡木', (c, has) => has('pale') && has('oak')],
  ['spruce', '云杉木', (c, has) => has('spruce')],
  ['birch', '白桦木', (c, has) => has('birch')],
  ['jungle', '丛林木', (c, has) => has('jungle')],
  ['acacia', '金合欢木', (c, has) => has('acacia')],
  ['mangrove', '红树木', (c, has) => has('mangrove')],
  ['cherry', '樱花木', (c, has) => has('cherry')],
  ['poplar', '杨木', (c, has) => has('poplar')],
  ['crimson', '绯红木（下界）', (c, has) => has('crimson')],
  ['warped', '诡异木（下界）', (c, has) => has('warped')],
  ['bamboo', '竹', (c, has) => has('bamboo')],
];

// 盆栽分类（按实际 potted_* ID 动态归类，保证不遗漏）
const POTTED_TREE = new Set([
  'oak_sapling', 'spruce_sapling', 'birch_sapling', 'jungle_sapling', 'acacia_sapling',
  'dark_oak_sapling', 'pale_oak_sapling', 'cherry_sapling', 'poplar_sapling',
  'mangrove_propagule', 'azalea_bush', 'flowering_azalea_bush', 'bamboo',
  'crimson_fungus', 'warped_fungus',
]);
const POTTED_FLOWER = new Set([
  'allium', 'azure_bluet', 'blue_orchid', 'closed_eyeblossom', 'cornflower', 'dandelion',
  'golden_dandelion', 'lily_of_the_valley', 'open_eyeblossom', 'orange_tulip',
  'oxeye_daisy', 'pink_tulip', 'poppy', 'red_tulip', 'torchflower', 'white_tulip', 'wither_rose',
]);
const POTTED_MUSHROOM = new Set(['brown_mushroom', 'red_mushroom']);
const POTTED_TULIP = new Set(['red_tulip', 'orange_tulip', 'white_tulip', 'pink_tulip']);
const POTTED_EYEBLOSSOM = new Set(['open_eyeblossom', 'closed_eyeblossom']);
const POTTED_DANDELION = new Set(['dandelion', 'golden_dandelion']);
const POTTED_ROOTS = new Set(['crimson_roots', 'warped_roots']);
const POTTED_AZALEA = new Set(['azalea_bush', 'flowering_azalea_bush']);

function comp(c, key) {
  return c.comp ? c.comp[key] : undefined;
}

export function buildQuestions(cands) {
  const qs = [];
  const add = (id, group, text, fn, known = null) => qs.push({ id, group, text, fn, known });

  const has = (c, t) => c.tset.has(t);
  const seq = (c, ...parts) => {
    const tk = c.tokens;
    outer: for (let i = 0; i + parts.length <= tk.length; i++) {
      for (let j = 0; j < parts.length; j++) if (tk[i + j] !== parts[j]) continue outer;
      return true;
    }
    return false;
  };
  const ends = (c, suffix) => c.id.endsWith(suffix);
  const isCopper = (c) => has(c, 'copper') || seq(c, 'lightning', 'rod');

  // ---------- 1. 基础存在形式与堆叠 ----------
  add('base:block', 'data', '它对应一个可以放置的方块吗（方块本身或其某个状态）？', (c) => c.isBlock);
  add('base:item', 'data', '它是物品形态的候选吗（能在背包或创造物品栏里找到，而不是某个方块状态）？', (c) => c.isItem);
  add('data:stack1', 'data', '它是物品，且一组只能放 1 个吗？', (c) => c.isItem && comp(c, 'max_stack_size') === 1);
  add('data:stack16', 'data', '它是物品，且一组最多只能放 16 个吗（如雪球、鸡蛋、末影珍珠）？', (c) => c.isItem && comp(c, 'max_stack_size') === 16);
  add('data:stack64', 'data', '它是物品，且一组能堆叠到 64 个吗？', (c) => c.isItem && comp(c, 'max_stack_size') === 64);
  add('data:durability', 'data', '它是有耐久度的物品吗（使用时消耗耐久）？', (c) => !!comp(c, 'max_damage'));
  add('data:durability1000', 'data', '它的最大耐久度不低于 1000 吗？', (c) => (comp(c, 'max_damage') || 0) >= 1000);
  add('data:rarity_not_common', 'data', '它是稀有度高于普通的物品吗（uncommon、rare 或 epic）？', (c) => c.isItem && !!comp(c, 'rarity') && comp(c, 'rarity') !== 'common');
  add('data:rarity_uncommon', 'data', '它是稀有度为罕见（uncommon）的物品吗？', (c) => comp(c, 'rarity') === 'uncommon');
  add('data:rarity_rare', 'data', '它是稀有度为稀有（rare）的物品吗？', (c) => comp(c, 'rarity') === 'rare');
  add('data:rarity_epic', 'data', '它是稀有度为史诗（epic）的物品吗？', (c) => comp(c, 'rarity') === 'epic');
  add('data:rarity_rare_plus', 'data', '它是稀有或史诗品质的物品吗？', (c) => ['rare', 'epic'].includes(comp(c, 'rarity')));

  // ---------- 2. 物品组件 ----------
  add('comp:food', 'data', '它是可以吃的食物吗？', (c) => !!comp(c, 'food'));
  add('comp:food_nutrition6', 'data', '食用后能恢复至少 6 点饥饿值的食物吗？', (c) => !!comp(c, 'food') && comp(c, 'food').nutrition >= 6);
  add('comp:food_always', 'data', '它是即使不饿也能随时食用的食物吗？', (c) => !!(comp(c, 'food') && comp(c, 'food').can_always_eat));
  add('comp:food_effects', 'data', '它食用后会固定产生特殊效果吗（如回血、防火、传送）？', (c) => !!(comp(c, 'food') && Array.isArray(comp(c, 'consumable')?.on_consume_effects) && comp(c, 'consumable').on_consume_effects.length > 0));
  add('comp:tool', 'data', '它是工具或武器类物品吗（剑、镐、斧、锹、锄、重锤、剪刀、三叉戟）？', (c) => !!comp(c, 'tool'));
  add('comp:fuel', 'data', '它能放进熔炉当燃料吗？', (c) => !!comp(c, 'cooking_fuel'));
  add('comp:compostable', 'data', '它能放进堆肥桶堆肥吗？', (c) => !!comp(c, 'compostable'));
  add('comp:enchantable', 'data', '它能在附魔台上附魔吗（如书、弓、弩、钓鱼竿、盔甲、工具与长矛）？', (c) => !!comp(c, 'enchantable'));
  add('comp:repairable', 'data', '它可以在铁砧上用材料修复吗（如工具、武器、盔甲、鞘翅、盾牌、狼铠）？', (c) => !!comp(c, 'repairable'));
  add('comp:container', 'data', '它是容器类物品或方块吗（如箱子、潜影盒、木桶、熔炉、漏斗、展示架、营火）？', (c) => !!comp(c, 'container'));
  add('comp:jukebox', 'data', '它是音乐唱片吗？', (c) => !!comp(c, 'jukebox_playable'));
  add('comp:potion', 'data', '它是药水类物品吗（药水、喷溅药水、滞留药水或药箭）？', (c) => !!comp(c, 'potion_contents'));
  add('comp:map', 'data', '它是地图类物品吗（含藏宝图）？', (c) => !!comp(c, 'map_decorations'));
  add('comp:spawn_egg', 'data', '它是刷怪蛋吗？', (c) => ends(c, '_spawn_egg'));
  add('comp:bucket', 'data', '它是桶类物品吗（空桶或装着东西的桶）？', (c) => c.id === 'bucket' || ends(c, '_bucket'));
  add('comp:minecart', 'data', '它是矿车吗？', (c) => ends(c, '_minecart'));
  add('comp:smithing_template', 'data', '它是锻造模板吗？', (c) => ends(c, '_smithing_template'));
  add('comp:animal_armor', 'data', '它是动物护甲吗（马铠、鹦鹉螺铠或狼铠）？', (c) => ends(c, '_horse_armor') || ends(c, '_nautilus_armor') || c.id === 'wolf_armor');
  add('comp:shield', 'data', '它是盾牌吗？', (c) => c.id === 'shield');
  add('comp:elytra', 'data', '它是鞘翅吗？', (c) => c.id === 'elytra');
  add('comp:crossbow', 'data', '它是弩吗？', (c) => c.id === 'crossbow');
  add('comp:fishing_rod', 'data', '它是钓鱼竿（或胡萝卜钓竿、诡异菌钓竿）吗？', (c) => ['fishing_rod', 'carrot_on_a_stick', 'warped_fungus_on_a_stick'].includes(c.id));
  add('comp:glint', 'data', '它自带附魔光效吗（如附魔书、附魔金苹果、末影水晶）？', (c) => !!comp(c, 'enchantment_glint_override'));
  add('comp:damage_resistant', 'data', '它能抵抗火焰或岩浆的伤害吗（下界合金类物品）？', (c) => !!comp(c, 'damage_resistant'));
  add('comp:use_remainder', 'data', '它使用后会留下容器吗（如碗、桶或玻璃瓶）？', (c) => !!comp(c, 'use_remainder'));
  add('comp:trim_material', 'data', '它能作为盔甲纹饰的染色材料吗？', (c) => !!comp(c, 'provides_trim_material'));
  add('comp:banner_pattern_item', 'data', '它是可以制作旗帜图案的物品吗？', (c) => !!comp(c, 'provides_banner_patterns'));

  // ---------- 3. 配方 ----------
  add('recipe:all', 'recipe', '它有配方可以制作出来吗（含合成、烧炼、切石、锻造、酿造等）？', (c) => c.recipes.has('all'));
  add('recipe:crafting', 'recipe', '它有任何合成配方吗（含工作台、合成器等）？', (c) => c.recipes.has('crafting'));
  add('recipe:workbench', 'recipe', '它能通过工作台合成获得吗（有序或无序配方）？', (c) => c.recipes.has('craftingTable'));
  add('recipe:cooking', 'recipe', '它能通过烧炼、烟熏、营火或高炉烹饪获得吗？', (c) => c.recipes.has('cooking'));
  add('recipe:smelting', 'recipe', '它能通过在熔炉里烧炼获得吗？', (c) => c.recipes.has('smelting'));
  add('recipe:smoking', 'recipe', '它能通过烟熏炉烟熏获得吗？', (c) => c.recipes.has('smoking'));
  add('recipe:blasting', 'recipe', '它能通过高炉烧炼获得吗？', (c) => c.recipes.has('blasting'));
  add('recipe:stonecutting', 'recipe', '它能用切石机切出来吗？', (c) => c.recipes.has('stonecutting'));
  add('recipe:smithing', 'recipe', '它能在锻造台用锻造配方获得吗（升级或纹饰）？', (c) => c.recipes.has('smithing'));
  add('recipe:brewing', 'recipe', '它能通过酿造台酿造出来吗（如药水、喷溅药水）？', (c) => c.recipes.has('brewing'));

  // ---------- 4. 标签 ----------
  for (const [tag, text] of ITEM_TAGS) add('itag:' + tag, 'tag', text, (c) => c.tagsI.has(tag));
  for (const [tag, text] of BLOCK_TAGS) add('btag:' + tag, 'tag', text, (c) => c.tagsB.has(tag));

  // ---------- 5. 方块状态属性（mcmeta blocks.json，覆盖全部 1311 个方块） ----------
  add('state:waterlogged', 'state', '它是方块状态，且该方块可以含水（具有 waterlogged 属性）吗？', (c) => c.form === 'state' && c.states.has('waterlogged'));
  add('state:facing', 'state', '它是方块状态，且该方块有朝向（具有 facing 属性，如楼梯、门、熔炉）吗？', (c) => c.form === 'state' && c.states.has('facing'));
  add('state:half', 'state', '它是方块状态，且该方块有上半/下半（具有 half 属性，如台阶、门、活板门）吗？', (c) => c.form === 'state' && c.states.has('half'));
  add('state:powered', 'state', '它是方块状态，且该方块会被红石充能（具有 powered 属性，如门、活板门、铁轨）吗？', (c) => c.form === 'state' && c.states.has('powered'));
  add('state:shape', 'state', '它是方块状态，且该方块的形状会随周围变化（具有 shape 属性，如楼梯、铁轨）吗？', (c) => c.form === 'state' && c.states.has('shape'));
  add('state:axis', 'state', '它是方块状态，且该方块沿某个坐标轴放置（具有 axis 属性，如原木、紫颂植株）吗？', (c) => c.form === 'state' && c.states.has('axis'));
  add('state:open', 'state', '它是方块状态，且该方块有打开/关闭状态（如门、活板门、栅栏门）吗？', (c) => c.form === 'state' && c.states.has('open'));
  add('state:lit', 'state', '它是方块状态，且该方块有点燃/点亮状态（如熔炉、营火、红石灯、蜡烛）吗？', (c) => c.form === 'state' && c.states.has('lit'));
  add('state:age', 'state', '它是方块状态，且该方块有生长阶段或年龄（如农作物、树苗、竹子、火）吗？', (c) => c.form === 'state' && c.states.has('age'));

  // ---------- 6. 方块物理属性（PrismarineJS 26.1；仅当子集内所有候选都有数据时可用） ----------
  const bk = (c) => c.block;
  add('block:light', 'block', '它会发光吗（方块亮度大于 0）？', (c) => !!c.block && c.block.emitLight > 0, bk);
  add('block:hardness0', 'block', '它是徒手就能瞬间破坏的方块吗（硬度为 0）？', (c) => !!c.block && c.block.hardness === 0, bk);
  add('block:hardness_negative', 'block', '它在生存模式下无法破坏吗（硬度为负，如基岩、屏障、命令方块）？', (c) => !!c.block && c.block.hardness < 0, bk);
  add('block:soft', 'block', '它是低硬度方块吗（硬度大于 0 且不超过 0.5，如泥土、沙子、树叶、玻璃、雪块、地毯）？', (c) => !!c.block && c.block.hardness > 0 && c.block.hardness <= 0.5, bk);
  add('block:hard', 'block', '它是高硬度方块吗（硬度不低于 10，如黑曜石、哭泣的黑曜石、远古残骸）？', (c) => !!c.block && c.block.diggable && c.block.hardness >= 10 && !['water', 'lava'].includes(c.id), bk);
  add('block:blast', 'block', '它几乎不能被爆炸破坏吗（爆炸抗性不低于 1200，如黑曜石、附魔台、铁砧）？', (c) => !!c.block && c.block.resistance >= 1200, bk);
  add('block:undiggable', 'block', '它是不可挖掘的方块吗（如基岩、屏障、命令方块；不含水和熔岩）？', (c) => !!c.block && !c.block.diggable, bk);

  // ---------- 7. 颜色 ----------
  const COLOR_EXCLUDE = new Set(['red_mushroom', 'brown_mushroom']);
  const colorOf = (c) => {
    if (COLOR_EXCLUDE.has(c.id)) return null;
    for (const col of COLOR_ORDER) if (c.id.startsWith(col + '_')) return col;
    return null;
  };
  for (const col of COLOR_ORDER) {
    add('color:' + col, 'color', `它是${COLOR_NAME_ZH[col]}的颜色变种吗（ID 以 ${col}_ 开头）？`, (c) => colorOf(c) === col);
  }
  const COLOR_GROUPS = {
    warm: { set: ['red', 'orange', 'yellow', 'pink', 'brown'], label: '暖色系（红、橙、黄、粉、棕）' },
    neutral: { set: ['white', 'gray', 'light_gray', 'black'], label: '无彩色系（白、灰、淡灰、黑）' },
    cool: { set: ['lime', 'green', 'cyan', 'light_blue', 'blue', 'purple', 'magenta'], label: '冷色系（黄绿、绿、青、淡蓝、蓝、紫、品红）' },
    red_orange: { set: ['red', 'orange'], label: '红色或橙色' },
    warm_rest: { set: ['yellow', 'pink', 'brown'], label: '黄色、粉红色或棕色' },
    neutral_light: { set: ['white', 'light_gray', 'gray'], label: '白色、淡灰色或灰色' },
    cool_green: { set: ['lime', 'green', 'cyan'], label: '黄绿色、绿色或青色' },
    cool_blue: { set: ['light_blue', 'blue', 'purple', 'magenta'], label: '淡蓝色、蓝色、紫色或品红色' },
  };
  for (const [k, g] of Object.entries(COLOR_GROUPS)) {
    add('colorgrp:' + k, 'color', `它是${g.label}的颜色变种吗？`, (c) => g.set.includes(colorOf(c)));
  }

  // ---------- 8. 形态变体 ----------
  const VARIANTS = {
    polished: ['它是磨制（polished）变种吗？', (c) => has(c, 'polished')],
    cut: ['它是切制（cut）变种吗？', (c) => has(c, 'cut')],
    chiseled: ['它是雕纹（chiseled）变种吗？', (c) => has(c, 'chiseled')],
    smooth: ['它是平滑（smooth）变种吗？', (c) => has(c, 'smooth')],
    brick: ['它是砖类方块或砖类物品吗（名字含 brick 或 bricks）？', (c) => has(c, 'brick') || has(c, 'bricks')],
    cracked: ['它是裂纹（cracked）变种吗？', (c) => has(c, 'cracked')],
    mossy: ['它是苔藓（mossy）变种吗？', (c) => has(c, 'mossy')],
    pillar: ['它是柱（pillar）类方块吗？', (c) => has(c, 'pillar')],
    tiles: ['它是瓦（tiles / tile）类方块吗？', (c) => has(c, 'tiles') || has(c, 'tile')],
    mosaic: ['它是马赛克（mosaic）方块吗？', (c) => has(c, 'mosaic')],
    stripped: ['它是去皮（stripped）木头或原木吗？', (c) => has(c, 'stripped')],
    raw: ['它是粗矿或粗矿块吗（名字含 raw）？', (c) => has(c, 'raw')],
    mushroom: ['它是蘑菇吗（红色或棕色的蘑菇，不含盆栽）？', (c) => has(c, 'mushroom') && !has(c, 'stew') && !has(c, 'block') && !has(c, 'stem') && !has(c, 'potted')],
    exposed: ['它是斑驳（exposed）阶段的铜制品吗？', (c) => isCopper(c) && has(c, 'exposed')],
    weathered: ['它是风化（weathered）阶段的铜制品吗？', (c) => isCopper(c) && has(c, 'weathered')],
    oxidized: ['它是氧化（oxidized）阶段的铜制品吗？', (c) => isCopper(c) && has(c, 'oxidized')],
    waxed: ['它是涂蜡的铜制品吗（名字含 waxed）？', (c) => has(c, 'waxed')],
    unwaxed: ['它是没有涂蜡的铜块或铜制功能方块吗？', (c) => c.isBlock && isCopper(c) && !has(c, 'waxed') && !has(c, 'ore') && !has(c, 'raw')],
    cut_copper: ['它是切制铜系列（cut copper）吗？', (c) => has(c, 'cut') && isCopper(c)],
    copper_bulb: ['它是铜灯（copper bulb）吗？', (c) => has(c, 'bulb') && isCopper(c)],
    creeper_disc: ['它是苦力怕被骷髅射杀时掉落的音乐唱片吗？', (c) => c.tagsI.has('creeper_drop_music_discs')],
  };
  for (const [k, [text, fn]] of Object.entries(VARIANTS)) add('variant:' + k, 'variant', text, fn);

  // ---------- 9. 主题系列（名字派生的家族） ----------
  for (const [k, label, fn] of WOODS) add('wood:' + k, 'family', `它属于${label}系列吗？`, (c) => fn(c, (t) => has(c, t)));

  const FAMILIES = {
    copper: ['它和铜有关吗（如铜矿石、铜锭、铜块、铜制装备或避雷针）？', (c) => isCopper(c)],
    amethyst: ['它和紫水晶有关吗？', (c) => has(c, 'amethyst')],
    quartz: ['它和石英有关吗？', (c) => has(c, 'quartz')],
    prismarine: ['它和海晶石有关吗？', (c) => has(c, 'prismarine')],
    purpur: ['它和紫珀有关吗？', (c) => has(c, 'purpur')],
    cinnabar: ['它和朱砂有关吗？', (c) => has(c, 'cinnabar')],
    sulfur: ['它和硫黄有关吗？', (c) => has(c, 'sulfur')],
    calcite: ['它和方解石有关吗？', (c) => has(c, 'calcite')],
    ice: ['它和冰有关吗（名字含 ice，如冰、浮冰、冰砖、冰晶）？', (c) => has(c, 'ice')],
    packed_ice: ['它是浮冰（packed ice）系列吗？', (c) => seq(c, 'packed', 'ice')],
    snow: ['它和雪有关吗（名字含 snow，且不是雪傀儡刷怪蛋）？', (c) => has(c, 'snow') && !has(c, 'spawn')],
    glass: ['它是玻璃或玻璃板吗？', (c) => c.tokens.at(-1) === 'glass' || seq(c, 'glass', 'pane')],
    deepslate: ['它和深板岩有关吗？', (c) => has(c, 'deepslate')],
    blackstone: ['它和黑石有关吗？', (c) => has(c, 'blackstone')],
    sandstone: ['它和砂岩有关吗？', (c) => has(c, 'sandstone')],
    netherrack: ['它是下界岩吗？', (c) => has(c, 'netherrack')],
    end_stone: ['它是末地石或末地石制品吗？', (c) => seq(c, 'end', 'stone')],
    sculk: ['它和幽匿有关吗？', (c) => has(c, 'sculk')],
    dripstone: ['它和滴水石有关吗？', (c) => has(c, 'dripstone')],
    mud: ['它和泥巴有关吗？', (c) => has(c, 'mud')],
    resin: ['它和树脂有关吗？', (c) => has(c, 'resin')],
    tuff: ['它和凝灰岩有关吗？', (c) => has(c, 'tuff')],
    honey: ['它和蜂蜜有关吗？', (c) => has(c, 'honey') || has(c, 'honeycomb') || has(c, 'beehive') || has(c, 'bee_nest')],
    slime: ['它和黏液有关吗？', (c) => has(c, 'slime')],
    magma: ['它和岩浆膏或岩浆块有关吗？', (c) => has(c, 'magma')],
    blaze: ['它和烈焰有关吗？', (c) => has(c, 'blaze')],
    ender: ['它和末影有关吗？', (c) => has(c, 'ender') || has(c, 'enderman')],
    chorus: ['它和紫颂有关吗？', (c) => has(c, 'chorus')],
    iron: ['它和铁有关吗（名字含 iron，如铁矿石、铁锭、铁块、铁栏杆、铁门、铁制装备）？', (c) => has(c, 'iron')],
    gold: ['它和黄金有关吗（名字含 gold 或 golden，如金矿石、金锭、金块、金苹果、金质装备）？', (c) => has(c, 'gold') || has(c, 'golden')],
    diamond: ['它和钻石有关吗（如钻石矿石、钻石、钻石块、钻石制装备）？', (c) => has(c, 'diamond')],
    netherite: ['它是下界合金系列吗（名字含 netherite，如下界合金锭、下界合金块、下界合金装备）？', (c) => has(c, 'netherite')],
    redstone: ['它和红石有关吗（如红石粉、红石矿石、红石块、红石火把、红石灯、红石线）？', (c) => has(c, 'redstone')],
    lapis: ['它和青金石有关吗（青金石、青金石矿石、青金石块）？', (c) => has(c, 'lapis')],
    emerald: ['它和绿宝石有关吗（绿宝石、绿宝石矿石、绿宝石块）？', (c) => has(c, 'emerald')],
    coal: ['它和煤有关吗（煤、木炭、煤矿石、煤炭块）？', (c) => has(c, 'coal') || has(c, 'charcoal')],
    leather: ['它和皮革有关吗（皮革、皮革盔甲、皮革马铠）？', (c) => has(c, 'leather')],
    chainmail: ['它是锁链盔甲吗（头盔、胸甲、护腿或靴子）？', (c) => has(c, 'chainmail')],
    granite: ['它和花岗岩有关吗？', (c) => has(c, 'granite')],
    diorite: ['它和闪长岩有关吗？', (c) => has(c, 'diorite')],
    andesite: ['它和安山岩有关吗？', (c) => has(c, 'andesite')],
    cobblestone: ['它是圆石类方块吗（含深板岩圆石）？', (c) => has(c, 'cobblestone') || (has(c, 'cobbled') && has(c, 'deepslate'))],
    basalt: ['它和玄武岩有关吗？', (c) => has(c, 'basalt')],
    nether_bricks: ['它是下界砖类方块吗？', (c) => has(c, 'nether') && (has(c, 'brick') || has(c, 'bricks'))],
    coral: ['它是珊瑚或珊瑚相关方块吗（含失活的珊瑚）？', (c) => has(c, 'coral')],
    dead_coral: ['它是失活的珊瑚方块吗？', (c) => has(c, 'dead') && has(c, 'coral')],
    soul: ['它和灵魂有关吗（名字含 soul，如灵魂沙、灵魂火）？', (c) => has(c, 'soul')],
  };
  for (const [k, [text, fn]] of Object.entries(FAMILIES)) add('family:' + k, 'family', text, fn);

  // ---------- 10. 盆栽细分类 ----------
  const pottedTargets = new Set(cands.filter((c) => c.id.startsWith('potted_')).map((c) => c.id.slice(7)));
  const otherTargets = [...pottedTargets].filter((t) => !POTTED_TREE.has(t) && !POTTED_FLOWER.has(t) && !POTTED_MUSHROOM.has(t));
  const POTTED_OTHER = new Set(otherTargets);
  // 检查明确的盆栽目标是否都在候选列表里（防止拼写错误）
  for (const t of [...POTTED_TREE, ...POTTED_FLOWER, ...POTTED_MUSHROOM, ...POTTED_OTHER]) {
    if (!pottedTargets.has(t)) throw new Error('盆栽目标不存在：potted_' + t);
  }
  const potted = (set) => (c) => c.id.startsWith('potted_') && set.has(c.id.slice(7));
  add('potted:tree', 'family', '它是盆栽的树苗或菌类（可以长成树或巨型菌）吗？', potted(POTTED_TREE));
  add('potted:flower', 'family', '它是盆栽的花卉吗？', potted(POTTED_FLOWER));
  add('potted:mushroom', 'family', '它是盆栽的蘑菇（棕色或红色）吗？', potted(POTTED_MUSHROOM));
  add('potted:other', 'family', '它是盆栽的仙人掌、灌木、蕨或菌索吗？', potted(POTTED_OTHER));
  add('potted:tulip', 'family', '它是盆栽的郁金香吗？', potted(POTTED_TULIP));
  add('potted:eyeblossom', 'family', '它是盆栽的眼眸花吗？', potted(POTTED_EYEBLOSSOM));
  add('potted:dandelion', 'family', '它是盆栽的蒲公英（含金蒲公英）吗？', potted(POTTED_DANDELION));
  add('potted:roots', 'family', '它是盆栽的菌索（绯红或诡异）吗？', potted(POTTED_ROOTS));
  add('potted:azalea', 'family', '它是盆栽的杜鹃花丛吗？', potted(POTTED_AZALEA));

  return qs;
}
