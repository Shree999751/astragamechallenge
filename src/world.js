(function () {
  const WORLD_W = 3200;
  const WORLD_H = 3200;
  const BLOCK = 400;
  const ROAD_W = 120;
  const BEACH_X = 2760;

  const NEON_NAMES = ['MALIBU', 'OCEAN VIEW', 'VICE PALMS', 'POLE POSITION', 'SUNSET CLUB', 'STARLIGHT'];
  const BUILDING_PALETTES = [
    { wall: '#2a1d38', roof: '#3d2852', trim: '#ff2e93' },
    { wall: '#2d2233', roof: '#45324a', trim: '#ffc857' },
    { wall: '#241b2f', roof: '#352645', trim: '#ff5e6c' },
    { wall: '#1f2833', roof: '#2d3a4a', trim: '#00e5a3' }
  ];

  const BUILDINGS = [];
  const PALMS = [];
  const PROPS = []; // Interactive/destructible props: hydrant, lamp, cone, crate, umbrella, chair, lifeguard
  const SPRAY_SHOPS = [
    { x: 640, y: 1020, r: 46, name: 'SUNSET SPRAY' },
    { x: 1840, y: 2220, r: 46, name: 'VICE CUSTOMS' }
  ];
  const STUNT_RAMPS = [
    { x: 2540, y: 980, w: 70, h: 42, dir: 0 },
    { x: 1400, y: 1780, w: 42, h: 70, dir: Math.PI / 2 }
  ];

  const LANDMARKS = {
    safehouse: { x: 620, y: 620, name: 'SAFEHOUSE' },
    oceanClub: { x: 2540, y: 1400, name: 'OCEAN DRIVE CLUB' },
    plaza: { x: 1400, y: 1400, name: 'DOWNTOWN PLAZA' },
    docks: { x: 1000, y: 2600, name: 'VICE DOCKS' },
    mansion: { x: 2200, y: 600, name: 'STAR ISLAND ESTATE' }
  };

  function seeded(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  let idx = 1;
  for (let gx = 0; gx < 6; gx++) {
    for (let gy = 0; gy < 7; gy++) {
      const bx = gx * BLOCK + ROAD_W;
      const by = gy * BLOCK + ROAD_W;
      const bw = BLOCK - ROAD_W;
      const bh = BLOCK - ROAD_W;

      const isPlaza =
        (gx === 3 && gy === 3) || // Downtown Plaza
        (gx === 1 && gy === 1) || // Safehouse
        (gx === 2 && gy === 6) || // Vice Docks
        (gx === 5 && gy === 1) || // Star Island Estate
        (gx === 1 && gy === 2) || // Sunset Spray
        (gx === 4 && gy === 5);   // Vice Customs

      if (!isPlaza) {
        const pal = BUILDING_PALETTES[(gx + gy) % BUILDING_PALETTES.length];
        const sign = NEON_NAMES[(gx * 3 + gy) % NEON_NAMES.length];
        if (seeded(idx++) > 0.45) {
          BUILDINGS.push({
            x: bx + 26, y: by + 26, w: bw - 52, h: bh * 0.44 - 20,
            ...pal, sign, helipad: seeded(idx + 5) > 0.82
          });
          BUILDINGS.push({
            x: bx + 26, y: by + bh * 0.56, w: bw - 52, h: bh * 0.44 - 26,
            ...pal, sign: null, helipad: false
          });
        } else {
          BUILDINGS.push({
            x: bx + 28, y: by + 28, w: bw - 56, h: bh - 56,
            ...pal, sign, helipad: seeded(idx + 9) > 0.72
          });
        }
      }

      // Sidewalk Palm Trees + Streetlamps + Fire Hydrants + Traffic Cones
      PALMS.push({ x: bx + 12, y: by + 12, r: 10, phase: seeded(idx++) * 6 });
      PALMS.push({ x: bx + bw - 12, y: by + bh - 12, r: 10, phase: seeded(idx++) * 6 });

      PROPS.push({ kind: 'lamp', x: bx + bw - 8, y: by + 10, r: 6, intact: true, vx: 0, vy: 0, angle: 0 });
      if ((gx + gy) % 2 === 0) {
        PROPS.push({ kind: 'hydrant', x: bx + 10, y: by + bh - 10, r: 7, intact: true, sprayTimer: 0 });
      } else {
        PROPS.push({ kind: 'crate', x: bx + 14, y: by + bh - 14, r: 10, intact: true, vx: 0, vy: 0, angle: 0 });
      }
      if (seeded(idx + 21) > 0.6) {
        PROPS.push({ kind: 'cone', x: bx - 10, y: by + bh * 0.5, r: 6, intact: true, vx: 0, vy: 0 });
      }
    }
  }

  // Beach Props along Ocean Drive (Palms, Striped Umbrellas, Lounge Chairs, Lifeguard Towers)
  const umbrellaColors = ['#ff5e6c', '#00e5a3', '#ffc857', '#ff2e93'];
  for (let py = 160; py < WORLD_H - 160; py += 160) {
    PALMS.push({ x: BEACH_X + 42 + seeded(py) * 28, y: py, r: 11, phase: py * 0.02 });
    PROPS.push({
      kind: 'umbrella',
      x: BEACH_X + 105 + seeded(py + 3) * 32,
      y: py + 45,
      r: 14,
      color: umbrellaColors[(py / 160) % umbrellaColors.length],
      intact: true
    });
    PROPS.push({
      kind: 'chair',
      x: BEACH_X + 130 + seeded(py + 7) * 22,
      y: py + 65,
      r: 8,
      intact: true
    });
  }
  PROPS.push({ kind: 'lifeguard', x: BEACH_X + 150, y: 920, r: 18, intact: true });
  PROPS.push({ kind: 'lifeguard', x: BEACH_X + 150, y: 2120, r: 18, intact: true });

  function resolveCircleBuildingCollision(ent, radius) {
    const maxX = BEACH_X + 185 - radius;
    if (ent.x < radius + 20) { ent.x = radius + 20; if (ent.vx) ent.vx *= -0.3; }
    if (ent.x > maxX) { ent.x = maxX; if (ent.vx) ent.vx *= -0.3; }
    if (ent.y < radius + 20) { ent.y = radius + 20; if (ent.vy) ent.vy *= -0.3; }
    if (ent.y > WORLD_H - radius - 20) { ent.y = WORLD_H - radius - 20; if (ent.vy) ent.vy *= -0.3; }

    for (let i = 0; i < BUILDINGS.length; i++) {
      const b = BUILDINGS[i];
      if (ent.x + radius < b.x || ent.x - radius > b.x + b.w || ent.y + radius < b.y || ent.y - radius > b.y + b.h) {
        continue;
      }
      const closestX = Math.max(b.x, Math.min(ent.x, b.x + b.w));
      const closestY = Math.max(b.y, Math.min(ent.y, b.y + b.h));
      const dx = ent.x - closestX;
      const dy = ent.y - closestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < radius * radius) {
        const d = Math.sqrt(distSq) || 0.001;
        const overlap = radius - d;
        ent.x += (dx / d) * overlap;
        ent.y += (dy / d) * overlap;
        return true;
      }
    }
    return false;
  }

  function pointInBuilding(x, y) {
    for (let i = 0; i < BUILDINGS.length; i++) {
      const b = BUILDINGS[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return true;
    }
    return false;
  }

  window.ViceWorld = {
    WORLD_W,
    WORLD_H,
    BLOCK,
    ROAD_W,
    BEACH_X,
    BUILDINGS,
    PALMS,
    PROPS,
    SPRAY_SHOPS,
    STUNT_RAMPS,
    LANDMARKS,
    resolveCircleBuildingCollision,
    pointInBuilding
  };
})();
