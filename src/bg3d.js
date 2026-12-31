(function () {
  // Lightweight Three.js 3D WebGL Miami Synthwave Horizon for Title Screen
  // Gracefully no-ops if offline or WebGL unavailable.
  const canvas = document.getElementById('bg3dCanvas');
  if (!canvas || typeof window.THREE === 'undefined') return;

  try {
    const THREE = window.THREE;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
    camera.position.set(0, 3.5, 11);
    camera.lookAt(0, 1.2, -12);

    // 3D Neon Grid Terrain
    const grid = new THREE.GridHelper(90, 45, 0xff2e93, 0x00e5a3);
    grid.position.y = -0.2;
    scene.add(grid);

    // 3D Miami Sunset Sun Disc
    const sunGeo = new THREE.CircleGeometry(7.5, 32);
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xff5e6c, transparent: true, opacity: 0.72 });
    const sun = new THREE.Mesh(sunGeo, sunMat);
    sun.position.set(0, 6.2, -32);
    scene.add(sun);

    // 3D Wireframe Skyline Towers
    const towers = [];
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const wireMat = new THREE.MeshBasicMaterial({ color: 0xffc857, wireframe: true, transparent: true, opacity: 0.35 });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(boxGeo, wireMat);
      const h = 2 + (i % 5) * 1.4;
      m.scale.set(1.4, h, 1.4);
      m.position.set((i - 7.5) * 3.1, h / 2 - 0.2, -14 - (i % 3) * 4);
      scene.add(m);
      towers.push(m);
    }

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    let active = true;
    window.Vice3DBackdrop = {
      setActive(val) {
        active = val;
        canvas.style.display = val ? 'block' : 'none';
      }
    };

    const clock = new THREE.Clock();
    function animate() {
      requestAnimationFrame(animate);
      if (!active) return;
      const t = clock.getElapsedTime();
      grid.position.z = (t * 3.2) % 2;
      sun.rotation.z = t * 0.05;
      towers.forEach((tw, idx) => {
        tw.rotation.y = Math.sin(t * 0.4 + idx) * 0.15;
      });
      renderer.render(scene, camera);
    }
    animate();
  } catch (_) {}
})();
