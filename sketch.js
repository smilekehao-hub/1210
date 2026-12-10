// 設定老師的全班共用多人連線伺服器網址（嚴格維持指定網址）
const SERVER_URL = 'https://cfchen58.synology.me:3443';

// 記錄滑鼠左鍵拖曳旋轉相關變數
let prevMouseX = 0;
let prevMouseY = 0;
let isDragging = false;

// 記錄連線狀態、自己的玩家 ID 與目前探索進度數值
let isConnected = false;
let myPlayerId = null;
let myProgressCount = 0;
// 節流計時器：限制 MP.move 傳送頻率（每 80 毫秒最多送一次）
let lastMoveSentTime = 0;

// p5.js 的初始化函式，網頁載入完成時自動執行一次
function setup() {
  // 隱藏 p5 預設的 2D 畫布，直接使用 Three.js 的全螢幕 3D 畫布
  noCanvas();
  // 初始化 3D 場景、三座島嶼、NPC 與本地玩家分身
  initThreeScene();
  // 綁定聊天室與進度按鈕事件
  setupMultiplayerUI();
}

// 全域函式：供 HTML 按鈕 onclick="handleJoinClick()" 直接呼叫
function handleJoinClick() {
  const nicknameInput = document.getElementById('nickname-input');
  const overlay = document.getElementById('login-overlay');
  const rawName = nicknameInput ? nicknameInput.value.trim() : '';
  const playerName = rawName || '探索者' + Math.floor(Math.random() * 100);

  // 第一時間隱藏登入遮罩，確保玩家不會被卡住
  if (overlay) {
    overlay.style.display = 'none';
  }

  // 執行連線至老師的全班共用伺服器
  connectToClassServer(playerName);
}

// 綁定聊天室與進度按鈕事件
function setupMultiplayerUI() {
  const chatSendBtn = document.getElementById('chat-send');
  const chatInput = document.getElementById('chat-input');
  const progressBtn = document.getElementById('btn-progress');

  if (chatSendBtn) {
    chatSendBtn.addEventListener('click', () => {
      const msg = chatInput.value.trim();
      if (!msg) return;
      if (typeof MP !== 'undefined' && MP.chat) {
        MP.chat(msg);
      }
      chatInput.value = '';
    });
  }

  if (chatInput) {
    chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && chatSendBtn) chatSendBtn.click();
    });
  }

  if (progressBtn) {
    progressBtn.addEventListener('click', () => {
      myProgressCount += 1;
      if (typeof MP !== 'undefined') {
        if (MP.progress) MP.progress(myProgressCount);
        if (MP.send) MP.send('progress_announce', { count: myProgressCount });
      }
      appendChatMessage('系統', `已將你的探索進度（${myProgressCount}）同步至全班伺服器！`, '#34d399');
    });
  }
}

// 連線到老師的全班共用伺服器並註冊 MP 監聽事件
function connectToClassServer(playerName) {
  const statusEl = document.getElementById('conn-status');

  if (typeof updateLocalPlayerLabel === 'function') {
    updateLocalPlayerLabel(playerName);
  }

  if (typeof MP === 'undefined') {
    if (statusEl) {
      statusEl.textContent = 'mp.js 未載入（離線預覽中）';
      statusEl.style.color = '#f87171';
    }
    appendChatMessage('系統', '無法載入伺服器上的 mp.js，請確認網路或主機狀態（目前為單機漫遊）。', '#f87171');
    return;
  }

  try {
    if (statusEl) statusEl.textContent = '連線中...';

    // 檢查 MP.connect 的函式定義特徵，自動匹配老師 mp.js 的參數格式
    const fnStr = MP.connect.toString();
    if (fnStr.includes('serverUrl')) {
      MP.connect({ serverUrl: SERVER_URL, name: playerName, nickname: playerName });
    } else if (fnStr.includes('host')) {
      MP.connect({ host: SERVER_URL, name: playerName, nickname: playerName });
    } else if (fnStr.includes('{') && fnStr.indexOf('{') < fnStr.indexOf(')')) {
      // 若第一個參數是解構物件（例如 connect({ url, name })）
      MP.connect({ url: SERVER_URL, name: playerName, nickname: playerName });
    } else {
      // 若是單一字串參數或 (url, name) 形式
      MP.connect(SERVER_URL, playerName);
    }

    isConnected = true;
    if (statusEl) {
      statusEl.textContent = `已連線 (${playerName})`;
      statusEl.style.color = '#4ade80';
    }
    appendChatMessage('系統', `歡迎 ${playerName} 加入全班共用世界！`, '#4ade80');

    // 傳送初始出生座標
    if (MP.move) {
      MP.move(myState.x, myState.z, myState.facing);
    }

    // 監聽全班玩家名單與即時座標更新
    if (MP.on) {
      MP.on('players', (playersList, selfId) => {
        if (selfId) myPlayerId = selfId;
        const list = Array.isArray(playersList) ? playersList : Object.values(playersList || {});
        const countEl = document.getElementById('player-count');
        if (countEl) countEl.textContent = list.length;
        syncRemotePlayers(list, myPlayerId);
      });
    }

    // 監聽聊天室與自訂廣播訊息
    if (MP.onMessage) {
      MP.onMessage((data) => {
        if (!data) return;
        if (data.type === 'chat' || data.text || data.message) {
          const sender = data.name || data.sender || '同學';
          const content = data.text || data.message || '';
          appendChatMessage(sender, content, '#f8fafc');
        } else if (data.type === 'progress_announce') {
          const sender = data.name || '同學';
          const count = data.payload ? data.payload.count : '';
          appendChatMessage('進度動態', `${sender} 達成了第 ${count} 階段探索！`, '#fbbf24');
        }
      });
    }
  } catch (err) {
    console.error('MP 連線錯誤：', err);
    // 在聊天室印出 MP.connect 原始簽章，方便確認參數名稱
    console.log('MP.connect 定義：', MP.connect.toString());
    if (statusEl) {
      statusEl.textContent = '連線發生錯誤';
      statusEl.style.color = '#f87171';
    }
    appendChatMessage('系統', `連線錯誤：${err.message}`, '#f87171');
  }
}

// 在左下角聊天室新增一則訊息紀錄
function appendChatMessage(sender, text, color = '#f8fafc') {
  const box = document.getElementById('chat-messages');
  if (!box) return;
  const line = document.createElement('div');
  line.style.color = color;
  line.textContent = `${sender}：${text}`;
  box.appendChild(line);
  box.scrollTop = box.scrollHeight;
}

// p5.js 主繪圖迴圈，每秒約執行 60 次
function draw() {
  const elapsedSeconds = millis() / 1000;

  // 處理鍵盤 WASD 與方向鍵移動本地玩家（含陸地與橋樑邊界限制）
  handleLocalPlayerMovement(elapsedSeconds);
  // 更新其他連線同學的平滑移動與擺腿動畫
  updateRemotePlayersAnimation(elapsedSeconds);
  // 更新場景內自動巡邏的 NPC 路人與腳踏車騎士
  updateTravelers(elapsedSeconds);

  // 渲染 3D 畫面
  if (renderer && scene && camera) {
    renderer.render(scene, camera);
  }
}

// 處理本地玩家鍵盤移動（嚴格限制不可超出三座陸地與三座橋樑）
function handleLocalPlayerMovement(time) {
  if (!localPlayer) return;

  // 若玩家正在輸入框打字，則暫停角色移動避免誤觸
  const activeTag = document.activeElement ? document.activeElement.tagName : '';
  if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

  let moveX = 0;
  let moveZ = 0;
  const speed = 0.14;

  // 偵測方向鍵或 WASD 按鍵狀態（W=87, S=83, A=65, D=68）
  if (keyIsDown(UP_ARROW) || keyIsDown(87)) moveZ -= 1;
  if (keyIsDown(DOWN_ARROW) || keyIsDown(83)) moveZ += 1;
  if (keyIsDown(LEFT_ARROW) || keyIsDown(65)) moveX -= 1;
  if (keyIsDown(RIGHT_ARROW) || keyIsDown(68)) moveX += 1;

  if (moveX !== 0 || moveZ !== 0) {
    // 依據目前攝影機的水平旋轉角 (cameraYaw) 轉換移動方向
    const forwardX = -Math.sin(cameraYaw);
    const forwardZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);

    let worldDX = rightX * moveX + forwardX * (-moveZ);
    let worldDZ = rightZ * moveX + forwardZ * (-moveZ);

    const len = Math.hypot(worldDX, worldDZ);
    if (len > 0) {
      worldDX = (worldDX / len) * speed;
      worldDZ = (worldDZ / len) * speed;
    }

    // 永遠先更新面向角度（即使頂到邊界也能原地轉頭）
    myState.facing = Math.atan2(worldDX, worldDZ);
    localPlayer.group.rotation.y = myState.facing;

    // 碰撞邊界檢測與貼邊滑行邏輯
    const targetX = myState.x + worldDX;
    const targetZ = myState.z + worldDZ;
    let moved = false;

    if (isWalkablePosition(targetX, targetZ)) {
      myState.x = targetX;
      myState.z = targetZ;
      moved = true;
    } else {
      if (isWalkablePosition(targetX, myState.z)) {
        myState.x = targetX;
        moved = true;
      }
      if (isWalkablePosition(myState.x, targetZ)) {
        myState.z = targetZ;
        moved = true;
      }
    }

    if (moved) {
      localPlayer.group.position.set(myState.x, 0, myState.z);
      cameraTarget.set(myState.x, 0, myState.z);
      updateCameraPosition();

      // 播放本地角色雙腿擺動動畫
      const swing = Math.sin(time * 12) * 0.45;
      localPlayer.leftLeg.rotation.x = swing;
      localPlayer.rightLeg.rotation.x = -swing;

      // 若已連線至伺服器，每 80 毫秒呼叫一次 MP.move 同步最新位置
      const now = millis();
      if (isConnected && typeof MP !== 'undefined' && MP.move && now - lastMoveSentTime > 80) {
        MP.move(Number(myState.x.toFixed(2)), Number(myState.z.toFixed(2)), Number(myState.facing.toFixed(2)));
        lastMoveSentTime = now;
      }
    } else {
      localPlayer.leftLeg.rotation.x = 0;
      localPlayer.rightLeg.rotation.x = 0;
    }
  } else {
    localPlayer.leftLeg.rotation.x = 0;
    localPlayer.rightLeg.rotation.x = 0;
  }
}

// p5.js 事件：滑鼠游標上下移動時調整攝影機視角 FOV（50 度到 20 度）
function mouseMoved() {
  if (!camera) return;
  const newFov = map(mouseY, 0, height || window.innerHeight, 50, 20, true);
  camera.fov = newFov;
  camera.updateProjectionMatrix();
  updateCameraPosition();
}

// p5.js 事件：滑鼠左鍵按下開始拖曳旋轉
function mousePressed(event) {
  if (event && event.target && event.target.tagName !== 'CANVAS') return;
  if (mouseButton === LEFT) {
    isDragging = true;
    prevMouseX = mouseX;
    prevMouseY = mouseY;
  }
}

// p5.js 事件：按住滑鼠左鍵拖曳旋轉攝影機環繞與俯瞰角度
function mouseDragged() {
  if (isDragging) {
    const deltaX = mouseX - prevMouseX;
    const deltaY = mouseY - prevMouseY;

    cameraYaw -= deltaX * 0.008;
    cameraPitch = constrain(cameraPitch + deltaY * 0.008, 0.26, 1.48);

    prevMouseX = mouseX;
    prevMouseY = mouseY;
    updateCameraPosition();
  }
}

// p5.js 事件：放開滑鼠左鍵結束旋轉
function mouseReleased() {
  isDragging = false;
}

// p5.js 事件：滾動滑鼠滾輪調整 viewSize 進行場景縮放
function mouseWheel(event) {
  if (event && event.target && event.target.id === 'chat-messages') return;
  viewSize += event.delta * 0.015;
  viewSize = constrain(viewSize, 6, 40);
  updateCameraPosition();
  return false;
}

// p5.js 事件：視窗大小改變時自動更新比例
function windowResized() {
  if (!camera || !renderer) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}