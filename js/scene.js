/* FILM — "different dimension" scene.
   Decorative WebGL behind the hero. The character image is not part of this
   scene and is never moved. Scroll stays native: nothing here listens to
   wheel/touch in a way that calls preventDefault, and the canvas ignores
   pointers so the page underneath receives them. */

(function () {
  const root = document.documentElement;
  const canvas = document.getElementById("dimension");
  const hero = document.querySelector(".hero");

  function keepStatic() {
    root.classList.add("static-dimension");
    root.classList.remove("webgl-on");
    if (canvas) canvas.dataset.state = "static";
  }

  function motionAllowed() {
    if (!canvas || !hero) return false;
    const params = new URLSearchParams(location.search);
    if (params.has("static")) return false;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ""))) return false;
    try {
      const probe = document.createElement("canvas");
      if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) return false;
    } catch (err) {
      return false;
    }
    return true;
  }

  if (!motionAllowed()) {
    keepStatic();
    return;
  }

  let booted = false;

  function schedule() {
    const run = () => {
      if (booted) return;
      booted = true;
      const kick = () => boot().catch(() => keepStatic());
      if ("requestIdleCallback" in window) requestIdleCallback(kick, { timeout: 1200 });
      else setTimeout(kick, 180);
    };
    if (document.readyState === "complete") run();
    else window.addEventListener("load", run, { once: true });
    setTimeout(run, 4000);
  }

  const arm = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      arm.disconnect();
      schedule();
    }
  }, { rootMargin: "120px" });
  arm.observe(hero);

  const reduceWatcher = window.matchMedia("(prefers-reduced-motion: reduce)");
  reduceWatcher.addEventListener("change", () => {
    if (reduceWatcher.matches) keepStatic();
  });

  async function boot() {
    if (reduceWatcher.matches) {
      keepStatic();
      return;
    }
    let THREE;
    try {
      THREE = await import("three");
    } catch (err) {
      keepStatic();
      return;
    }
    try {
      start(THREE);
    } catch (err) {
      console.warn("Dimension scene unavailable", err);
      keepStatic();
    }
  }

  function start(THREE) {
    if (reduceWatcher.matches) {
      keepStatic();
      return;
    }
    const narrow = window.matchMedia("(max-width: 900px)").matches;
    const lowMem = navigator.deviceMemory && navigator.deviceMemory <= 2;
    const lite = narrow || lowMem;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: !lite,
      powerPreference: lite ? "low-power" : "high-performance",
      stencil: false,
      depth: true,
      failIfMajorPerformanceCaveat: false,
    });
    const gl = renderer.getContext();
    if (!gl) {
      keepStatic();
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0a0a0a, lite ? 0.085 : 0.07);

    const camera = new THREE.PerspectiveCamera(lite ? 40 : 34, 1, 0.1, 40);
    camera.position.set(0.2, 0.18, 7.8);

    const world = new THREE.Group();
    world.position.x = lite ? 0.15 : 0.72;
    if (lite) world.position.y = -0.35;
    scene.add(world);

    scene.add(new THREE.HemisphereLight(0xf4f1ea, 0x0a0a0a, 0.55));

    const key = new THREE.DirectionalLight(0xfff4e8, 2.6);
    key.position.set(-3.2, 5.4, 6.2);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xd5dbe8, 1.35);
    rim.position.set(5.2, 2.4, -2.4);
    scene.add(rim);

    const spot = new THREE.SpotLight(0xfff6ec, lite ? 22 : 36, 24, 0.46, 0.72, 1.1);
    spot.position.set(1.15, 6.2, 3.4);
    spot.target.position.set(0.85, -1.35, -0.2);
    scene.add(spot, spot.target);
    const spotBase = spot.intensity;

    const metal = new THREE.MeshStandardMaterial({
      color: 0xd7d7d7,
      metalness: 0.48,
      roughness: 0.3,
      emissive: 0x8d8d8d,
      emissiveIntensity: 0.18,
    });
    const stone = new THREE.MeshStandardMaterial({
      color: 0x121212,
      metalness: 0.62,
      roughness: 0.38,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0xc8c8c8,
      transparent: true,
      opacity: 0.42,
    });

    const unit = new THREE.BoxGeometry(1, 1, 1);
    const portalCount = lite ? 3 : 4;
    const portals = [];

    for (let i = 0; i < portalCount; i++) {
      const w = 2.05 + i * 0.78;
      const h = 3.05 + i * 1.02;
      const t = lite ? 0.028 : 0.038;
      const group = new THREE.Group();
      const parts = [
        [w, t, t, 0, h / 2, 0],
        [w, t, t, 0, -h / 2, 0],
        [t, h, t, -w / 2, 0, 0],
        [t, h, t, w / 2, 0, 0],
      ];
      parts.forEach(([sx, sy, sz, x, y, z]) => {
        const mesh = new THREE.Mesh(unit, metal);
        mesh.scale.set(sx, sy, sz);
        mesh.position.set(x, y, z);
        group.add(mesh);
      });
      if (!lite) {
        const glass = new THREE.Mesh(
          new THREE.PlaneGeometry(w * 0.94, h * 0.94),
          new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.028,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        group.add(glass);
      }
      group.position.set((i - 1.2) * 0.16, -0.18 + (i % 2 ? 0.06 : -0.04), -0.25 - i * 1.65);
      group.rotation.y = (i % 2 === 0 ? -1 : 1) * (0.045 + i * 0.02);
      group.userData = { z: group.position.z, rot: group.rotation.y, phase: i * 0.85 };
      world.add(group);
      portals.push(group);
    }

    function slab(sx, sy, sz, x, y, z, ry) {
      const geo = new THREE.BoxGeometry(sx, sy, sz);
      const mesh = new THREE.Mesh(geo, stone);
      mesh.position.set(x, y, z);
      mesh.rotation.y = ry;
      mesh.userData = { ry };
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
      mesh.add(lines);
      world.add(mesh);
      return mesh;
    }

    const slabs = [
      slab(0.42, 3.15, 0.72, 2.55, 0.05, -1.7, 0.42),
      lite ? null : slab(0.34, 2.45, 0.58, 3.25, -0.22, -3.15, -0.28),
    ].filter(Boolean);

    let ring = null;
    if (!lite) {
      ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.78, 0.01, 10, 64),
        metal
      );
      ring.position.set(-0.42, -0.55, -1.85);
      ring.rotation.x = Math.PI * 0.5;
      world.add(ring);
    }

    let gem = null;
    if (!lite) {
      gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), metal);
      gem.position.set(0.62, 0.95, -1.7);
      gem.userData.y = gem.position.y;
      world.add(gem);
    }

    let rule = null;
    let rule2 = null;
    if (!lite) {
      rule = new THREE.Mesh(unit, metal);
      rule.scale.set(1.15, 0.012, 0.012);
      rule.position.set(-0.55, 0.22, -1.7);
      world.add(rule);
      rule2 = new THREE.Mesh(unit, metal);
      rule2.scale.set(0.012, 0.7, 0.012);
      rule2.position.set(-1.05, 0.05, -2.15);
      world.add(rule2);
    }

    const labels = [];
    function labelTexture(text) {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 256;
      const g = c.getContext("2d");
      g.clearRect(0, 0, 512, 256);
      g.strokeStyle = "rgba(255,255,255,0.72)";
      g.lineWidth = 3;
      g.strokeRect(16, 16, 480, 224);
      g.fillStyle = "rgba(255,255,255,0.92)";
      g.font = "500 86px Helvetica, Arial, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, 256, 132);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }
    function addLabel(text, x, y, z, ry) {
      const mat = new THREE.MeshBasicMaterial({
        map: labelTexture(text),
        transparent: true,
        depthWrite: false,
        opacity: 0.82,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.46), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = ry;
      mesh.userData.y = y;
      world.add(mesh);
      labels.push(mesh);
    }
    addLabel("Aa", -0.15, 1.15, -2.15, 0.18);
    if (!lite) addLabel("01", 2.35, 1.55, -2.4, -0.4);

    const floorCanvas = document.createElement("canvas");
    floorCanvas.width = 512;
    floorCanvas.height = 512;
    const fg = floorCanvas.getContext("2d");
    const glow = fg.createRadialGradient(256, 256, 10, 256, 256, 250);
    glow.addColorStop(0, "rgba(255,255,255,0.5)");
    glow.addColorStop(0.34, "rgba(255,255,255,0.12)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    fg.fillStyle = glow;
    fg.fillRect(0, 0, 512, 512);
    const floorTex = new THREE.CanvasTexture(floorCanvas);
    floorTex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 8.5),
      new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false, opacity: 0.9 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0.35, -1.58, 0.15);
    world.add(floor);

    const dustCount = lite ? 32 : 80;
    const bases = new Float32Array(dustCount * 3);
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * 1.15;
      bases[i * 3] = 0.75 + Math.cos(ang) * rad;
      bases[i * 3 + 1] = -1.45 + Math.random() * 4.1;
      bases[i * 3 + 2] = -0.6 + (Math.random() - 0.5) * 2.8;
      dustPos[i * 3] = bases[i * 3];
      dustPos[i * 3 + 1] = bases[i * 3 + 1];
      dustPos[i * 3 + 2] = bases[i * 3 + 2];
    }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: lite ? 0.028 : 0.02,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    world.add(dust);

    const look = { x: 0, y: 0 };
    const lookTarget = { x: 0, y: 0 };
    let scrollP = 0;

    function readScroll() {
      const height = hero.offsetHeight || 1;
      const rect = hero.getBoundingClientRect();
      const passed = Math.min(height, Math.max(0, -rect.top));
      scrollP = passed / height;
    }

    window.addEventListener("pointermove", (event) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      lookTarget.x = (event.clientX / w) * 2 - 1;
      lookTarget.y = (event.clientY / h) * 2 - 1;
    }, { passive: true });
    window.addEventListener("scroll", readScroll, { passive: true });
    readScroll();

    let raf = 0;
    let running = false;
    let frames = 0;
    let last = 0;
    let slow = 0;
    let samples = 0;
    let dropped = false;
    const minDt = lite ? 1000 / 30 : 1000 / 60;
    const disposed = { current: false };

    function resize() {
      if (disposed.current) return;
      const w = hero.clientWidth;
      const h = hero.clientHeight;
      if (w < 2 || h < 2) return;
      const cap = lite ? 1.25 : 1.5;
      const pr = Math.min(window.devicePixelRatio || 1, cap);
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      canvas.dataset.dpr = String(pr);
    }

    const ro = new ResizeObserver(resize);
    ro.observe(hero);
    resize();

    function setRunning(next) {
      if (disposed.current) return;
      if (next && !running) {
        running = true;
        canvas.dataset.state = "live";
        last = 0;
        raf = requestAnimationFrame(tick);
      } else if (!next && running) {
        running = false;
        canvas.dataset.state = "paused";
        cancelAnimationFrame(raf);
      }
    }

    function tick(now) {
      if (!running || disposed.current) return;
      raf = requestAnimationFrame(tick);
      if (last && now - last < minDt) return;
      const dt = last ? now - last : 16;
      last = now;
      frames += 1;

      if (frames > 18) {
        samples += 1;
        if (dt > 90) slow += 1;
        if (!dropped && samples === 30 && slow >= 10) {
          dropped = true;
          renderer.setPixelRatio(1);
          canvas.dataset.dpr = "1";
        }
        if (samples === 30 && slow >= 22) {
          disposeAll();
          keepStatic();
          return;
        }
      }

      const t = now * 0.001;
      look.x += (lookTarget.x - look.x) * 0.045;
      look.y += (lookTarget.y - look.y) * 0.045;

      camera.position.x = 0.18 + look.x * 0.38;
      camera.position.y = 0.2 - look.y * 0.2 + scrollP * 0.28;
      camera.position.z = 7.8 - scrollP * 1.05;
      camera.lookAt(0.62, -0.08, -1.1);

      world.rotation.y = Math.sin(t * 0.12) * 0.03 + look.x * 0.045;
      world.rotation.x = look.y * 0.018;

      portals.forEach((portal) => {
        const data = portal.userData;
        portal.position.z = data.z + Math.sin(t * 0.32 + data.phase) * 0.1;
        portal.rotation.y = data.rot + Math.sin(t * 0.2 + data.phase) * 0.028;
      });
      slabs.forEach((item) => {
        item.rotation.y = item.userData.ry + Math.sin(t * 0.1) * 0.02;
      });
      if (ring) ring.rotation.z = t * 0.12;
      if (gem) {
        gem.rotation.y = t * 0.32;
        gem.rotation.x = Math.sin(t * 0.4) * 0.35;
        gem.position.y = gem.userData.y + Math.sin(t * 0.7) * 0.07;
      }
      labels.forEach((item, index) => {
        item.position.y = item.userData.y + Math.sin(t * 0.45 + index) * 0.04;
      });
      if (rule) rule.rotation.z = Math.sin(t * 0.2) * 0.04;

      const arr = dust.geometry.attributes.position.array;
      for (let i = 0; i < dustCount; i++) {
        arr[i * 3] = bases[i * 3] + Math.sin(t * 0.16 + i * 0.6) * 0.05;
        arr[i * 3 + 1] = bases[i * 3 + 1] + Math.sin(t * 0.28 + i * 0.4) * 0.14;
      }
      dust.geometry.attributes.position.needsUpdate = true;
      spot.intensity = spotBase * (0.9 + Math.sin(t * 0.55) * 0.1);

      renderer.render(scene, camera);
      if (frames === 1) {
        root.classList.remove("static-dimension");
        root.classList.add("webgl-on");
      }
      if (frames % 20 === 0) canvas.dataset.frames = String(frames);
    }

    let onScreen = true;
    const io = new IntersectionObserver((entries) => {
      onScreen = entries[0].isIntersecting;
      setRunning(onScreen && !document.hidden && !reduceWatcher.matches);
    }, { threshold: 0.02 });
    io.observe(hero);

    function onVisibility() {
      setRunning(onScreen && !document.hidden && !reduceWatcher.matches);
    }
    document.addEventListener("visibilitychange", onVisibility);

    function onReduceChange() {
      if (reduceWatcher.matches) {
        disposeAll();
        keepStatic();
      }
    }
    reduceWatcher.addEventListener("change", onReduceChange);

    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      disposeAll();
      keepStatic();
    });

    function disposeAll() {
      if (disposed.current) return;
      disposed.current = true;
      running = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      reduceWatcher.removeEventListener("change", onReduceChange);
      const materials = new Set();
      const geometries = new Set();
      scene.traverse((obj) => {
        if (obj.geometry) geometries.add(obj.geometry);
        const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
        mats.forEach((mat) => materials.add(mat));
      });
      geometries.forEach((geo) => geo.dispose());
      materials.forEach((mat) => {
        if (mat.map) mat.map.dispose();
        mat.dispose();
      });
      renderer.dispose();
      canvas.dataset.state = "static";
    }

    setRunning(true);
  }
})();
