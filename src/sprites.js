(function () {
  function drawCharacter(ctx, x, y, z, angle, opts) {
    const {
      shirt = '#00e5a3',
      shirtPattern = false,
      pants = '#1e293b',
      skin = '#e2a47a',
      hair = '#1c1917',
      hatColor = null,
      walkPhase = 0,
      moving = false,
      hasGun = true,
      muzzleFlash = false,
      scaleExtra = 1
    } = opts;

    const swing = moving ? Math.sin(walkPhase * 12) * 5.5 : 0;
    const zScale = (1 + z * 0.008) * scaleExtra;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 6, 11 * scaleExtra, 7 * scaleExtra, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y - z * 0.65);
    ctx.rotate(angle);
    ctx.scale(zScale, zScale);

    // Legs
    ctx.fillStyle = pants;
    ctx.fillRect(-3 + swing, -8, 7, 5);
    ctx.fillRect(-3 - swing, 3, 7, 5);

    // Arms
    ctx.fillStyle = skin;
    ctx.fillRect(-2 - swing * 0.4, -12, 8, 4);
    ctx.fillRect(hasGun ? 3 : -2 + swing * 0.4, 7, 8, 4);

    // 3D-shaded Torso
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.roundRect(-6, -10, 12, 20, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(-4, -9, 6, 18);

    if (shirtPattern) {
      ctx.fillStyle = '#ff2e93';
      ctx.fillRect(-3, -7, 4, 4);
      ctx.fillStyle = '#ffc857';
      ctx.fillRect(0, 2, 4, 4);
    }

    if (hasGun) {
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(6, 1, 13, 4);
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(14, 1.5, 5, 3);
      if (muzzleFlash) {
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(20, 3);
        ctx.lineTo(30, -3);
        ctx.lineTo(27, 3);
        ctx.lineTo(30, 9);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Head with 3D rim highlight
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();

    if (hatColor) {
      ctx.fillStyle = hatColor;
      ctx.beginPath();
      ctx.arc(-0.5, 0, 6.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.fillRect(3, -4.5, 4.5, 9);
    } else {
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.arc(-1.5, 0, 6, Math.PI * 0.45, Math.PI * 1.55);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.fillRect(3.5, -4, 2.2, 3.2);
      ctx.fillRect(3.5, 0.8, 2.2, 3.2);
    }

    ctx.restore();
  }

  function drawVehicle(ctx, c, time) {
    const scale = 1 + c.z * 0.004;
    ctx.save();
    ctx.translate(c.x, c.y - c.z * 0.5);
    ctx.rotate(c.angle);
    ctx.scale(scale, scale);

    // Ground Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.roundRect(-c.w / 2 + 5, -c.h / 2 + 6, c.w, c.h, 6);
    ctx.fill();

    // Wheels
    ctx.fillStyle = '#09090b';
    const steerAng = c.steerVis || 0;
    ctx.fillRect(-c.w / 2 + 5, -c.h / 2 - 2, 10, 3);
    ctx.fillRect(-c.w / 2 + 5, c.h / 2 - 1, 10, 3);
    [-c.h / 2 - 1, c.h / 2 + 1].forEach(wy => {
      ctx.save();
      ctx.translate(c.w / 2 - 10, wy);
      ctx.rotate(steerAng);
      ctx.fillRect(-5, -1.5, 10, 3);
      ctx.restore();
    });

    // Headlight Cones
    if (c.driver === 'player' || c.driver === 'police' || c.driver === 'traffic') {
      ctx.fillStyle = 'rgba(255, 240, 180, 0.14)';
      ctx.beginPath();
      ctx.moveTo(c.w / 2, -c.h / 2 + 4);
      ctx.lineTo(c.w / 2 + 88, -c.h / 2 - 18);
      ctx.lineTo(c.w / 2 + 88, c.h / 2 + 18);
      ctx.lineTo(c.w / 2, c.h / 2 - 4);
      ctx.closePath();
      ctx.fill();
    }

    // Main 3D Beveled Chassis
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.roundRect(-c.w / 2, -c.h / 2, c.w, c.h, 6);
    ctx.fill();

    // Top specular bevel
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(-c.w / 2 + 3, -c.h / 2 + 2, c.w - 6, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-c.w / 2 + 3, c.h / 2 - 5, c.w - 6, 3);

    if (c.kind === 'sports' || c.kind === 'muscle') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(-c.w / 2 + 2, -3, c.w - 4, 2);
      ctx.fillRect(-c.w / 2 + 2, 1, c.w - 4, 2);
    }

    if (c.kind === 'police') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-8, -c.h / 2 + 1, 18, c.h - 2);
    }

    // Cabin & Windshield
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.roundRect(-10, -c.h / 2 + 3, 22, c.h - 6, 4);
    ctx.fill();

    if (c.kind === 'cruiser') {
      ctx.fillStyle = '#3f2e21';
      ctx.fillRect(-8, -c.h / 2 + 4, 13, c.h - 8);
    } else {
      ctx.fillStyle = c.kind === 'police' ? '#f8fafc' : c.color;
      ctx.fillRect(-8, -c.h / 2 + 4, 11, c.h - 8);
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(4, -c.h / 2 + 4, 5, c.h - 8);

    ctx.fillStyle = c.color;
    ctx.fillRect(6, -c.h / 2 - 2, 3, 2);
    ctx.fillRect(6, c.h / 2, 3, 2);

    ctx.fillStyle = '#fef08a';
    ctx.fillRect(c.w / 2 - 2, -c.h / 2 + 3, 2, 5);
    ctx.fillRect(c.w / 2 - 2, c.h / 2 - 8, 2, 5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-c.w / 2, -c.h / 2 + 3, 2, 5);
    ctx.fillRect(-c.w / 2, c.h / 2 - 8, 2, 5);

    if (c.siren) {
      const flash = Math.floor(time * 10) % 2 === 0;
      ctx.fillStyle = flash ? '#ef4444' : '#3b82f6';
      ctx.fillRect(-3, -c.h / 2 + 4, 5, (c.h - 8) / 2);
      ctx.fillStyle = flash ? '#3b82f6' : '#ef4444';
      ctx.fillRect(-3, 0, 5, (c.h - 8) / 2);
    }

    ctx.restore();
  }

  // True 2.5D Perspective-Extruded 3D Skyscrapers (Classic GTA 1/2 3D Parallax Depth!)
  function drawBuilding(ctx, b, camX, camY) {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    // Perspective extrusion offset relative to camera center
    const heightScale = b.helipad ? 0.14 : 0.095;
    const ox = Math.max(-42, Math.min(42, (cx - camX) * heightScale));
    const oy = Math.max(-42, Math.min(42, (cy - camY) * heightScale));

    const rx = b.x + ox;
    const ry = b.y + oy;

    // Ground Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fillRect(b.x + 12, b.y + 12, b.w, b.h);

    // Base footprint
    ctx.fillStyle = b.wall;
    ctx.fillRect(b.x, b.y, b.w, b.h);

    // Draw visible 3D side walls connecting base corners to extruded roof corners
    ctx.fillStyle = '#1b1326';
    // Horizontal side wall (top or bottom)
    ctx.beginPath();
    if (oy >= 0) {
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x + b.w, b.y);
      ctx.lineTo(rx + b.w, ry);
      ctx.lineTo(rx, ry);
    } else {
      ctx.moveTo(b.x, b.y + b.h);
      ctx.lineTo(b.x + b.w, b.y + b.h);
      ctx.lineTo(rx + b.w, ry + b.h);
      ctx.lineTo(rx, ry + b.h);
    }
    ctx.closePath();
    ctx.fill();

    // Vertical side wall (left or right)
    ctx.fillStyle = '#251a34';
    ctx.beginPath();
    if (ox >= 0) {
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x, b.y + b.h);
      ctx.lineTo(rx, ry + b.h);
      ctx.lineTo(rx, ry);
    } else {
      ctx.moveTo(b.x + b.w, b.y);
      ctx.lineTo(b.x + b.w, b.y + b.h);
      ctx.lineTo(rx + b.w, ry + b.h);
      ctx.lineTo(rx + b.w, ry);
    }
    ctx.closePath();
    ctx.fill();

    // Extruded 3D Roof
    ctx.fillStyle = b.roof;
    ctx.fillRect(rx, ry, b.w, b.h);
    ctx.strokeStyle = b.trim;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(rx + 4, ry + 4, b.w - 8, b.h - 8);

    // Rooftop AC Units
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(rx + 18, ry + 18, 22, 16);
    ctx.fillStyle = '#374151';
    ctx.fillRect(rx + 21, ry + 21, 16, 10);

    // Helipad
    if (b.helipad && b.w > 160 && b.h > 140) {
      const hx = rx + b.w * 0.55;
      const hy = ry + b.h * 0.55;
      ctx.strokeStyle = '#ffc857';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx, hy, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffc857';
      ctx.font = '700 18px Bebas Neue, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('H', hx, hy + 6);
    }

    // Neon Roof Sign
    if (b.sign) {
      ctx.fillStyle = b.trim;
      ctx.font = '700 13px Bebas Neue, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(b.sign, rx + b.w - 14, ry + b.h - 14);
    }
  }

  function drawPalm(ctx, pm, time) {
    const sway = Math.sin(time * 1.8 + pm.phase) * 0.08;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.arc(pm.x + 8, pm.y + 8, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(pm.x, pm.y, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(pm.x, pm.y);
    ctx.rotate(sway);
    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / 7);
      ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#22c55e';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(14, -7, 26, 0);
      ctx.quadraticCurveTo(14, 7, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawProp(ctx, pr, time) {
    if (pr.kind === 'hydrant') {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.arc(pr.x, pr.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(pr.x - 8, pr.y - 2, 16, 4);
      if (pr.sprayTimer > 0) {
        const r = 10 + ((time * 90) % 24);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, r, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (pr.kind === 'lamp') {
      if (pr.intact) {
        ctx.fillStyle = 'rgba(255, 215, 130, 0.14)';
        ctx.beginPath(); ctx.arc(pr.x, pr.y, 28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(pr.x, pr.y, 5, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.rotate(pr.angle || 0.7);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-10, -2, 20, 4);
        ctx.restore();
      }
    } else if (pr.kind === 'crate') {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(pr.angle || 0);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-9, -9, 18, 18);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2;
      ctx.strokeRect(-9, -9, 18, 18);
      ctx.restore();
    } else if (pr.kind === 'cone') {
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(pr.x, pr.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(pr.x, pr.y, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (pr.kind === 'umbrella') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.arc(pr.x + 5, pr.y + 5, pr.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pr.color;
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff6f0';
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y);
      ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y);
      ctx.arc(pr.x, pr.y, pr.r, Math.PI, Math.PI * 1.5);
      ctx.closePath();
      ctx.fill();
    } else if (pr.kind === 'chair') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(pr.x - 10, pr.y - 5, 20, 10);
      ctx.fillStyle = '#ff5e6c';
      ctx.fillRect(pr.x - 8, pr.y - 4, 5, 8);
    } else if (pr.kind === 'lifeguard') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(pr.x - 14, pr.y - 14, 34, 34);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(pr.x - 16, pr.y - 16, 32, 32);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(pr.x - 18, pr.y - 18, 36, 12);
    }
  }

  window.ViceSprites = {
    drawCharacter,
    drawVehicle,
    drawBuilding,
    drawPalm,
    drawProp
  };
})();
