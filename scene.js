// ==========================================
// 1. 全域狀態與音效合成器 (Web Audio API)
// ==========================================
const GameState = {
  started: false,
  isNight: false,
  soundOn: true,
  outfit: {
    hat: "#ef4444",
    shirt: "#38bdf8",
    pants: "#1e3a8a"
  },
  solved: {
    north: false,
    east: false,
    south: false,
    west: false
  },
  allCompleted: false,
  onTrain: false,
  dialogOpen: false
};

class SoundFX {
  constructor() {
    this.ctx = null;
  }
  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  }
  playTone(freq, type, duration, vol = 0.15) {
    if (!GameState.soundOn) return;
    this.init();
    if (this.ctx.state === "suspended") this.ctx.resume();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }
  click() { this.playTone(520, "sine", 0.08, 0.12); }
  correct() {
    this.playTone(523.25, "triangle", 0.15, 0.2);
    setTimeout(() => this.playTone(659.25, "triangle", 0.15, 0.2), 120);
    setTimeout(() => this.playTone(783.99, "triangle", 0.3, 0.2), 240);
  }
  wrong() {
    this.playTone(220, "sawtooth", 0.2, 0.15);
    setTimeout(() => this.playTone(180, "sawtooth", 0.3, 0.15), 180);
  }
  trainChime() {
    this.playTone(587.33, "sine", 0.25, 0.12);
    setTimeout(() => this.playTone(440, "sine", 0.4, 0.12), 250);
  }
  gundamLaunch() {
    const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
    notes.forEach((f, i) => {
      setTimeout(() => this.playTone(f, "triangle", 0.38, 0.22), i * 105);
    });
  }
}
const sfx = new SoundFX();

// ==========================================
// 2. 模型製作題庫資料
// ==========================================
const IslandQuizzes = {
  north: {
    name: "北島．小白宮",
    hintNPC: "模型工具匠 阿明",
    hintText: "【提示】從框件剪下零件時，直接貼著零件剪容易產生『白化』或凹洞。高手通常會先留一小段湯口進行『二段剪』，並使用『單刃斜口鉗』降低應力擠壓！",
    quizNPC: "白宮考官 小白",
    question: "在組裝塑膠組裝模型時，為了減少剪下零件時產生的塑膠白化現象，最推薦使用哪一種工具與技法？",
    options: [
      "A. 使用單刃斜口鉗，並採用「二段剪」保留湯口後再修整",
      "B. 使用一般指甲剪，貼緊零件表面一次性用力剪斷",
      "C. 直接用手將零件從框架上扭轉折斷"
    ],
    answerIndex: 0
  },
  east: {
    name: "東島．紅毛城",
    hintNPC: "打磨師傅 老陳",
    hintText: "【提示】修整湯口與分模線時，砂紙號數越小代表顆粒越粗、切削力越強；號數越大越細。正確順序應該『由粗到細』（例如 400 → 600 → 800 → 1000 號）逐步消除刮痕。",
    quizNPC: "紅毛城考官 威爾",
    question: "使用砂紙打磨模型湯口與分模線時，下列哪一種砂紙號數的推進順序最正確？",
    options: [
      "A. 1000號 → 600號 → 400號（由細到粗）",
      "B. 400號 → 600號 → 800號 → 1000號（由粗到細）",
      "C. 只用 120 號木工粗砂紙打磨一次即可"
    ],
    answerIndex: 1
  },
  south: {
    name: "南島．四合院",
    hintNPC: "塗裝職人 秀英",
    hintText: "【提示】噴塗模型漆前先噴一層『水補土（底漆補土）』，除了能統一零件底色讓發色更準確，還能增加漆面附著力並檢查是否有未磨平的瑕疵！",
    quizNPC: "四合院考官 林伯",
    question: "在模型噴漆上色前，先噴塗「水補土（Surfacer）」的主要目的不包含下列哪一項？",
    options: [
      "A. 統一零件底色並增加面漆的附著力",
      "B. 填補細微刮痕並檢查打磨是否平整",
      "C. 讓塑膠零件完全軟化以便重新塑形"
    ],
    answerIndex: 2
  },
  west: {
    name: "西島．牛津學堂",
    hintNPC: "舊化達人 博士",
    hintText: "【提示】在素組未上色的 PS 塑膠表面直接使用琺瑯系滲線液，若溶劑滲入縫隙且未及時擦拭，容易導致塑膠脆化斷裂！建議先噴一層『亮光保護漆』隔離再滲線。",
    quizNPC: "學堂考官 馬偕",
    question: "在素組模型上使用琺瑯系滲線液勾勒裝甲縫隙時，為了避免溶劑侵蝕造成零件脆裂，應該怎麼做？",
    options: [
      "A. 將整隻模型浸泡在琺瑯溶劑中 10 分鐘",
      "B. 先噴一層亮光透明保護漆隔離塑膠，滲線後再用微量溶劑擦拭溢線",
      "C. 使用強效模型膠水直接當作滲線液塗抹"
    ],
    answerIndex: 1
  }
};

// ==========================================
// 3. Three.js 場景、攝影機與燈光初始化
// ==========================================
const container = document.getElementById("canvas-container");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.FogExp2(0x87ceeb, 0.004);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.5, 650);
camera.position.set(42, 48, 52);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI / 2 - 0.06;
controls.minDistance = 10;
controls.maxDistance = 140;

// 環境光與太陽光
const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x334155, 0.8);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.05);
dirLight.position.set(48, 76, 38);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
const d = 85;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

// 動態波浪海洋平面
const seaGeo = new THREE.PlaneGeometry(520, 520, 48, 48);
const seaBasePos = Float32Array.from(seaGeo.attributes.position.array);
const seaMat = new THREE.MeshStandardMaterial({
  color: 0x0284c7,
  roughness: 0.22,
  metalness: 0.18,
  flatShading: true
});
const sea = new THREE.Mesh(seaGeo, seaMat);
sea.rotation.x = -Math.PI / 2;
sea.position.y = -1.25;
sea.receiveShadow = true;
scene.add(sea);

// 通用幾何輔助函式：建立有立體倒角的擠出裝甲塊
function createBeveledBox(w, h, d, bevel = 0.04, mat) {
  const hw = Math.max(0.01, w / 2 - bevel);
  const hh = Math.max(0.01, h / 2 - bevel);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - bevel * 2),
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel
  });
  geo.center();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ==========================================
// 4. 島嶼、障礙物與夜間發光管理陣列
// ==========================================
const islands = [];
const colliders = [];
const nightLights = [];
const nightEmissives = [];
const npcs = [];

function registerNightEmissive(material, emissiveHex, intensity = 1.2) {
  nightEmissives.push({ mat: material, color: new THREE.Color(emissiveHex), intensity });
}

function addBoxCollider(cx, cz, width, depth, pad = 0.45) {
  colliders.push({
    minX: cx - width / 2 - pad,
    maxX: cx + width / 2 + pad,
    minZ: cz - depth / 2 - pad,
    maxZ: cz + depth / 2 + pad
  });
}

// ==========================================
// 5. 建立五座精細正方形島嶼（雙層石砌護岸 + 草地 + 精緻歐風路燈）
// ==========================================
const ISLAND_SIZE = 24;
const ISLAND_HALF = ISLAND_SIZE / 2;
const ISLAND_DIST = 44;

const islandConfigs = [
  { id: "center", cx: 0, cz: 0, topColor: 0x94a3b8, trimColor: 0x475569 },
  { id: "north",  cx: 0, cz: -ISLAND_DIST, topColor: 0x4ade80, trimColor: 0x16a34a },
  { id: "east",   cx: ISLAND_DIST, cz: 0, topColor: 0x4ade80, trimColor: 0x16a34a },
  { id: "south",  cx: 0, cz: ISLAND_DIST, topColor: 0x4ade80, trimColor: 0x16a34a },
  { id: "west",   cx: -ISLAND_DIST, cz: 0, topColor: 0x4ade80, trimColor: 0x16a34a }
];

function createStreetLamp(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 });

  // 雕花鑄鐵底座
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.45, 12), ironMat);
  base1.position.y = 0.22;
  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.55, 12), ironMat);
  base2.position.y = 0.72;

  // 錐形燈柱與飾環
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 3.3, 12), ironMat);
  pole.position.y = 2.6;
  pole.castShadow = true;

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 16), ironMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 3.9;

  // 六角宮廷燈籠罩與頂蓋
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.2 });
  registerNightEmissive(glassMat, 0xfde047, 2.2);
  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.65, 6), glassMat);
  lanternGlass.position.y = 4.35;

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.35, 6), ironMat);
  cap.position.y = 4.82;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), ironMat);
  finial.position.y = 5.04;

  const pLight = new THREE.PointLight(0xfde047, 0, 15);
  pLight.position.set(0, 4.3, 0);
  group.add(pLight);
  nightLights.push({ light: pLight, maxIntensity: 1.7 });

  group.add(base1, base2, pole, collar, lanternGlass, cap, finial);
  scene.add(group);
  addBoxCollider(x, z, 0.6, 0.6, 0.35);
}

islandConfigs.forEach(cfg => {
  const g = new THREE.Group();
  g.position.set(cfg.cx, 0, cfg.cz);

  // 下層花崗岩防波石基座
  const rockBase = new THREE.Mesh(
    new THREE.BoxGeometry(ISLAND_SIZE + 0.6, 2.0, ISLAND_SIZE + 0.6),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 })
  );
  rockBase.position.y = -1.25;
  rockBase.receiveShadow = true;

  // 上層平台表層（草地或廣場石板）
  const topSurface = new THREE.Mesh(
    new THREE.BoxGeometry(ISLAND_SIZE, 0.35, ISLAND_SIZE),
    new THREE.MeshStandardMaterial({ color: cfg.topColor, roughness: 0.75 })
  );
  topSurface.position.y = -0.175;
  topSurface.receiveShadow = true;

  // 四周鑲邊石框（留出橋樑與捷運通道入口）
  const borderMat = new THREE.MeshStandardMaterial({ color: cfg.trimColor, roughness: 0.6 });
  const segLen = (ISLAND_SIZE - 4.6) / 2;
  const offset = ISLAND_HALF - 0.25;
  const segShift = ISLAND_HALF - segLen / 2;

  [
    [segShift, offset, segLen, 0.5], [-segShift, offset, segLen, 0.5],
    [segShift, -offset, segLen, 0.5], [-segShift, -offset, segLen, 0.5],
    [offset, segShift, 0.5, segLen], [offset, -segShift, 0.5, segLen],
    [-offset, segShift, 0.5, segLen], [-offset, -segShift, 0.5, segLen]
  ].forEach(([bx, bz, bw, bd]) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.26, bd), borderMat);
    curb.position.set(bx, 0.12, bz);
    curb.receiveShadow = true;
    g.add(curb);
  });

  // 中心島鋪設同心圓石磚廣場紋理
  if (cfg.id === "center") {
    const plazaRing = new THREE.Mesh(
      new THREE.RingGeometry(6.4, 8.8, 36),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, side: THREE.DoubleSide })
    );
    plazaRing.rotation.x = -Math.PI / 2;
    plazaRing.position.y = 0.02;
    g.add(plazaRing);
  }

  g.add(rockBase, topSurface);
  scene.add(g);

  islands.push({
    id: cfg.id,
    cx: cfg.cx,
    cz: cfg.cz,
    halfSize: ISLAND_HALF - 0.6
  });

  // 四座外島各自隨機分布 2 支歐風路燈
  if (cfg.id !== "center") {
    const corners = [
      [cfg.cx - 8.6, cfg.cz - 8.6],
      [cfg.cx + 8.6, cfg.cz - 8.6],
      [cfg.cx - 8.6, cfg.cz + 8.6],
      [cfg.cx + 8.6, cfg.cz + 8.6]
    ];
    corners.sort(() => Math.random() - 0.5);
    createStreetLamp(corners[0][0], corners[0][1]);
    createStreetLamp(corners[1][0], corners[1][1]);
  }
});

// ==========================================
// 6. 中心島圓形升降舞台與【精雕版 RX-93 ν鋼彈（牛鋼彈）飛翼浮游炮立像】
// ==========================================
const StageElevator = {
  group: null,
  gundamStatue: null,
  spotLight: null,
  currentY: -13.5,
  targetY: -13.5,
  isRising: false
};

function buildNuGundamStatue() {
  const gundam = new THREE.Group();

  // RG/MG 級多層次分色材質
  const pureWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.12 });
  const offWhite  = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38, metalness: 0.15 }); // 裝甲分色灰白
  const navyBlue  = new THREE.MeshStandardMaterial({ color: 0x172554, roughness: 0.35, metalness: 0.25 });
  const mechFrame = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.68 });
  const goldMat   = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.72 });
  const amuroRed  = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.15 });
  const eyeGlow   = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 2.2
  });

  // -------- A. 雙腿與推進裝甲 --------
  [-0.78, 0.78].forEach((xSide, idx) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xSide, 0, 0);
    // 微外八英雄站姿
    legGroup.rotation.y = idx === 0 ? 0.08 : -0.08;

    // 腳掌（分三段：腳跟、前腳掌、深藍腳背護甲）
    const heel = createBeveledBox(0.68, 0.32, 0.55, 0.03, navyBlue);
    heel.position.set(0, 0.2, -0.35);
    const forefoot = createBeveledBox(0.74, 0.28, 0.85, 0.03, navyBlue);
    forefoot.position.set(0, 0.18, 0.35);
    const sole = createBeveledBox(0.76, 0.1, 1.45, 0.02, amuroRed);
    sole.position.set(0, 0.05, 0.05);
    const ankleGuard = createBeveledBox(0.78, 0.42, 0.85, 0.04, pureWhite);
    ankleGuard.position.set(0, 0.52, 0.05);

    // 小腿主體 + 外側分色裝甲 + 小腿肚推進器
    const calfMain = createBeveledBox(0.82, 1.85, 0.92, 0.05, pureWhite);
    calfMain.position.set(0, 1.55, 0);
    const calfSidePanel = createBeveledBox(0.88, 1.15, 0.52, 0.03, offWhite);
    calfSidePanel.position.set(0, 1.55, -0.05);

    // 小腿側面與後方噴嘴
    const calfThruster = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.26, 12), mechFrame);
    calfThruster.position.set(idx === 0 ? -0.45 : 0.45, 1.65, -0.15);
    calfThruster.rotation.z = idx === 0 ? 0.45 : -0.45;

    // 雙層精密膝蓋裝甲
    const kneeFrame = createBeveledBox(0.56, 0.55, 0.5, 0.03, mechFrame);
    kneeFrame.position.set(0, 2.5, 0.22);
    const kneeArmor = createBeveledBox(0.64, 0.72, 0.36, 0.04, navyBlue);
    kneeArmor.position.set(0, 2.55, 0.42);
    const kneeCapWhite = createBeveledBox(0.42, 0.35, 0.18, 0.02, pureWhite);
    kneeCapWhite.position.set(0, 2.78, 0.52);

    // 大腿（帶分色滑動裝甲紋理）
    const thigh = createBeveledBox(0.72, 1.38, 0.78, 0.05, pureWhite);
    thigh.position.set(0, 3.25, 0);
    const thighTrim = createBeveledBox(0.75, 0.45, 0.81, 0.03, offWhite);
    thighTrim.position.set(0, 3.25, 0);

    legGroup.add(heel, forefoot, sole, ankleGuard, calfMain, calfSidePanel, calfThruster, kneeFrame, kneeArmor, kneeCapWhite, thigh, thighTrim);
    gundam.add(legGroup);
  });

  // -------- B. 腰部與多片獨立裙甲 --------
  const pelvis = createBeveledBox(1.85, 0.68, 1.08, 0.04, pureWhite);
  pelvis.position.set(0, 4.15, 0);

  const crotchRed = createBeveledBox(0.48, 0.78, 0.36, 0.03, amuroRed);
  crotchRed.position.set(0, 4.12, 0.56);
  const crotchV = createBeveledBox(0.28, 0.28, 0.1, 0.02, goldMat);
  crotchV.position.set(0, 4.22, 0.74);
  crotchV.rotation.z = Math.PI / 4;

  // 前裙甲（左右獨立微傾）
  [-0.56, 0.56].forEach((fx, idx) => {
    const fSkirt = createBeveledBox(0.68, 0.78, 0.18, 0.03, pureWhite);
    fSkirt.position.set(fx, 4.02, 0.58);
    fSkirt.rotation.x = -0.14;
    fSkirt.rotation.y = idx === 0 ? 0.08 : -0.08;
    const fSkirtSub = createBeveledBox(0.45, 0.25, 0.2, 0.02, offWhite);
    fSkirtSub.position.set(fx, 3.85, 0.61);
    fSkirtSub.rotation.x = -0.14;
    gundam.add(fSkirt, fSkirtSub);
  });

  // 側裙甲（掛載光束軍刀備用柄）
  [-1.02, 1.02].forEach((sx, idx) => {
    const sSkirt = createBeveledBox(0.18, 0.85, 0.88, 0.03, pureWhite);
    sSkirt.position.set(sx, 4.02, 0);
    sSkirt.rotation.z = idx === 0 ? 0.14 : -0.14;
    gundam.add(sSkirt);
  });

  // 後裙甲
  const rearSkirt = createBeveledBox(1.75, 0.88, 0.2, 0.03, pureWhite);
  rearSkirt.position.set(0, 4.0, -0.58);
  rearSkirt.rotation.x = 0.16;

  gundam.add(pelvis, crotchRed, crotchV, rearSkirt);

  // -------- C. 胸部裝甲與駕駛艙 --------
  const waistFrame = createBeveledBox(1.42, 0.52, 0.92, 0.03, mechFrame);
  waistFrame.position.set(0, 4.65, 0);

  const chestMain = createBeveledBox(2.15, 1.48, 1.32, 0.06, navyBlue);
  chestMain.position.set(0, 5.42, 0);

  // 紅色駕駛艙與白色領口
  const cockpitRed = createBeveledBox(0.62, 0.88, 0.34, 0.03, amuroRed);
  cockpitRed.position.set(0, 5.32, 0.64);
  const cockpitHatch = createBeveledBox(0.42, 0.45, 0.38, 0.02, navyBlue);
  cockpitHatch.position.set(0, 5.55, 0.66);

  // 雙胸金色散熱排氣口（百葉片細節）
  [-0.66, 0.66].forEach(vx => {
    const ventBox = createBeveledBox(0.52, 0.46, 0.18, 0.02, goldMat);
    ventBox.position.set(vx, 5.58, 0.68);
    const ventSlit = createBeveledBox(0.42, 0.08, 0.2, 0.01, mechFrame);
    ventSlit.position.set(vx, 5.58, 0.69);
    gundam.add(ventBox, ventSlit);
  });

  const collar = createBeveledBox(1.18, 0.28, 0.96, 0.03, pureWhite);
  collar.position.set(0, 6.24, 0.02);

  gundam.add(waistFrame, chestMain, cockpitRed, cockpitHatch, collar);

  // -------- D. 精雕頭部（火神砲、V字天線、發光雙眼、面罩） --------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 6.82, 0.06);

  const helmet = createBeveledBox(0.86, 0.82, 0.94, 0.05, pureWhite);
  const crest = createBeveledBox(0.24, 0.36, 0.98, 0.03, pureWhite);
  crest.position.set(0, 0.46, 0);

  // 頭頂與後腦綠色感應器
  const topSensor = createBeveledBox(0.18, 0.22, 0.16, 0.01, eyeGlow);
  topSensor.position.set(0, 0.46, 0.48);

  // 雙耳火神砲與散熱口
  [-0.45, 0.45].forEach(ex => {
    const earPod = createBeveledBox(0.12, 0.44, 0.48, 0.02, offWhite);
    earPod.position.set(ex, 0.02, 0.05);
    const vulcan = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 8), mechFrame);
    vulcan.rotation.x = Math.PI / 2;
    vulcan.position.set(ex * 0.85, 0.24, 0.42);
    headGroup.add(earPod, vulcan);
  });

  // 雙眼發光與黑色眼眶陰影
  const eyeVisorBg = createBeveledBox(0.68, 0.22, 0.1, 0.01, mechFrame);
  eyeVisorBg.position.set(0, 0.08, 0.45);
  const eyes = createBeveledBox(0.62, 0.13, 0.12, 0.01, eyeGlow);
  eyes.position.set(0, 0.08, 0.47);

  // 經典鋼彈面罩與紅色下巴
  const faceMask = createBeveledBox(0.46, 0.34, 0.18, 0.02, pureWhite);
  faceMask.position.set(0, -0.16, 0.46);
  const chin = createBeveledBox(0.22, 0.15, 0.2, 0.02, amuroRed);
  chin.position.set(0, -0.35, 0.47);

  // 金色中央飾件與大型 V 字天線
  const vCenter = createBeveledBox(0.18, 0.22, 0.14, 0.02, goldMat);
  vCenter.position.set(0, 0.24, 0.52);

  [-1, 1].forEach(side => {
    const fin = createBeveledBox(0.09, 0.96, 0.07, 0.015, goldMat);
    fin.position.set(side * 0.32, 0.52, 0.52);
    fin.rotation.z = -side * 0.58;
    fin.rotation.x = 0.18;
    headGroup.add(fin);
  });

  headGroup.add(helmet, crest, topSensor, eyeVisorBg, eyes, faceMask, chin, vCenter);
  gundam.add(headGroup);

  // -------- E. 雙肩、機械手臂、光束步槍與阿姆羅個人盾牌 --------
  [-1.52, 1.52].forEach((sx, idx) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(sx, 5.85, 0);

    // 多層肩甲（上層白甲 + 深藍頂蓋 + 側面噴射推進器）
    const shoulderMain = createBeveledBox(1.02, 0.96, 1.12, 0.05, pureWhite);
    const shoulderCap = createBeveledBox(1.06, 0.26, 1.16, 0.03, navyBlue);
    shoulderCap.position.set(0, 0.44, 0);
    const shoulderThruster = createBeveledBox(0.24, 0.45, 0.65, 0.02, mechFrame);
    shoulderThruster.position.set(idx === 0 ? -0.52 : 0.52, -0.05, 0);

    // 上臂 + 肘關節 + 前臂裝甲
    const upperArm = createBeveledBox(0.56, 0.96, 0.58, 0.04, pureWhite);
    upperArm.position.set(0, -0.92, 0);
    const elbowJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.58, 12), mechFrame);
    elbowJoint.rotation.z = Math.PI / 2;
    elbowJoint.position.set(0, -1.48, 0);

    const forearm = createBeveledBox(0.64, 1.18, 0.66, 0.04, pureWhite);
    forearm.position.set(0, -2.12, 0.12);
    forearm.rotation.x = -0.18;

    const hand = createBeveledBox(0.44, 0.44, 0.46, 0.03, mechFrame);
    hand.position.set(0, -2.82, 0.25);

    armGroup.add(shoulderMain, shoulderCap, shoulderThruster, upperArm, elbowJoint, forearm, hand);

    // 右手（idx === 1）：手持精細光束步槍
    if (idx === 1) {
      const rifleGroup = new THREE.Group();
      rifleGroup.position.set(0, -2.85, 0.95);

      const receiver = createBeveledBox(0.26, 0.42, 1.85, 0.03, mechFrame);
      const upperShroud = createBeveledBox(0.28, 0.22, 1.35, 0.02, pureWhite);
      upperShroud.position.set(0, 0.22, 0.15);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.15, 12), mechFrame);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.06, 1.45);

      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.24, 12), goldMat);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.06, 2.02);

      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.45, 10), eyeGlow);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.38, 0.1);

      const ePack = createBeveledBox(0.22, 0.42, 0.35, 0.02, navyBlue);
      ePack.position.set(0, -0.32, -0.15);

      rifleGroup.add(receiver, upperShroud, barrel, muzzle, scope, ePack);
      armGroup.add(rifleGroup);
    }

    // 左臂（idx === 0）：掛載阿姆羅個人標誌大型盾牌
    if (idx === 0) {
      const shieldGroup = new THREE.Group();
      shieldGroup.position.set(-0.46, -2.05, 0.28);
      shieldGroup.rotation.y = -0.22;

      const shieldBase = createBeveledBox(0.18, 2.75, 1.32, 0.04, navyBlue);
      const shieldWhiteTrim = createBeveledBox(0.22, 2.45, 1.02, 0.03, pureWhite);
      const shieldTip = createBeveledBox(0.22, 0.65, 0.75, 0.03, pureWhite);
      shieldTip.position.set(0, -1.25, 0);

      // 紅色「A」字阿姆羅徽章
      const emblemA1 = createBeveledBox(0.26, 0.56, 0.14, 0.01, amuroRed);
      emblemA1.position.set(0, 0.35, 0.12);
      emblemA1.rotation.x = 0.25;
      const emblemA2 = createBeveledBox(0.26, 0.56, 0.14, 0.01, amuroRed);
      emblemA2.position.set(0, 0.35, -0.12);
      emblemA2.rotation.x = -0.25;

      // 盾牌頂端光束砲口
      const shieldCannon = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.35, 10), goldMat);
      shieldCannon.position.set(0, 1.45, 0);

      shieldGroup.add(shieldBase, shieldWhiteTrim, shieldTip, emblemA1, emblemA2, shieldCannon);
      armGroup.add(shieldGroup);
    }

    gundam.add(armGroup);
  });

  // -------- F. 推進背包與【6 枚不對稱飛翼浮游炮 (Fin Funnels)】 --------
  const backpack = createBeveledBox(1.42, 1.55, 0.82, 0.05, navyBlue);
  backpack.position.set(0, 5.45, -0.92);

  // 背包 4 具金色內襯主推進噴嘴
  [
    [-0.38, 4.95], [0.38, 4.95],
    [-0.32, 5.55], [0.32, 5.55]
  ].forEach(([nx, ny]) => {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.32, 12), mechFrame);
    nozzle.rotation.x = -Math.PI / 2 - 0.25;
    nozzle.position.set(nx, ny, -1.36);
    const innerGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.12, 12), goldMat);
    innerGlow.rotation.x = -Math.PI / 2 - 0.25;
    innerGlow.position.set(nx, ny - 0.02, -1.42);
    gundam.add(nozzle, innerGlow);
  });

  // 右背大型光束軍刀掛架與刀柄
  const saberRack = createBeveledBox(0.32, 0.65, 0.35, 0.02, pureWhite);
  saberRack.position.set(0.68, 6.05, -0.95);
  const saberHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.45, 12), pureWhite);
  saberHilt.position.set(0.75, 6.35, -1.02);
  saberHilt.rotation.z = -0.22;
  const saberEmitter = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 12), goldMat);
  saberEmitter.position.set(0.91, 7.04, -1.02);
  saberEmitter.rotation.z = -0.22;

  gundam.add(backpack, saberRack, saberHilt, saberEmitter);

  // 左背連接臂與 6 枚雙關節階梯展開式 Fin Funnels
  const funnelMountArm = createBeveledBox(0.45, 0.32, 0.45, 0.02, mechFrame);
  funnelMountArm.position.set(-0.75, 5.85, -1.05);
  gundam.add(funnelMountArm);

  const funnelWingGroup = new THREE.Group();
  funnelWingGroup.position.set(-0.85, 5.55, -1.25);

  for (let i = 0; i < 6; i++) {
    const funnel = new THREE.Group();
    const totalLen = 3.85 - i * 0.14;
    const segLen = totalLen * 0.44;

    // 中央金色雙折疊關節機構
    const hingeBlock = createBeveledBox(0.24, 0.42, 0.56, 0.02, goldMat);
    const hingeJoint = createBeveledBox(0.26, 0.2, 0.58, 0.01, mechFrame);

    // 上翼片（白裝甲 + 深藍摺疊端 + 金色光束發射口）
    const topBlade = createBeveledBox(0.22, segLen, 0.54, 0.025, pureWhite);
    topBlade.position.set(0, segLen / 2 + 0.2, 0);
    const topNavyTip = createBeveledBox(0.23, 0.48, 0.56, 0.02, navyBlue);
    topNavyTip.position.set(0, segLen + 0.35, 0);
    const topEmitter = createBeveledBox(0.16, 0.18, 0.42, 0.01, goldMat);
    topEmitter.position.set(0, segLen + 0.62, 0);

    // 下翼片（白裝甲 + 深藍摺疊端 + 灰白分色條）
    const botBlade = createBeveledBox(0.22, segLen, 0.54, 0.025, pureWhite);
    botBlade.position.set(0, -(segLen / 2 + 0.2), 0);
    const botAccent = createBeveledBox(0.23, 0.45, 0.56, 0.015, offWhite);
    botAccent.position.set(0, -(segLen * 0.55), 0);
    const botNavyTip = createBeveledBox(0.23, 0.48, 0.56, 0.02, navyBlue);
    botNavyTip.position.set(0, -(segLen + 0.35), 0);

    funnel.add(hingeBlock, hingeJoint, topBlade, topNavyTip, topEmitter, botBlade, botAccent, botNavyTip);

    // 經典不對稱飛翼扇形展開排列
    funnel.position.set(-i * 0.27, 0.55 - i * 0.25, -i * 0.13);
    funnel.rotation.z = 0.14 + i * 0.048;
    funnel.rotation.y = 0.24;

    funnelWingGroup.add(funnel);
  }
  gundam.add(funnelWingGroup);

  return gundam;
}

function buildCenterStage() {
  // 外圍圓形機械格納庫基座
  const outerBaseMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.3, roughness: 0.4 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
  const ringGlowMat = new THREE.MeshStandardMaterial({ color: 0x0284c7 });
  registerNightEmissive(ringGlowMat, 0x38bdf8, 1.8);

  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 6.6, 0.45, 36), outerBaseMat);
  step1.position.y = 0.225;
  step1.receiveShadow = true;
  scene.add(step1);

  const hazardRing = new THREE.Mesh(new THREE.RingGeometry(4.5, 5.1, 36), hazardMat);
  hazardRing.rotation.x = -Math.PI / 2;
  hazardRing.position.y = 0.46;
  scene.add(hazardRing);

  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(4.45, 0.16, 12, 36), ringGlowMat);
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.52;
  scene.add(glowRing);

  // 舞台四週立柱投射燈
  [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach(ang => {
    const lx = Math.cos(ang) * 5.6;
    const lz = Math.sin(ang) * 5.6;
    const pod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.32, 0.55, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7 })
    );
    pod.position.set(lx, 0.65, lz);
    scene.add(pod);
  });

  const spotLight = new THREE.PointLight(0xe0f2fe, 0, 26);
  spotLight.position.set(0, 8.5, 4.2);
  scene.add(spotLight);
  StageElevator.spotLight = spotLight;

  // 可升降的中央圓形舞台 + 牛鋼彈飛翼浮游炮立像
  const elevatorGroup = new THREE.Group();
  elevatorGroup.position.set(0, StageElevator.currentY, 0);

  const platformMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(4.3, 4.3, 1.2, 36),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.3 })
  );
  platformMesh.receiveShadow = true;
  elevatorGroup.add(platformMesh);

  const platformTop = new THREE.Mesh(
    new THREE.CylinderGeometry(3.9, 3.9, 0.12, 36),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5 })
  );
  platformTop.position.y = 0.62;
  elevatorGroup.add(platformTop);

  const nuGundam = buildNuGundamStatue();
  nuGundam.position.y = 0.68;
  elevatorGroup.add(nuGundam);

  scene.add(elevatorGroup);
  StageElevator.group = elevatorGroup;
  StageElevator.gundamStatue = nuGundam;

  addBoxCollider(0, 0, 6.2, 6.2, 0.4);
}
buildCenterStage();

// ==========================================
// 7. 精緻四大特色建築（小白宮、紅毛城、四合院、牛津學堂）
// ==========================================
function addBuildingLights(group, x, y, z, color = 0xfef08a) {
  const light = new THREE.PointLight(color, 0, 20);
  light.position.set(x, y, z);
  group.add(light);
  nightLights.push({ light, maxIntensity: 1.9 });
}

// 北島：精緻淡水小白宮（前清淡水關稅務司官邸：半圓拱圈迴廊、羅馬柱、橘紅瓦斜頂）
function buildLittleWhiteHouse(cx, cz) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);

  const stuccoWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const trimCream   = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
  const tileRoof    = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.65 });
  const shutterGreen = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6 });
  const winGlow     = new THREE.MeshStandardMaterial({ color: 0x1e293b });
  registerNightEmissive(winGlow, 0xfef08a, 1.8);

  // 台基與前庭三階台階
  const plinth = createBeveledBox(9.2, 0.55, 6.6, 0.04, trimCream);
  plinth.position.y = 0.275;
  g.add(plinth);

  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.16, 0.45),
      trimCream
    );
    step.position.set(0, 0.08 + s * 0.16, 3.45 + (2 - s) * 0.35);
    g.add(step);
  }

  // 建築主體
  const mainBody = createBeveledBox(7.8, 3.4, 4.6, 0.05, stuccoWhite);
  mainBody.position.set(0, 2.25, -0.35);
  g.add(mainBody);

  // 經典五連半圓拱圈迴廊 + 羅馬柱
  for (let i = -2; i <= 2; i++) {
    const px = i * 1.75;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 2.55, 12), stuccoWhite);
    col.position.set(px, 1.82, 2.85);
    col.castShadow = true;

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.55), trimCream);
    cap.position.set(px, 3.15, 2.85);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 0.55), trimCream);
    base.position.set(px, 0.65, 2.85);
    g.add(col, cap, base);

    if (i < 2) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.875, 0.16, 8, 16, Math.PI), stuccoWhite);
      arch.position.set(px + 0.875, 2.65, 2.85);
      g.add(arch);
    }
  }

  // 迴廊頂部女兒牆檐口
  const cornice = createBeveledBox(9.0, 0.48, 6.4, 0.04, stuccoWhite);
  cornice.position.set(0, 3.85, 0);
  g.add(cornice);

  // 四坡橘紅瓦屋頂與煙囪
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.4, 2.1, 4), tileRoof);
  roof.position.set(0, 5.1, 0);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;

  const chimney = createBeveledBox(0.65, 1.3, 0.65, 0.03, stuccoWhite);
  chimney.position.set(2.2, 5.3, -1.2);
  g.add(roof, chimney);

  // 落地百葉窗與夜間暖光窗戶
  [-2.6, -0.88, 0.88, 2.6].forEach(wx => {
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.9, 0.15), winGlow);
    glass.position.set(wx, 1.9, 1.96);
    const shutterL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.95, 0.12), shutterGreen);
    shutterL.position.set(wx - 0.55, 1.9, 1.98);
    const shutterR = shutterL.clone();
    shutterR.position.x = wx + 0.55;
    g.add(glass, shutterL, shutterR);
  });

  addBuildingLights(g, 0, 3.2, 3.6);
  scene.add(g);
  addBoxCollider(cx, cz, 9.2, 6.8);
}

// 東島：精緻淡水紅毛城（安東尼堡：厚重紅磚方堡、白石窗楣、女牆垛口、角落防衛雉堞與國旗桿）
function buildFortSanDomingo(cx, cz) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);

  const brickMat  = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85 });
  const darkBrick = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.9 });
  const stoneTrim = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
  const winGlow   = new THREE.MeshStandardMaterial({ color: 0x1e293b });
  registerNightEmissive(winGlow, 0xfdba74, 1.8);

  // 石砌斜坡基座
  const base = createBeveledBox(7.8, 0.7, 7.8, 0.06, darkBrick);
  base.position.y = 0.35;
  g.add(base);

  // 主堡體
  const keep = createBeveledBox(7.2, 4.8, 7.2, 0.06, brickMat);
  keep.position.y = 3.1;
  g.add(keep);

  // 白石腰線與頂部檐口
  const beltCourse = createBeveledBox(7.42, 0.22, 7.42, 0.02, stoneTrim);
  beltCourse.position.y = 3.15;
  const topCornice = createBeveledBox(7.52, 0.28, 7.52, 0.02, stoneTrim);
  topCornice.position.y = 5.45;
  g.add(beltCourse, topCornice);

  // 四面女牆鋸齒垛口
  for (let i = -3; i <= 3; i += 1.2) {
    [
      [i, 5.88, 3.45], [i, 5.88, -3.45],
      [3.45, 5.88, i], [-3.45, 5.88, i]
    ].forEach(([bx, by, bz]) => {
      const merlon = createBeveledBox(0.68, 0.65, 0.45, 0.02, brickMat);
      merlon.position.set(bx, by, bz);
      if (Math.abs(bx) > 3.2) merlon.rotation.y = Math.PI / 2;
      g.add(merlon);
    });
  }

  // 兩處角落懸挑式防衛雉堞（Bartizans）
  [[-3.65, 3.65], [3.65, -3.65]].forEach(([tx, tz]) => {
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.42, 1.65, 10), brickMat);
    turret.position.set(tx, 5.25, tz);
    const turretCap = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.65, 10), darkBrick);
    turretCap.position.set(tx, 6.38, tz);
    g.add(turret, turretCap);
  });

  // 上下兩層拱窗與石窗框
  [-1.8, 0, 1.8].forEach(wx => {
    [1.85, 4.15].forEach(wy => {
      const frame = createBeveledBox(0.95, 1.25, 7.36, 0.02, stoneTrim);
      frame.position.set(wx, wy, 0);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.0, 7.42), winGlow);
      glass.position.set(wx, wy, 0);
      g.add(frame, glass);
    });
  });

  // 屋頂旗桿
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.6, 8), stoneTrim);
  pole.position.set(0, 7.2, 0);
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.85, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xdc2626 })
  );
  flag.position.set(0.7, 8.45, 0);
  g.add(pole, flag);

  addBuildingLights(g, -4.5, 4.2, 0, 0xfdba74);
  scene.add(g);
  addBoxCollider(cx, cz, 7.6, 7.6);
}

// 南島：精緻傳統閩南/北方四合院（正廳、東西廂房、硬山屋脊瓦當、紅柱迴廊與大紅燈籠）
function buildSiheyuan(cx, cz) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);

  const brickWall  = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.75 });
  const woodColumn = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.5 });
  const grayTile   = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
  const ridgeGray  = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
  const doorGlow   = new THREE.MeshStandardMaterial({ color: 0x451a03 });
  registerNightEmissive(doorGlow, 0xfef08a, 1.6);
  const lanternMat = new THREE.MeshStandardMaterial({ color: 0xdc2626 });
  registerNightEmissive(lanternMat, 0xef4444, 2.2);

  // 1. 正廳（南側主殿）
  const hallBody = createBeveledBox(8.6, 3.1, 2.6, 0.04, brickWall);
  hallBody.position.set(0, 1.55, 2.9);

  // 正廳硬山式雙坡屋頂與正脊
  const hallRoof = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 9.2, 3), grayTile);
  hallRoof.rotation.z = Math.PI / 2;
  hallRoof.scale.set(0.75, 1, 1.15);
  hallRoof.position.set(0, 3.55, 2.9);
  hallRoof.castShadow = true;

  const hallRidge = createBeveledBox(9.35, 0.26, 0.28, 0.02, ridgeGray);
  hallRidge.position.set(0, 4.35, 2.9);

  // 正廳雕花木門與四根紅柱
  const mainDoor = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 0.15), doorGlow);
  mainDoor.position.set(0, 1.15, 1.58);
  [-3.6, -1.3, 1.3, 3.6].forEach(px => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.9, 10), woodColumn);
    col.position.set(px, 1.45, 1.52);
    g.add(col);
  });

  // 2. 東西兩側廂房
  [-3.2, 3.2].forEach(wx => {
    const wing = createBeveledBox(2.3, 2.5, 4.8, 0.04, brickWall);
    wing.position.set(wx, 1.25, -0.5);

    const wingRoof = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 5.2, 3), grayTile);
    wingRoof.rotation.x = Math.PI / 2;
    wingRoof.scale.set(1.05, 1, 0.65);
    wingRoof.position.set(wx, 2.85, -0.5);

    const wingRidge = createBeveledBox(0.24, 0.22, 5.3, 0.02, ridgeGray);
    wingRidge.position.set(wx, 3.45, -0.5);

    g.add(wing, wingRoof, wingRidge);
  });

  // 3. 庭院大紅燈籠與金穗
  [-1.6, 1.6].forEach(lx => {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), lanternMat);
    lantern.scale.set(1.1, 0.85, 1.1);
    lantern.position.set(lx, 2.65, 1.35);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 10), ridgeGray);
    cap.position.set(lx, 2.96, 1.35);
    g.add(lantern, cap);
  });

  g.add(hallBody, hallRoof, hallRidge, mainDoor);
  addBuildingLights(g, 0, 3.2, 0.5, 0xfca5a5);
  scene.add(g);
  addBoxCollider(cx, cz, 8.8, 7.2);
}

// 西島：精緻淡水牛津學堂（理學堂大書院：八座八角小尖塔、紅磚牆、白石哥德拱窗）
function buildOxfordCollege(cx, cz) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);

  const redBrick  = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78 });
  const darkRoof  = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const stoneTrim = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });
  const winGlow   = new THREE.MeshStandardMaterial({ color: 0x1e293b });
  registerNightEmissive(winGlow, 0xfef08a, 1.8);

  // 石砌基座
  const base = createBeveledBox(6.8, 0.55, 8.6, 0.04, stoneTrim);
  base.position.y = 0.275;
  g.add(base);

  // 紅磚學堂主體
  const hall = createBeveledBox(6.4, 3.7, 8.2, 0.05, redBrick);
  hall.position.y = 2.4;
  g.add(hall);

  // 閩南式四坡黑瓦斜屋頂與正脊
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.1, 4), darkRoof);
  roof.position.y = 5.3;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  // 八座中西合璧八角紅磚小尖塔（塔身 + 白石線腳 + 尖頂葫蘆）
  const spireCoords = [
    [-3.15, -4.05], [3.15, -4.05],
    [-3.15,  4.05], [3.15,  4.05],
    [-3.15, -1.35], [3.15, -1.35],
    [-3.15,  1.35], [3.15,  1.35]
  ];
  spireCoords.forEach(([sx, sz]) => {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 4.4, 8), redBrick);
    shaft.position.set(sx, 2.5, sz);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.18, 8), stoneTrim);
    band.position.set(sx, 4.65, sz);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.35, 8), redBrick);
    cone.position.set(sx, 5.4, sz);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), stoneTrim);
    finial.position.set(sx, 6.12, sz);
    g.add(shaft, band, cone, finial);
  });

  // 東側正立面「理學堂大書院」石匾與白石拱窗
  const plaque = createBeveledBox(0.25, 0.65, 2.2, 0.02, stoneTrim);
  plaque.position.set(3.25, 3.65, 0);
  g.add(plaque);

  [-2.6, 0, 2.6].forEach(wz => {
    const winFrame = createBeveledBox(6.58, 1.65, 1.05, 0.02, stoneTrim);
    winFrame.position.set(0, 2.15, wz);
    const winGlass = new THREE.Mesh(new THREE.BoxGeometry(6.64, 1.4, 0.8), winGlow);
    winGlass.position.set(0, 2.15, wz);
    g.add(winFrame, winGlass);
  });

  addBuildingLights(g, 4.2, 4.2, 0);
  scene.add(g);
  addBoxCollider(cx, cz, 6.8, 8.6);
}

buildLittleWhiteHouse(0, -ISLAND_DIST);
buildFortSanDomingo(ISLAND_DIST, 0);
buildSiheyuan(0, ISLAND_DIST);
buildOxfordCollege(-ISLAND_DIST, 0);

// ==========================================
// 8. 精緻四座特色橋樑連接中心島（淡江大橋、關渡大橋、情人橋、吊橋）
// ==========================================
const BRIDGE_LEN = ISLAND_DIST - ISLAND_SIZE;
const BRIDGE_WIDTH = 4.2;
const bridges = [];

function addBridgeWalkArea(cx, cz, w, d) {
  bridges.push({
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minZ: cz - d / 2,
    maxZ: cz + d / 2
  });
}

function createBridgeLights(group, positions, color = 0x38bdf8) {
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  registerNightEmissive(bulbMat, color, 2.2);
  positions.forEach(([x, y, z]) => {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 10), bulbMat);
    bulb.position.set(x, y, z);
    group.add(bulb);
  });
  const pLight = new THREE.PointLight(color, 0, 24);
  pLight.position.set(0, 5.5, 0);
  group.add(pLight);
  nightLights.push({ light: pLight, maxIntensity: 1.9 });
}

// 1. 北橋：淡江大橋（Zaha Hadid 流線合十單塔斜張橋）
function buildDanjiangBridge() {
  const cz = -ISLAND_DIST / 2;
  const g = new THREE.Group();
  g.position.set(0, 0, cz);

  const roadMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.3 });
  const deck = createBeveledBox(BRIDGE_WIDTH, 0.55, BRIDGE_LEN + 1.2, 0.04, roadMat);
  deck.position.y = -0.2;
  g.add(deck);

  // 兩側流線白護欄
  [-1.95, 1.95].forEach(rx => {
    const rail = createBeveledBox(0.18, 0.65, BRIDGE_LEN + 1.2, 0.02, railMat);
    rail.position.set(rx, 0.35, 0);
    g.add(rail);
  });

  // 「合十」雙曲面單主塔
  [-0.55, 0.55].forEach(tx => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.52, 11.8, 12), railMat);
    leg.position.set(tx * 0.55, 5.6, 0);
    leg.rotation.z = tx > 0 ? 0.065 : -0.065;
    leg.castShadow = true;
    g.add(leg);
  });

  // 密集扇形斜張鋼索
  const cableMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe });
  registerNightEmissive(cableMat, 0x38bdf8, 1.8);
  [-8.5, -6.5, -4.5, -2.5, 2.5, 4.5, 6.5, 8.5].forEach((zOff, idx) => {
    const anchorY = 10.6 - (idx % 4) * 0.65;
    const len = Math.hypot(zOff, anchorY);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len, 6), cableMat);
    cable.position.set(0, anchorY / 2, zOff / 2);
    cable.rotation.x = Math.atan2(zOff, anchorY);
    g.add(cable);
  });

  createBridgeLights(g, [[-1.95, 1.0, -7], [1.95, 1.0, -7], [-1.95, 1.0, 7], [1.95, 1.0, 7], [0, 11.5, 0]], 0x38bdf8);
  scene.add(g);
  addBridgeWalkArea(0, cz, BRIDGE_WIDTH - 0.6, BRIDGE_LEN + 1.5);
}

// 2. 東橋：關渡大橋（鮮紅雙拋物線鋼拱 + 垂直吊索橋）
function buildGuanduBridge() {
  const cx = ISLAND_DIST / 2;
  const g = new THREE.Group();
  g.position.set(cx, 0, 0);

  const deck = createBeveledBox(BRIDGE_LEN + 1.2, 0.55, BRIDGE_WIDTH, 0.04, new THREE.MeshStandardMaterial({ color: 0x334155 }));
  deck.position.y = -0.2;
  g.add(deck);

  const archRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.4 });
  registerNightEmissive(archRed, 0xf87171, 1.2);

  [-1.85, 1.85].forEach(zSide => {
    // 主拱與副拱
    const mainArch = new THREE.Mesh(new THREE.TorusGeometry(8.8, 0.32, 10, 32, Math.PI), archRed);
    mainArch.position.set(0, -0.2, zSide);
    g.add(mainArch);

    // 垂直吊索
    for (let x = -7; x <= 7; x += 1.75) {
      const h = Math.sqrt(Math.max(0, 8.8 * 8.8 - x * x));
      if (h > 0.5) {
        const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h, 6), archRed);
        hanger.position.set(x, h / 2 - 0.2, zSide);
        g.add(hanger);
      }
    }
  });

  // 拱頂橫向連接桁架
  [-4.5, 0, 4.5].forEach(bx => {
    const h = Math.sqrt(8.8 * 8.8 - bx * bx);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 3.8), archRed);
    brace.position.set(bx, h - 0.2, 0);
    g.add(brace);
  });

  createBridgeLights(g, [[-7, 1.0, -1.85], [7, 1.0, -1.85], [-7, 1.0, 1.85], [7, 1.0, 1.85]], 0xf87171);
  scene.add(g);
  addBridgeWalkArea(cx, 0, BRIDGE_LEN + 1.5, BRIDGE_WIDTH - 0.6);
}

// 3. 南橋：淡水情人橋（白色風帆斜塔與扇形張力索）
function buildLoversBridge() {
  const cz = ISLAND_DIST / 2;
  const g = new THREE.Group();
  g.position.set(0, 0, cz);

  const sailWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  registerNightEmissive(sailWhite, 0xe879f9, 1.3);

  const deck = createBeveledBox(BRIDGE_WIDTH, 0.55, BRIDGE_LEN + 1.2, 0.04, new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
  deck.position.y = -0.2;
  g.add(deck);

  // 傾斜風帆主桅塔
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.68, 10.6, 12), sailWhite);
  mast.position.set(-1.55, 4.9, 0);
  mast.rotation.z = -0.22;
  mast.castShadow = true;
  g.add(mast);

  // 扇形張力鋼索連向橋面右側
  [-7.5, -5.0, -2.5, 0, 2.5, 5.0, 7.5].forEach(zOff => {
    const start = new THREE.Vector3(-0.4, 9.5, 0);
    const end = new THREE.Vector3(1.85, 0.2, zOff);
    const dist = start.distanceTo(end);
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);

    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, dist, 6), sailWhite);
    cable.position.copy(mid);
    cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
    g.add(cable);
  });

  createBridgeLights(g, [[-1.9, 1.0, -7], [1.9, 1.0, -7], [-1.9, 1.0, 7], [1.9, 1.0, 7]], 0xe879f9);
  scene.add(g);
  addBridgeWalkArea(0, cz, BRIDGE_WIDTH - 0.6, BRIDGE_LEN + 1.5);
}

// 4. 西橋：古典木棧吊橋（雙門型木塔架、懸垂主纜與木橫板橋面）
function buildSuspensionBridge() {
  const cx = -ISLAND_DIST / 2;
  const g = new THREE.Group();
  g.position.set(cx, 0, 0);

  const plankMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0xfef08a });
  registerNightEmissive(cableMat, 0xfacc15, 1.6);

  // 基底托梁與逐片橫木板
  const baseBeam = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE_LEN + 1.2, 0.35, BRIDGE_WIDTH - 0.4), timberMat);
  baseBeam.position.y = -0.25;
  g.add(baseBeam);

  for (let x = -9.5; x <= 9.5; x += 0.65) {
    const plank = createBeveledBox(0.52, 0.16, BRIDGE_WIDTH, 0.02, plankMat);
    plank.position.set(x, 0.0, 0);
    g.add(plank);
  }

  // 雙門型塔架與橫樑
  [-7.2, 7.2].forEach(xPos => {
    [-1.85, 1.85].forEach(zPos => {
      const post = createBeveledBox(0.42, 5.4, 0.42, 0.03, timberMat);
      post.position.set(xPos, 2.6, zPos);
      g.add(post);
    });
    const beam1 = createBeveledBox(0.45, 0.38, 4.3, 0.03, timberMat);
    beam1.position.set(xPos, 5.15, 0);
    const beam2 = createBeveledBox(0.38, 0.28, 4.1, 0.02, timberMat);
    beam2.position.set(xPos, 4.35, 0);
    g.add(beam1, beam2);
  });

  // 懸垂主纜（拋物線分段線段）
  [-1.85, 1.85].forEach(zPos => {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const x = -7.2 + t * 14.4;
      const y = 2.1 + 3.05 * Math.pow((t - 0.5) * 2, 2);
      pts.push(new THREE.Vector3(x, y, zPos));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.08, 8, false), cableMat);
    g.add(tube);
  });

  createBridgeLights(g, [[-7.2, 5.5, -1.85], [-7.2, 5.5, 1.85], [7.2, 5.5, -1.85], [7.2, 5.5, 1.85]], 0xfacc15);
  scene.add(g);
  addBridgeWalkArea(cx, 0, BRIDGE_LEN + 1.5, BRIDGE_WIDTH - 0.6);
}

buildDanjiangBridge();
buildGuanduBridge();
buildLoversBridge();
buildSuspensionBridge();

// ==========================================
// 9. 精緻四座外島捷運站與環島高架捷運列車
// ==========================================
const MRT_OFFSET = 14.5;
const stations = [
  { id: "north", name: "小白宮站", x: 0, z: -ISLAND_DIST - MRT_OFFSET, boardPos: new THREE.Vector3(0, 0, -ISLAND_DIST - 10.5) },
  { id: "east",  name: "紅毛城站", x: ISLAND_DIST + MRT_OFFSET, z: 0, boardPos: new THREE.Vector3(ISLAND_DIST + 10.5, 0, 0) },
  { id: "south", name: "四合院站", x: 0, z: ISLAND_DIST + MRT_OFFSET, boardPos: new THREE.Vector3(0, 0, ISLAND_DIST + 10.5) },
  { id: "west",  name: "牛津學堂站", x: -ISLAND_DIST - MRT_OFFSET, z: 0, boardPos: new THREE.Vector3(-ISLAND_DIST - 10.5, 0, 0) }
];

const R = ISLAND_DIST + MRT_OFFSET;
const trackWaypoints = [
  { pos: new THREE.Vector3(0, 0.6, -R), stationIndex: 0 },
  { pos: new THREE.Vector3(R, 0.6, -R), stationIndex: -1 },
  { pos: new THREE.Vector3(R, 0.6, 0),  stationIndex: 1 },
  { pos: new THREE.Vector3(R, 0.6, R),  stationIndex: -1 },
  { pos: new THREE.Vector3(0, 0.6, R),  stationIndex: 2 },
  { pos: new THREE.Vector3(-R, 0.6, R), stationIndex: -1 },
  { pos: new THREE.Vector3(-R, 0.6, 0), stationIndex: 3 },
  { pos: new THREE.Vector3(-R, 0.6, -R), stationIndex: -1 }
];

function buildMRTSystem() {
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 });
  const steelMat    = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6 });

  for (let i = 0; i < trackWaypoints.length; i++) {
    const p1 = trackWaypoints[i].pos;
    const p2 = trackWaypoints[(i + 1) % trackWaypoints.length].pos;
    const dist = p1.distanceTo(p2);
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);

    const beam = createBeveledBox(2.0, 0.55, dist + 2.0, 0.04, concreteMat);
    beam.position.set(mid.x, 0.1, mid.z);
    if (Math.abs(p1.x - p2.x) > 0.1) beam.rotation.y = Math.PI / 2;
    scene.add(beam);

    // 雙軌金屬導軌
    [-0.55, 0.55].forEach(rOff => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, dist + 1.8), steelMat);
      if (Math.abs(p1.x - p2.x) > 0.1) {
        rail.rotation.y = Math.PI / 2;
        rail.position.set(mid.x, 0.42, mid.z + rOff);
      } else {
        rail.position.set(mid.x + rOff, 0.42, mid.z);
      }
      scene.add(rail);
    });

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 2.0, 12), concreteMat);
    pillar.position.set(p1.x, -0.8, p1.z);
    scene.add(pillar);
  }

  // 四座精緻弧形雨遮捷運月台
  stations.forEach((st, idx) => {
    const g = new THREE.Group();
    const isNS = (idx === 0 || idx === 2);
    const bridgeToPlat = createBeveledBox(isNS ? 3.6 : 3.2, 0.5, isNS ? 3.2 : 3.6, 0.03, concreteMat);
    const dirX = idx === 1 ? -1.8 : (idx === 3 ? 1.8 : 0);
    const dirZ = idx === 0 ? 1.8 : (idx === 2 ? -1.8 : 0);
    bridgeToPlat.position.set(st.x + dirX, -0.1, st.z + dirZ);
    scene.add(bridgeToPlat);

    const roofMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.4, roughness: 0.3 });
    const stripMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe });
    registerNightEmissive(stripMat, 0x38bdf8, 2.0);

    // 月台立柱
    [-2.4, 2.4].forEach(offset => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.4, 10), steelMat);
      post.position.set(st.x + (isNS ? offset : 0), 1.8, st.z + (isNS ? 0 : offset));
      g.add(post);
    });

    const roof = createBeveledBox(isNS ? 7.4 : 3.4, 0.35, isNS ? 3.4 : 7.4, 0.06, roofMat);
    roof.position.set(st.x, 3.65, st.z);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(isNS ? 6.8 : 3.0, 0.22, isNS ? 3.0 : 6.8), stripMat);
    strip.position.set(st.x, 3.4, st.z);

    const pLight = new THREE.PointLight(0x38bdf8, 0, 16);
    pLight.position.set(st.x, 3.1, st.z);
    nightLights.push({ light: pLight, maxIntensity: 1.7 });

    g.add(roof, strip, pLight);
    scene.add(g);
  });

  // 精緻捷運流線車廂（帶車頭傾斜造型、藍白塗裝、夜間發光車窗與車頭大燈）
  const train = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.2 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
  registerNightEmissive(winMat, 0xfef08a, 2.2);
  const headLampMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  registerNightEmissive(headLampMat, 0xfef08a, 2.5);

  const body = createBeveledBox(2.25, 2.05, 5.6, 0.12, bodyMat);
  body.position.y = 1.25;

  const roofUnit = createBeveledBox(1.5, 0.28, 3.6, 0.04, concreteMat);
  roofUnit.position.y = 2.38;

  const stripe = createBeveledBox(2.3, 0.36, 5.64, 0.03, stripeMat);
  stripe.position.y = 0.78;

  const sideWindows = createBeveledBox(2.32, 0.72, 4.5, 0.02, winMat);
  sideWindows.position.y = 1.55;

  const frontWindshield = createBeveledBox(1.85, 0.85, 5.66, 0.03, winMat);
  frontWindshield.position.y = 1.55;

  // 車頭雙頭燈
  [-0.65, 0.65].forEach(hx => {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), headLampMat);
    lamp.position.set(hx, 0.82, 2.82);
    train.add(lamp);
  });

  const headLight = new THREE.PointLight(0xfef08a, 0, 16);
  headLight.position.set(0, 1.5, 3.2);
  nightLights.push({ light: headLight, maxIntensity: 2.0 });

  train.add(body, roofUnit, stripe, sideWindows, frontWindshield, headLight);
  train.position.copy(trackWaypoints[0].pos);
  scene.add(train);
  return train;
}

const mrtTrain = buildMRTSystem();
const TrainCtrl = {
  wpIndex: 0,
  waitTimer: 5.0,
  isStopped: true,
  currentStation: 0,
  speed: 18.0
};

// ==========================================
// 10. 精緻人形角色建構器（手臂、雙腿、背包、帽簷、五官與自然擺臂動畫）
// ==========================================
function createCharacterMesh(colors) {
  const group = new THREE.Group();

  const skinMat  = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: colors.shirt, roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: colors.pants, roughness: 0.65 });
  const hatMat   = new THREE.MeshStandardMaterial({ color: colors.hat, roughness: 0.5 });
  const shoeMat  = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

  // 軀幹（圓角上衣 + 領口）
  const torso = createBeveledBox(0.86, 0.98, 0.48, 0.06, shirtMat);
  torso.position.y = 1.32;
  group.add(torso);

  // 雙肩與可擺動雙臂
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.56, 1.72, 0);
  const leftArm = createBeveledBox(0.26, 0.78, 0.26, 0.04, shirtMat);
  leftArm.position.y = -0.35;
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), skinMat);
  leftHand.position.y = -0.78;
  leftArmPivot.add(leftArm, leftHand);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.56, 1.72, 0);
  const rightArm = createBeveledBox(0.26, 0.78, 0.26, 0.04, shirtMat);
  rightArm.position.y = -0.35;
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), skinMat);
  rightHand.position.y = -0.78;
  rightArmPivot.add(rightArm, rightHand);
  group.add(leftArmPivot, rightArmPivot);

  // 圓潤頭部 + 雙眼 + 微笑
  const head = createBeveledBox(0.72, 0.72, 0.72, 0.12, skinMat);
  head.position.y = 2.18;
  group.add(head);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
  [-0.16, 0.16].forEach(ex => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
    eye.position.set(ex, 2.18, 0.35);
    group.add(eye);
  });

  // 帽子與帽簷
  const hatCrown = createBeveledBox(0.76, 0.34, 0.76, 0.08, hatMat);
  hatCrown.position.y = 2.52;
  const hatBrim = createBeveledBox(0.74, 0.08, 0.42, 0.02, hatMat);
  hatBrim.position.set(0, 2.38, 0.42);
  group.add(hatCrown, hatBrim);

  // 雙腿與運動鞋（以髖關節為軸心自然擺動）
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.22, 0.84, 0);
  const leftLeg = createBeveledBox(0.32, 0.72, 0.34, 0.04, pantsMat);
  leftLeg.position.y = -0.36;
  const leftShoe = createBeveledBox(0.34, 0.18, 0.48, 0.03, shoeMat);
  leftShoe.position.set(0, -0.75, 0.06);
  leftLegPivot.add(leftLeg, leftShoe);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.22, 0.84, 0);
  const rightLeg = createBeveledBox(0.32, 0.72, 0.34, 0.04, pantsMat);
  rightLeg.position.y = -0.36;
  const rightShoe = createBeveledBox(0.34, 0.18, 0.48, 0.03, shoeMat);
  rightShoe.position.set(0, -0.75, 0.06);
  rightLegPivot.add(rightLeg, rightShoe);
  group.add(leftLegPivot, rightLegPivot);

  group.userData = {
    torso,
    hatCrown,
    hatBrim,
    leftLeg: leftLegPivot,
    rightLeg: rightLegPivot,
    leftArm: leftArmPivot,
    rightArm: rightArmPivot,
    walkPhase: Math.random() * 6
  };
  return group;
}

const player = createCharacterMesh(GameState.outfit);
player.position.set(0, 0, 8);
scene.add(player);

function applyPlayerOutfit() {
  player.userData.hatCrown.material.color.set(GameState.outfit.hat);
  player.userData.hatBrim.material.color.set(GameState.outfit.hat);
  player.userData.torso.material.color.set(GameState.outfit.shirt);
  player.userData.leftArm.children[0].material.color.set(GameState.outfit.shirt);
  player.userData.rightArm.children[0].material.color.set(GameState.outfit.shirt);
  player.userData.leftLeg.children[0].material.color.set(GameState.outfit.pants);
  player.userData.rightLeg.children[0].material.color.set(GameState.outfit.pants);
}

function spawnNPCs() {
  const islandList = [
    { id: "north", cx: 0, cz: -ISLAND_DIST },
    { id: "east",  cx: ISLAND_DIST, cz: 0 },
    { id: "south", cx: 0, cz: ISLAND_DIST },
    { id: "west",  cx: -ISLAND_DIST, cz: 0 }
  ];

  islandList.forEach(isl => {
    const hintMesh = createCharacterMesh({ hat: "#facc15", shirt: "#10b981", pants: "#1e293b" });
    hintMesh.position.set(isl.cx - 5.5, 0, isl.cz + 6.5);
    scene.add(hintMesh);
    npcs.push({
      mesh: hintMesh,
      islandId: isl.id,
      cx: isl.cx,
      cz: isl.cz,
      role: "hint",
      angle: Math.random() * Math.PI * 2,
      speed: 2.2
    });

    const quizMesh = createCharacterMesh({ hat: "#ffffff", shirt: "#8b5cf6", pants: "#0f172a" });
    quizMesh.position.set(isl.cx + 5.5, 0, isl.cz + 6.5);
    scene.add(quizMesh);
    npcs.push({
      mesh: quizMesh,
      islandId: isl.id,
      cx: isl.cx,
      cz: isl.cz,
      role: "quiz",
      angle: Math.random() * Math.PI * 2,
      speed: 2.0
    });
  });
}
spawnNPCs();

// ==========================================
// 11. 碰撞與安全可行走區域判定（防掉落、防穿模）
// ==========================================
function hitsBuildingOrProp(x, z, radius = 0.45) {
  for (const c of colliders) {
    if (x + radius > c.minX && x - radius < c.maxX &&
        z + radius > c.minZ && z - radius < c.maxZ) {
      return true;
    }
  }
  return false;
}

function isSafePosition(x, z) {
  if (hitsBuildingOrProp(x, z, 0.45)) return false;

  for (const isl of islands) {
    if (Math.abs(x - isl.cx) <= isl.halfSize && Math.abs(z - isl.cz) <= isl.halfSize) {
      return true;
    }
  }
  for (const br of bridges) {
    if (x >= br.minX && x <= br.maxX && z >= br.minZ && z <= br.maxZ) {
      return true;
    }
  }
  return false;
}

// ==========================================
// 12. 鍵盤輸入與 UI 事件綁定
// ==========================================
const keys = {};
window.addEventListener("keydown", e => {
  keys[e.code] = true;
  if ((e.code === "KeyE" || e.code === "Space") && GameState.started && !GameState.dialogOpen) {
    handleInteraction();
  }
});
window.addEventListener("keyup", e => { keys[e.code] = false; });

document.querySelectorAll(".color-options").forEach(group => {
  const part = group.dataset.part;
  group.querySelectorAll(".color-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      sfx.click();
      group.querySelectorAll(".color-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      GameState.outfit[part] = btn.dataset.color;
      applyPlayerOutfit();
    });
  });
});

document.getElementById("btn-start").addEventListener("click", () => {
  sfx.click();
  GameState.started = true;
  document.getElementById("start-overlay").style.display = "none";
});

const btnSound = document.getElementById("btn-sound");
btnSound.addEventListener("click", () => {
  GameState.soundOn = !GameState.soundOn;
  btnSound.textContent = GameState.soundOn ? "🔊 聲音：開" : "🔇 聲音：關";
  if (GameState.soundOn) sfx.click();
});

const btnDayNight = document.getElementById("btn-daynight");
btnDayNight.addEventListener("click", () => {
  sfx.click();
  GameState.isNight = !GameState.isNight;
  updateDayNightMode();
});

function updateDayNightMode() {
  if (GameState.isNight) {
    btnDayNight.textContent = "🌙 目前：夜晚";
    scene.background.setHex(0x0b1120);
    scene.fog.color.setHex(0x0b1120);
    hemiLight.intensity = 0.24;
    dirLight.intensity = 0.16;
    nightLights.forEach(item => { item.light.intensity = item.maxIntensity; });
    nightEmissives.forEach(item => {
      item.mat.emissive.copy(item.color);
      item.mat.emissiveIntensity = item.intensity;
    });
  } else {
    btnDayNight.textContent = "☀️ 目前：白天";
    scene.background.setHex(0x87ceeb);
    scene.fog.color.setHex(0x87ceeb);
    hemiLight.intensity = 0.8;
    dirLight.intensity = 1.05;
    nightLights.forEach(item => { item.light.intensity = 0; });
    nightEmissives.forEach(item => {
      item.mat.emissiveIntensity = 0;
    });
  }
}

// ==========================================
// 13. NPC 互動、答題視窗與捷運上下車邏輯
// ==========================================
const promptEl = document.getElementById("interact-prompt");
const modalEl = document.getElementById("dialog-modal");
const titleEl = document.getElementById("dialog-title");
const bodyEl = document.getElementById("dialog-body");
const optsEl = document.getElementById("quiz-options");
const feedbackEl = document.getElementById("dialog-feedback");

document.getElementById("dialog-close").addEventListener("click", () => {
  sfx.click();
  modalEl.style.display = "none";
  GameState.dialogOpen = false;
});

let currentTarget = null;

function checkProximityInteractable() {
  if (!GameState.started || GameState.dialogOpen) {
    promptEl.style.display = "none";
    currentTarget = null;
    return;
  }

  if (GameState.onTrain) {
    if (TrainCtrl.isStopped && TrainCtrl.currentStation !== -1) {
      const st = stations[TrainCtrl.currentStation];
      promptEl.textContent = `列車停靠【${st.name}】，按 [E] 或 [空白鍵] 下車`;
      promptEl.style.display = "block";
      currentTarget = { type: "exitMRT", station: st };
    } else {
      promptEl.textContent = `捷運行駛中...請稍候到站`;
      promptEl.style.display = "block";
      currentTarget = null;
    }
    return;
  }

  for (const npc of npcs) {
    if (player.position.distanceTo(npc.mesh.position) < 2.6) {
      const qData = IslandQuizzes[npc.islandId];
      const label = npc.role === "hint" ? `${qData.hintNPC}（提示）` : `${qData.quizNPC}（題目）`;
      promptEl.textContent = `按 [E] 或 [空白鍵] 與 ${label} 對話`;
      promptEl.style.display = "block";
      currentTarget = { type: "npc", npc };
      return;
    }
  }

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    if (player.position.distanceTo(st.boardPos) < 3.0) {
      if (TrainCtrl.isStopped && TrainCtrl.currentStation === i) {
        promptEl.textContent = `捷運進站中（剩餘 ${Math.ceil(TrainCtrl.waitTimer)} 秒），按 [E] 上車`;
        promptEl.style.display = "block";
        currentTarget = { type: "boardMRT" };
      } else {
        promptEl.textContent = `【${st.name}】候車區：等待捷運進站...`;
        promptEl.style.display = "block";
        currentTarget = null;
      }
      return;
    }
  }

  promptEl.style.display = "none";
  currentTarget = null;
}

function handleInteraction() {
  if (!currentTarget) return;
  sfx.click();

  if (currentTarget.type === "boardMRT") {
    GameState.onTrain = true;
    return;
  }
  if (currentTarget.type === "exitMRT") {
    GameState.onTrain = false;
    player.position.copy(currentTarget.station.boardPos);
    return;
  }
  if (currentTarget.type === "npc") {
    openNPCDialog(currentTarget.npc);
  }
}

function openNPCDialog(npc) {
  GameState.dialogOpen = true;
  modalEl.style.display = "flex";
  optsEl.innerHTML = "";
  feedbackEl.textContent = "";

  const qData = IslandQuizzes[npc.islandId];
  if (npc.role === "hint") {
    titleEl.textContent = `${qData.name} - ${qData.hintNPC}`;
    bodyEl.textContent = qData.hintText;
  } else {
    titleEl.textContent = `${qData.name} - ${qData.quizNPC}`;
    bodyEl.textContent = qData.question;

    qData.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.className = "quiz-opt-btn";
      btn.textContent = optText;
      btn.addEventListener("click", () => {
        if (idx === qData.answerIndex) {
          sfx.correct();
          markIslandSolved(npc.islandId);
          const count = Object.values(GameState.solved).filter(Boolean).length;
          feedbackEl.style.color = "#4ade80";
          if (count === 4) {
            feedbackEl.textContent = "恭喜完成全部 4 座島嶼的考驗！中心舞台正在升起【RX-93 牛鋼彈飛翼浮游炮立像】！";
          } else {
            feedbackEl.textContent = `回答正確！（目前進度 ${count}/4，完成全部題目後中心舞台將升起牛鋼彈立像！）`;
          }
        } else {
          sfx.wrong();
          feedbackEl.style.color = "#f87171";
          feedbackEl.textContent = "答錯囉！建議先向島上另一位提示 NPC 請教再來挑戰。";
        }
      });
      optsEl.appendChild(btn);
    });
  }
}

function markIslandSolved(islandId) {
  if (!GameState.solved[islandId]) {
    GameState.solved[islandId] = true;

    const statusEl = document.getElementById(`status-${islandId}`);
    statusEl.textContent = "已完成";
    statusEl.className = "status done";

    const count = Object.values(GameState.solved).filter(Boolean).length;
    document.getElementById("score-count").textContent = count;

    if (count === 4 && !GameState.allCompleted) {
      GameState.allCompleted = true;
      StageElevator.targetY = 0.6;
      StageElevator.isRising = true;
      StageElevator.spotLight.intensity = 2.6;
      setTimeout(() => sfx.gundamLaunch(), 350);
    }
  }
}

// ==========================================
// 14. 主動畫迴圈
// ==========================================
const clock = new THREE.Clock();

function animateCharLimbs(charGroup, dt, isMoving) {
  const ud = charGroup.userData;
  if (isMoving) {
    ud.walkPhase += dt * 11;
    const swing = Math.sin(ud.walkPhase) * 0.58;
    ud.leftLeg.rotation.x = swing;
    ud.rightLeg.rotation.x = -swing;
    ud.leftArm.rotation.x = -swing * 0.85;
    ud.rightArm.rotation.x = swing * 0.85;
  } else {
    ud.leftLeg.rotation.x = 0;
    ud.rightLeg.rotation.x = 0;
    ud.leftArm.rotation.x = 0;
    ud.rightArm.rotation.x = 0;
  }
}

function updatePlayer(dt) {
  if (!GameState.started || GameState.dialogOpen) return;

  if (GameState.onTrain) {
    player.position.set(mrtTrain.position.x, mrtTrain.position.y + 0.5, mrtTrain.position.z);
    animateCharLimbs(player, dt, false);
    return;
  }

  let moveX = 0;
  let moveZ = 0;
  if (keys["KeyW"] || keys["ArrowUp"]) moveZ -= 1;
  if (keys["KeyS"] || keys["ArrowDown"]) moveZ += 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) moveX -= 1;
  if (keys["KeyD"] || keys["ArrowRight"]) moveX += 1;

  const isMoving = (moveX !== 0 || moveZ !== 0);
  if (isMoving) {
    const camAngle = Math.atan2(camera.position.x - player.position.x, camera.position.z - player.position.z);
    const inputAngle = Math.atan2(moveX, moveZ);
    const worldAngle = camAngle + inputAngle;

    const speed = 11.5;
    const dx = Math.sin(worldAngle) * speed * dt;
    const dz = Math.cos(worldAngle) * speed * dt;

    const nextX = player.position.x + dx;
    const nextZ = player.position.z + dz;
    if (isSafePosition(nextX, player.position.z)) player.position.x = nextX;
    if (isSafePosition(player.position.x, nextZ)) player.position.z = nextZ;

    player.rotation.y = worldAngle;
  }

  animateCharLimbs(player, dt, isMoving);
  controls.target.lerp(new THREE.Vector3(player.position.x, 1.3, player.position.z), 0.12);
}

function updateNPCs(dt) {
  const limit = ISLAND_HALF - 1.2;

  npcs.forEach(npc => {
    if (GameState.dialogOpen && currentTarget && currentTarget.npc === npc) {
      npc.mesh.lookAt(player.position.x, 0, player.position.z);
      animateCharLimbs(npc.mesh, dt, false);
      return;
    }

    const vx = Math.sin(npc.angle) * npc.speed * dt;
    const vz = Math.cos(npc.angle) * npc.speed * dt;
    const nx = npc.mesh.position.x + vx;
    const nz = npc.mesh.position.z + vz;

    const outOfIsland = Math.abs(nx - npc.cx) > limit || Math.abs(nz - npc.cz) > limit;
    const hitBuilding = hitsBuildingOrProp(nx, nz, 0.55);

    if (outOfIsland || hitBuilding || Math.random() < 0.008) {
      npc.angle += (Math.PI * 0.6) + Math.random() * Math.PI * 0.8;
    } else {
      npc.mesh.position.set(nx, 0, nz);
      npc.mesh.rotation.y = npc.angle;
    }
    animateCharLimbs(npc.mesh, dt, true);
  });
}

function updateMRT(dt) {
  if (TrainCtrl.isStopped) {
    TrainCtrl.waitTimer -= dt;
    if (TrainCtrl.waitTimer <= 0) {
      TrainCtrl.isStopped = false;
      TrainCtrl.currentStation = -1;
      sfx.trainChime();
    }
    return;
  }

  const nextIdx = (TrainCtrl.wpIndex + 1) % trackWaypoints.length;
  const targetWp = trackWaypoints[nextIdx];
  const dir = new THREE.Vector3().subVectors(targetWp.pos, mrtTrain.position);
  const dist = dir.length();

  if (dist < 0.4) {
    mrtTrain.position.copy(targetWp.pos);
    TrainCtrl.wpIndex = nextIdx;
    if (targetWp.stationIndex !== -1) {
      TrainCtrl.isStopped = true;
      TrainCtrl.waitTimer = 5.0;
      TrainCtrl.currentStation = targetWp.stationIndex;
      sfx.trainChime();
    }
  } else {
    dir.normalize();
    mrtTrain.position.addScaledVector(dir, TrainCtrl.speed * dt);
    mrtTrain.lookAt(targetWp.pos);
  }
}

function updateCenterStage(dt) {
  if (!StageElevator.group) return;

  if (StageElevator.currentY < StageElevator.targetY) {
    StageElevator.currentY = Math.min(
      StageElevator.targetY,
      StageElevator.currentY + dt * 4.0
    );
    StageElevator.group.position.y = StageElevator.currentY;
  }

  if (GameState.allCompleted && StageElevator.gundamStatue) {
    StageElevator.gundamStatue.rotation.y += dt * 0.45;
  }
}

function updateSeaWaves(elapsed) {
  const posAttr = seaGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = seaBasePos[i * 3];
    const y = seaBasePos[i * 3 + 1];
    posAttr.setZ(i, Math.sin(x * 0.08 + elapsed * 1.4) * 0.22 + Math.cos(y * 0.08 + elapsed * 1.1) * 0.22);
  }
  posAttr.needsUpdate = true;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  updatePlayer(dt);
  updateNPCs(dt);
  updateMRT(dt);
  updateCenterStage(dt);
  updateSeaWaves(elapsed);
  checkProximityInteractable();

  controls.update();
  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();