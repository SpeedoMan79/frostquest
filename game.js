import * as THREE from 'three';

// --- GAME STATE ---
const state = {
  hp: 96,
  maxHp: 145,
  coins: 422,
  gems: 13,
  potions: 2,
  level: 4,
  xp: 966,
  maxXp: 1000,
  yaw: 0,
  pitch: 0.28,
  isAttacking: false,
  dodgeTimer: 0
};

// --- SCREEN NAVIGATION ---
const titleScreen = document.getElementById('title-screen');
const mapScreen = document.getElementById('map-screen');
const gameScreen = document.getElementById('game-screen');

function showScreen(target) {
  [titleScreen, mapScreen, gameScreen].forEach(s => s.classList.remove('active'));
  target.classList.add('active');
}

document.getElementById('btn-play').addEventListener('click', () => showScreen(mapScreen));
document.getElementById('btn-enter-world').addEventListener('click', () => showScreen(gameScreen));
document.getElementById('btn-open-map').addEventListener('click', () => showScreen(mapScreen));

// --- HUD UPDATES ---
function updateHUD() {
  document.getElementById('hp-text').textContent = `${state.hp}/${state.maxHp}`;
  document.getElementById('hp-fill').style.width = `${Math.max(0, (state.hp / state.maxHp) * 100)}%`;
  document.getElementById('hud-coins').textContent = state.coins;
  document.getElementById('map-coins').textContent = state.coins;
  document.getElementById('hud-gems').textContent = state.gems;
  document.getElementById('map-gems').textContent = state.gems;
  document.getElementById('hud-potions').textContent = state.potions;
  document.getElementById('map-potions').textContent = state.potions;
  document.getElementById('xp-level').textContent = `LV ${state.level}`;
  document.getElementById('xp-value').textContent = `${state.xp}/${state.maxXp}`;
  document.getElementById('xp-fill').style.width = `${(state.xp / state.maxXp) * 100}%`;
}

function usePotion() {
  if (state.potions > 0 && state.hp < state.maxHp) {
    state.potions--;
    state.hp = Math.min(state.maxHp, state.hp + 45);
    updateHUD();
  }
}

document.getElementById('btn-heal').addEventListener('click', usePotion);
document.getElementById('btn-potion').addEventListener('click', usePotion);
updateHUD();

// --- THREE.JS SCENE SETUP ---
const canvas = document.getElementById('game-canvas');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcbe6f7);
scene.fog = new THREE.FogExp2(0xd6eaf8, 0.011);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 220);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;

// Lights
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x85929e, 1.1);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff9e6, 1.2);
dirLight.position.set(25, 40, 20);
dirLight.castShadow = true;
scene.add(dirLight);

// Snowy Ground
const groundGeo = new THREE.PlaneGeometry(240, 240, 32, 32);
groundGeo.rotateX(-Math.PI / 2);
const groundMat = new THREE.MeshStandardMaterial({ color: 0xf0f8ff, roughness: 0.9 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.receiveShadow = true;
scene.add(ground);

// Snow-capped Cliffs & Ice Formations
const cliffMat = new THREE.MeshStandardMaterial({ color: 0x7f8c8d, roughness: 0.85 });
const iceMat = new THREE.MeshStandardMaterial({ color: 0x5dade2, roughness: 0.25, transparent: true, opacity: 0.9 });
const treeMat = new THREE.MeshStandardMaterial({ color: 0x1e5631, roughness: 0.8 });
const snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });

const obstacles = [];

function createCliff(x, z, w, h, d, rotY = 0) {
  const group = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cliffMat);
  rock.position.y = h / 2;
  rock.castShadow = true;
  rock.receiveShadow = true;
  group.add(rock);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, 1.2, d * 1.04), snowMat);
  cap.position.y = h + 0.4;
  group.add(cap);

  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  scene.add(group);
  obstacles.push({ x, z, radius: Math.max(w, d) * 0.55 });
}

function createPineTree(x, z, scale = 1) {
  const tree = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(2.2 * scale - i * 0.45 * scale, 3.2 * scale, 7),
      treeMat
    );
    cone.position.y = (1.6 + i * 1.8) * scale;
    cone.castShadow = true;
    tree.add(cone);
  }
  tree.position.set(x, 0, z);
  scene.add(tree);
  obstacles.push({ x, z, radius: 1.2 * scale });
}

// Perimeter Cliffs + Scenic Rocks/Trees
createCliff(-24, -18, 14, 16, 8, 0.3);
createCliff(0, -26, 22, 18, 8, -0.1);
createCliff(25, -16, 15, 15, 9, -0.4);
createCliff(-14, 6, 7, 3.5, 5, 0.2);

const iceCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(3.5, 0), iceMat);
iceCrystal.position.set(14, 1.5, 3);
iceCrystal.rotation.z = 0.5;
scene.add(iceCrystal);

const treeCoords = [
  [-8, -10, 1.1], [-4, -12, 1.3], [6, -11, 1.2], [10, -13, 1.0],
  [-18, 2, 1.2], [19, -4, 1.3], [-10, 14, 1.1], [12, 15, 1.2]
];
treeCoords.forEach(([x, z, s]) => createPineTree(x, z, s));

// --- WARRIOR PLAYER ---
const player = new THREE.Group();
const tunic = new THREE.Mesh(
  new THREE.BoxGeometry(1.1, 1.5, 0.7),
  new THREE.MeshStandardMaterial({ color: 0x2471a3 })
);
tunic.position.y = 1.4;
tunic.castShadow = true;
player.add(tunic);

const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.45, 12, 12),
  new THREE.MeshStandardMaterial({ color: 0xf5cba7 })
);
head.position.y = 2.5;
player.add(head);

const swordPivot = new THREE.Group();
swordPivot.position.set(0.75, 1.6, 0.2);
const sword = new THREE.Mesh(
  new THREE.BoxGeometry(0.14, 1.8, 0.06),
  new THREE.MeshStandardMaterial({ color: 0xd5dbdb, metalness: 0.6, roughness: 0.25 })
);
sword.position.y = 0.8;
swordPivot.add(sword);
player.add(swordPivot);

scene.add(player);

// --- ENEMY BEAST ---
const beast = new THREE.Mesh(
  new THREE.DodecahedronGeometry(1.6, 0),
  new THREE.MeshStandardMaterial({ color: 0x5d6d7e, roughness: 0.6 })
);
beast.position.set(8, 1.6, -8);
beast.castShadow = true;
scene.add(beast);
let beastHp = 100;

// --- JOYSTICK & TOUCH CAMERA ---
const stick = document.getElementById('joystick-stick');
const joyZone = document.getElementById('joystick-zone');
let moveVec = { x: 0, y: 0 };
let joyTouchId = null;
const joyCenter = { x: 55, y: 55 };
const maxRadius = 38;

joyZone.addEventListener('touchstart', (e) => {
  const t = e.changedTouches[0];
  joyTouchId = t.identifier;
  updateJoystick(t);
}, { passive: false });

joyZone.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) updateJoystick(t);
  }
}, { passive: false });

function resetJoystick(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      joyTouchId = null;
      moveVec = { x: 0, y: 0 };
      stick.style.left = '33px';
      stick.style.top = '33px';
    }
  }
}
joyZone.addEventListener('touchend', resetJoystick);
joyZone.addEventListener('touchcancel', resetJoystick);

function updateJoystick(t) {
  const rect = joyZone.getBoundingClientRect();
  let dx = (t.clientX - rect.left) - joyCenter.x;
  let dy = (t.clientY - rect.top) - joyCenter.y;
  const dist = Math.hypot(dx, dy);
  if (dist > maxRadius) {
    dx = (dx / dist) * maxRadius;
    dy = (dy / dist) * maxRadius;
  }
  stick.style.left = `${joyCenter.x + dx - 22}px`;
  stick.style.top = `${joyCenter.y + dy - 22}px`;
  moveVec.x = dx / maxRadius;
  moveVec.y = dy / maxRadius;
}

// Camera Touch Swipe
const camZone = document.getElementById('camera-zone');
let lastCamTouch = null;
camZone.addEventListener('touchstart', (e) => {
  lastCamTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}, { passive: true });

camZone.addEventListener('touchmove', (e) => {
  if (!lastCamTouch) return;
  const t = e.touches[0];
  const dx = t.clientX - lastCamTouch.x;
  const dy = t.clientY - lastCamTouch.y;
  state.yaw -= dx * 0.008;
  state.pitch = Math.max(0.08, Math.min(0.85, state.pitch + dy * 0.006));
  lastCamTouch = { x: t.clientX, y: t.clientY };
}, { passive: true });

// Combat Actions
document.getElementById('btn-attack').addEventListener('click', () => {
  if (state.isAttacking) return;
  state.isAttacking = true;
  swordPivot.rotation.x = -1.3;

  const distToBeast = player.position.distanceTo(beast.position);
  if (distToBeast < 5.5 && beastHp > 0) {
    beastHp -= 35;
    state.coins += 10;
    state.xp += 35;
    if (state.xp >= state.maxXp) {
      state.xp -= state.maxXp;
      state.level++;
      state.maxHp += 15;
      state.hp = state.maxHp;
    }
    if (beastHp <= 0) {
      beast.visible = false;
      state.gems += 1;
    }
    updateHUD();
  }

  setTimeout(() => {
    swordPivot.rotation.x = 0;
    state.isAttacking = false;
  }, 220);
});

document.getElementById('btn-dodge').addEventListener('click', () => {
  state.dodgeTimer = 0.22;
});

// --- MINIMAP RENDERER ---
const miniCanvas = document.getElementById('minimap-canvas');
const miniCtx = miniCanvas.getContext('2d');

function drawMinimap() {
  const w = miniCanvas.width;
  const h = miniCanvas.height;
  miniCtx.clearRect(0, 0, w, h);
  miniCtx.fillStyle = 'rgba(232, 246, 253, 0.9)';
  miniCtx.fillRect(0, 0, w, h);

  const scale = 1.6;
  const cx = w / 2;
  const cy = h / 2;

  // Player dot
  const px = cx + player.position.x * scale;
  const py = cy + player.position.z * scale;
  miniCtx.fillStyle = '#e67e22';
  miniCtx.beginPath();
  miniCtx.arc(px, py, 4, 0, Math.PI * 2);
  miniCtx.fill();

  // Beast dot
  if (beast.visible) {
    const bx = cx + beast.position.x * scale;
    const by = cy + beast.position.z * scale;
    miniCtx.fillStyle = '#c0392b';
    miniCtx.beginPath();
    miniCtx.arc(bx, by, 4, 0, Math.PI * 2);
    miniCtx.fill();
  }
}

// --- MAIN LOOP ---
let prevTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;

  if (!gameScreen.classList.contains('active')) return;

  // Movement relative to camera yaw
  const forward = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
  const right = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));

  let inputX = moveVec.x;
  let inputZ = moveVec.y;
  if (state.dodgeTimer > 0) {
    state.dodgeTimer -= dt;
    inputZ = -2.2;
  }

  const moveDir = new THREE.Vector3()
    .addScaledVector(right, inputX)
    .addScaledVector(forward, -inputZ);

  if (moveDir.lengthSq() > 0.001) {
    moveDir.normalize();
    const speed = state.dodgeTimer > 0 ? 18 : 8.5;
    const nextX = player.position.x + moveDir.x * speed * dt;
    const nextZ = player.position.z + moveDir.z * speed * dt;

    const blocked = obstacles.some(ob => Math.hypot(nextX - ob.x, nextZ - ob.z) < ob.radius + 0.7);
    if (!blocked) {
      player.position.x = Math.max(-55, Math.min(55, nextX));
      player.position.z = Math.max(-55, Math.min(55, nextZ));
    }

    const targetAngle = Math.atan2(moveDir.x, moveDir.z);
    player.rotation.y = targetAngle;
  }

  // Third-person camera follow
  const camDist = 9.5;
  camera.position.x = player.position.x + Math.sin(state.yaw) * Math.cos(state.pitch) * camDist;
  camera.position.y = player.position.y + 2.5 + Math.sin(state.pitch) * camDist;
  camera.position.z = player.position.z + Math.cos(state.yaw) * Math.cos(state.pitch) * camDist;
  camera.lookAt(player.position.x, player.position.y + 1.8, player.position.z);

  // Beast idle/patrol
  if (beast.visible) {
    beast.rotation.y += dt * 1.2;
  }

  drawMinimap();
  renderer.render(scene, camera);
}

requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
