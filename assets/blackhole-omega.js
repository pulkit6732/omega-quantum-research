/* Black hole hero background for OMEGA.
   Scene: assets/blackhole-scene.js (same file as the portfolio site).
   This file wires it to the OMEGA hero the way the portfolio's main.js does:
   mouse parallax, scroll progress, hero scroll, and the double-click 360 Explore Mode HUD. */
import { initBlackHoleScene } from "./blackhole-scene.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const hero = document.getElementById("hero");
const canvas = document.getElementById("blackhole-canvas");

function initScroll(blackHole) {
  const progressOf = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return Math.max(0, Math.min(1, window.scrollY / max));
  };
  const heroProgressOf = () => {
    const h = hero ? hero.offsetHeight : window.innerHeight;
    return Math.max(0, Math.min(1, window.scrollY / Math.max(1, h)));
  };

  let lastY = window.scrollY;
  const onScroll = () => {
    const y = window.scrollY;
    blackHole.addScrollVelocity((y - lastY) * 0.25);
    lastY = y;
    blackHole.setScrollProgress(progressOf());
    if (!reducedMotion) blackHole.setHeroScrollProgress(heroProgressOf());
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

function initExploreMode(blackHole) {
  const hud = document.getElementById("bh-explore-hud");
  const telemetryEl = document.getElementById("bh-telemetry-text");
  const zoomOutBtn = document.getElementById("bh-zoom-out");
  const zoomInBtn = document.getElementById("bh-zoom-in");
  const zoomReadout = document.getElementById("bh-zoom-readout");
  const exitBtn = document.getElementById("bh-exit-btn");
  const depthSlider = document.getElementById("bh-depth-slider");
  const stageBadge = document.getElementById("bh-stage-badge");
  const stageTesseract = document.getElementById("bh-stage-tesseract");
  const stagePlanck = document.getElementById("bh-stage-planck");
  const stageInternal = document.getElementById("bh-stage-internal");

  if (!hero || !hud) return () => {};

  let active = false;
  let lastTapTime = 0;
  let lastTapX = 0;
  let lastTapY = 0;
  let pinchDistance = 0;
  let savedScrollY = 0;

  function enterExplore() {
    if (active) return;
    active = true;
    savedScrollY = window.scrollY;
    document.documentElement.classList.add("is-bh-explore");
    hud.hidden = false;
    blackHole.setExploreMode(true);
    exitBtn?.focus({ preventScroll: true });
  }

  function exitExplore() {
    if (!active) return;
    active = false;
    document.documentElement.classList.remove("is-bh-explore");
    hud.hidden = true;
    stageTesseract?.classList.remove("is-visible");
    stagePlanck?.classList.remove("is-visible");
    stageInternal?.classList.remove("is-visible");
    if (depthSlider) depthSlider.value = "0";
    if (stageBadge) stageBadge.textContent = "HORIZON";
    blackHole.setExploreMode(false);
    window.scrollTo(0, savedScrollY);
  }

  function updateTelemetry({ exploreMode, plunge, zoom }) {
    if (!exploreMode) return;
    const rRatio = Math.max(0.05, 6.0 - plunge * 9.8);
    const dilation = rRatio > 1.0 ? Math.sqrt(1 - 1 / rRatio).toFixed(3) : "0.000";

    const inTesseract = plunge >= 0.58 && plunge < 0.75;
    const inPlanck = plunge >= 0.75 && plunge < 0.85;
    const inGlimpse = plunge >= 0.85 && plunge < 0.93;
    const inInternal = plunge >= 0.93;

    let stage = `SCHWARZSCHILD DIVE · R = ${rRatio.toFixed(2)} R_S · DTAU/DT = ${dilation}`;
    let badge = "HORIZON";

    if (plunge >= 0.34 && plunge < 0.58) {
      stage = `PHOTON SPHERE · ABERRATION SURGE · R = ${Math.max(1.01, rRatio).toFixed(2)} R_S · DTAU/DT = ${dilation}`;
      badge = "PHOTON";
    } else if (inTesseract) {
      stage = "EVENT HORIZON CROSSED · W-SLICE CROSS-SECTION · 4D TOPOLOGY ACTIVE";
      badge = "4D WALL";
    } else if (inPlanck) {
      stage = "PLANCK SCALE FLOOR · H = 6.626E-34 J·S · L_P = 1.616E-35 M";
      badge = "PLANCK";
    } else if (inGlimpse) {
      stage = "· · ·";
      badge = "· · ·";
    } else if (inInternal) {
      stage = "DEEP ARCHIVE LAYER · INTERNAL WORKSPACE RESERVED";
      badge = "INTERNAL";
    }

    if (telemetryEl) telemetryEl.textContent = stage;
    if (stageBadge) stageBadge.textContent = badge;
    if (zoomReadout) zoomReadout.textContent = `${zoom.toFixed(1)}x`;
    if (depthSlider && document.activeElement !== depthSlider) {
      depthSlider.value = String(Math.round(plunge * 100));
    }

    stageTesseract?.classList.toggle("is-visible", inTesseract);
    stagePlanck?.classList.toggle("is-visible", inPlanck);
    stageInternal?.classList.toggle("is-visible", inInternal);
  }

  const isControl = (target) => target.closest("a, button, input, textarea, dialog, label");

  hero.addEventListener("dblclick", (event) => {
    if (isControl(event.target)) return;
    if (!active) enterExplore();
  });

  // Double-tap for touch devices
  hero.addEventListener(
    "touchend",
    (event) => {
      if (active || event.changedTouches.length !== 1) return;
      if (isControl(event.target)) return;
      const touch = event.changedTouches[0];
      const now = performance.now();
      const dt = now - lastTapTime;
      const dist = Math.hypot(touch.clientX - lastTapX, touch.clientY - lastTapY);
      if (dt > 0 && dt < 320 && dist < 32) {
        event.preventDefault();
        lastTapTime = 0;
        enterExplore();
      } else {
        lastTapTime = now;
        lastTapX = touch.clientX;
        lastTapY = touch.clientY;
      }
    },
    { passive: false }
  );

  // Wheel dives into the black hole only inside Explore Mode (Ctrl + wheel zooms)
  window.addEventListener(
    "wheel",
    (event) => {
      if (!active) return;
      event.preventDefault();
      if (event.ctrlKey) {
        blackHole.nudgeZoom(-event.deltaY * 0.004);
      } else {
        blackHole.nudgePlunge(event.deltaY * 0.00042);
      }
    },
    { passive: false }
  );

  // Two-finger pinch zoom inside Explore Mode
  hero.addEventListener(
    "touchstart",
    (event) => {
      if (!active || event.touches.length !== 2) return;
      const [a, b] = event.touches;
      pinchDistance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    },
    { passive: true }
  );
  hero.addEventListener(
    "touchmove",
    (event) => {
      if (!active || event.touches.length !== 2) return;
      const [a, b] = event.touches;
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinchDistance > 0) blackHole.nudgeZoom((dist - pinchDistance) * 0.0055);
      pinchDistance = dist;
    },
    { passive: true }
  );

  zoomInBtn?.addEventListener("click", () => blackHole.nudgeZoom(0.25));
  zoomOutBtn?.addEventListener("click", () => blackHole.nudgeZoom(-0.25));
  depthSlider?.addEventListener("input", () => blackHole.setPlunge(Number(depthSlider.value) / 100));
  exitBtn?.addEventListener("click", exitExplore);
  // touch screens get a plain button instead of relying on double-tap
  document.getElementById("bh-explore-btn")?.addEventListener("click", enterExplore);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && active) exitExplore();
  });

  return updateTelemetry;
}

// Where the black hole sits on the OMEGA hero (screen coords, -1..1).
// Desktop: further right than on the portfolio, because OMEGA's text is centred.
// Phone/tablet: exactly where the Omega emblem is, so the black hole takes its place.
const DESKTOP_ANCHOR = { x: 0.62, y: 0.14 };
function heroAnchor({ mobile }) {
  if (!mobile) return window.innerWidth < 1260 ? { x: 0.72, y: 0.14 } : DESKTOP_ANCHOR;
  const emblem = document.querySelector("[data-emblem-parallax]");
  if (!emblem || !hero) return null;
  const h = hero.getBoundingClientRect();
  const e = emblem.getBoundingClientRect();
  if (h.width <= 0 || h.height <= 0) return null;
  const cx = e.left + e.width / 2 - h.left;
  const cy = e.top + e.height / 2 - h.top;
  return { x: (cx / h.width) * 2 - 1, y: -((cy / h.height) * 2 - 1) };
}

if (canvas && hero) {
  let telemetryHandler = () => {};
  const blackHole = initBlackHoleScene(canvas, {
    onTelemetry: (data) => telemetryHandler(data),
    heroAnchor
  });
  hero.classList.toggle("bh-fallback", Boolean(blackHole.status.fallback));
  hero.classList.toggle("bh-on", !blackHole.status.fallback);
  initScroll(blackHole);
  telemetryHandler = initExploreMode(blackHole);
  window.__omegaBlackHole = blackHole; // for automated checks
}
