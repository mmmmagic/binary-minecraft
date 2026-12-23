// Chinese labels and formatting helpers for Minecraft block-state properties.
// Pure data + string helpers; shared by build scripts, the CLI and (via
// public/data/state-labels.json) the browser app.

export const PROP_ZH = {
  waterlogged: '含水',
  facing: '朝向',
  half: '半格',
  powered: '充能',
  type: '类型',
  shape: '形状',
  east: '东侧连接',
  north: '北侧连接',
  south: '南侧连接',
  west: '西侧连接',
  axis: '轴向',
  open: '打开',
  lit: '点亮',
  rotation: '旋转',
  up: '上方连接',
  age: '年龄',
  hinge: '铰链',
  face: '附着面',
  occupied: '占用',
  part: '部件',
  candles: '蜡烛数',
  attached: '附着',
  distance: '距离',
  persistent: '持久',
  in_wall: '贴墙',
  side_chain: '侧链',
  stage: '阶段',
  hanging: '悬挂',
  copper_golem_pose: '铜傀儡姿态',
  down: '下方连接',
  power: '红石强度',
  level: '液面高度',
  conditional: '条件模式',
  mode: '模式',
  triggered: '触发',
  snowy: '覆雪',
  thickness: '厚度',
  vertical_direction: '垂直方向',
  honey_level: '蜂蜜等级',
  sculk_sensor_phase: '感测相位',
  signal_fire: '信号火',
  berries: '浆果',
  orientation: '结构朝向',
  bottom: '底部',
  flower_amount: '花朵数',
  extended: '伸出',
  hatch: '孵化进度',
  dusted: '刷扫进度',
  ominous: '不祥',
  leaves: '叶片',
  attachment: '附着方式',
  tilt: '倾斜',
  has_bottle_0: '药水槽 0',
  has_bottle_1: '药水槽 1',
  has_bottle_2: '药水槽 2',
  drag: '阻力',
  bites: '已咬口数',
  slot_0_occupied: '槽位 0 占用',
  slot_1_occupied: '槽位 1 占用',
  slot_2_occupied: '槽位 2 占用',
  slot_3_occupied: '槽位 3 占用',
  slot_4_occupied: '槽位 4 占用',
  slot_5_occupied: '槽位 5 占用',
  crafting: '合成中',
  creaking_heart_state: '嘎枝之心状态',
  natural: '自然生成',
  inverted: '倒置',
  cracked: '开裂',
  hydration: '保湿',
  eye: '末影之眼',
  moisture: '湿润度',
  enabled: '启用',
  has_record: '唱片',
  playlist_mode: '播放列表模式',
  segment_amount: '节数',
  has_book: '书',
  instrument: '乐器',
  note: '音符',
  tip: '尖端',
  short: '缩短',
  potent_sulfur_state: '强化硫黄状态',
  delay: '延迟',
  locked: '锁定',
  charges: '充能次数',
  bloom: '盛开',
  can_summon: '可召唤',
  shrieking: '尖啸',
  pickles: '海泡菜数',
  layers: '层数',
  unstable: '不稳定',
  trial_spawner_state: '试炼刷怪笼状态',
  disarmed: '解除武装',
  eggs: '蛋数',
  vault_state: '宝库状态',
};

// Value labels are per-property because e.g. "true" or "top" mean different
// things for different properties. Unmapped values fall back to "是"/"否"
// for booleans and the raw value otherwise.
export const VALUE_ZH = {
  waterlogged: { true: '含水', false: '不含水' },
  powered: { true: '已充能', false: '未充能' },
  open: { true: '打开', false: '关闭' },
  lit: { true: '点亮', false: '熄灭' },
  attached: { true: '已附着', false: '未附着' },
  persistent: { true: '持久', false: '非持久' },
  in_wall: { true: '贴墙', false: '不贴墙' },
  hanging: { true: '悬挂', false: '未悬挂' },
  conditional: { true: '有条件', false: '无条件' },
  triggered: { true: '已触发', false: '未触发' },
  snowy: { true: '覆雪', false: '无雪' },
  signal_fire: { true: '信号火', false: '普通火' },
  berries: { true: '有浆果', false: '无浆果' },
  bottom: { true: '有底部', false: '无底部' },
  extended: { true: '伸出', false: '收回' },
  ominous: { true: '不祥', false: '普通' },
  drag: { true: '有阻力', false: '无阻力' },
  crafting: { true: '合成中', false: '待机' },
  natural: { true: '自然生成', false: '人为放置' },
  inverted: { true: '倒置', false: '正常' },
  cracked: { true: '开裂', false: '完好' },
  eye: { true: '有眼', false: '无眼' },
  enabled: { true: '启用', false: '停用' },
  has_record: { true: '有唱片', false: '无唱片' },
  playlist_mode: { true: '播放列表模式', false: '单曲模式' },
  has_book: { true: '有书', false: '无书' },
  tip: { true: '是', false: '否' },
  short: { true: '是', false: '否' },
  locked: { true: '锁定', false: '未锁定' },
  bloom: { true: '盛开', false: '未开' },
  can_summon: { true: '可召唤', false: '不可召唤' },
  shrieking: { true: '尖啸', false: '安静' },
  unstable: { true: '不稳定', false: '稳定' },
  disarmed: { true: '已解除', false: '正常' },
  has_bottle_0: { true: '有瓶', false: '空' },
  has_bottle_1: { true: '有瓶', false: '空' },
  has_bottle_2: { true: '有瓶', false: '空' },
  slot_0_occupied: { true: '已占用', false: '空' },
  slot_1_occupied: { true: '已占用', false: '空' },
  slot_2_occupied: { true: '已占用', false: '空' },
  slot_3_occupied: { true: '已占用', false: '空' },
  slot_4_occupied: { true: '已占用', false: '空' },
  slot_5_occupied: { true: '已占用', false: '空' },
  facing: { north: '北', south: '南', west: '西', east: '东', up: '上', down: '下' },
  half: { top: '上半', bottom: '下半', upper: '上半', lower: '下半' },
  type: { top: '上半', bottom: '下半', double: '双层', single: '单格', left: '左', right: '右', normal: '普通', sticky: '黏性' },
  shape: { straight: '直', inner_left: '内左', inner_right: '内右', outer_left: '外左', outer_right: '外右', north_south: '南北向', east_west: '东西向', ascending_north: '北高', ascending_south: '南高', ascending_east: '东高', ascending_west: '西高' },
  axis: { x: 'X 轴', y: 'Y 轴', z: 'Z 轴' },
  east: { true: '连接', false: '不连接', none: '无', low: '低', tall: '高', up: '上', side: '侧' },
  north: { true: '连接', false: '不连接', none: '无', low: '低', tall: '高', up: '上', side: '侧' },
  south: { true: '连接', false: '不连接', none: '无', low: '低', tall: '高', up: '上', side: '侧' },
  west: { true: '连接', false: '不连接', none: '无', low: '低', tall: '高', up: '上', side: '侧' },
  up: { true: '是', false: '否' },
  down: { true: '是', false: '否' },
  hinge: { left: '左', right: '右' },
  face: { floor: '地面', wall: '墙面', ceiling: '天花板' },
  part: { head: '头部', foot: '尾部' },
  side_chain: { unconnected: '未连接', left: '左', right: '右', center: '中' },
  copper_golem_pose: { standing: '站立', sitting: '坐下', running: '奔跑', star: '星星' },
  mode: { compare: '比较', subtract: '减法', save: '保存', load: '加载', corner: '拐角', data: '数据', start: '起点', log: '日志', fail: '失败', accept: '接受' },
  thickness: { tip_merge: '尖端合并', tip: '尖端', frustum: '棱台', middle: '中部', base: '底部' },
  vertical_direction: { up: '向上', down: '向下' },
  sculk_sensor_phase: { inactive: '不活跃', active: '活跃', cooldown: '冷却' },
  orientation: {
    down_east: '朝下朝东', down_north: '朝下朝北', down_south: '朝下朝南', down_west: '朝下朝西',
    up_east: '朝上朝东', up_north: '朝上朝北', up_south: '朝上朝南', up_west: '朝上朝西',
    west_up: '朝西朝上', east_up: '朝东朝上', north_up: '朝北朝上', south_up: '朝南朝上',
  },
  leaves: { none: '无', small: '小', large: '大' },
  attachment: { floor: '地面', ceiling: '天花板', single_wall: '单面墙', double_wall: '双面墙' },
  tilt: { none: '无', unstable: '不稳', partial: '部分', full: '完全' },
  creaking_heart_state: { uprooted: '拔起', dormant: '休眠', awake: '苏醒' },
  potent_sulfur_state: { dry: '干燥', wet: '潮湿', dormant: '休眠', erupting: '喷发', continuous: '持续' },
  trial_spawner_state: {
    inactive: '未激活', waiting_for_players: '等待玩家', active: '进行中',
    waiting_for_reward_ejection: '等待弹出奖励', ejecting_reward: '弹出奖励', cooldown: '冷却',
  },
  vault_state: { inactive: '未激活', active: '激活', unlocking: '解锁中', ejecting: '弹出物品' },
  instrument: {
    harp: '竖琴', basedrum: '底鼓', snare: '小军鼓', hat: '踩镲', bass: '贝斯', flute: '长笛',
    bell: '钟', guitar: '吉他', chime: '风铃', xylophone: '木琴', iron_xylophone: '铁木琴',
    cow_bell: '牛铃', didgeridoo: '迪吉里杜管', bit: '比特', banjo: '班卓琴', pling: '电钢琴',
    trumpet: '小号', trumpet_exposed: '斑驳小号', trumpet_oxidized: '氧化小号',
    trumpet_weathered: '风化小号', zombie: '僵尸', skeleton: '骷髅', creeper: '苦力怕',
    dragon: '末影龙', wither_skeleton: '凋灵骷髅', piglin: '猪灵', custom_head: '自定义头颅',
  },
};

export function propLabel(p) {
  return PROP_ZH[p] || p;
}

export function propDisplay(p) {
  const z = PROP_ZH[p];
  return z && z !== p ? `${z}（${p}）` : p;
}

export function valueLabel(p, v) {
  const map = VALUE_ZH[p];
  if (map && Object.prototype.hasOwnProperty.call(map, v)) return map[v];
  if (v === 'true') return '是';
  if (v === 'false') return '否';
  return v;
}

export function valueDisplay(p, v) {
  const label = valueLabel(p, v);
  return label === v ? v : `${label}（${v}）`;
}

export function valueCompact(p, v) {
  return valueLabel(p, v);
}

export function stateKey(id, props, order) {
  if (!props) return id;
  const keys = order || Object.keys(props);
  const pairs = keys.filter((k) => Object.prototype.hasOwnProperty.call(props, k)).map((k) => `${k}=${props[k]}`);
  return pairs.length ? `${id}[${pairs.join(',')}]` : id;
}

export function describePropsZh(props, order) {
  if (!props) return '';
  const keys = (order || Object.keys(props)).filter((k) => Object.prototype.hasOwnProperty.call(props, k));
  return keys.map((k) => `${propLabel(k)}=${valueLabel(k, props[k])}`).join('、');
}

export function describeStateZh(zhBase, props, order) {
  const body = describePropsZh(props, order);
  return body ? `${zhBase}（${body}）` : zhBase;
}

export function describeStateKeyZh(key) {
  // Pretty-print a raw canonical key like "oak_stairs[facing=east,waterlogged=true]".
  const m = /^([^\[]+)(?:\[(.*)\])?$/.exec(key);
  if (!m) return key;
  const id = m[1];
  if (!m[2]) return id;
  const parts = m[2].split(',').map((pair) => {
    const eq = pair.indexOf('=');
    if (eq < 0) return pair;
    const p = pair.slice(0, eq), v = pair.slice(eq + 1);
    return `${propLabel(p)}=${valueLabel(p, v)}`;
  });
  return `${id}（${parts.join('、')}）`;
}
