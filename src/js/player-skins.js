/*
 * player-skins.js — 玩家五条龙脉的元数据、分阶段配色与进化辅助。
 *
 * 每条龙脉除了旧版接口（palette / pattern / breathA / breathB / aura / ultimateId），
 * 现在还拥有完整的「外观基因」：
 *   element      元素：wood / fire / storm / void / atomic
 *   formStyle    形态族：forest / magma / storm / wraith / atomic（snake-artist 据此换头型、角、翼、鳍、尾饰、核）
 *   pattern      体表纹理 id（snake-artist 内部实现绘制，不参与逻辑）
 *   traits       外观细项：角/翼/鳍/背脊/尾巴/核心/裂纹/龙须/鬓毛/装甲……
 *   stagePalettes 0-7 共 8 个进化阶段的完整调色板：
 *                0 凡鳞幼蛇 → 1 鬓鳞 → 2 覆鳞 → 3 蛟形 → 4 龙相 → 5 真龙 → 6 圣龙(18000) → 7 神龙(30000)
 *
 * 初始幼蛇统一为灰绿色；阶段越高，龙脉颜色、元素裂纹、核与光效越明显。
 * 最后两条（void / atomic）在 6、7 阶段会进入完全不同的视觉语言，避免五条龙脉只是换色。
 */
(function () {
  'use strict';

  const SA = window.SA;
  const U = SA.Utils;
  const CFG = SA.CONFIG;

  // 幼蛇基础色（没有任何龙脉特征时使用，兼容旧接口）。
  const JUVENILE_PALETTE = {
    id: 'juvenile',
    base: '#849278',
    body2: '#5b6752',
    dark: '#30392c',
    light: '#d8dfb9',
    accent: '#aeb985',
    belly: '#bdc89f',
    eye: '#e8e8b0',
    aura: '#c8d4a8',
    core: '#e8edb0',
  };

  // 显示用的折线：普通 -> 龙化。颜色不是跳变，而是在每个阶段内平滑插值。
  const STAGE_COLOR_FACTORS = [0, 0.22, 0.45, 0.65, 0.84, 0.94, 0.97, 1];

  // 8 个阶段的小型调色板构造器（保证每阶都含 8+2 个颜色位）。
  const pal = (base, body2, dark, light, accent, belly, eye, aura, core) => ({
    base, body2, dark, light, accent, belly, eye, aura, core,
  });

  // ---------------------------------------------------------------------------
  // 龙脉 1：青玉 —— 森罗木龙（鹿角 / 藤须 / 叶片鳍 / 翡翠金）
  // ---------------------------------------------------------------------------
  const JADE_STAGES = [
    // 0 凡鳞幼蛇：苔灰绿底色，只在眼侧透出一点翡翠
    pal('#7f8d74', '#55634b', '#2b3728', '#d9e2bb', '#a9c77c', '#c2cda4', '#e9edb6', '#9fd6a8', '#d7f79a'),
    // 1 鬓鳞：嫩叶色上浮，颈侧开始生叶
    pal('#6f9663', '#3f6747', '#1e3827', '#d8efba', '#b7dd84', '#b8ddaa', '#e9f7a8', '#8fdc9f', '#d9f59a'),
    // 2 覆鳞：青玉绿铺开，金点第一次出现
    pal('#5cb981', '#2a7d58', '#0d4333', '#dbffd4', '#f4d97e', '#a8f2c9', '#f8eda0', '#6bf0a6', '#e2ffb0'),
    // 3 蛟形：翡翠鳞 + 叶脉金线
    pal('#48cf92', '#1e9668', '#074a39', '#e6ffe1', '#ffd76a', '#b6ffd8', '#ffef9c', '#76ffc0', '#eaffb8'),
    // 4 龙相：森罗龙相，鳞缘转金
    pal('#53e9ab', '#1b9a73', '#05493c', '#ecffe7', '#ffda6e', '#c0ffe2', '#ffe58f', '#7dffcb', '#f2ffc0'),
    // 5 真龙：苍翠龙王签名翡翠金
    pal('#58f0b0', '#178c6d', '#043e33', '#f2ffe9', '#ffd45f', '#c6ffe6', '#ffe066', '#66ffc2', '#f7ffcb'),
    // 6 圣龙：白金圣辉缠绕青玉（18000）
    pal('#b6f9d5', '#3fbf8c', '#0c5a43', '#fffbe6', '#ffdf7a', '#e2ffef', '#fff7cf', '#d8ffe2', '#fff3b0'),
    // 7 神龙：森罗神树 / 世界树枝冠（30000）
    pal('#d6ffe8', '#2fd39b', '#05332a', '#ffffff', '#ffe89a', '#f2fff2', '#fffbe0', '#a6ffd2', '#ffffff'),
  ];

  // ---------------------------------------------------------------------------
  // 龙脉 2：赤焰（ember）—— 熔岩地龙 / 火龙（角冠 / 岩浆裂纹 / 赤金 / 黑曜）
  // ---------------------------------------------------------------------------
  const EMBER_STAGES = [
    pal('#8d7a6a', '#5f4a3c', '#2f221b', '#e6d2b4', '#c8784a', '#c9a37f', '#f7e6a0', '#e08a55', '#ff7a3c'),
    pal('#9a6a4f', '#66392a', '#32190f', '#f0d3ae', '#e08a4a', '#cf9b70', '#ffe6a0', '#e88a4a', '#ff8a45'),
    pal('#c45a35', '#85261b', '#42100b', '#ffd9ad', '#ff9a4a', '#e68358', '#ffe9a0', '#ff7a44', '#ffb046'),
    pal('#e7653b', '#a52b1e', '#4e120c', '#ffdfb4', '#ffb04e', '#ff9a66', '#fff0a6', '#ff7840', '#ffc154'),
    pal('#ff7045', '#b52e21', '#56140f', '#ffe4b6', '#ffcf5f', '#ffb07c', '#fff0a0', '#ff7b44', '#ffd06a'),
    pal('#ff6b3d', '#a8241a', '#460f0b', '#fff0c4', '#ffd15c', '#ffb37f', '#fff6b8', '#ff6f35', '#ffdc7a'),
    // 6 圣龙：黑曜岩壳 + 赤金圣纹
    pal('#e8b25c', '#7a2a16', '#1c0d09', '#fff4cf', '#ffd76a', '#ffc98a', '#fff3bd', '#ffcf6a', '#ffe19a'),
    // 7 神龙：白热熔核 + 漆黑曜石
    pal('#ffd9a0', '#a83a12', '#1f0b06', '#fffdf0', '#ffe98a', '#ffe3b0', '#fffbe8', '#ffd06a', '#fff4c9'),
  ];

  // ---------------------------------------------------------------------------
  // 龙脉 3：霜雷（storm）—— 霜雷天龙（冰晶角 / 羽翼 / 电弧 / 冰蓝白）
  // ---------------------------------------------------------------------------
  const STORM_STAGES = [
    pal('#84929d', '#596b7c', '#2b3a49', '#e2eff5', '#8fd3e8', '#b9cbd6', '#d9f6ff', '#8fd8ee', '#a8e8ff'),
    pal('#7aa9c4', '#3f7291', '#1b3b53', '#e4fbff', '#9fd8f0', '#b3dcee', '#c9f6ff', '#7fd3f0', '#b0ecff'),
    pal('#5fc2ec', '#2a6fa8', '#122e55', '#e5fbff', '#b6a3ff', '#b6e9ff', '#b4fff3', '#78dfff', '#c9f7ff'),
    pal('#55c9ff', '#2560a2', '#0e2a52', '#effeff', '#c9a3ff', '#b0e8ff', '#bafff7', '#6cd6ff', '#d8fbff'),
    pal('#63c8ff', '#2a6fa8', '#122e55', '#f0fdff', '#be93ff', '#b6e9ff', '#b4fff3', '#78dfff', '#dffbff'),
    pal('#5fd2ff', '#2368b0', '#0d2750', '#f6feff', '#d4a8ff', '#c2f0ff', '#c8fffa', '#70e0ff', '#f0ffff'),
    // 6 圣龙：霜白冰晶 + 淡金圣辉
    pal('#d8f4ff', '#4a9fd8', '#123a5a', '#ffffff', '#ffe68f', '#eaffff', '#fff8d0', '#d6f6ff', '#ffffff'),
    // 7 神龙：极光白雷 + 冰钻体
    pal('#f2fdff', '#59b6e8', '#0c2c4a', '#ffffff', '#d8b6ff', '#ffffff', '#fff8e0', '#a8ecff', '#ffffff'),
  ];

  // ---------------------------------------------------------------------------
  // 龙脉 4：幽影（void）—— 虚寂冥龙（眼镜蛇兜帽 / 虚空触须 / 无翼 / 紫黑 / 霓虹粉）
  // ---------------------------------------------------------------------------
  const VOID_STAGES = [
    pal('#8b8199', '#5b5069', '#2b2535', '#ddd5e8', '#b07cc0', '#b5a8c4', '#e0c8f0', '#a887c8', '#c98ae8'),
    pal('#8d78a8', '#543d72', '#251b38', '#e5d9f5', '#c78ad8', '#bfaad8', '#f0cdff', '#b07cd8', '#d89af5'),
    pal('#a174d8', '#5b3596', '#231646', '#f0e0ff', '#ff87e5', '#d0b3f2', '#ffc8ff', '#c07cf0', '#ff9ae8'),
    pal('#b57dff', '#6238a8', '#261a48', '#f0e3ff', '#ff87e5', '#d5b9ff', '#ffc8ff', '#c77dff', '#ffa8f0'),
    pal('#bd82ff', '#5e32a8', '#211440', '#f4e8ff', '#ff7de8', '#d8b8ff', '#ffd0ff', '#c47aff', '#ffb0f5'),
    pal('#b57dff', '#582b9c', '#1c1038', '#f6eaff', '#ff6ee0', '#dcc0ff', '#ffd6ff', '#c470ff', '#ff9aec'),
    // 6 圣龙：苍白冥光（褪色幽灵 + 霓虹粉圣痕）
    pal('#e0d4f5', '#7a5bb8', '#241a44', '#fff4ff', '#ff9df0', '#f0e4ff', '#ffe8ff', '#e8c8ff', '#ffd0ff'),
    // 7 神龙：无光黑日 + 霓虹粉虚空（30000）
    pal('#3a2450', '#120a22', '#05030b', '#ffc6f5', '#ff5adc', '#4a2c66', '#ff9df5', '#ff5adc', '#ffb0f8'),
  ];

  // ---------------------------------------------------------------------------
  // 龙脉 5：神明吞噬者（atomic，原 breath 曜息）—— 神明吞噬者
  // 暗黑碳基鳞甲 / 背脊原子板 / 青蓝核能裂纹 / 橙红核心 / 重装巨兽感
  // ---------------------------------------------------------------------------
  const ATOMIC_STAGES = [
    // 0 凡鳞：灰紫幼体，眼睛透出一点洋红神性
    pal('#858296', '#5a556d', '#262033', '#e1dcec', '#83e2ef', '#a39db8', '#8ff8ff', '#a99cff', '#ff62cb'),
    // 1 鬓鳞：靛紫加深，颈侧长出第一层鳍骨
    pal('#756e91', '#484064', '#1d1730', '#e6defa', '#7ce8ff', '#9187ae', '#8ff8ff', '#a07fff', '#ff59c8'),
    // 2 覆鳞：紫蓝甲片铺开，脊背青晶出现
    pal('#665d89', '#3b305c', '#161029', '#e9e2ff', '#72eaff', '#8476a6', '#8ff8ff', '#a37dff', '#ff53c4'),
    // 3 蛟形：层叠鳍骨，青色脊晶连成一线
    pal('#5a4f82', '#302452', '#0f0a20', '#eee8ff', '#6aecff', '#7b6da2', '#8ff8ff', '#b17dff', '#ff50c2'),
    // 4 龙相：紫金甲与洋红胸核开始显形
    pal('#52457b', '#2a1d49', '#0a0618', '#f2ecff', '#62edff', '#75649c', '#8ff8ff', '#bd82ff', '#ff4fc7'),
    // 5 真龙：神明吞噬者，紫蓝重甲 + 青晶脊 + 洋红胸核
    pal('#4f4279', '#271b47', '#090515', '#e9ddff', '#5beaff', '#75639b', '#8ff8ff', '#bd86ff', '#ff4fc8'),
    // 6 20000分参考形态：深紫蓝甲、洋红胸核、青晶脊、层叠鳍骨
    pal('#4a3b72', '#22163f', '#08030f', '#cbbdff', '#5feaff', '#8b77b4', '#8ff8ff', '#b47aff', '#ff55c8'),
    // 7 神明降临：紫白神辉，青晶与洋红核同时高亮
    pal('#3b2e5e', '#160f2b', '#04020a', '#ffffff', '#a9fcff', '#7565a5', '#c8ffff', '#d9b8ff', '#ff8fe0'),
  ];

  const defineSkin = (base) => {
    const stages = base.stages;
    const signature = Object.assign({ id: base.id }, stages[5]);
    return {
      id: base.id,
      name: base.name,
      glyph: base.glyph,
      formName: base.formName,
      dragonName: base.dragonName,
      tagline: base.tagline,
      description: base.description,
      // ---- 旧接口 ----
      palette: signature,
      choiceColor: base.choiceColor,
      choiceGlow: base.choiceGlow,
      pattern: base.pattern,
      ultimateId: base.ultimateId,
      breathA: base.breathA,
      breathB: base.breathB,
      aura: base.aura,
      // ---- 新外观元数据 ----
      element: base.element,
      formStyle: base.formStyle,
      traits: base.traits,
      stagePalettes: stages,
      stageForms: base.stageForms,
    };
  };

  const SKINS = [
    defineSkin({
      id: 'jade',
      name: '青玉',
      glyph: '翠',
      formName: '森罗木龙',
      dragonName: '苍翠龙王',
      tagline: '森罗 · 万木盘根',
      description: '从苔痕间苏醒的古老木灵龙脉。鹿角分叉如林，藤须垂落成荫，鳞缘镶着不会熄灭的翡翠金光。',
      element: 'wood',
      formStyle: 'forest',
      pattern: 'leafscale',
      ultimateId: 'roots',
      breathA: '#f5ffe7',
      breathB: '#57ffb3',
      aura: '#7dffcb',
      choiceColor: '#58f0b0',
      choiceGlow: '#d9ffe8',
      traits: {
        hornStyle: 'deer', wingStyle: 'leaf', finStyle: 'leaf', dorsalStyle: 'vine',
        tailStyle: 'leaf', coreStyle: 'jade', crackStyle: 'pollen', barbelStyle: 'vine',
        maneStyle: 'vine', limbStyle: 'vine', armorStyle: 'bark',
        hood: false, plates: false, heavy: false,
        fins: true, spines: false, barbels: true,
      },
      stages: JADE_STAGES,
      stageForms: [
        '灰绿幼蛇 · 苔色鳞，仅眼侧一粒翡翠光',
        '鬓鳞 · 颈侧生出嫩叶鳍与第一对鹿角芽',
        '覆鳞 · 叶纹鳞铺满全身，藤须抽芽，金点初现',
        '蛟形 · 四足与长叶尾鳍成形，双鹿角第一次分叉',
        '龙相 · 翡翠鳞甲镶金纹，鹿角冠与叶脉翼膜展开',
        '真龙 · 森罗木龙：鹿角王冠、藤须龙髯、叶片双翼',
        '圣龙 · 白金圣辉缠绕青玉，六叶天羽与森罗圣环',
        '神龙 · 森罗神树盘成龙身，世界树枝冠与亿万叶光',
      ],
    }),

    defineSkin({
      id: 'ember',
      name: '赤鳞',
      glyph: '焰',
      formName: '熔岩地龙',
      dragonName: '烬狱龙王',
      tagline: '熔岩 · 焚身断尾',
      description: '火山深处孵化的暴烈龙脉。黑曜石角冠下，赤金岩浆沿着鳞隙奔流，断尾一斩足以裂开整片蛇域。',
      element: 'fire',
      formStyle: 'magma',
      pattern: 'magma',
      ultimateId: 'tail',
      breathA: '#fff4b0',
      breathB: '#ff5424',
      aura: '#ff7b44',
      choiceColor: '#ff7648',
      choiceGlow: '#ffd8a0',
      traits: {
        hornStyle: 'crown', wingStyle: 'membrane', finStyle: 'spike', dorsalStyle: 'magma',
        tailStyle: 'spear', coreStyle: 'ember', crackStyle: 'lava', barbelStyle: 'ember',
        maneStyle: 'ember', limbStyle: 'claw', armorStyle: 'obsidian',
        hood: false, plates: false, heavy: false,
        fins: true, spines: true, barbels: false,
      },
      stages: EMBER_STAGES,
      stageForms: [
        '灰褐幼蛇 · 温热的火山岩纹，眼缝里藏着火星',
        '鬓鳞 · 颈侧燃起第一簇赤色火鬓，额角凸起',
        '覆鳞 · 熔岩红铺开，背脊出现第一排黑曜小刺',
        '蛟形 · 黑曜角冠初成，鳞缝间岩浆开始发光',
        '龙相 · 赤金角冠、岩浆裂纹与黑曜肩甲同时展开',
        '真龙 · 熔岩地龙：五支角冠、熔岩蝙蝠翼、燃烬龙须',
        '圣龙 · 黑曜圣甲映出赤金圣纹，尾焰化为金红长枪',
        '神龙 · 白热熔核嵌进黑曜神体，角冠燃成整片火环',
      ],
    }),

    defineSkin({
      id: 'storm',
      name: '霜雷',
      glyph: '雷',
      formName: '霜雷天龙',
      dragonName: '苍雷龙王',
      tagline: '霜雷 · 雷鳞走壁',
      description: '在雷暴与极光之间游弋的天龙。冰晶角接引霜雷，羽翼上永远游走着不肯熄灭的电弧。',
      element: 'storm',
      formStyle: 'storm',
      pattern: 'arcscale',
      ultimateId: 'scales',
      breathA: '#efffff',
      breathB: '#5ce7ff',
      aura: '#78dfff',
      choiceColor: '#62cfff',
      choiceGlow: '#d6fbff',
      traits: {
        hornStyle: 'crystal', wingStyle: 'feather', finStyle: 'streamer', dorsalStyle: 'crystal',
        tailStyle: 'bolt', coreStyle: 'thunder', crackStyle: 'arc', barbelStyle: 'spark',
        maneStyle: 'cloud', limbStyle: 'talon', armorStyle: 'ice',
        hood: false, plates: false, heavy: false,
        fins: true, spines: true, barbels: false,
      },
      stages: STORM_STAGES,
      stageForms: [
        '灰蓝幼蛇 · 鳞面覆着一层薄霜，呼吸带出白雾',
        '鬓鳞 · 颈鳍拉长成流云，额前结出第一枚冰晶',
        '覆鳞 · 冰蓝鳞片成形，电弧第一次在鳞缝间跳动',
        '蛟形 · 双冰晶角、羽状侧鳍与流线型蛇身',
        '龙相 · 冰晶角簇、白霜羽翼与环绕身体的电弧',
        '真龙 · 霜雷天龙：冰晶长角、层叠羽翼、雷须如光',
        '圣龙 · 六翼霜白天羽展开，淡金圣辉伴着雷环',
        '神龙 · 极光冰钻神体，巨型晶角间拉出贯穿天幕的电弧',
      ],
    }),

    defineSkin({
      id: 'void',
      name: '幽灵',
      glyph: '幽',
      formName: '虚寂冥龙',
      dragonName: '无光龙王',
      tagline: '虚寂 · 蜕骨留影',
      description: '来自无光海之下的缥缈龙脉。它不展开翅膀，只让眼镜蛇般的兜帽与霓虹粉虚空触须宣告：光在这里会绕路。',
      element: 'void',
      formStyle: 'wraith',
      pattern: 'voidveins',
      ultimateId: 'shed',
      breathA: '#ffe5ff',
      breathB: '#ff58dc',
      aura: '#c77dff',
      choiceColor: '#b57dff',
      choiceGlow: '#ffb3f0',
      traits: {
        hornStyle: 'none', wingStyle: 'none', finStyle: 'tendril', dorsalStyle: 'wisp',
        tailStyle: 'wisp', coreStyle: 'void', crackStyle: 'neon', barbelStyle: 'tendril',
        maneStyle: 'smoke', limbStyle: 'spectral', armorStyle: 'spectral',
        hood: true, plates: false, heavy: false,
        fins: true, spines: false, barbels: true,
      },
      stages: VOID_STAGES,
      stageForms: [
        '灰紫幼蛇 · 冷色鳞片，眼瞳泛着一点不合时宜的粉',
        '鬓鳞 · 颈侧生出一圈淡紫软膜，像未张开的兜帽',
        '覆鳞 · 紫黑鳞片与霓虹粉血管纹第一次浮现',
        '蛟形 · 眼镜蛇兜帽撑起，虚空触须取代鳍片',
        '龙相 · 巨大兜帽、无翼滑行、粉色裂缝沿身体蔓延',
        '真龙 · 虚寂冥龙：兜帽王冠、虚空长须、幽焰拖尾',
        '圣龙 · 苍白冥光褪去鳞色，粉色圣痕在兜帽上燃烧',
        '神龙 · 无光黑日悬于身后，整条龙化作霓虹粉的虚空裂口',
      ],
    }),

    defineSkin({
      id: 'atomic',
      name: '神明吞噬者',
      glyph: '神',
      formName: '神明吞噬者',
      dragonName: '神明吞噬者',
      tagline: '神明 · 原子吐息',
      description: '从神性深渊中苏醒的吞噬者。深紫蓝甲片层层叠合，脊背嵌着青晶，胸腔的洋红神核持续跳动。全身没有黑色描边，靠甲片明暗与辉光表现轮廓。',
      element: 'atomic',
      formStyle: 'atomic',
      pattern: 'divine',
      ultimateId: 'atomicBreath',
      breathA: '#d8ffff',
      breathB: '#b46dff',
      aura: '#b47aff',
      choiceColor: '#72e9ff',
      choiceGlow: '#ff6ad5',
      traits: {
        hornStyle: 'reactor', wingStyle: 'plate', finStyle: 'divine', dorsalStyle: 'divine',
        tailStyle: 'divine', coreStyle: 'divine', crackStyle: 'nuclear', barbelStyle: 'sensor',
        maneStyle: 'vent', limbStyle: 'mech', armorStyle: 'divine',
        hood: false, plates: true, heavy: true,
        fins: true, spines: true, barbels: false,
      },
      stages: ATOMIC_STAGES,
      stageForms: [
        '凡鳞 · 灰紫幼体，只有眼角一点洋红神性',
        '鬓鳞 · 靛紫加深，颈侧生出第一层鳍骨',
        '覆鳞 · 紫蓝甲片铺开，脊背出现青晶',
        '蛟形 · 层叠鳍骨与青色脊晶连成一线',
        '龙相 · 紫金甲与洋红胸核显形',
        '真龙 · 神明吞噬者，紫蓝重甲、青晶脊、洋红胸核',
        '20000分 · 参考形态，层叠鳍骨、青晶脊与洋红神核完整展开',
        '神明降临 · 紫白神辉，青晶与洋红核同时高亮',
      ],
    }),
  ];

  const SKIN_MAP = Object.create(null);
  SKINS.forEach((skin) => { SKIN_MAP[skin.id] = skin; });

  // 逐键插值；aura / core 只在双方都有时插值，旧调用方仍然拿到需要的 7 个键。
  const PALETTE_KEYS = ['base', 'body2', 'dark', 'light', 'accent', 'belly', 'eye'];
  const EXTRA_KEYS = ['aura', 'core'];

  const blendPalette = (from, to, t) => {
    const factor = U.clamp01(t);
    const a = from || {};
    const b = to || {};
    const out = { id: b.id || a.id || 'blend' };
    for (let i = 0; i < PALETTE_KEYS.length; i += 1) {
      const key = PALETTE_KEYS[i];
      out[key] = a[key] && b[key] ? U.mixHex(a[key], b[key], factor) : (b[key] || a[key] || '#849278');
    }
    for (let i = 0; i < EXTRA_KEYS.length; i += 1) {
      const key = EXTRA_KEYS[i];
      if (a[key] && b[key]) out[key] = U.mixHex(a[key], b[key], factor);
      else if (b[key]) out[key] = b[key];
      else if (a[key]) out[key] = a[key];
    }
    return out;
  };

  const stageFactor = (stage, progress) => {
    const s = U.clamp(Math.round(stage), 0, 7);
    const p = U.clamp01(progress);
    const start = STAGE_COLOR_FACTORS[s];
    const end = STAGE_COLOR_FACTORS[Math.min(7, s + 1)];
    return U.lerp(start, end, p);
  };

  // 阶段调色板：阶段内向前半段平滑过渡，既保证每阶主色清晰，又不会在阈值处硬切。
  const stagePalette = (skinOrId, stage, progress) => {
    const skin = typeof skinOrId === 'string' ? SKIN_MAP[skinOrId] : skinOrId;
    if (!skin) return JUVENILE_PALETTE;
    const s = U.clamp(Math.round(stage || 0), 0, 7);
    const stages = skin.stagePalettes;
    if (!stages || !stages.length) return skin.palette;
    const current = stages[s];
    if (s >= 7) return Object.assign({ id: skin.id }, current);
    const p = U.clamp01(progress == null ? 0 : progress);
    // 阶段内最多向下一阶推进 30%，让「圣龙 / 神龙」仍保留清晰的身份跃迁。
    const t = U.smoothstep(p) * 0.3;
    const blended = blendPalette(current, stages[s + 1], t);
    blended.id = skin.id;
    return blended;
  };

  const blendStagePalette = (skinOrId, fromStage, toStage, t) => {
    const skin = typeof skinOrId === 'string' ? SKIN_MAP[skinOrId] : skinOrId;
    if (!skin || !skin.stagePalettes) return JUVENILE_PALETTE;
    const a = U.clamp(Math.round(fromStage || 0), 0, 7);
    const b = U.clamp(Math.round(toStage || 0), 0, 7);
    const out = blendPalette(skin.stagePalettes[a], skin.stagePalettes[b], t);
    out.id = skin.id;
    return out;
  };

  const getSkin = (id) => SKIN_MAP[id] || null;
  const randomSkin = () => SKINS[(Math.random() * SKINS.length) | 0];
  const getStage = (score) => {
    const thresholds = CFG.evolution.thresholds;
    let stage = 0;
    for (let i = 1; i < thresholds.length; i += 1) {
      if (score >= thresholds[i]) stage = i;
    }
    return stage;
  };
  const getProgress = (score) => {
    const thresholds = CFG.evolution.thresholds;
    const stage = getStage(score);
    if (stage >= thresholds.length - 1) return 1;
    const start = thresholds[stage];
    const end = thresholds[stage + 1];
    return U.clamp01((score - start) / Math.max(1, end - start));
  };
  const stageName = (stage) => {
    const names = CFG.evolution.stageNames;
    const i = U.clamp(stage || 0, 0, names.length - 1);
    return names[i] || '神龙';
  };
  const stageTitle = (stage) => {
    const titles = CFG.evolution.stageTitles;
    const i = U.clamp(stage || 0, 0, titles.length - 1);
    return titles[i] || '神龙降临';
  };

  SA.JUVENILE_PALETTE = JUVENILE_PALETTE;
  SA.PLAYER_SKINS = SKINS;
  SA.PlayerSkins = {
    list: SKINS,
    map: SKIN_MAP,
    juvenilePalette: JUVENILE_PALETTE,
    stageFactors: STAGE_COLOR_FACTORS,
    get: getSkin,
    random: randomSkin,
    getStage,
    getProgress,
    blendPalette,
    stageFactor,
    stageName,
    stageTitle,
    // 新增只读外观 API：snake-artist 读取分阶段调色板时使用。
    stagePalette,
    blendStagePalette,
    paletteKeys: PALETTE_KEYS,
  };

  // 觉醒是独立于身体进化的战斗成长线：永久保留，每次觉醒给一次三选一分支。
  const awakening = {
    levelFor(score) {
      const thresholds = CFG.evolution.awakeningThresholds || [12000, 18000, 26000, 36000];
      let level = 0;
      for (let i = 0; i < thresholds.length; i += 1) {
        if (score >= thresholds[i]) level = i + 1;
      }
      return level;
    },
    thresholdFor(level) {
      const thresholds = CFG.evolution.awakeningThresholds || [12000, 18000, 26000, 36000];
      if (level <= 0) return 0;
      return thresholds[U.clamp(level - 1, 0, thresholds.length - 1)];
    },
    nextFor(level) {
      const thresholds = CFG.evolution.awakeningThresholds || [12000, 18000, 26000, 36000];
      if (level >= thresholds.length) return null;
      return thresholds[U.clamp(level, 0, thresholds.length - 1)];
    },
    labelFor(level) {
      const labels = CFG.evolution.awakeningLabels || ['I', 'II', 'III', 'IV'];
      return labels[U.clamp(level - 1, 0, labels.length - 1)] || 'I';
    },
    nameFor(level) {
      const names = CFG.evolution.awakeningNames || ['初醒', '共鸣', '龙威', '天启'];
      return names[U.clamp(level - 1, 0, names.length - 1)] || '初醒';
    },
    maxLevel() {
      return (CFG.evolution.awakeningThresholds || []).length || 4;
    },
  };
  SA.Awakening = awakening;
})();
