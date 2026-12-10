import * as THREE from 'three';

const SAVE_KEY = 'frost_quest_save_v1';

const REGIONS = {
  nanook: {
    name: 'NANOOK WORLD',
    bossName: 'NANOOK',
    sky: 0xb8dcf4,
    fog: 0xcde6f7,
    groundColor: 0xf4faff,
    cliffTint: 0x94a3b8,
    bossColor: 0x334155,
    minionColor: 0x64748b,
    bossMaxHp: 180,
    bossDmg: 16
  },
  ferno: {
    name: 'FERNO VALLEY',
    bossName: 'FERNO',
    sky: 0x451a1a,
    fog: 0x7f1d1d,
    groundColor: 0x7c2d12,
    cliffTint: 0x431407,
    bossColor: 0xdc2626,
    minionColor: 0xf97316,
    bossMaxHp: 260,
    bossDmg: 24
  },
  sepron: {
    name: 'SEPRON COAST',
    bossName: 'SEPRON',
    sky: 0x0f4c5c,
    fog: 0x16697a,
    groundColor: 0xdbeafe,
    cliffTint: 0x334155,
    bossColor: 0x0284c7,
    minionColor: 0x0d9488,
    bossMaxHp: 340,
    bossDmg: 30
  }
};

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
  swordLv: 1,
  armorLv: 1,
  selectedRegion: 'nanook',
  unlockedRegions: ['nanook'],
  defeatedBosses: [],
  openedChests: [],
  yaw: 0,
  pitch: 0.25,
  isAttacking: false,
  attackAnim: 0,
  isBlocking: false,
  dodgeTimer: 0,
  invulnTimer: 0,
  walkCycle: 0
};

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    Object.assign(state, saved);
  } catch (_) {}
}

function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      hp: state.hp,
      maxHp: state.maxHp,
      coins: state.coins,
      gems: state.gems,
      potions: state.potions,
      level: state.level,
      xp: state.xp,
      maxXp: state.maxXp,
      swordLv: state.swordLv,
      armorLv: state.armorLv,
      selectedRegion: state.selectedRegion,
      unlockedRegions: state.unlockedRegions,
      defeatedBosses: state.defeatedBosses,
      openedChests: state.openedChests
    }));
  } catch (_) {}
}

loadSave();

// --- WEB AUDIO SOUND EFFECTS ---
let audioCtx = null;
function playSfx(type) {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (!audioCtx || audioCtx.state === 'suspended') return;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    const now = audioCtx.currentTime;
    if (type === 'slash') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.14);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'block') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.12);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (type === 'hit') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.18);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (type === 'reward') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587, now);
      osc.frequency.setValueAtTime(880, now + 0.08);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    }
  } catch (_) {}
}

// --- BANNER NOTIFICATION ---
let bannerTimeout = null;
function showBanner(msg, duration = 2200) {
  const el = document.getElementById('game-banner');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => {
    el.classList.add('hidden');
  }, duration);
}

// --- SCREEN & MAP UI ---
const titleScreen = document.getElementById('title-screen');
const mapScreen = document.getElementById('map-screen');
const gameScreen = document.getElementById('game-screen');

function showScreen(target) {
  [titleScreen, mapScreen, gameScreen].forEach(s => s.classList.remove('active'));
  target.classList.add('active');
  if (target === mapScreen) refreshMapUI();
}

function refreshMapUI() {
  const fernoUnlocked = state.unlockedRegions.includes('ferno');
  const sepronUnlocked = state.unlockedRegions.includes('sepron');

  const badgeFerno = document.getElementById('badge-ferno');
  const btnFerno = document.getElementById('btn-unlock-ferno');
  if (fernoUnlocked) {
    badgeFerno.textContent = 'FERNO';
    badgeFerno.classList.remove('locked');
    badgeFerno.classList.add('unlocked-alt');
    btnFerno.classList.add('hidden');
  }

  const badgeSepron = document.getElementById('badge-sepron');
  const btnSepron = document.getElementById('btn-unlock-sepron');
  if (sepronUnlocked) {
    badgeSepron.textContent = 'SEPRON';
    badgeSepron.classList.remove('locked');
    badgeSepron.classList.add('unlocked-alt');
    btnSepron.classList.add('hidden');
  }

  document.querySelectorAll('.boss-node').forEach(node => {
    node.classList.toggle('selected', node.dataset.region === state.selectedRegion);
  });

  const reg = REGIONS[state.selectedRegion];
  document.getElementById('selected-region-label').textContent = reg.name;
  const bossDone = state.defeatedBosses.includes(state.selectedRegion);
  const chestsFound = ['c1', 'c2'].filter(id => state.openedChests.includes(`${state.selectedRegion}_${id}`)).length;
  const pct = Math.min(100, (bossDone ? 50 : 24) + chestsFound * 25);
  document.getElementById('stat-world').textContent = `${pct}%`;
  document.getElementById('stat-equip').textContent = `${Math.min(100, (state.swordLv + state.armorLv) * 15)}%`;
  document.getElementById('stat-ach').textContent = `${Math.min(100, state.defeatedBosses.length * 34)}%`;
  document.getElementById('stat-tres').textContent = `${Math.min(100, state.openedChests.length * 17)}%`;
}

document.getElementById('node-nanook').addEventListener('click', () => {
  state.selectedRegion = 'nanook';
  refreshMapUI();
});

document.getElementById('node-ferno').addEventListener('click', () => {
  if (state.unlockedRegions.includes('ferno')) {
    state.selectedRegion = 'ferno';
    refreshMapUI();
  }
});

document.getElementById('node-sepron').addEventListener('click', () => {
  if (state.unlockedRegions.includes('sepron')) {
    state.selectedRegion = 'sepron';
    refreshMapUI();
  }
});

document.getElementById('btn-unlock-ferno').addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.defeatedBosses.includes('nanook') || state.gems >= 3) {
    if (!state.defeatedBosses.includes('nanook')) {
      state.gems -= 3;
    }
    if (!state.unlockedRegions.includes('ferno')) state.unlockedRegions.push('ferno');
    state.selectedRegion = 'ferno';
    playSfx('reward');
    updateHUD();
    refreshMapUI();
    saveGame();
  } else {
    showBanner('Defeat Nanook or spend 3 Gems to unlock Ferno!');
  }
});

document.getElementById('btn-unlock-sepron').addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.defeatedBosses.includes('ferno') || state.gems >= 5) {
    if (!state.defeatedBosses.includes('ferno')) {
      state.gems -= 5;
    }
    if (!state.unlockedRegions.includes('sepron')) state.unlockedRegions.push('sepron');
    state.selectedRegion = 'sepron';
    playSfx('reward');
    updateHUD();
    refreshMapUI();
    saveGame();
  } else {
    showBanner('Defeat Ferno or spend 5 Gems to unlock Sepron!');
  }
});

document.getElementById('btn-play').addEventListener('click', () => {
  playSfx('reward');
  showScreen(mapScreen);
});

document.getElementById('btn-enter-world').addEventListener('click', () => {
  loadRegion(state.selectedRegion);
  showScreen(gameScreen);
});

document.getElementById('btn-open-map').addEventListener('click', () => showScreen(mapScreen));

// --- HUD & UPGRADES ---
function updateHUD() {
  document.getElementById('hp-text').textContent = `${Math.max(0, Math.floor(state.hp))}/${state.maxHp}`;
  document.getElementById('hp-fill').style.width = `${Math.max(0, (state.hp / state.maxHp) * 100)}%`;
  document.getElementById('hud-coins').textContent = state.coins;
  document.getElementById('map-coins').textContent = state.coins;
  document.getElementById('hud-gems').textContent = state.gems;
  document.getElementById('map-gems').textContent = state.gems;
  document.getElementById('hud-potions').textContent = state.potions;
  document.getElementById('map-potions').textContent = state.potions;
  document.getElementById('xp-level').textContent = `LV ${state.level}`;
  document.getElementById('xp-value').textContent = `${state.xp}/${state.maxXp}`;
  document.getElementById('xp-fill').style.width = `${Math.min(100, (state.xp / state.maxXp) * 100)}%`;
  document.getElementById('upg-sword-lv').textContent = state.swordLv;
  document.getElementById('upg-armor-lv').textContent = state.armorLv;
  document.getElementById('buy-sword').textContent = `🟡 ${state.swordLv * 120}`;
  document.getElementById('buy-armor').textContent = `🟡 ${state.armorLv * 120}`;
}

function grantXp(amount) {
  state.xp += amount;
  while (state.xp >= state.maxXp) {
    state.xp -= state.maxXp;
    state.level++;
    state.maxHp += 15;
    state.hp = state.maxHp;
    playSfx('reward');
    showBanner(`Level Up! Reached LV ${state.level}`);
  }
}

function usePotion() {
  if (state.potions > 0 && state.hp < state.maxHp) {
    state.potions--;
    state.hp = Math.min(state.maxHp, state.hp + 50);
    playSfx('reward');
    showBanner('Used Potion (+50 HP)');
    updateHUD();
    saveGame();
  }
}

document.getElementById('btn-heal').addEventListener('click', usePotion);
document.getElementById('btn-potion').addEventListener('click', usePotion);

// Shop Modal
const shopModal = document.getElementById('shop-modal');
document.getElementById('btn-open-shop').addEventListener('click', () => shopModal.classList.remove('hidden'));
document.getElementById('btn-close-shop').addEventListener('click', () => shopModal.classList.add('hidden'));

document.getElementById('buy-sword').addEventListener('click', () => {
  const cost = state.swordLv * 120;
  if (state.coins >= cost) {
    state.coins -= cost;
    state.swordLv++;
    playSfx('reward');
    showBanner(`Sword upgraded to LV ${state.swordLv}!`);
    updateHUD();
    saveGame();
  }
});

document.getElementById('buy-armor').addEventListener('click', () => {
  const cost = state.armorLv * 120;
  if (state.coins >= cost) {
    state.coins -= cost;
    state.armorLv++;
    state.maxHp += 25;
    state.hp = Math.min(state.maxHp, state.hp + 25);
    playSfx('reward');
    showBanner(`Armor upgraded to LV ${state.armorLv}!`);
    updateHUD();
    saveGame();
  }
});

document.getElementById('buy-potion').addEventListener('click', () => {
  if (state.coins >= 50) {
    state.coins -= 50;
    state.potions++;
    playSfx('reward');
    showBanner('Bought +1 Potion!');
    updateHUD();
    saveGame();
  }
});

document.getElementById('buy-gem-pack').addEventListener('click', () => {
  if (state.gems >= 2) {
    state.gems -= 2;
    state.coins += 150;
    grantXp(40);
    updateHUD();
    saveGame();
  }
});

updateHUD();

// --- PROCEDURAL TEXTURES ---
function makeSnowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e9f4fc';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = Math.random() * 2.2;
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(255,255,255,0.55)' : 'rgba(155,188,216,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  for (let y = 20; y < 256; y += 44) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y - 14, 170, y + 14, 256, y - 4);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return tex;
}

function makeRockTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6c7a89';
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 6) {
    const shade = 85 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 16})`;
    ctx.fillRect(x, 0, 5, 256);
  }
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(25,35,45,0.25)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 14);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// --- THREE.JS SCENE SETUP ---
const canvas = document.getElementById('game-canvas');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 240);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x7a96b0, 1.15);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff7e0, 1.35);
dirLight.position.set(28, 45, 22);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
scene.add(dirLight);

const snowTex = makeSnowTexture();
const rockTex = makeRockTexture();

const groundGeo = new THREE.PlaneGeometry(240, 240, 48, 48);
groundGeo.rotateX(-Math.PI / 2);
const posAttr = groundGeo.attributes.position;
for (let i = 0; i < posAttr.count; i++) {
  const x = posAttr.getX(i);
  const z = posAttr.getZ(i);
  const distFromCenter = Math.hypot(x, z);
  const wave = distFromCenter > 24 ? (Math.sin(x * 0.08) + Math.cos(z * 0.08)) * 1.4 : (Math.sin(x * 0.15) * Math.cos(z * 0.15)) * 0.25;
  posAttr.setY(i, wave);
}
groundGeo.computeVertexNormals();

const groundMat = new THREE.MeshStandardMaterial({
  map: snowTex,
  color: 0xf4faff,
  roughness: 0.85
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.receiveShadow = true;
scene.add(ground);

const worldGroup = new THREE.Group();
scene.add(worldGroup);

const cliffMat = new THREE.MeshStandardMaterial({ map: rockTex, color: 0x94a3b8, roughness: 0.85 });
const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf7fbff, roughness: 0.65 });
const iceMat = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x0c4a6e,
  emissiveIntensity: 0.25,
  roughness: 0.18,
  metalness: 0.1
});
const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1b4d2e, roughness: 0.82 });
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a2e1b, roughness: 0.9 });

let obstacles = [];
let chests = [];
let minions = [];
let bossObj = null;

function createCragCliff(x, z, radius, height, rotY = 0) {
  const group = new THREE.Group();
  const cragGeo = new THREE.CylinderGeometry(radius * 0.55, radius, height, 7, 2);
  const cPos = cragGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const vx = cPos.getX(i);
    const vz = cPos.getZ(i);
    const angle = Math.atan2(vz, vx);
    const jag = 1 + Math.sin(angle * 3 + rotY) * 0.22;
    cPos.setX(i, vx * jag);
    cPos.setZ(i, vz * jag);
  }
  cragGeo.computeVertexNormals();

  const rock = new THREE.Mesh(cragGeo, cliffMat);
  rock.position.y = height / 2 - 0.5;
  rock.castShadow = true;
  rock.receiveShadow = true;
  group.add(rock);

  const capGeo = new THREE.ConeGeometry(radius * 0.78, height * 0.24, 7);
  const cap = new THREE.Mesh(capGeo, snowCapMat);
  cap.position.y = height * 0.88;
  cap.castShadow = true;
  group.add(cap);

  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  worldGroup.add(group);
  obstacles.push({ x, z, radius: radius * 0.85 });
}

function createPineTree(x, z, scale = 1) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.34 * scale, 1.5 * scale, 6), trunkMat);
  trunk.position.y = 0.75 * scale;
  trunk.castShadow = true;
  tree.add(trunk);

  for (let i = 0; i < 4; i++) {
    const r = (2.1 - i * 0.38) * scale;
    const h = 2.2 * scale;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), foliageMat);
    cone.position.y = (2.1 + i * 1.25) * scale;
    cone.castShadow = true;
    cone.receiveShadow = true;
    tree.add(cone);
  }

  tree.position.set(x, 0, z);
  worldGroup.add(tree);
  obstacles.push({ x, z, radius: 1.0 * scale });
}

function createChest(id, x, z) {
  const key = `${state.selectedRegion}_${id}`;
  if (state.openedChests.includes(key)) return;

  const chestGroup = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.85, 0.85),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 })
  );
  box.position.y = 0.42;
  box.castShadow = true;

  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.16, 0.9),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.5, roughness: 0.3 })
  );
  trim.position.y = 0.78;
  chestGroup.add(box, trim);
  chestGroup.position.set(x, 0, z);
  worldGroup.add(chestGroup);

  chests.push({ id, key, mesh: chestGroup, x, z, opened: false });
}

function createMinion(x, z, colorHex) {
  const mGroup = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.05, 0),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.55 })
  );
  body.position.y = 1.15;
  body.castShadow = true;
  mGroup.add(body);
  mGroup.position.set(x, 0, z);
  worldGroup.add(mGroup);

  return {
    mesh: mGroup,
    hp: 65,
    maxHp: 65,
    dmg: 10,
    speed: 3.4,
    attackCooldown: 0,
    windup: 0,
    alive: true
  };
}

function createBoss(reg) {
  const bGroup = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.75, 1),
    new THREE.MeshStandardMaterial({ color: reg.bossColor, roughness: 0.5 })
  );
  body.position.y = 1.85;
  body.castShadow = true;
  bGroup.add(body);

  const hornMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0x78350f, emissiveIntensity: 0.25 });
  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.25, 6), hornMat);
  hornL.position.set(-0.95, 3.1, 0.3);
  hornL.rotation.z = 0.45;

  const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.25, 6), hornMat);
  hornR.position.set(0.95, 3.1, 0.3);
  hornR.rotation.z = -0.45;

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), eyeMat);
  eyeL.position.set(-0.48, 2.15, 1.52);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), eyeMat);
  eyeR.position.set(0.48, 2.15, 1.52);

  bGroup.add(hornL, hornR, eyeL, eyeR);
  bGroup.position.set(0, 0, -18);
  worldGroup.add(bGroup);

  return {
    mesh: bGroup,
    bodyMesh: body,
    name: reg.bossName,
    hp: reg.bossMaxHp,
    maxHp: reg.bossMaxHp,
    dmg: reg.bossDmg,
    speed: 4.3,
    attackCooldown: 0,
    windup: 0,
    alive: true
  };
}

function loadRegion(regionKey) {
  const reg = REGIONS[regionKey] || REGIONS.nanook;
  scene.background = new THREE.Color(reg.sky);
  scene.fog = new THREE.FogExp2(reg.fog, 0.0085);
  groundMat.color.setHex(reg.groundColor);
  cliffMat.color.setHex(reg.cliffTint);

  while (worldGroup.children.length > 0) {
    worldGroup.remove(worldGroup.children[0]);
  }
  obstacles = [];
  chests = [];
  minions = [];

  createCragCliff(-26, -24, 9.5, 19, 0.4);
  createCragCliff(-11, -28, 8.0, 15, 1.1);
  createCragCliff(4, -30, 11.0, 22, 2.2);
  createCragCliff(20, -25, 9.0, 18, 0.9);
  createCragCliff(31, -15, 8.5, 16, 1.7);
  createCragCliff(-13, 5, 3.6, 3.2, 0.6);
  createCragCliff(-16, 8, 2.5, 2.2, 1.4);

  const iceCluster = new THREE.Group();
  const shard1 = new THREE.Mesh(new THREE.OctahedronGeometry(3.2, 0), iceMat);
  shard1.scale.set(1.3, 0.85, 0.7);
  shard1.rotation.set(0.3, 0.4, -0.45);
  shard1.position.set(0, 1.3, 0);
  shard1.castShadow = true;

  const shard2 = new THREE.Mesh(new THREE.OctahedronGeometry(2.0, 0), iceMat);
  shard2.scale.set(1.1, 0.75, 0.7);
  shard2.rotation.set(-0.2, 0.8, 0.35);
  shard2.position.set(-2.2, 0.9, 1.2);
  iceCluster.add(shard1, shard2);
  iceCluster.position.set(13, 0, 2);
  worldGroup.add(iceCluster);
  obstacles.push({ x: 13, z: 2, radius: 2.5 });

  const treeCoords = [
    [-7, -11, 1.15], [-3, -13, 1.35], [7, -12, 1.25], [11, -14, 1.05],
    [-19, -2, 1.25], [20, -7, 1.35], [-11, 15, 1.1], [13, 15, 1.2]
  ];
  treeCoords.forEach(([x, z, s]) => createPineTree(x, z, s));

  createChest('c1', -14, -10);
  createChest('c2', 16, -12);

  minions.push(createMinion(-9, -6, reg.minionColor));
  minions.push(createMinion(10, -7, reg.minionColor));

  bossObj = createBoss(reg);
  player.position.set(0, 0, 9);
  state.yaw = 0;

  document.getElementById('boss-hud').classList.remove('hidden');
  document.getElementById('boss-name').textContent = bossObj.name;
  updateBossHUD();
  showBanner(`Entered ${reg.name} — Defeat ${bossObj.name}!`);
}

function updateBossHUD() {
  if (!bossObj) return;
  const pct = Math.max(0, (bossObj.hp / bossObj.maxHp) * 100);
  document.getElementById('boss-hp-fill').style.width = `${pct}%`;
}

// --- WARRIOR PLAYER ---
const player = new THREE.Group();

const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.85, 0.38), new THREE.MeshStandardMaterial({ color: 0xc26d1f }));
leftLeg.position.set(-0.25, 0.42, 0);
leftLeg.castShadow = true;

const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.85, 0.38), new THREE.MeshStandardMaterial({ color: 0xc26d1f }));
rightLeg.position.set(0.25, 0.42, 0);
rightLeg.castShadow = true;

const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.46), new THREE.MeshStandardMaterial({ color: 0x1e4e8c }));
leftBoot.position.set(-0.25, 0.18, 0.04);

const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.46), new THREE.MeshStandardMaterial({ color: 0x1e4e8c }));
rightBoot.position.set(0.25, 0.18, 0.04);

const tunic = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.25, 0.62), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.65 }));
tunic.position.y = 1.42;
tunic.castShadow = true;

const collar = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.22, 0.72), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 }));
collar.position.y = 2.04;

const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 14), new THREE.MeshStandardMaterial({ color: 0xf1c27d }));
pHead.position.y = 2.42;
pHead.castShadow = true;

const hair = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: 0x5c3317 }));
hair.position.set(0, 2.47, -0.04);
hair.rotation.x = -0.2;

const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 0.14, 12), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 }));
shield.rotation.z = Math.PI / 2;
shield.position.set(-0.62, 1.45, 0);
shield.castShadow = true;

const swordPivot = new THREE.Group();
swordPivot.position.set(0.68, 1.55, 0.15);
const blade = new THREE.Mesh(
  new THREE.BoxGeometry(0.11, 1.75, 0.04),
  new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.2 })
);
blade.position.y = 0.85;
blade.castShadow = true;
swordPivot.add(blade);

player.add(leftLeg, rightLeg, leftBoot, rightBoot, tunic, collar, pHead, hair, shield, swordPivot);
scene.add(player);

// --- SNOWFALL PARTICLES ---
const snowCount = 350;
const snowPositions = new Float32Array(snowCount * 3);
for (let i = 0; i < snowCount; i++) {
  snowPositions[i * 3] = (Math.random() - 0.5) * 90;
  snowPositions[i * 3 + 1] = Math.random() * 28;
  snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
}
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
const snowPoints = new THREE.Points(
  snowGeo,
  new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.85 })
);
scene.add(snowPoints);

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

// --- PLAYER COMBAT & INTERACTION ---
function handleEnemyDefeat(dmgDone, isBoss, enemyRef) {
  state.coins += isBoss ? 80 : 20;
  grantXp(isBoss ? 120 : 40);
  if (isBoss) {
    state.gems += 2;
    if (!state.defeatedBosses.includes(state.selectedRegion)) {
      state.defeatedBosses.push(state.selectedRegion);
    }
    if (state.selectedRegion === 'nanook' && !state.unlockedRegions.includes('ferno')) {
      state.unlockedRegions.push('ferno');
      showBanner(`${enemyRef.name} defeated! Ferno Valley unlocked!`);
    } else if (state.selectedRegion === 'ferno' && !state.unlockedRegions.includes('sepron')) {
      state.unlockedRegions.push('sepron');
      showBanner(`${enemyRef.name} defeated! Sepron Coast unlocked!`);
    } else {
      showBanner(`${enemyRef.name} defeated! +80 Coins & +2 Gems`);
    }
  } else {
    showBanner(`Minion defeated! +20 Coins (-${dmgDone} HP hit)`);
  }
}

document.getElementById('btn-attack').addEventListener('click', () => {
  if (state.isAttacking) return;
  state.isAttacking = true;
  state.attackAnim = 1;
  playSfx('slash');

  const slashPower = 24 + (state.swordLv - 1) * 14 + (state.level - 4) * 4;

  // Check chests nearby
  for (const ch of chests) {
    if (!ch.opened && player.position.distanceTo(ch.mesh.position) < 4.5) {
      ch.opened = true;
      ch.mesh.visible = false;
      state.openedChests.push(ch.key);
      state.coins += 55;
      state.gems += 1;
      state.potions += 1;
      grantXp(30);
      playSfx('reward');
      showBanner('Treasure Chest opened! +55 Coins, +1 Gem, +1 Potion');
      updateHUD();
      saveGame();
    }
  }

  // Check minions
  for (const m of minions) {
    if (m.alive && player.position.distanceTo(m.mesh.position) < 5.6) {
      m.hp -= slashPower;
      if (m.hp <= 0) {
        m.alive = false;
        m.mesh.visible = false;
        handleEnemyDefeat(slashPower, false, m);
      }
      updateHUD();
      saveGame();
    }
  }

  // Check boss
  if (bossObj && bossObj.alive && player.position.distanceTo(bossObj.mesh.position) < 6.4) {
    bossObj.hp -= slashPower;
    updateBossHUD();
    if (bossObj.hp <= 0) {
      bossObj.alive = false;
      bossObj.mesh.visible = false;
      handleEnemyDefeat(slashPower, true, bossObj);
    }
    updateHUD();
    saveGame();
  }

  setTimeout(() => {
    state.isAttacking = false;
  }, 240);
});

const btnBlock = document.getElementById('btn-block');
btnBlock.addEventListener('pointerdown', () => {
  state.isBlocking = true;
  shield.position.set(0, 1.5, 0.72);
});
function stopBlock() {
  state.isBlocking = false;
  shield.position.set(-0.62, 1.45, 0);
}
btnBlock.addEventListener('pointerup', stopBlock);
btnBlock.addEventListener('pointerleave', stopBlock);
btnBlock.addEventListener('pointercancel', stopBlock);

document.getElementById('btn-dodge').addEventListener('click', () => {
  state.dodgeTimer = 0.24;
  state.invulnTimer = 0.32;
});

function damagePlayer(rawDmg) {
  if (state.invulnTimer > 0) return;
  let finalDmg = rawDmg;
  if (state.isBlocking) {
    finalDmg = Math.max(2, Math.round(rawDmg * (0.18 - Math.min(0.1, (state.armorLv - 1) * 0.02))));
    playSfx('block');
    showBanner(`Blocked! Took ${finalDmg} dmg`);
  } else {
    const armorReduction = Math.min(0.45, (state.armorLv - 1) * 0.07);
    finalDmg = Math.max(4, Math.round(rawDmg * (1 - armorReduction)));
    playSfx('hit');
    showBanner(`Hit for -${finalDmg} HP!`);
  }

  state.hp -= finalDmg;
  state.invulnTimer = 0.55;

  if (state.hp <= 0) {
    state.hp = state.maxHp;
    player.position.set(0, 0, 10);
    showBanner('Fallen in battle! Revived at camp.');
  }
  updateHUD();
  saveGame();
}

function updateEnemyAI(enemy, dt, isBoss) {
  if (!enemy || !enemy.alive) return;
  if (enemy.attackCooldown > 0) enemy.attackCooldown -= dt;

  const dx = player.position.x - enemy.mesh.position.x;
  const dz = player.position.z - enemy.mesh.position.z;
  const dist = Math.hypot(dx, dz);
  const aggroRange = isBoss ? 22 : 15;
  const hitRange = isBoss ? 4.4 : 3.3;

  if (dist < aggroRange && dist > hitRange) {
    enemy.mesh.position.x += (dx / dist) * enemy.speed * dt;
    enemy.mesh.position.z += (dz / dist) * enemy.speed * dt;
    enemy.mesh.rotation.y = Math.atan2(dx, dz);
  }

  if (dist <= hitRange && enemy.attackCooldown <= 0) {
    enemy.attackCooldown = isBoss ? 1.5 : 1.85;
    damagePlayer(enemy.dmg);
  }
}

// --- MINIMAP RENDERER ---
const miniCanvas = document.getElementById('minimap-canvas');
const miniCtx = miniCanvas.getContext('2d');

function drawMinimap() {
  const w = miniCanvas.width;
  const h = miniCanvas.height;
  miniCtx.clearRect(0, 0, w, h);
  miniCtx.fillStyle = 'rgba(225, 243, 254, 0.92)';
  miniCtx.fillRect(0, 0, w, h);

  const scale = 1.65;
  const cx = w / 2;
  const cy = h / 2;

  const px = cx + player.position.x * scale;
  const py = cy + player.position.z * scale;
  miniCtx.fillStyle = '#ea580c';
  miniCtx.beginPath();
  miniCtx.arc(px, py, 4.5, 0, Math.PI * 2);
  miniCtx.fill();

  for (const m of minions) {
    if (!m.alive) continue;
    miniCtx.fillStyle = '#f97316';
    miniCtx.beginPath();
    miniCtx.arc(cx + m.mesh.position.x * scale, cy + m.mesh.position.z * scale, 3.5, 0, Math.PI * 2);
    miniCtx.fill();
  }

  if (bossObj && bossObj.alive) {
    miniCtx.fillStyle = '#dc2626';
    miniCtx.beginPath();
    miniCtx.arc(cx + bossObj.mesh.position.x * scale, cy + bossObj.mesh.position.z * scale, 5, 0, Math.PI * 2);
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
  if (state.invulnTimer > 0) state.invulnTimer -= dt;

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

  const isMoving = moveDir.lengthSq() > 0.001;
  if (isMoving) {
    moveDir.normalize();
    const speed = state.dodgeTimer > 0 ? 18 : 8.5;
    const nextX = player.position.x + moveDir.x * speed * dt;
    const nextZ = player.position.z + moveDir.z * speed * dt;

    const blocked = obstacles.some(ob => Math.hypot(nextX - ob.x, nextZ - ob.z) < ob.radius + 0.75);
    if (!blocked) {
      player.position.x = Math.max(-55, Math.min(55, nextX));
      player.position.z = Math.max(-55, Math.min(55, nextZ));
    }

    player.rotation.y = Math.atan2(moveDir.x, moveDir.z);
    state.walkCycle += dt * 11;
    leftLeg.rotation.x = Math.sin(state.walkCycle) * 0.55;
    rightLeg.rotation.x = -Math.sin(state.walkCycle) * 0.55;
  } else {
    leftLeg.rotation.x = 0;
    rightLeg.rotation.x = 0;
  }

  if (state.attackAnim > 0) {
    state.attackAnim = Math.max(0, state.attackAnim - dt * 4.5);
    swordPivot.rotation.x = -1.45 * Math.sin(state.attackAnim * Math.PI);
  } else {
    swordPivot.rotation.x = 0;
  }

  for (const m of minions) updateEnemyAI(m, dt, false);
  updateEnemyAI(bossObj, dt, true);

  const sArr = snowGeo.attributes.position.array;
  for (let i = 0; i < snowCount; i++) {
    sArr[i * 3 + 1] -= dt * 2.4;
    if (sArr[i * 3 + 1] < 0) sArr[i * 3 + 1] = 26;
  }
  snowGeo.attributes.position.needsUpdate = true;

  const camDist = 9.2;
  camera.position.x = player.position.x + Math.sin(state.yaw) * Math.cos(state.pitch) * camDist;
  camera.position.y = player.position.y + 2.4 + Math.sin(state.pitch) * camDist;
  camera.position.z = player.position.z + Math.cos(state.yaw) * Math.cos(state.pitch) * camDist;
  camera.lookAt(player.position.x, player.position.y + 1.85, player.position.z);

  drawMinimap();
  renderer.render(scene, camera);
}

requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
