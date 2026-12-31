(function () {
  const Audio = window.ViceAudio;
  const W = window.ViceWorld;
  const Sprites = window.ViceSprites;

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const miniCanvas = document.getElementById('minimapCanvas');
  const mctx = miniCanvas.getContext('2d');

  // UI Elements
  const hud = document.getElementById('hud');
  const titleScreen = document.getElementById('titleScreen');
  const shopModal = document.getElementById('shopModal');
  const pauseModal = document.getElementById('pauseModal');
  const endModal = document.getElementById('endModal');
  const touchControls = document.getElementById('touchControls');

  const missionTagEl = document.getElementById('missionTag');
  const missionTitleEl = document.getElementById('missionTitle');
  const missionObjEl = document.getElementById('missionObj');
  const challengeTextEl = document.getElementById('challengeText');
  const wantedStarsEl = document.getElementById('wantedStars');
  const cashDisplayEl = document.getElementById('cashDisplay');
  const hpBar = document.getElementById('hpBar');
  const armorBar = document.getElementById('armorBar');
  const contextPrompt = document.getElementById('contextPrompt');
  const speedoBox = document.getElementById('speedoBox');
  const speedVal = document.getElementById('speedVal');
  const radioText = document.getElementById('radioText');
  const gpsDistEl = document.getElementById('gpsDist');
  const pagerBox = document.getElementById('pagerBox');
  const pagerAvatar = document.getElementById('pagerAvatar');
  const pagerSender = document.getElementById('pagerSender');
  const pagerMsg = document.getElementById('pagerMsg');

  const WEAPONS = [
    { id: 'pistol', name: '9MM PISTOL', rate: 0.28, dmg: 26, speed: 780, pellets: 1, spread: 0.03, color: '#ffc857', sfx: 'pistol', unlocked: true },
    { id: 'uzi', name: 'MAC-10 UZI', rate: 0.09, dmg: 14, speed: 760, pellets: 1, spread: 0.11, color: '#ff5e6c', sfx: 'uzi', unlocked: false },
    { id: 'shotgun', name: 'PUMP SHOTGUN', rate: 0.62, dmg: 18, speed: 700, pellets: 5, spread: 0.22, color: '#ff2e93', sfx: 'shotgun', unlocked: false },
    { id: 'carbine', name: 'PLASMA CARBINE', rate: 0.13, dmg: 32, speed: 940, pellets: 1, spread: 0.02, color: '#00e5a3', sfx: 'carbine', unlocked: false }
  ];

  const CAR_TYPES = [
    { kind: 'sports', name: 'VICE CHEETAH', colors: ['#ff2e93', '#ffc857', '#ff5e6c'], maxSpeed: 540, accel: 460, turn: 3.1, hp: 180, w: 46, h: 24 },
    { kind: 'muscle', name: 'SABRE TURBO', colors: ['#f97316', '#ef4444'], maxSpeed: 490, accel: 420, turn: 2.7, hp: 230, w: 48, h: 25 },
    { kind: 'cruiser', name: 'OCEAN CRUISER', colors: ['#00e5a3', '#a855f7'], maxSpeed: 450, accel: 380, turn: 2.9, hp: 200, w: 46, h: 24 },
    { kind: 'police', name: 'MIAMI INTERCEPTOR', colors: ['#18181b'], maxSpeed: 520, accel: 450, turn: 3.0, hp: 210, w: 48, h: 24 }
  ];

  const CIV_SHIRTS = ['#fb7185', '#38bdf8', '#facc15', '#4ade80', '#f472b6', '#f97316'];
  const CIV_SKINS = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524'];

  const SAVE_KEY = 'vice_protocol_save_v1';
  let save = { bestCash: 0, bestMissions: 0, bestChallenges: 0, audio: true, music: true, shake: true };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) save = { ...save, ...JSON.parse(raw) };
  } catch (_) {}
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (_) {} }

  // Canvas Resize
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  const keys = {};
  const mouse = { x: viewW / 2, y: viewH / 2, down: false };
  const touchStick = { active: false, dx: 0, dy: 0, sx: 0, sy: 0 };
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  let state = 'title'; // title | playing | paused | shop | ended
  let freeRoam = false;
  let lastTime = performance.now();
  let shake = 0;
  let pagerTimer = 0;
  let camera = { x: W.LANDMARKS.safehouse.x, y: W.LANDMARKS.safehouse.y };
  let world = null;

  function rand(a, b) { return Math.random() * (b - a) + a; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }

  function showPager(avatar, sender, msg, dur = 4.5) {
    pagerAvatar.textContent = avatar;
    pagerSender.textContent = sender;
    pagerMsg.textContent = msg;
    pagerBox.classList.remove('hidden');
    pagerTimer = dur;
  }

  function spawnCar(x, y, angle, forcedKind = null) {
    const tpl = forcedKind ? CAR_TYPES.find(c => c.kind === forcedKind) : CAR_TYPES[Math.floor(Math.random() * 3)];
    return {
      ...tpl,
      color: tpl.colors[Math.floor(Math.random() * tpl.colors.length)],
      x, y, angle,
      speed: 0, vx: 0, vy: 0, z: 0, vz: 0, steerVis: 0,
      hp: tpl.hp, maxHp: tpl.hp,
      driver: 'parked',
      siren: tpl.kind === 'police'
    };
  }

  function createWorld(isFreeRoam) {
    WEAPONS.forEach((w, i) => { w.unlocked = isFreeRoam ? true : i === 0; });

    // Reset interactive props
    W.PROPS.forEach(pr => {
      pr.intact = true;
      pr.vx = 0; pr.vy = 0; pr.sprayTimer = 0;
    });

    const player = {
      x: W.LANDMARKS.safehouse.x,
      y: W.LANDMARKS.safehouse.y + 40,
      z: 0, vz: 0, angle: 0, r: 12,
      hp: 100, maxHp: 100, armor: 50, maxArmor: 100,
      weaponIdx: 0, fireTimer: 0, muzzleTimer: 0,
      walkPhase: 0, moving: false,
      car: null, invuln: 0, turboMult: 1
    };

    const cars = [];
    cars.push(spawnCar(player.x + 85, player.y + 20, 0, 'sports'));
    cars.push(spawnCar(player.x - 85, player.y + 20, Math.PI / 2, 'cruiser'));

    for (let gx = 0; gx <= 6; gx++) {
      for (let gy = 0; gy <= 7; gy++) {
        if (Math.random() < 0.45) {
          const rx = gx * W.BLOCK + W.ROAD_W * 0.5;
          const ry = gy * W.BLOCK + W.ROAD_W * 0.5;
          if (dist(rx, ry, player.x, player.y) > 200) {
            const c = spawnCar(rx, ry, (Math.floor(Math.random() * 4) * Math.PI) / 2);
            c.driver = Math.random() < 0.55 ? 'traffic' : 'parked';
            if (c.driver === 'traffic') c.speed = 145;
            cars.push(c);
          }
        }
      }
    }

    // Living Miami Pedestrians on sidewalks & Ocean Drive beach
    const civilians = [];
    for (let i = 0; i < 24; i++) {
      const cx = rand(180, W.BEACH_X + 120);
      const cy = rand(180, W.WORLD_H - 180);
      if (!W.pointInBuilding(cx, cy)) {
        civilians.push({
          x: cx, y: cy, angle: rand(0, Math.PI * 2), r: 10,
          speed: 55, panicTimer: 0, walkPhase: rand(0, 6),
          shirt: CIV_SHIRTS[i % CIV_SHIRTS.length],
          skin: CIV_SKINS[i % CIV_SKINS.length]
        });
      }
    }

    const pickups = [];
    for (let i = 0; i < 24; i++) {
      const px = rand(180, W.BEACH_X + 100);
      const py = rand(180, W.WORLD_H - 180);
      if (!W.pointInBuilding(px, py)) {
        const type = i % 3 === 0 ? 'cash' : i % 3 === 1 ? 'armor' : 'medkit';
        pickups.push({ x: px, y: py, type, val: 150 });
      }
    }

    const ws = {
      player, cars, civilians, enemies: [], bullets: [], pickups,
      particles: [], skids: [], popups: [],
      cash: isFreeRoam ? 1200 : 250,
      wanted: 0, heat: 0, maxWanted: 0, policeSpawnTimer: 2,
      missionIdx: 0, missionsDone: 0, missionState: null,
      challengesDone: 0, challenge: null,
      time: 0, freeRoam: isFreeRoam
    };

    setupMission(ws, 0);
    setupChallenge(ws, 0);
    refreshWeaponSlots(ws);
    return ws;
  }

  function setupChallenge(ws, idx) {
    const list = [
      { id: 'drift', label: 'Drift 140m in a car', target: 140, prog: 0, reward: 300 },
      { id: 'kills', label: 'Take out 5 hostiles', target: 5, prog: 0, reward: 350 },
      { id: 'stunt', label: 'Hit a Stunt Ramp at high speed', target: 1, prog: 0, reward: 400 },
      { id: 'cash', label: 'Collect 4 Cash / Supply drops', target: 4, prog: 0, reward: 300 }
    ];
    ws.challenge = { ...list[idx % list.length], idx };
  }

  function advanceChallenge(ws, id, amount) {
    const ch = ws.challenge;
    if (!ch || ch.id !== id) return;
    ch.prog = Math.min(ch.target, ch.prog + amount);
    if (ch.prog >= ch.target) {
      ws.challengesDone += 1;
      ws.cash += ch.reward;
      ws.player.armor = Math.min(ws.player.maxArmor, ws.player.armor + 25);
      if (typeof window.confetti === 'function') {
        window.confetti({ particleCount: 45, spread: 70, origin: { y: 0.65 }, colors: ['#ff2e93', '#ffc857', '#00e5a3'] });
      }
      Audio.play('mission');
      addPopup(ws.player.x, ws.player.y - 36, `CHALLENGE CLEAR! +$${ch.reward}`, '#00e5a3');
      setupChallenge(ws, ch.idx + 1);
    }
  }

  function setupMission(ws, idx) {
    if (ws.freeRoam) {
      missionTagEl.textContent = 'FREE ROAM';
      missionTitleEl.textContent = 'OWN MIAMI';
      missionObjEl.textContent = 'All weapons unlocked. Press [B] for Black Market!';
      ws.missionState = null;
      showPager('🌴', 'MIAMI FREE ROAM', 'Every weapon is yours. Hit Stunt Ramps, bust hydrants, or push 5-Star Heat!');
      return;
    }

    ws.missionIdx = idx;
    if (idx === 0) {
      const m = W.LANDMARKS.oceanClub;
      ws.missionState = {
        tag: 'MISSION 01', title: 'OCEAN DRIVE PICKUP',
        obj: 'Drive to Ocean Drive Club and grab the briefcase',
        marker: { x: m.x, y: m.y, r: 44, label: 'BRIEFCASE' }, reward: 500
      };
      showPager('🕶️', 'LANCE // OCEAN CLUB', 'Tommy, grab that pink Cheetah outside and meet me at Ocean Drive Club!');
    } else if (idx === 1) {
      const p = W.LANDMARKS.plaza;
      spawnSquad(ws, p.x, p.y, 6, 'cartel');
      ws.missionState = {
        tag: 'MISSION 02', title: 'PLAZA TAKEDOWN',
        obj: 'Eliminate the 6 Cartel Enforcers at Downtown Plaza',
        marker: { x: p.x, y: p.y, r: 60, label: 'PLAZA' }, reward: 800, unlockWeapon: 1
      };
      showPager('📞', 'SONNY // PAGER', 'Rival cartel muscle is blocking Downtown Plaza. Wipe them out!');
    } else if (idx === 2) {
      ws.heat = Math.max(ws.heat, 110);
      ws.wanted = Math.max(ws.wanted, 2);
      ws.maxWanted = Math.max(ws.maxWanted, ws.wanted);
      ws.missionState = {
        tag: 'MISSION 03', title: 'NEON HEAT',
        obj: 'Evade the 2-star cops or enter a SPRAY shop to clear stars',
        marker: { x: W.SPRAY_SHOPS[0].x, y: W.SPRAY_SHOPS[0].y, r: 46, label: 'SPRAY SHOP' }, reward: 1000, unlockWeapon: 2
      };
      showPager('🚨', 'DISPATCH // MIAMI PD', 'All units! Suspect spotted! Lose them or hit Sunset Spray!');
    } else if (idx === 3) {
      const d = W.LANDMARKS.docks;
      spawnSquad(ws, d.x, d.y, 7, 'cartel');
      ws.missionState = {
        tag: 'MISSION 04', title: 'VICE DOCKS HEIST',
        obj: 'Clear the Dock guards & steal the Heist Case',
        stage: 'grab', marker: { x: d.x, y: d.y, r: 46, label: 'HEIST CASE' }, reward: 1500, unlockWeapon: 3
      };
      showPager('💼', 'LANCE // VICE DOCKS', 'The syndicate shipment just landed at the Docks. Grab the case and bring it home!');
    } else if (idx === 4) {
      const m = W.LANDMARKS.mansion;
      spawnSquad(ws, m.x, m.y, 5, 'cartel');
      ws.enemies.push({
        x: m.x, y: m.y - 30, vx: 0, vy: 0, r: 16,
        hp: 420, maxHp: 420, speed: 120, walkPhase: 0, muzzleTimer: 0,
        color: '#ffc857', type: 'boss', fireTimer: 0.7, missionTag: true
      });
      ws.missionState = {
        tag: 'MISSION 05 // FINALE', title: 'KINGPIN SHOWDOWN',
        obj: 'Eliminate the Cartel Kingpin at Star Island Estate',
        marker: { x: m.x, y: m.y, r: 65, label: 'KINGPIN' }, reward: 3000
      };
      showPager('👑', 'KINGPIN // STAR ISLAND', 'You made it this far, kid. Come to Star Island and settle this!');
    } else {
      ws.freeRoam = true;
      missionTagEl.textContent = 'MIAMI CONQUERED';
      missionTitleEl.textContent = 'KING OF VICE';
      missionObjEl.textContent = 'All 5 missions complete! Enjoy Endless Free Roam!';
      ws.missionState = null;
      showPager('🏆', 'MIAMI IS YOURS', 'All 5 Syndicate Missions Complete! Enjoy Endless Free Roam & Black Market!');
      return;
    }

    missionTagEl.textContent = ws.missionState.tag;
    missionTitleEl.textContent = ws.missionState.title;
    missionObjEl.textContent = ws.missionState.obj;
  }

  function spawnSquad(ws, cx, cy, count, type) {
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count;
      ws.enemies.push({
        x: cx + Math.cos(a) * rand(40, 120),
        y: cy + Math.sin(a) * rand(40, 120),
        vx: 0, vy: 0, r: 12,
        hp: type === 'cop' ? 65 : 75,
        maxHp: type === 'cop' ? 65 : 75,
        speed: type === 'cop' ? 145 : 128,
        walkPhase: rand(0, 6), muzzleTimer: 0,
        color: type === 'cop' ? '#3b82f6' : '#ff5e6c',
        type, fireTimer: rand(0.6, 1.4), missionTag: type === 'cartel'
      });
    }
  }

  function completeMission(ws) {
    const ms = ws.missionState;
    if (!ms) return;
    ws.missionsDone += 1;
    ws.cash += ms.reward;
    if (ms.unlockWeapon !== undefined) {
      WEAPONS[ms.unlockWeapon].unlocked = true;
      ws.player.weaponIdx = ms.unlockWeapon;
      refreshWeaponSlots(ws);
      addPopup(ws.player.x, ws.player.y - 54, `UNLOCKED ${WEAPONS[ms.unlockWeapon].name}!`, '#ffc857');
    }
    if (typeof window.confetti === 'function') {
      window.confetti({ particleCount: 70, spread: 85, origin: { y: 0.6 }, colors: ['#ff2e93', '#ffc857', '#00e5a3', '#ff5e6c'] });
    }
    Audio.play('mission');
    addPopup(ws.player.x, ws.player.y - 34, `MISSION PASSED! +$${ms.reward}`, '#00e5a3');
    setupMission(ws, ws.missionIdx + 1);
  }

  function addPopup(x, y, text, color = '#fff6f0') {
    world.popups.push({ x, y, text, color, life: 1.35, maxLife: 1.35 });
  }

  function addParticles(x, y, color, count, speed = 160, size = 3) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(0.3, 1) * speed;
      world.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color, size, life: rand(0.2, 0.5), maxLife: 0.5 });
    }
  }

  function addHeat(amount) {
    world.heat = Math.min(350, world.heat + amount);
    const stars = world.heat >= 260 ? 5 : world.heat >= 190 ? 4 : world.heat >= 120 ? 3 : world.heat >= 60 ? 2 : world.heat >= 20 ? 1 : 0;
    if (stars > world.wanted) {
      world.wanted = stars;
      world.maxWanted = Math.max(world.maxWanted, stars);
    }
    Audio.wanted = world.wanted;
  }

  function panicCiviliansNear(x, y, radius) {
    for (const cv of world.civilians) {
      if (dist(cv.x, cv.y, x, y) < radius) {
        cv.panicTimer = 4.0;
        cv.angle = Math.atan2(cv.y - y, cv.x - x) + rand(-0.4, 0.4);
      }
    }
  }

  function toggleVehicle() {
    if (state !== 'playing' || !world) return;
    const p = world.player;
    if (p.car) {
      const c = p.car;
      c.driver = 'parked';
      const exitAngle = c.angle - Math.PI / 2;
      p.x = c.x + Math.cos(exitAngle) * 32;
      p.y = c.y + Math.sin(exitAngle) * 32;
      W.resolveCircleBuildingCollision(p, p.r);
      p.car = null;
      speedoBox.classList.add('hidden');
      Audio.play('carEnter');
      return;
    }

    let best = null, bestD = 62;
    for (const c of world.cars) {
      const d = dist(p.x, p.y, c.x, c.y);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (best) {
      if (best.driver === 'traffic' || best.driver === 'police') {
        addHeat(28);
        addPopup(best.x, best.y - 24, 'CARJACKED!', '#ffc857');
      }
      best.driver = 'player';
      p.car = best;
      p.z = 0; p.vz = 0;
      speedoBox.classList.remove('hidden');
      Audio.play('carEnter');
    }
  }

  function triggerJump() {
    if (state !== 'playing' || !world) return;
    const p = world.player;
    if (!p.car && p.z === 0) {
      p.vz = 270;
      Audio.play('jump');
      addParticles(p.x, p.y, '#ffc857', 6, 80, 2.5);
    }
  }

  function switchWeapon(idx) {
    if (!world) return;
    if (idx >= 0 && idx < WEAPONS.length && WEAPONS[idx].unlocked) {
      world.player.weaponIdx = idx;
      refreshWeaponSlots(world);
    }
  }

  function refreshWeaponSlots(ws) {
    document.querySelectorAll('.w-slot').forEach(btn => {
      const idx = Number(btn.dataset.w);
      btn.classList.toggle('active', ws.player.weaponIdx === idx);
      btn.classList.toggle('locked', !WEAPONS[idx].unlocked);
    });
  }

  // Interactive Black Market Shop
  function openShop() {
    if (!world || (state !== 'playing' && state !== 'shop')) return;
    state = 'shop';
    renderShop();
    shopModal.classList.remove('hidden');
  }

  function closeShop() {
    shopModal.classList.add('hidden');
    state = 'playing';
    lastTime = performance.now();
  }

  function renderShop() {
    const ws = world;
    const p = ws.player;
    document.getElementById('shopCash').textContent = `$${ws.cash.toLocaleString()}`;
    const items = [
      { id: 'med', name: 'MEDKIT (+50 HP)', desc: 'Instant street trauma patch', cost: 100, disabled: p.hp >= p.maxHp, buy: () => { p.hp = Math.min(p.maxHp, p.hp + 50); } },
      { id: 'arm', name: 'KEVLAR VEST (+50)', desc: 'Blocks incoming gunfire', cost: 150, disabled: p.armor >= p.maxArmor, buy: () => { p.armor = Math.min(p.maxArmor, p.armor + 50); } },
      { id: 'uzi', name: 'MAC-10 UZI', desc: 'Rapid-fire Miami SMG', cost: 400, disabled: WEAPONS[1].unlocked, buy: () => { WEAPONS[1].unlocked = true; p.weaponIdx = 1; } },
      { id: 'shot', name: 'PUMP SHOTGUN', desc: '5-pellet close range blast', cost: 650, disabled: WEAPONS[2].unlocked, buy: () => { WEAPONS[2].unlocked = true; p.weaponIdx = 2; } },
      { id: 'carb', name: 'PLASMA CARBINE', desc: 'High-velocity neon rifle', cost: 1100, disabled: WEAPONS[3].unlocked, buy: () => { WEAPONS[3].unlocked = true; p.weaponIdx = 3; } },
      { id: 'turbo', name: 'TURBO ENGINE TUNE', desc: '+20% Top Speed on all cars', cost: 500, disabled: p.turboMult > 1.05, buy: () => { p.turboMult = 1.22; } }
    ];

    const grid = document.getElementById('shopItems');
    grid.innerHTML = '';
    items.forEach(it => {
      const card = document.createElement('div');
      card.className = 'shop-card';
      card.innerHTML = `<div><h3>${it.name}</h3><p>${it.desc}</p></div>`;
      const btn = document.createElement('button');
      btn.className = 'shop-buy';
      btn.textContent = it.disabled && it.cost > 200 ? 'OWNED' : `$${it.cost}`;
      btn.disabled = it.disabled || ws.cash < it.cost;
      btn.onclick = () => {
        if (ws.cash >= it.cost && !it.disabled) {
          ws.cash -= it.cost;
          it.buy();
          Audio.play('cash');
          refreshWeaponSlots(ws);
          syncHUD();
          renderShop();
        }
      };
      card.appendChild(btn);
      grid.appendChild(card);
    });
  }

  function damagePlayer(dmg) {
    const p = world.player;
    if (p.invuln > 0 || p.z > 14) return;
    p.invuln = 0.25;
    if (p.armor > 0) {
      const abs = Math.min(p.armor, dmg);
      p.armor -= abs;
      dmg -= abs;
    }
    p.hp -= dmg;
    if (save.shake) shake = Math.max(shake, 8);
    Audio.play('hit');
    if (p.hp <= 0) {
      p.hp = 0;
      endGame('WASTED');
    }
  }

  function endGame(banner) {
    state = 'ended';
    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    Audio.wanted = 0;

    save.bestCash = Math.max(save.bestCash, world.cash);
    save.bestMissions = Math.max(save.bestMissions, world.missionsDone);
    save.bestChallenges = Math.max(save.bestChallenges, world.challengesDone);
    persist();

    document.getElementById('endBanner').textContent = banner;
    document.getElementById('endTitle').textContent = banner === 'WASTED' ? 'TAKEN OUT IN MIAMI' : 'MIAMI CONQUERED';
    document.getElementById('endCash').textContent = `$${world.cash.toLocaleString()}`;
    document.getElementById('endMissions').textContent = `${world.missionsDone}/5`;
    document.getElementById('endChallenges').textContent = world.challengesDone;
    document.getElementById('endStars').textContent = `${world.maxWanted} ★`;
    endModal.classList.remove('hidden');
    refreshTitle();
  }

  // Update Loop
  function update(dt) {
    const ws = world;
    const p = ws.player;
    ws.time += dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.muzzleTimer > 0) p.muzzleTimer -= dt;
    if (pagerTimer > 0) {
      pagerTimer -= dt;
      if (pagerTimer <= 0) pagerBox.classList.add('hidden');
    }

    let ix = 0, iy = 0;
    if (keys['KeyW'] || keys['ArrowUp']) iy -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) iy += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) ix += 1;
    if (touchStick.active) { ix = touchStick.dx; iy = touchStick.dy; }

    if (p.car) {
      const c = p.car;
      const throttle = (keys['KeyW'] || keys['ArrowUp']) ? 1 : (keys['KeyS'] || keys['ArrowDown']) ? -0.65 : (touchStick.active ? -touchStick.dy : 0);
      const steer = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) + (touchStick.active ? touchStick.dx : 0);
      const drifting = !!keys['Space'];
      c.steerVis = steer * 0.35;

      c.speed += throttle * c.accel * p.turboMult * dt;
      const drag = drifting ? 0.985 : 0.97;
      c.speed *= Math.pow(drag, dt * 60);
      c.speed = clamp(c.speed, -c.maxSpeed * 0.45 * p.turboMult, c.maxSpeed * p.turboMult);

      if (Math.abs(c.speed) > 15) {
        const turnFactor = (drifting ? 1.38 : 1.0) * (c.speed >= 0 ? 1 : -1);
        c.angle += steer * c.turn * turnFactor * dt * Math.min(1, Math.abs(c.speed) / 140);
      }

      c.vx = Math.cos(c.angle) * c.speed;
      c.vy = Math.sin(c.angle) * c.speed;
      c.x += c.vx * dt;
      c.y += c.vy * dt;

      if (W.resolveCircleBuildingCollision(c, 20)) {
        c.speed *= -0.35;
        if (save.shake) shake = Math.max(shake, 5);
      }

      // Stunt Jumps
      if (c.z > 0 || c.vz > 0) {
        c.z += c.vz * dt;
        c.vz -= 540 * dt;
        if (c.z <= 0) { c.z = 0; c.vz = 0; }
      } else if (Math.abs(c.speed) > 290) {
        for (const r of W.STUNT_RAMPS) {
          if (Math.abs(c.x - r.x) < 38 && Math.abs(c.y - r.y) < 38) {
            c.vz = 260;
            Audio.play('jump');
            addPopup(c.x, c.y - 30, 'STUNT JUMP!', '#ffc857');
            advanceChallenge(ws, 'stunt', 1);
          }
        }
      }

      if (drifting && Math.abs(c.speed) > 160 && c.z === 0) {
        ws.skids.push({ x: c.x - Math.cos(c.angle) * 16, y: c.y - Math.sin(c.angle) * 16, life: 3.5 });
        if (ws.skids.length > 180) ws.skids.shift();
        advanceChallenge(ws, 'drift', (Math.abs(c.speed) * dt) / 14);
      }

      // Interact with Destructible Props (Hydrants, Lamps, Crates, Cones)
      if (Math.abs(c.speed) > 85 && c.z < 10) {
        for (const pr of W.PROPS) {
          if (dist(c.x, c.y, pr.x, pr.y) < pr.r + 22) {
            if (pr.kind === 'hydrant' && pr.intact) {
              pr.intact = false; pr.sprayTimer = 10;
              Audio.play('propSmash');
              addParticles(pr.x, pr.y, '#7dd3fc', 14, 210, 4);
              addPopup(pr.x, pr.y - 16, 'HYDRANT BURST!', '#7dd3fc');
            } else if ((pr.kind === 'lamp' || pr.kind === 'crate' || pr.kind === 'cone') && pr.intact) {
              pr.intact = false;
              pr.vx = c.vx * 0.7; pr.vy = c.vy * 0.7;
              pr.angle = c.angle + rand(-0.6, 0.6);
              Audio.play('propSmash');
              addParticles(pr.x, pr.y, '#ffc857', 6, 130, 3);
            }
          }
        }
      }

      p.x = c.x; p.y = c.y; p.z = c.z;
      p.angle = Math.atan2(mouse.y - viewH / 2 + camera.y - p.y, mouse.x - viewW / 2 + camera.x - p.x);

      for (const sp of W.SPRAY_SHOPS) {
        if (dist(c.x, c.y, sp.x, sp.y) < sp.r && (ws.wanted > 0 || c.hp < c.maxHp)) {
          ws.wanted = 0; ws.heat = 0; Audio.wanted = 0;
          c.hp = c.maxHp;
          c.color = CAR_TYPES[0].colors[Math.floor(Math.random() * 3)];
          Audio.play('cash');
          addPopup(c.x, c.y - 36, 'RESPRAYED! HEAT CLEARED', '#00e5a3');
        }
      }

      speedVal.textContent = Math.round(Math.abs(c.speed) * 0.24);
    } else {
      const len = Math.hypot(ix, iy);
      p.moving = len > 0.05;
      if (len > 0) { ix /= len; iy /= len; p.walkPhase += dt * (keys['ShiftLeft'] ? 1.5 : 1); }
      const moveSpeed = keys['ShiftLeft'] || keys['ShiftRight'] ? 275 : 200;
      p.x += ix * moveSpeed * dt;
      p.y += iy * moveSpeed * dt;
      W.resolveCircleBuildingCollision(p, p.r);

      if (p.z > 0 || p.vz > 0) {
        p.z += p.vz * dt;
        p.vz -= 780 * dt;
        if (p.z <= 0) { p.z = 0; p.vz = 0; }
      }
      p.angle = Math.atan2(mouse.y - viewH / 2 + camera.y - p.y, mouse.x - viewW / 2 + camera.x - p.x);
    }

    // Update Prop physics & water spray
    for (const pr of W.PROPS) {
      if (pr.sprayTimer > 0) pr.sprayTimer -= dt;
      if (pr.vx || pr.vy) {
        pr.x += pr.vx * dt; pr.y += pr.vy * dt;
        pr.vx *= 0.9; pr.vy *= 0.9;
        if (Math.abs(pr.vx) < 4) pr.vx = 0;
        if (Math.abs(pr.vy) < 4) pr.vy = 0;
      }
    }

    // Context Prompt
    if (!p.car) {
      let near = false;
      for (const c of ws.cars) {
        if (dist(p.x, p.y, c.x, c.y) < 62) { near = true; break; }
      }
      contextPrompt.classList.toggle('hidden', !near);
    } else {
      contextPrompt.classList.add('hidden');
    }

    // Shooting
    p.fireTimer -= dt;
    const wep = WEAPONS[p.weaponIdx];
    if (mouse.down && p.fireTimer <= 0) {
      p.fireTimer = wep.rate;
      p.muzzleTimer = 0.06;
      for (let i = 0; i < wep.pellets; i++) {
        const a = p.angle + rand(-wep.spread, wep.spread);
        ws.bullets.push({
          fromPlayer: true,
          x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18,
          vx: Math.cos(a) * wep.speed, vy: Math.sin(a) * wep.speed,
          dmg: wep.dmg, color: wep.color, life: 0.95
        });
      }
      Audio.play(wep.sfx);
      addHeat(1.5);
      panicCiviliansNear(p.x, p.y, 260);
    }

    // Civilians AI
    for (const cv of ws.civilians) {
      const spd = cv.panicTimer > 0 ? 155 : cv.speed;
      if (cv.panicTimer > 0) cv.panicTimer -= dt;
      cv.walkPhase += dt * (cv.panicTimer > 0 ? 1.8 : 0.8);
      cv.x += Math.cos(cv.angle) * spd * dt;
      cv.y += Math.sin(cv.angle) * spd * dt;
      if (W.resolveCircleBuildingCollision(cv, cv.r)) {
        cv.angle += Math.PI * 0.75;
      }
      if (p.car && Math.abs(p.car.speed) > 170 && dist(cv.x, cv.y, p.x, p.y) < 30) {
        cv.panicTimer = 5;
        cv.angle = p.car.angle + 0.6;
        cv.x += Math.cos(cv.angle) * 28;
        cv.y += Math.sin(cv.angle) * 28;
        addHeat(12);
      }
    }

    // Cars AI
    for (const c of ws.cars) {
      if (c === p.car) continue;
      if (c.driver === 'traffic') {
        c.x += Math.cos(c.angle) * c.speed * dt;
        c.y += Math.sin(c.angle) * c.speed * dt;
        if (W.resolveCircleBuildingCollision(c, 20)) c.angle += Math.PI / 2;
      } else if (c.driver === 'police') {
        const a = Math.atan2(p.y - c.y, p.x - c.x);
        c.angle = a;
        c.x += Math.cos(a) * 240 * dt;
        c.y += Math.sin(a) * 240 * dt;
        W.resolveCircleBuildingCollision(c, 20);
        if (!p.car && dist(c.x, c.y, p.x, p.y) < 30) damagePlayer(18);
      }
    }

    // Police Spawning & Heat Decay
    if (ws.wanted > 0) {
      ws.heat = Math.max(0, ws.heat - dt * 5.5);
      if (ws.heat < 15) {
        ws.wanted = 0; Audio.wanted = 0;
        addPopup(p.x, p.y - 30, 'HEAT LOST!', '#00e5a3');
      }
      ws.policeSpawnTimer -= dt;
      if (ws.policeSpawnTimer <= 0 && ws.enemies.filter(e => e.type === 'cop').length < ws.wanted * 3) {
        ws.policeSpawnTimer = Math.max(2.2, 5.5 - ws.wanted * 0.7);
        const a = Math.random() * Math.PI * 2;
        const sx = clamp(p.x + Math.cos(a) * 480, 120, W.BEACH_X);
        const sy = clamp(p.y + Math.sin(a) * 480, 120, W.WORLD_H - 120);
        if (!W.pointInBuilding(sx, sy)) {
          spawnSquad(ws, sx, sy, 2, 'cop');
          if (ws.wanted >= 2 && ws.cars.filter(c => c.driver === 'police').length < 3) {
            const pc = spawnCar(sx, sy, a + Math.PI, 'police');
            pc.driver = 'police';
            ws.cars.push(pc);
          }
        }
      }
    }

    // Bullets
    for (let i = ws.bullets.length - 1; i >= 0; i--) {
      const b = ws.bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || W.pointInBuilding(b.x, b.y)) {
        addParticles(b.x, b.y, b.color, 3, 80, 2);
        ws.bullets.splice(i, 1);
        continue;
      }

      if (b.fromPlayer) {
        let hit = false;
        for (let ei = ws.enemies.length - 1; ei >= 0; ei--) {
          const e = ws.enemies[ei];
          if (dist(b.x, b.y, e.x, e.y) < e.r + 5) {
            e.hp -= b.dmg;
            addParticles(b.x, b.y, e.color, 5, 130, 2.5);
            hit = true;
            if (e.hp <= 0) {
              ws.enemies.splice(ei, 1);
              ws.cash += e.type === 'boss' ? 800 : 85;
              Audio.play('explosion');
              addHeat(14);
              advanceChallenge(ws, 'kills', 1);
              ws.pickups.push({ x: e.x, y: e.y, type: 'cash', val: 65 });
            }
            break;
          }
        }
        if (hit) ws.bullets.splice(i, 1);
      } else if (dist(b.x, b.y, p.x, p.y) < p.r + 5) {
        damagePlayer(10);
        ws.bullets.splice(i, 1);
      }
    }

    // Enemies AI
    for (let i = ws.enemies.length - 1; i >= 0; i--) {
      const e = ws.enemies[i];
      if (e.muzzleTimer > 0) e.muzzleTimer -= dt;
      const d = dist(e.x, e.y, p.x, p.y);
      const a = Math.atan2(p.y - e.y, p.x - e.x);

      if (d > 140 && d < 750) {
        e.x += Math.cos(a) * e.speed * dt;
        e.y += Math.sin(a) * e.speed * dt;
        e.walkPhase += dt;
        W.resolveCircleBuildingCollision(e, e.r);
      }

      if (p.car && Math.abs(p.car.speed) > 150 && d < e.r + 24) {
        e.hp -= Math.abs(p.car.speed) * 0.45;
        addParticles(e.x, e.y, '#ff5e6c', 8, 180, 3);
        if (save.shake) shake = Math.max(shake, 6);
        if (e.hp <= 0) {
          ws.enemies.splice(i, 1);
          ws.cash += 95;
          Audio.play('explosion');
          addHeat(16);
          advanceChallenge(ws, 'kills', 1);
          continue;
        }
      }

      if (d < 460) {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.fireTimer = e.type === 'boss' ? 0.45 : 1.35;
          e.muzzleTimer = 0.07;
          ws.bullets.push({
            fromPlayer: false,
            x: e.x, y: e.y,
            vx: Math.cos(a) * 410, vy: Math.sin(a) * 410,
            dmg: 10, color: '#ff2e93', life: 1.4
          });
        }
      }
    }

    // Pickups
    for (let i = ws.pickups.length - 1; i >= 0; i--) {
      const pk = ws.pickups[i];
      if (dist(pk.x, pk.y, p.x, p.y) < (p.car ? 34 : 22)) {
        Audio.play('cash');
        if (pk.type === 'cash') { ws.cash += pk.val; addPopup(pk.x, pk.y, `+$${pk.val}`, '#00e5a3'); }
        else if (pk.type === 'armor') { p.armor = Math.min(p.maxArmor, p.armor + 35); addPopup(pk.x, pk.y, '+ARMOR', '#ff2e93'); }
        else { p.hp = Math.min(p.maxHp, p.hp + 35); addPopup(pk.x, pk.y, '+HP', '#ffc857'); }
        advanceChallenge(ws, 'cash', 1);
        ws.pickups.splice(i, 1);
      }
    }

    // Mission Completion
    if (ws.missionState) {
      const ms = ws.missionState;
      if (ws.missionIdx === 0 && dist(p.x, p.y, ms.marker.x, ms.marker.y) < ms.marker.r) completeMission(ws);
      else if (ws.missionIdx === 1 && ws.enemies.filter(e => e.missionTag).length === 0) completeMission(ws);
      else if (ws.missionIdx === 2 && ws.wanted === 0) completeMission(ws);
      else if (ws.missionIdx === 3) {
        const guardsLeft = ws.enemies.filter(e => e.missionTag).length;
        if (ms.stage === 'grab' && guardsLeft === 0 && dist(p.x, p.y, ms.marker.x, ms.marker.y) < ms.marker.r) {
          ms.stage = 'deliver';
          ms.marker = { x: W.LANDMARKS.safehouse.x, y: W.LANDMARKS.safehouse.y, r: 48, label: 'SAFEHOUSE' };
          missionObjEl.textContent = 'Deliver the Heist Case back to the Safehouse!';
          Audio.play('cash');
          showPager('💼', 'LANCE // ESCAPE', 'Nice! Bring that case back to the Safehouse!');
        } else if (ms.stage === 'deliver' && dist(p.x, p.y, ms.marker.x, ms.marker.y) < ms.marker.r) completeMission(ws);
      } else if (ws.missionIdx === 4 && ws.enemies.filter(e => e.missionTag).length === 0) completeMission(ws);
    }

    // Particles, Skids, Popups
    for (let i = ws.particles.length - 1; i >= 0; i--) {
      const pt = ws.particles[i]; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
      if (pt.life <= 0) ws.particles.splice(i, 1);
    }
    for (let i = ws.skids.length - 1; i >= 0; i--) {
      ws.skids[i].life -= dt;
      if (ws.skids[i].life <= 0) ws.skids.splice(i, 1);
    }
    for (let i = ws.popups.length - 1; i >= 0; i--) {
      ws.popups[i].y -= 26 * dt; ws.popups[i].life -= dt;
      if (ws.popups[i].life <= 0) ws.popups.splice(i, 1);
    }

    const leadX = p.car ? p.car.vx * 0.22 : 0;
    const leadY = p.car ? p.car.vy * 0.22 : 0;
    camera.x += (p.x + leadX - camera.x) * Math.min(1, dt * 8);
    camera.y += (p.y + leadY - camera.y) * Math.min(1, dt * 8);
    if (shake > 0) shake = Math.max(0, shake - dt * 32);

    syncHUD();
  }

  function syncHUD() {
    const ws = world;
    const p = ws.player;
    cashDisplayEl.textContent = `$${ws.cash.toLocaleString()}`;
    hpBar.style.width = `${(p.hp / p.maxHp) * 100}%`;
    armorBar.style.width = `${(p.armor / p.maxArmor) * 100}%`;

    const spans = wantedStarsEl.children;
    for (let i = 0; i < 5; i++) spans[i].classList.toggle('active', i < ws.wanted);
    wantedStarsEl.classList.toggle('flashing', ws.wanted > 0 && Math.floor(ws.time * 4) % 2 === 0);

    if (ws.challenge) {
      challengeTextEl.textContent = `${ws.challenge.label} (${Math.floor(ws.challenge.prog)}/${ws.challenge.target})`;
    }
    if (ws.missionState && ws.missionState.marker) {
      gpsDistEl.textContent = `${Math.round(dist(p.x, p.y, ws.missionState.marker.x, ws.missionState.marker.y) / 4)}m`;
    } else {
      gpsDistEl.textContent = 'FREE';
    }
  }

  // Render Loop
  function render() {
    ctx.fillStyle = '#181220';
    ctx.fillRect(0, 0, viewW, viewH);

    const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const camLeft = camera.x - viewW / 2 - 120;
    const camRight = camera.x + viewW / 2 + 120;
    const camTop = camera.y - viewH / 2 - 120;
    const camBottom = camera.y + viewH / 2 + 120;
    const tNow = world ? world.time : performance.now() * 0.001;

    ctx.save();
    ctx.translate(viewW / 2 - camera.x + sx, viewH / 2 - camera.y + sy);

    // Ground, Beach & Ocean Waves
    ctx.fillStyle = '#251c30';
    ctx.fillRect(0, 0, W.BEACH_X, W.WORLD_H);
    ctx.fillStyle = '#e7c697';
    ctx.fillRect(W.BEACH_X, 0, 200, W.WORLD_H);
    ctx.fillStyle = '#0e7490';
    ctx.fillRect(W.BEACH_X + 200, 0, W.WORLD_W - W.BEACH_X, W.WORLD_H);
    // Animated shoreline surf foam
    const waveX = W.BEACH_X + 196 + Math.sin(tNow * 2.2) * 8;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(waveX, Math.max(0, camTop), 8, Math.min(W.WORLD_H, camBottom) - Math.max(0, camTop));

    // Roads
    ctx.fillStyle = '#14101a';
    for (let gx = 0; gx <= 6; gx++) {
      const rx = gx * W.BLOCK;
      if (rx + W.ROAD_W >= camLeft && rx <= camRight) ctx.fillRect(rx, 0, W.ROAD_W, W.WORLD_H);
    }
    for (let gy = 0; gy <= 7; gy++) {
      const ry = gy * W.BLOCK;
      if (ry + W.ROAD_W >= camTop && ry <= camBottom) ctx.fillRect(0, ry, W.BEACH_X, W.ROAD_W);
    }

    ctx.strokeStyle = 'rgba(255, 200, 87, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([18, 18]);
    ctx.beginPath();
    for (let gx = 0; gx <= 6; gx++) {
      const cx = gx * W.BLOCK + W.ROAD_W * 0.5;
      if (cx >= camLeft && cx <= camRight) { ctx.moveTo(cx, Math.max(0, camTop)); ctx.lineTo(cx, Math.min(W.WORLD_H, camBottom)); }
    }
    for (let gy = 0; gy <= 7; gy++) {
      const cy = gy * W.BLOCK + W.ROAD_W * 0.5;
      if (cy >= camTop && cy <= camBottom) { ctx.moveTo(Math.max(0, camLeft), cy); ctx.lineTo(Math.min(W.BEACH_X, camRight), cy); }
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Ramps & Spray Shops
    for (const r of W.STUNT_RAMPS) {
      ctx.fillStyle = '#ffc857';
      ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h);
      ctx.fillStyle = '#14101a';
      ctx.font = '700 10px Space Grotesk, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RAMP', r.x, r.y + 4);
    }
    for (const sp of W.SPRAY_SHOPS) {
      ctx.fillStyle = 'rgba(0, 229, 163, 0.16)';
      ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#00e5a3'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#00e5a3';
      ctx.font = '700 11px Space Grotesk, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sp.name, sp.x, sp.y + 4);
    }

    // Realistic Miami Props (Culled)
    for (const pr of W.PROPS) {
      if (pr.x < camLeft || pr.x > camRight || pr.y < camTop || pr.y > camBottom) continue;
      Sprites.drawProp(ctx, pr, tNow);
    }

    if (!world) { ctx.restore(); return; }
    const ws = world;
    const p = ws.player;

    // Skidmarks
    ctx.fillStyle = 'rgba(10, 8, 14, 0.6)';
    for (const sk of ws.skids) ctx.fillRect(sk.x - 3, sk.y - 3, 6, 6);

    // Mission Marker
    if (ws.missionState && ws.missionState.marker) {
      const m = ws.missionState.marker;
      const pulse = 1 + Math.sin(ws.time * 6) * 0.1;
      ctx.strokeStyle = '#ffc857'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 200, 87, 0.18)'; ctx.fill();
      ctx.fillStyle = '#ffc857';
      ctx.font = '700 12px Space Grotesk, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(m.label, m.x, m.y + 4);
    }

    // Pickups
    for (const pk of ws.pickups) {
      if (pk.x < camLeft || pk.x > camRight || pk.y < camTop || pk.y > camBottom) continue;
      ctx.fillStyle = pk.type === 'cash' ? '#00e5a3' : pk.type === 'armor' ? '#ff2e93' : '#ffc857';
      ctx.beginPath(); ctx.arc(pk.x, pk.y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#14101a';
      ctx.font = '700 11px Space Grotesk, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pk.type === 'cash' ? '$' : pk.type === 'armor' ? 'A' : '+', pk.x, pk.y + 4);
    }

    // Buildings (True 2.5D Perspective Extrusion with Helipads, AC units, Neon Signs)
    for (const b of W.BUILDINGS) {
      if (b.x + b.w < camLeft || b.x > camRight || b.y + b.h < camTop || b.y > camBottom) continue;
      Sprites.drawBuilding(ctx, b, camera.x, camera.y);
    }

    // Vehicles (Steerable Wheels, Headlights, Windshields)
    for (const c of ws.cars) {
      if (c.x < camLeft || c.x > camRight || c.y < camTop || c.y > camBottom) continue;
      Sprites.drawVehicle(ctx, c, ws.time);
    }

    // Living Civilians
    for (const cv of ws.civilians) {
      if (cv.x < camLeft || cv.x > camRight || cv.y < camTop || cv.y > camBottom) continue;
      Sprites.drawCharacter(ctx, cv.x, cv.y, 0, cv.angle, {
        shirt: cv.shirt, skin: cv.skin, walkPhase: cv.walkPhase, moving: true, hasGun: false
      });
    }

    // Enemies (Police, Cartel, Kingpin)
    for (const e of ws.enemies) {
      if (e.x < camLeft || e.x > camRight || e.y < camTop || e.y > camBottom) continue;
      const a = Math.atan2(p.y - e.y, p.x - e.x);
      Sprites.drawCharacter(ctx, e.x, e.y, 0, a, {
        shirt: e.type === 'cop' ? '#1d4ed8' : e.type === 'boss' ? '#f8fafc' : '#be123c',
        pants: e.type === 'cop' ? '#0f172a' : '#1f2937',
        hatColor: e.type === 'cop' ? '#1e3a8a' : e.type === 'boss' ? '#ffc857' : null,
        walkPhase: e.walkPhase, moving: true, hasGun: true,
        muzzleFlash: e.muzzleTimer > 0,
        scaleExtra: e.type === 'boss' ? 1.35 : 1
      });
    }

    // Player Character (Miami Hawaiian Shirt & Shades)
    if (!p.car) {
      Sprites.drawCharacter(ctx, p.x, p.y, p.z, p.angle, {
        shirt: '#00e5a3', shirtPattern: true, pants: '#1e293b',
        walkPhase: p.walkPhase, moving: p.moving, hasGun: true,
        muzzleFlash: p.muzzleTimer > 0
      });
    }

    // Bullets
    for (const b of ws.bullets) {
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill();
    }

    // Swaying Multi-Frond Palm Trees
    for (const pm of W.PALMS) {
      if (pm.x < camLeft || pm.x > camRight || pm.y < camTop || pm.y > camBottom) continue;
      Sprites.drawPalm(ctx, pm, ws.time);
    }

    // Particles & Popups
    for (const pt of ws.particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.font = '700 13px Space Grotesk, sans-serif';
    ctx.textAlign = 'center';
    for (const pop of ws.popups) {
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }

    ctx.restore();

    // Off-screen Mission Directional Arrow
    if (ws.missionState && ws.missionState.marker) {
      const m = ws.missionState.marker;
      const dx = m.x - p.x;
      const dy = m.y - p.y;
      if (Math.abs(dx) > viewW * 0.45 || Math.abs(dy) > viewH * 0.45) {
        const a = Math.atan2(dy, dx);
        const ax = viewW / 2 + Math.cos(a) * Math.min(viewW, viewH) * 0.38;
        const ay = viewH / 2 + Math.sin(a) * Math.min(viewW, viewH) * 0.38;
        ctx.save();
        ctx.translate(ax, ay); ctx.rotate(a);
        ctx.fillStyle = '#ffc857';
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-10, -9); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }

    renderMinimap();
  }

  function renderMinimap() {
    const mw = miniCanvas.width, mh = miniCanvas.height, scale = mw / W.WORLD_W;
    mctx.fillStyle = '#181220';
    mctx.fillRect(0, 0, mw, mh);
    mctx.fillStyle = '#0e7490';
    mctx.fillRect(W.BEACH_X * scale, 0, mw, mh);
    mctx.fillStyle = '#3b2b4d';
    for (const b of W.BUILDINGS) mctx.fillRect(b.x * scale, b.y * scale, Math.max(2, b.w * scale), Math.max(2, b.h * scale));
    mctx.fillStyle = '#00e5a3';
    for (const sp of W.SPRAY_SHOPS) mctx.fillRect(sp.x * scale - 2, sp.y * scale - 2, 5, 5);
    if (!world) return;
    for (const e of world.enemies) {
      mctx.fillStyle = e.type === 'cop' ? '#60a5fa' : '#ff5e6c';
      mctx.fillRect(e.x * scale - 1.5, e.y * scale - 1.5, 3, 3);
    }
    if (world.missionState && world.missionState.marker) {
      const m = world.missionState.marker;
      mctx.fillStyle = '#ffc857';
      mctx.beginPath(); mctx.arc(m.x * scale, m.y * scale, 4.5, 0, Math.PI * 2); mctx.fill();
    }
    mctx.fillStyle = '#ffffff';
    mctx.beginPath(); mctx.arc(world.player.x * scale, world.player.y * scale, 3.5, 0, Math.PI * 2); mctx.fill();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (state === 'playing' && world) update(dt);
    else if (state === 'title') {
      camera.x = 1400 + Math.cos(now * 0.0002) * 500;
      camera.y = 1400 + Math.sin(now * 0.0002) * 500;
    }
    render();
    requestAnimationFrame(loop);
  }

  function startGame(isFreeRoam) {
    Audio.init(); Audio.wanted = 0; Audio.startMusic();
    freeRoam = isFreeRoam;
    world = createWorld(isFreeRoam);
    camera.x = world.player.x; camera.y = world.player.y;
    state = 'playing';
    titleScreen.classList.add('hidden');
    if (window.Vice3DBackdrop) window.Vice3DBackdrop.setActive(false);
    endModal.classList.add('hidden');
    pauseModal.classList.add('hidden');
    shopModal.classList.add('hidden');
    hud.classList.remove('hidden');
    speedoBox.classList.add('hidden');
    if (isTouch) touchControls.classList.remove('hidden');
    lastTime = performance.now();
  }

  function togglePause() {
    if (state === 'playing') { state = 'paused'; pauseModal.classList.remove('hidden'); }
    else if (state === 'paused') { state = 'playing'; pauseModal.classList.add('hidden'); lastTime = performance.now(); }
  }

  function refreshTitle() {
    document.getElementById('bestCash').textContent = `$${save.bestCash.toLocaleString()}`;
    document.getElementById('bestMissions').textContent = `${save.bestMissions}/5`;
    document.getElementById('bestChallenges').textContent = save.bestChallenges;
  }

  // Inputs & Interactive HUD
  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (state === 'playing') {
      if (e.code === 'KeyF' || e.code === 'KeyE') toggleVehicle();
      if (e.code === 'Space') { e.preventDefault(); triggerJump(); }
      if (e.code === 'KeyB') openShop();
      if (e.code === 'KeyR') { radioText.textContent = Audio.cycleStation(); }
      if (e.code === 'Digit1') switchWeapon(0);
      if (e.code === 'Digit2') switchWeapon(1);
      if (e.code === 'Digit3') switchWeapon(2);
      if (e.code === 'Digit4') switchWeapon(3);
      if (e.code === 'KeyQ') {
        for (let step = 1; step <= WEAPONS.length; step++) {
          const next = (world.player.weaponIdx + step) % WEAPONS.length;
          if (WEAPONS[next].unlocked) { switchWeapon(next); break; }
        }
      }
    } else if (state === 'shop' && (e.code === 'Escape' || e.code === 'KeyB')) {
      closeShop();
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (state === 'playing' || state === 'paused') togglePause();
    }
    if (e.code === 'KeyM') {
      save.audio = !save.audio; Audio.setEnabled(save.audio);
      document.getElementById('audioToggle').checked = save.audio;
      document.getElementById('muteBtn').textContent = save.audio ? '🔊' : '🔇';
      persist();
    }
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });

  canvas.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  canvas.addEventListener('mousedown', e => { if (e.button === 0) mouse.down = true; });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  document.querySelectorAll('.w-slot').forEach(btn => {
    btn.onclick = () => switchWeapon(Number(btn.dataset.w));
  });
  document.getElementById('radioPill').onclick = () => { radioText.textContent = Audio.cycleStation(); };
  document.getElementById('shopOpenBtn').onclick = openShop;
  document.getElementById('shopCloseBtn').onclick = closeShop;

  // Touch
  const stickZone = document.getElementById('touchStickZone');
  const stickKnob = document.getElementById('touchStickKnob');
  stickZone.addEventListener('touchstart', () => {
    const r = stickZone.getBoundingClientRect();
    touchStick.active = true; touchStick.sx = r.left + r.width / 2; touchStick.sy = r.top + r.height / 2;
  }, { passive: true });
  stickZone.addEventListener('touchmove', e => {
    if (!touchStick.active) return;
    const t = e.touches[0];
    const dx = t.clientX - touchStick.sx, dy = t.clientY - touchStick.sy;
    const d = Math.min(36, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
    touchStick.dx = Math.cos(a) * (d / 36); touchStick.dy = Math.sin(a) * (d / 36);
    stickKnob.style.transform = `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px)`;
  }, { passive: true });
  stickZone.addEventListener('touchend', () => {
    touchStick.active = false; touchStick.dx = 0; touchStick.dy = 0;
    stickKnob.style.transform = 'translate(0,0)';
  });
  document.getElementById('touchCarBtn').addEventListener('touchstart', e => { e.preventDefault(); toggleVehicle(); });
  document.getElementById('touchJumpBtn').addEventListener('touchstart', e => { e.preventDefault(); triggerJump(); });
  document.getElementById('touchShootBtn').addEventListener('touchstart', e => { e.preventDefault(); mouse.down = true; });
  document.getElementById('touchShootBtn').addEventListener('touchend', () => { mouse.down = false; });

  document.getElementById('playBtn').onclick = () => startGame(false);
  document.getElementById('freeRoamBtn').onclick = () => startGame(true);
  document.getElementById('retryBtn').onclick = () => startGame(freeRoam);
  document.getElementById('pauseBtn').onclick = togglePause;
  document.getElementById('resumeBtn').onclick = togglePause;
  document.getElementById('quitBtn').onclick = () => {
    pauseModal.classList.add('hidden'); hud.classList.add('hidden'); touchControls.classList.add('hidden');
    state = 'title'; titleScreen.classList.remove('hidden');
    if (window.Vice3DBackdrop) window.Vice3DBackdrop.setActive(true);
  };
  document.getElementById('muteBtn').onclick = () => {
    save.audio = !save.audio; Audio.setEnabled(save.audio);
    document.getElementById('muteBtn').textContent = save.audio ? '🔊' : '🔇';
    document.getElementById('audioToggle').checked = save.audio; persist();
  };
  document.getElementById('audioToggle').onchange = e => {
    save.audio = e.target.checked; Audio.setEnabled(save.audio);
    document.getElementById('muteBtn').textContent = save.audio ? '🔊' : '🔇'; persist();
  };
  document.getElementById('musicToggle').onchange = e => { save.music = e.target.checked; Audio.setMusicEnabled(save.music); persist(); };
  document.getElementById('shakeToggle').onchange = e => { save.shake = e.target.checked; persist(); };
  document.getElementById('shareBtn').onclick = () => {
    const txt = `🌴 VICE PROTOCOL: MIAMI\nCash: $${world.cash.toLocaleString()} | Missions: ${world.missionsDone}/5 | Challenges: ${world.challengesDone} | Max Heat: ${world.maxWanted}★`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(txt).then(() => {
        const b = document.getElementById('shareBtn');
        b.textContent = 'COPIED!';
        setTimeout(() => { b.textContent = 'COPY STATS'; }, 1500);
      });
    }
  };

  Audio.setEnabled(save.audio); Audio.setMusicEnabled(save.music);
  document.getElementById('audioToggle').checked = save.audio;
  document.getElementById('musicToggle').checked = save.music;
  document.getElementById('shakeToggle').checked = save.shake;
  document.getElementById('muteBtn').textContent = save.audio ? '🔊' : '🔇';
  refreshTitle();
  requestAnimationFrame(loop);
})();
