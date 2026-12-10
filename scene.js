// 宣告全域變數，存放 Three.js 的場景、攝影機與渲染器
let scene, camera, renderer;
// 存放場景內自動巡邏的 NPC（走路路人與騎腳踏車的人）
let travelers = [];
// 存放本地玩家自己的 3D 角色物件與座標狀態
let localPlayer = null;
// 儲存本地玩家目前的世界座標與面向角度（預設出生在平台 1 中心）
let myState = { x: -9, z: -7, facing: 0 };
// 存放其他連線同學的 3D 模型字典（以玩家 id 為鍵值）
let remotePlayers = {};

// 定義三座方形島嶼的中心點與邊長（供渲染與邊界碰撞共用）
const ISLANDS_DATA = [
  { x: -9, z: -7, size: 10 }, // 平台 1：左後方主島
  { x: 9, z: -7, size: 10 },  // 平台 2：右後方島嶼
  { x: 0, z: 9, size: 10 }    // 平台 3：前方島嶼
];

// 定義三座橋樑的起點、終點與橋面寬度（供渲染與邊界碰撞共用）
const BRIDGES_DATA = [
  { x1: -4, z1: -7, x2: 4, z2: -7, width: 2.4 },       // 橋 1：連接平台 1 與平台 2
  { x1: -7, z1: -2, x2: -2.5, z2: 4.2, width: 2.4 },   // 橋 2：連接平台 1 與平台 3
  { x1: 7, z1: -2, x2: 2.5, z2: 4.2, width: 2.4 }      // 橋 3：連接平台 2 與平台 3
];

// 設定攝影機觀察的中心點目標（預設聚焦在本地玩家位置）
let cameraTarget = new THREE.Vector3(-9, 0, -7);
// 設定攝影機的水平旋轉角度（預設為 45 度，即右上方視角）
let cameraYaw = Math.PI / 4;
// 設定攝影機的垂直俯瞰角度（預設為 45 度往下看）
let cameraPitch = Math.PI / 4;
// 設定攝影機的縮放視野基準參數 viewSize（滾輪可調整此數值）
let viewSize = 16;

// 判斷指定 (x, z) 座標是否位於三座島嶼或三座橋樑的可行走範圍內
function isWalkablePosition(x, z) {
  // 人物半徑安全邊距（避免腳掌踩出島嶼邊緣或穿過橋樑黃色欄杆）
  const margin = 0.35;

  // 1. 檢查是否落在任一座方形島嶼內部
  for (let i = 0; i < ISLANDS_DATA.length; i++) {
    const isl = ISLANDS_DATA[i];
    const half = isl.size / 2 - margin;
    if (Math.abs(x - isl.x) <= half && Math.abs(z - isl.z) <= half) {
      return true;
    }
  }

  // 2. 檢查是否落在任一座橋樑的橋面範圍內（含橋頭與島嶼銜接緩衝區）
  for (let i = 0; i < BRIDGES_DATA.length; i++) {
    const b = BRIDGES_DATA[i];
    const dx = b.x2 - b.x1;
    const dz = b.z2 - b.z1;
    const lenSq = dx * dx + dz * dz;
    const len = Math.sqrt(lenSq);

    // 計算點 (x, z) 在橋樑中心線上的投影比例 t
    const t = ((x - b.x1) * dx + (z - b.z1) * dz) / lenSq;
    // 允許橋樑兩端向外延伸 0.45 單位，確保橋頭與島嶼銜接處無縫通行
    const extendRatio = 0.45 / len;

    if (t >= -extendRatio && t <= 1 + extendRatio) {
      // 計算投影點座標
      const projX = b.x1 + t * dx;
      const projZ = b.z1 + t * dz;
      // 計算角色距離橋樑中心線的垂直距離
      const perpDist = Math.hypot(x - projX, z - projZ);
      // 橋面半寬扣除欄杆與人物半徑邊距
      const maxHalfWidth = b.width / 2 - margin;

      if (perpDist <= maxHalfWidth) {
        return true;
      }
    }
  }

  // 若既不在島上也不在橋上（即水面區域），回傳 false 禁止通行
  return false;
}

// 初始化 Three.js 3D 場景的主函式
function initThreeScene() {
  // 建立一個新的 Three.js 場景
  scene = new THREE.Scene();
  // 設定場景的背景顏色為清澈的淡天藍色
  scene.background = new THREE.Color(0xdbeeff);
  // 加入淡藍色距離霧氣，讓遠處水面與天空自然融合
  scene.fog = new THREE.FogExp2(0xdbeeff, 0.011);

  // 建立透視攝影機（預設視角 50 度，長寬比為視窗比例，近裁面 0.1，遠裁面 1000）
  camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
  // 根據預設角度與 viewSize 更新攝影機位置
  updateCameraPosition();

  // 建立 WebGL 渲染器並開啟反鋸齒功能，讓邊緣平滑
  renderer = new THREE.WebGLRenderer({ antialias: true });
  // 設定渲染器畫布尺寸為整個瀏覽器視窗大小
  renderer.setSize(window.innerWidth, window.innerHeight);
  // 設定像素比以支援高解析度螢幕
  renderer.setPixelRatio(window.devicePixelRatio);
  // 啟用渲染器的陰影貼圖功能
  renderer.shadowMap.enabled = true;
  // 設定陰影類型為 PCFSoftShadowMap，呈現柔和陰影效果
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // 將 Three.js 產生的 canvas 元素加入到網頁 body 中
  document.body.appendChild(renderer.domElement);

  // 呼叫燈光設定函式
  setupLights();
  // 呼叫建立淡藍色水面函式
  createWater();
  // 呼叫建立三塊方形平台、橋樑與平台上的裝飾物
  createIslandsAndProps();
  // 呼叫建立走路路人與騎腳踏車 NPC 的函式
  createTravelers();
  // 建立本地玩家自己的 3D 角色模型
  createLocalPlayerMesh();
}

// 設定場景燈光與柔和陰影
function setupLights() {
  // 加入半球光（天空淡藍光、地面暖灰光），提供自然均勻的環境底光
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.65);
  hemiLight.position.set(0, 50, 0);
  scene.add(hemiLight);

  // 加入平行光模擬太陽光，負責產生柔和陰影
  const dirLight = new THREE.DirectionalLight(0xfff8e7, 0.85);
  dirLight.position.set(22, 35, 18);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  const d = 28;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 100;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);
}

// 建立淡藍色水面
function createWater() {
  const waterGeo = new THREE.PlaneGeometry(200, 200);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x87cefa,
    roughness: 0.25,
    metalness: 0.1
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.5;
  water.receiveShadow = true;
  scene.add(water);
}

// 動態產生黃黑斜條紋貼圖（用於方形平台側面）
function createHazardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#1f2937';
  ctx.lineWidth = 18;
  for (let i = -128; i < 256; i += 36) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 1);
  return texture;
}

// 建立單一浮空方形平台（側面為黃黑斜條紋，頂面為草地）
function createPlatform(x, z, size) {
  const stripeTex = createHazardTexture();
  const sideMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.6 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.85 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.9 });

  const materials = [sideMat, sideMat, topMat, bottomMat, sideMat, sideMat];
  const geo = new THREE.BoxGeometry(size, 1.0, size);
  const platform = new THREE.Mesh(geo, materials);
  platform.position.set(x, 0, z);
  platform.castShadow = true;
  platform.receiveShadow = true;
  scene.add(platform);
}

// 建立連接兩座平台的黃色欄杆橋樑
function createBridge(x1, z1, x2, z2, width = 2.4) {
  const bridgeGroup = new THREE.Group();
  const dx = x2 - x1;
  const dz = z2 - z1;
  const length = Math.hypot(dx, dz);

  const deckGeo = new THREE.BoxGeometry(width, 0.25, length);
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = 0.52;
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridgeGroup.add(deck);

  const railMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const postCount = Math.floor(length / 1.5) + 1;

  for (let i = 0; i < postCount; i++) {
    const pz = -length / 2 + (length / (postCount - 1)) * i;
    const leftPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.8, 8), railMat);
    leftPost.position.set(-width / 2 + 0.15, 0.9, pz);
    leftPost.castShadow = true;
    bridgeGroup.add(leftPost);

    const rightPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.8, 8), railMat);
    rightPost.position.set(width / 2 - 0.15, 0.9, pz);
    rightPost.castShadow = true;
    bridgeGroup.add(rightPost);
  }

  const leftHandrail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, length), railMat);
  leftHandrail.position.set(-width / 2 + 0.15, 1.3, 0);
  leftHandrail.castShadow = true;
  bridgeGroup.add(leftHandrail);

  const rightHandrail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, length), railMat);
  rightHandrail.position.set(width / 2 - 0.15, 1.3, 0);
  rightHandrail.castShadow = true;
  bridgeGroup.add(rightHandrail);

  bridgeGroup.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
  bridgeGroup.rotation.y = Math.atan2(dx, dz);
  scene.add(bridgeGroup);
}

// 建立低多邊形樹（圓柱樹幹 + 三顆大小不同的綠色或紫色多面體球）
function createTree(x, z, isPurple = false) {
  const tree = new THREE.Group();

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.35, 1.8, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.4;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const colors = isPurple
    ? [0x9333ea, 0xa855f7, 0xc084fc]
    : [0x15803d, 0x16a34a, 0x22c55e];

  const crownConfigs = [
    { r: 1.05, pos: [0, 2.5, 0], color: colors[0] },
    { r: 0.78, pos: [0.55, 2.15, 0.35], color: colors[1] },
    { r: 0.62, pos: [-0.45, 2.35, -0.35], color: colors[2] }
  ];

  crownConfigs.forEach(cfg => {
    const crownGeo = new THREE.IcosahedronGeometry(cfg.r, 0);
    const crownMat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      roughness: 0.8,
      flatShading: true
    });
    const crown = new THREE.Mesh(crownGeo, crownMat);
    crown.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    crown.rotation.set(Math.random(), Math.random(), Math.random());
    crown.castShadow = true;
    crown.receiveShadow = true;
    tree.add(crown);
  });

  tree.position.set(x, 0, z);
  scene.add(tree);
}

// 建立公園長椅
function createBench(x, z, rotY = 0) {
  const bench = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5 });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.6), woodMat);
  seat.position.set(0, 0.9, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  bench.add(seat);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 0.1), woodMat);
  backrest.position.set(0, 1.2, -0.25);
  backrest.rotation.x = -0.15;
  backrest.castShadow = true;
  bench.add(backrest);

  const legPositions = [
    [-0.65, 0.7, 0.2], [0.65, 0.7, 0.2],
    [-0.65, 0.7, -0.2], [0.65, 0.7, -0.2]
  ];
  legPositions.forEach(p => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.1), metalMat);
    leg.position.set(p[0], p[1], p[2]);
    leg.castShadow = true;
    bench.add(leg);
  });

  bench.position.set(x, 0, z);
  bench.rotation.y = rotY;
  scene.add(bench);
}

// 建立路燈
function createStreetLamp(x, z) {
  const lamp = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.6 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.8
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.3, 12), poleMat);
  base.position.y = 0.65;
  base.castShadow = true;
  lamp.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.8, 12), poleMat);
  pole.position.y = 2.1;
  pole.castShadow = true;
  lamp.add(pole);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), bulbMat);
  bulb.position.y = 3.65;
  lamp.add(bulb);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.65), poleMat);
  cap.position.y = 3.92;
  cap.castShadow = true;
  lamp.add(cap);

  lamp.position.set(x, 0, z);
  scene.add(lamp);
}

// 統一建置三座方形平台、橋樑與所有場景物件
function createIslandsAndProps() {
  // 依據 ISLANDS_DATA 建立三座島嶼
  ISLANDS_DATA.forEach(isl => {
    createPlatform(isl.x, isl.z, isl.size);
  });

  // 依據 BRIDGES_DATA 建立三座橋樑
  BRIDGES_DATA.forEach(b => {
    createBridge(b.x1, b.z1, b.x2, b.z2, b.width);
  });

  // --- 平台 1 裝飾物 ---
  createTree(-12, -10, false);
  createTree(-11.5, -4, true);
  createTree(-6, -10.5, false);
  createBench(-9, -10.5, 0);
  createStreetLamp(-5.5, -4.5);

  // --- 平台 2 裝飾物 ---
  createTree(12, -10, true);
  createTree(11.5, -4, false);
  createTree(6, -10.5, false);
  createBench(9, -10.5, 0);
  createStreetLamp(5.5, -4.5);

  // --- 平台 3 裝飾物 ---
  createTree(-3.2, 12, false);
  createTree(3.2, 12, true);
  createTree(0, 12.5, false);
  createBench(0, 6.2, Math.PI);
  createStreetLamp(-3.5, 6);
  createStreetLamp(3.5, 6);
}

// 建立玩家或 NPC 角色模型
function createCharacterMesh(hasBike, shirtColor, labelText = '') {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.6 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

  if (hasBike) {
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });

    const frontWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16), wheelMat);
    frontWheel.rotation.z = Math.PI / 2;
    frontWheel.position.set(0, 0.82, 0.55);
    frontWheel.castShadow = true;
    group.add(frontWheel);

    const backWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16), wheelMat);
    backWheel.rotation.z = Math.PI / 2;
    backWheel.position.set(0, 0.82, -0.55);
    backWheel.castShadow = true;
    group.add(backWheel);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.1), frameMat);
    frame.position.set(0, 1.05, 0);
    frame.castShadow = true;
    group.add(frame);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8), frameMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.38, 0.45);
    group.add(handlebar);
  }

  const yOffset = hasBike ? 0.35 : 0;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), skinMat);
  head.position.set(0, 1.65 + yOffset, 0);
  head.castShadow = true;
  group.add(head);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.55, 0.25), shirtMat);
  body.position.set(0, 1.2 + yOffset, 0);
  body.castShadow = true;
  group.add(body);

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.45, 0.14), pantsMat);
  leftLeg.position.set(-0.11, 0.72 + yOffset, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.45, 0.14), pantsMat);
  rightLeg.position.set(0.11, 0.72 + yOffset, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  if (labelText) {
    const sprite = createNameSprite(labelText);
    sprite.position.set(0, 2.35 + yOffset, 0);
    group.add(sprite);
  }

  return { group, leftLeg, rightLeg, yOffset };
}

// 建立頭頂名稱標籤精靈圖
function createNameSprite(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(16, 10, 224, 44, 14);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);

  const texture = new THREE.CanvasTexture(canvas);
  const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(2.4, 0.6, 1);
  return sprite;
}

// 建立本地玩家自己的 3D 分身
function createLocalPlayerMesh() {
  localPlayer = createCharacterMesh(false, 0x06b6d4, '我');
  localPlayer.group.position.set(myState.x, 0, myState.z);
  scene.add(localPlayer.group);
}

// 更新本地玩家頭頂暱稱
function updateLocalPlayerLabel(nickname) {
  if (!localPlayer) return;
  const oldSprite = localPlayer.group.children.find(c => c.isSprite);
  if (oldSprite) localPlayer.group.remove(oldSprite);
  const newSprite = createNameSprite(nickname);
  newSprite.position.set(0, 2.35, 0);
  localPlayer.group.add(newSprite);
}

// 根據伺服器傳來的全班玩家清單，同步更新其他同學的 3D 分身
function syncRemotePlayers(playersList, myId) {
  const activeIds = new Set();

  playersList.forEach(p => {
    if (p.id === myId) return;
    activeIds.add(p.id);

    // 取得遠端玩家座標並確保落在陸地或橋上
    let rawX = typeof p.x === 'number' ? p.x : -9;
    let rawZ = typeof p.z === 'number' ? p.z : -7;
    if (!isWalkablePosition(rawX, rawZ)) {
      rawX = -9;
      rawZ = -7;
    }

    if (!remotePlayers[p.id]) {
      const palette = [0xef4444, 0xf59e0b, 0x10b981, 0x3b82f6, 0x8b5cf6, 0xec4899];
      const color = palette[Math.abs(hashString(p.id)) % palette.length];
      const charObj = createCharacterMesh(false, color, p.name || '同學');
      charObj.group.position.set(rawX, 0, rawZ);
      scene.add(charObj.group);

      remotePlayers[p.id] = {
        ...charObj,
        targetX: rawX,
        targetZ: rawZ,
        targetFacing: p.facing || 0
      };
    } else {
      remotePlayers[p.id].targetX = rawX;
      remotePlayers[p.id].targetZ = rawZ;
      if (typeof p.facing === 'number') remotePlayers[p.id].targetFacing = p.facing;
    }
  });

  Object.keys(remotePlayers).forEach(id => {
    if (!activeIds.has(id)) {
      scene.remove(remotePlayers[id].group);
      delete remotePlayers[id];
    }
  });
}

// 簡易字串雜湊函式
function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

// 每幀平滑更新所有遠端同學的位置與走路擺腿動畫
function updateRemotePlayersAnimation(time) {
  Object.values(remotePlayers).forEach(rp => {
    const curPos = rp.group.position;
    const dx = rp.targetX - curPos.x;
    const dz = rp.targetZ - curPos.z;
    const dist = Math.hypot(dx, dz);

    curPos.x += dx * 0.18;
    curPos.z += dz * 0.18;
    rp.group.rotation.y = rp.targetFacing;

    if (dist > 0.03) {
      const swing = Math.sin(time * 10) * 0.45;
      rp.leftLeg.rotation.x = swing;
      rp.rightLeg.rotation.x = -swing;
    } else {
      rp.leftLeg.rotation.x = 0;
      rp.rightLeg.rotation.x = 0;
    }
  });
}

// 初始化多名在平台與橋樑間自動移動的 NPC（走路路人與腳踏車騎士）
function createTravelers() {
  const routes = [
    { start: new THREE.Vector3(-8, 0, -7), end: new THREE.Vector3(8, 0, -7), speed: 0.045, hasBike: true, color: 0x3b82f6 },
    { start: new THREE.Vector3(-2.5, 0, 4.2), end: new THREE.Vector3(-7, 0, -2), speed: 0.04, hasBike: true, color: 0xf97316 },
    { start: new THREE.Vector3(7, 0, -2), end: new THREE.Vector3(2.5, 0, 4.2), speed: 0.022, hasBike: false, color: 0xec4899 },
    { start: new THREE.Vector3(-11, 0, -5), end: new THREE.Vector3(-6, 0, -9), speed: 0.018, hasBike: false, color: 0x14b8a6 },
    { start: new THREE.Vector3(-3, 0, 9.5), end: new THREE.Vector3(3, 0, 9.5), speed: 0.02, hasBike: false, color: 0x8b5cf6 }
  ];

  routes.forEach((r, idx) => {
    const meshObj = createCharacterMesh(r.hasBike, r.color);
    meshObj.group.position.copy(r.start);
    scene.add(meshObj.group);

    travelers.push({
      mesh: meshObj.group,
      leftLeg: meshObj.leftLeg,
      rightLeg: meshObj.rightLeg,
      start: r.start,
      end: r.end,
      speed: r.speed,
      hasBike: r.hasBike,
      progress: idx * 0.2,
      direction: 1
    });
  });
}

// 每幀更新 NPC 路人與腳踏車騎士的位置與雙腿擺動
function updateTravelers(time) {
  travelers.forEach(t => {
    t.progress += t.speed * 0.15 * t.direction;
    if (t.progress >= 1) {
      t.progress = 1;
      t.direction = -1;
    } else if (t.progress <= 0) {
      t.progress = 0;
      t.direction = 1;
    }

    const currentPos = new THREE.Vector3().lerpVectors(t.start, t.end, t.progress);
    t.mesh.position.copy(currentPos);

    const lookTarget = t.direction === 1 ? t.end : t.start;
    t.mesh.lookAt(lookTarget.x, t.mesh.position.y, lookTarget.z);

    const swingSpeed = t.hasBike ? 12 : 8;
    const swingAngle = Math.sin(time * swingSpeed) * 0.45;
    t.leftLeg.rotation.x = swingAngle;
    t.rightLeg.rotation.x = -swingAngle;
  });
}

// 依據攝影機旋轉角 (cameraYaw)、俯瞰角 (cameraPitch) 與縮放基準 (viewSize) 更新攝影機位置
function updateCameraPosition() {
  const fovRad = THREE.MathUtils.degToRad(camera.fov);
  const distance = viewSize / Math.tan(fovRad / 2);

  const x = cameraTarget.x + distance * Math.cos(cameraPitch) * Math.sin(cameraYaw);
  const y = cameraTarget.y + distance * Math.sin(cameraPitch);
  const z = cameraTarget.z + distance * Math.cos(cameraPitch) * Math.cos(cameraYaw);

  camera.position.set(x, y, z);
  camera.lookAt(cameraTarget);
}