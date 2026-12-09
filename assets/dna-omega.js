// OMEGA DNA helix: a slow background helix behind Mission and Platform.
// Mouse turns it, scroll winds it, hovering lights up base pairs.
// Double-click (or double-tap, or the "See the plan" button) opens Dissect Mode:
// the helix splits into five segments, one per step of the plan, with a panel for each.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const zone = document.getElementById("dna-zone");
const stage = zone?.querySelector(".dna-stage");
const canvas = document.getElementById("dna-canvas");
const hud = document.getElementById("dna-hud");

const STEPS = 5;
const INK = new THREE.Color("#F3F2EE");
const INK2 = new THREE.Color("#A3A6B0");
const RUNG = new THREE.Color("#5C5F69");
const SIG = new THREE.Color("#D93B2B");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch {
    return false;
  }
}

function createHelix() {
  const mobile = window.innerWidth < 768;
  const N = mobile ? 45 : 95; // base pairs, a multiple of STEPS
  const PER = N / STEPS;
  const RISE = 0.42;
  const RADIUS = 2.0;
  const TWIST = (Math.PI * 2) / 10.5;
  const GROOVE = Math.PI * 0.78; // offset between the two strands (minor/major groove)

  // phones: no antialiasing and a lower pixel-ratio cap, to keep scrolling smooth
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  const BG_CAM = new THREE.Vector3(0, 0, 30);
  camera.position.copy(BG_CAM);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.25);
  key.position.set(6, 9, 12);
  scene.add(key);
  const rim = new THREE.PointLight(0xd93b2b, 18, 60);
  rim.position.set(-8, -6, 6);
  scene.add(rim);

  const helix = new THREE.Group();
  scene.add(helix);

  const ballGeo = mobile ? new THREE.SphereGeometry(0.24, 10, 8) : new THREE.SphereGeometry(0.24, 14, 10);
  const ballMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.15 });
  const balls = new THREE.InstancedMesh(ballGeo, ballMat, N * 2);
  const rodGeo = new THREE.CylinderGeometry(0.075, 0.075, 1, mobile ? 6 : 8);
  const rodMat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.05 });
  const rods = new THREE.InstancedMesh(rodGeo, rodMat, N * 2);
  balls.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rods.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < N * 2; i++) {
    balls.setColorAt(i, INK);
    rods.setColorAt(i, RUNG);
  }
  helix.add(balls, rods);

  const strandMat = new THREE.LineBasicMaterial({ color: 0xa3a6b0, transparent: true, opacity: 0.55 });
  const strandGeoA = new THREE.BufferGeometry();
  const strandGeoB = new THREE.BufferGeometry();
  strandGeoA.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  strandGeoB.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  helix.add(new THREE.Line(strandGeoA, strandMat), new THREE.Line(strandGeoB, strandMat));

  // dust around the helix for depth
  const dustCount = mobile ? 180 : 520;
  const dust = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const r = 4 + Math.random() * 14;
    const a = Math.random() * Math.PI * 2;
    dust[i * 3] = Math.cos(a) * r;
    dust[i * 3 + 1] = (Math.random() - 0.5) * N * RISE * 1.3;
    dust[i * 3 + 2] = Math.sin(a) * r - 4;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dust, 3));
  const dustPts = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xa3a6b0, size: 0.06, transparent: true, opacity: 0.5 }));
  helix.add(dustPts);

  const controls = new OrbitControls(camera, canvas);
  controls.enabled = false;
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.7;

  // animated state
  const open = new Float32Array(N); // 0 closed .. 1 unzipped
  const glow = new Float32Array(N); // 0 normal .. 1 highlighted
  const s = {
    dissect: false,
    step: 0,
    gap: 0, gapGoal: 0,
    tilt: 1.12, tiltGoal: 1.12,
    phase: 0,
    scroll: 0,
    pointerX: 0, pointerY: 0,
    rotX: 0, rotY: 0,
    hover: -1,
    running: false,
    frames: 0,
    loopPulse: 0,
  };
  const target = new THREE.Vector3();
  const targetGoal = new THREE.Vector3();

  const tmp = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const col = new THREE.Color();
  const endA = new THREE.Vector3();
  const endB = new THREE.Vector3();

  function segmentOf(i) { return Math.min(STEPS - 1, Math.floor(i / PER)); }
  function segmentCenterY(k) {
    const i = k * PER + (PER - 1) / 2;
    return (i - (N - 1) / 2) * RISE + (k - (STEPS - 1) / 2) * s.gapGoal;
  }

  function layout() {
    const w = stage.clientWidth || window.innerWidth;
    const h = stage.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // in Dissect Mode on wide screens, centre the helix in the space left of the panel
    const panel = s.dissect && w > 720 ? Math.min(440, w * 0.4) : 0;
    const sheet = s.dissect && w <= 720 ? (hud?.offsetHeight || h * 0.55) : 0;
    if (panel) camera.setViewOffset(w + panel, h, panel, 0, w, h);
    else if (sheet) camera.setViewOffset(w, h + sheet, 0, sheet, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  function setRod(idx, from, to) {
    dir.subVectors(to, from);
    const len = Math.max(0.0001, dir.length());
    tmp.position.copy(from).addScaledVector(dir, 0.5);
    tmp.quaternion.setFromUnitVectors(up, dir.normalize());
    tmp.scale.set(1, len, 1);
    tmp.updateMatrix();
    rods.setMatrixAt(idx, tmp.matrix);
  }

  function build(dt) {
    const posA = strandGeoA.attributes.position.array;
    const posB = strandGeoB.attributes.position.array;
    const pulseIdx = s.dissect && s.step === STEPS - 1 ? (s.loopPulse % 1) * N : -99;
    for (let i = 0; i < N; i++) {
      const seg = segmentOf(i);
      const inStep = s.dissect && (s.step === STEPS - 1 || seg === s.step);
      const openGoal = s.dissect && s.step < STEPS - 1 && seg === s.step ? 1 : 0;
      const hoverNear = s.hover >= 0 ? Math.max(0, 1 - Math.abs(i - s.hover) / 3) : 0;
      const pulseNear = Math.max(0, 1 - Math.abs(i - pulseIdx) / 6);
      const glowGoal = Math.max(inStep && s.step < STEPS - 1 ? 1 : 0, hoverNear, pulseNear, s.dissect && s.step === STEPS - 1 ? 0.25 : 0);
      open[i] += (openGoal - open[i]) * Math.min(1, dt * 4);
      glow[i] += (glowGoal - glow[i]) * Math.min(1, dt * 6);

      const y = (i - (N - 1) / 2) * RISE + (seg - (STEPS - 1) / 2) * s.gap;
      const ang = i * TWIST + s.phase;
      const r = RADIUS * (1 + 0.6 * open[i]);
      pA.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      pB.set(Math.cos(ang + GROOVE) * r, y, Math.sin(ang + GROOVE) * r);
      mid.addVectors(pA, pB).multiplyScalar(0.5);

      tmp.quaternion.identity();
      const ballScale = 1 + glow[i] * 0.35;
      tmp.scale.setScalar(ballScale);
      tmp.position.copy(pA); tmp.updateMatrix(); balls.setMatrixAt(i * 2, tmp.matrix);
      tmp.position.copy(pB); tmp.updateMatrix(); balls.setMatrixAt(i * 2 + 1, tmp.matrix);

      const reach = 1 - 0.7 * open[i];
      endA.lerpVectors(pA, mid, reach * 0.98);
      endB.lerpVectors(pB, mid, reach * 0.98);
      setRod(i * 2, pA, endA);
      setRod(i * 2 + 1, pB, endB);

      col.copy(INK).lerp(SIG, glow[i] * 0.85);
      balls.setColorAt(i * 2, col);
      col.copy(INK2).lerp(SIG, glow[i] * 0.85);
      balls.setColorAt(i * 2 + 1, col);
      col.copy(RUNG).lerp(SIG, glow[i]);
      rods.setColorAt(i * 2, col);
      rods.setColorAt(i * 2 + 1, col);

      posA[i * 3] = pA.x; posA[i * 3 + 1] = pA.y; posA[i * 3 + 2] = pA.z;
      posB[i * 3] = pB.x; posB[i * 3 + 1] = pB.y; posB[i * 3 + 2] = pB.z;
    }
    balls.instanceMatrix.needsUpdate = true;
    rods.instanceMatrix.needsUpdate = true;
    balls.instanceColor.needsUpdate = true;
    rods.instanceColor.needsUpdate = true;
    strandGeoA.attributes.position.needsUpdate = true;
    strandGeoB.attributes.position.needsUpdate = true;
  }

  const clock = new THREE.Clock();
  let raf = 0;
  let acc = 0;
  function frame() {
    raf = 0;
    if (!s.running) return;
    // phones draw the background helix at about 30 fps; Dissect Mode runs at full rate
    const raw = clock.getDelta();
    const capped = mobile && !s.dissect;
    acc += raw;
    if (capped && acc < 1 / 31) {
      raf = requestAnimationFrame(frame);
      return;
    }
    const dt = Math.min(0.05, capped ? acc : raw);
    acc = 0;
    s.frames++;
    const spin = reduceMotion ? 0.04 : 0.22;
    s.phase += dt * (s.dissect ? spin * 0.5 : spin);
    s.loopPulse += dt * 0.18;
    s.gap += (s.gapGoal - s.gap) * Math.min(1, dt * 3);
    s.tilt += (s.tiltGoal - s.tilt) * Math.min(1, dt * 3);

    if (s.dissect) {
      helix.rotation.set(0, 0, 0);
      helix.position.set(0, 0, 0);
      targetGoal.set(0, s.step === STEPS - 1 ? 0 : segmentCenterY(s.step), 0);
      const before = target.clone();
      target.lerp(targetGoal, Math.min(1, dt * 3.2));
      camera.position.add(target.clone().sub(before));
      // pull back to show the whole loop on the last step
      const near = window.innerWidth < 768 ? 46 : 19;
      const distGoal = s.step === STEPS - 1 ? near * 3.4 : near;
      const off = camera.position.clone().sub(target);
      const dist = off.length();
      off.setLength(dist + (distGoal - dist) * Math.min(1, dt * 2.5));
      camera.position.copy(target).add(off);
      controls.target.copy(target);
      controls.update();
    } else {
      s.rotY += (s.pointerX * 0.35 - s.rotY) * Math.min(1, dt * 2.5);
      s.rotX += (s.pointerY * 0.18 - s.rotX) * Math.min(1, dt * 2.5);
      helix.rotation.set(s.rotX, s.rotY + s.scroll * 1.6, s.tilt);
      const mobile = window.innerWidth < 768;
      helix.position.set(mobile ? 1.5 : 4.5, (s.scroll - 0.5) * -3, -2);
      camera.position.lerp(BG_CAM, Math.min(1, dt * 3));
      camera.lookAt(0, 0, 0);
    }
    build(dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (s.running) return;
    s.running = true;
    clock.getDelta();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    s.running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return -1;
    balls.computeBoundingSphere();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObject(balls, false)[0];
    return hit && hit.instanceId != null ? Math.floor(hit.instanceId / 2) : -1;
  }

  window.addEventListener("resize", layout);
  if ("ResizeObserver" in window) new ResizeObserver(layout).observe(stage);
  layout();
  build(0);

  return {
    state: s,
    start,
    stop,
    pick,
    setPointer(x, y) { s.pointerX = x; s.pointerY = y; },
    setScroll(p) { s.scroll = p; },
    setHover(i) { s.hover = i; },
    setDissect(on) {
      s.dissect = on;
      s.gapGoal = on ? 2.4 : 0;
      s.tiltGoal = on ? 0 : 1.12;
      controls.enabled = on;
      if (on) {
        target.set(0, segmentCenterY(s.step), 0);
        controls.target.copy(target);
        camera.position.set(0, target.y + 1.5, window.innerWidth < 768 ? 46 : 19);
        camera.lookAt(target);
        controls.update();
      }
      layout();
    },
    setStep(k) { s.step = k; layout(); },
  };
}

function initDNA() {
  if (!zone || !stage || !canvas) return;
  const steps = [...document.querySelectorAll("[data-dna-step]")];
  const panels = [...document.querySelectorAll("[data-dna-panel]")];
  const countEl = document.getElementById("dna-count");
  const exitBtn = document.getElementById("dna-exit-btn");
  const prevBtn = document.getElementById("dna-prev");
  const nextBtn = document.getElementById("dna-next");
  const openBtn = document.getElementById("dna-open");

  // The 3D scene is only built once the visitor scrolls near it (or opens Dissect Mode),
  // so it never slows down the first load or the black hole above it.
  let helix = null;
  let tried = false;
  const canGL = webglAvailable();
  function ensureHelix() {
    if (tried) return helix;
    tried = true;
    if (canGL) {
      try {
        helix = createHelix();
      } catch (err) {
        console.warn("DNA helix disabled:", err);
        helix = null;
      }
    }
    zone.classList.toggle("dna-fallback", !helix);
    zone.classList.toggle("dna-on", !!helix);
    if (helix) {
      helix.setStep(step);
      onScroll();
      if (visible || active) helix.start();
    }
    return helix;
  }

  let active = false;
  let step = 0;
  let savedScrollY = 0;
  let wheelAcc = 0;
  let wheelLock = 0;
  let visible = false;

  function showStep(k) {
    step = Math.max(0, Math.min(STEPS - 1, k));
    steps.forEach((b, i) => b.setAttribute("aria-pressed", i === step ? "true" : "false"));
    panels.forEach((p, i) => { p.hidden = i !== step; });
    if (countEl) countEl.textContent = `${step + 1} / ${STEPS}`;
    if (prevBtn) prevBtn.disabled = step === 0;
    if (nextBtn) nextBtn.disabled = step === STEPS - 1;
    helix?.setStep(step);
  }

  function enter() {
    if (active) return;
    active = true;
    savedScrollY = window.scrollY;
    document.documentElement.classList.add("is-dna-dissect");
    if (hud) hud.hidden = false;
    ensureHelix();
    showStep(0);
    helix?.setDissect(true);
    helix?.start();
    exitBtn?.focus({ preventScroll: true });
  }
  function exit() {
    if (!active) return;
    active = false;
    document.documentElement.classList.remove("is-dna-dissect");
    if (hud) hud.hidden = true;
    helix?.setDissect(false);
    helix?.setHover(-1);
    window.scrollTo(0, savedScrollY);
    if (!visible) helix?.stop();
    openBtn?.focus({ preventScroll: true });
  }

  const ignore = (t) => t.closest("a, button, input, textarea, dialog, label, select, .lab, .stack, p, h1, h2, h3, li, .dna-hud");
  zone.addEventListener("dblclick", (e) => {
    if (active || ignore(e.target)) return;
    window.getSelection()?.removeAllRanges();
    enter();
  });
  let lastTap = 0, lastX = 0, lastY = 0;
  zone.addEventListener("touchend", (e) => {
    if (active || e.changedTouches.length !== 1 || ignore(e.target)) return;
    const t = e.changedTouches[0];
    const now = performance.now();
    if (now - lastTap < 320 && Math.hypot(t.clientX - lastX, t.clientY - lastY) < 32) {
      e.preventDefault();
      lastTap = 0;
      enter();
    } else {
      lastTap = now; lastX = t.clientX; lastY = t.clientY;
    }
  }, { passive: false });
  openBtn?.addEventListener("click", enter);
  exitBtn?.addEventListener("click", exit);
  prevBtn?.addEventListener("click", () => showStep(step - 1));
  nextBtn?.addEventListener("click", () => showStep(step + 1));
  steps.forEach((b, i) => b.addEventListener("click", () => showStep(i)));

  window.addEventListener("keydown", (e) => {
    if (!active) return;
    if (e.key === "Escape") { exit(); return; }
    if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "PageDown") { e.preventDefault(); showStep(step + 1); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); showStep(step - 1); }
    else if (e.key === "Home") { e.preventDefault(); showStep(0); }
    else if (e.key === "End") { e.preventDefault(); showStep(STEPS - 1); }
  });
  // hold the page still underneath Dissect Mode
  window.addEventListener("scroll", () => {
    if (active && Math.abs(window.scrollY - savedScrollY) > 1) window.scrollTo(0, savedScrollY);
  }, { passive: true });

  window.addEventListener("wheel", (e) => {
    if (!active) return;
    if (e.target.closest && e.target.closest(".dna-panels")) return;
    e.preventDefault();
    const now = performance.now();
    if (now < wheelLock) return;
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) > 60) {
      showStep(step + (wheelAcc > 0 ? 1 : -1));
      wheelAcc = 0;
      wheelLock = now + 450;
    }
  }, { passive: false });

  zone.addEventListener("pointermove", (e) => {
    if (active || !helix) return;
    helix.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    helix.setHover(e.pointerType === "mouse" ? helix.pick(e.clientX, e.clientY) : -1);
  });
  zone.addEventListener("pointerleave", () => { if (!active && helix) helix.setHover(-1); });
  canvas.addEventListener("pointermove", (e) => {
    if (!active || !helix || e.buttons) return;
    helix.setHover(helix.pick(e.clientX, e.clientY));
  });

  function onScroll() {
    if (active || !helix) return;
    const r = zone.getBoundingClientRect();
    const vh = window.innerHeight;
    helix.setScroll(Math.max(0, Math.min(1, (vh - r.top) / (r.height + vh))));
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // build the scene when it first scrolls into view
  // -1px at the bottom: a zone that only touches the viewport edge (hero exactly
  // one screen tall) must not count as visible
  const EDGE = { rootMargin: "0px 0px -1px 0px" };
  new IntersectionObserver((entries) => {
    if (entries.some((en) => en.isIntersecting)) ensureHelix();
  }, EDGE).observe(zone);
  // only draw while it is actually on screen
  new IntersectionObserver((entries) => {
    visible = entries.some((en) => en.isIntersecting);
    if (!helix) return;
    if (visible || active) helix.start();
    else helix.stop();
  }, EDGE).observe(zone);

  window.__omegaDNA = {
    get state() {
      if (!helix) return { fallback: tried || !canGL, created: false, running: false, frames: 0, dissect: active, step };
      const st = helix.state;
      return { fallback: false, created: true, running: st.running, frames: st.frames, dissect: st.dissect, step: st.step, hover: st.hover, phase: st.phase, rotY: st.rotY, gap: st.gap, scroll: st.scroll };
    },
    enter, exit, showStep,
  };
}

initDNA();
