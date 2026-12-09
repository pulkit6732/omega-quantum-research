import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const HORIZON_RADIUS = 1.48;
const DISK_INNER_RADIUS = 1.62;
const DISK_OUTER_RADIUS = 5.45;
const DESKTOP_BREAKPOINT = 1024;

const HALO_VERTEX_SHADER = /* glsl */ `
  varying vec2 vLocalPos;

  void main() {
    vLocalPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HALO_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vLocalPos;

  uniform float uTime;
  uniform float uHorizonRadius;
  uniform float uReducedMotion;
  uniform float uPlunge;
  uniform float uDopplerStrength;

  void main() {
    float r = length(vLocalPos);
    float normR = r / uHorizonRadius;

    // Anti-aliased inner cutout matching horizon edge
    float outsideCore = smoothstep(0.97, 1.015, normR);

    float angle = atan(vLocalPos.y, vLocalPos.x);
    float rot = uTime * 0.22 * (1.0 - uReducedMotion * 0.85);

    // Multi-layered relativistic Einstein ring & concentric photon bands (SLX style)
    float ring1 = exp(-abs(normR - 1.045) * 34.0) * 1.15;
    float ring2 = exp(-abs(normR - 1.135) * 18.0) * 0.72;
    float ring3 = exp(-abs(normR - 1.245) * 11.5) * 0.36;

    // High-precision concentric striations along photon sphere
    float striation = 0.78 + 0.22 * sin(normR * 110.0 - uTime * 0.65);
    float arcMod = 0.90 + 0.10 * sin(angle * 4.0 - rot) * cos(angle * 7.0 + rot * 0.55);

    // Monochrome relativistic Doppler beaming
    float doppler = mix(1.0, 0.72 + 0.38 * clamp(-vLocalPos.x / max(r, 0.001), -1.0, 1.0), uDopplerStrength);

    // Tilted polar lensing envelope (~15 deg): curved bell sheet bending around poles
    float tiltCos = 0.9659;
    float tiltSin = 0.2588;
    vec2 tilted = vec2(
      vLocalPos.x * tiltCos - vLocalPos.y * tiltSin,
      vLocalPos.x * tiltSin + vLocalPos.y * tiltCos
    );
    float sinPolar = tilted.y / max(r, 0.001);

    float topMask = smoothstep(0.06, 0.95, sinPolar);
    float topArch = exp(-abs(normR - 1.22) * 7.2) * topMask * 0.58;
    float topOuterSheet = exp(-max(0.0, normR - 1.05) * 3.1) * pow(topMask, 1.4) * 0.28;

    float botMask = smoothstep(0.08, 0.95, -sinPolar);
    float botArch = exp(-abs(normR - 1.14) * 9.5) * botMask * 0.42;
    float botOuterSheet = exp(-max(0.0, normR - 1.04) * 3.6) * pow(botMask, 1.5) * 0.18;

    float corona = exp(-max(0.0, normR - 1.02) * 2.15) * 0.16;
    float outerFade = smoothstep(3.55, 1.95, normR);

    // Exterior halo dims smoothly once camera crosses the event horizon into 4D Tesseract (uPlunge > 0.50)
    float exteriorVisibility = 1.0 - smoothstep(0.48, 0.66, uPlunge);

    float intensity =
      outsideCore *
      outerFade *
      arcMod *
      doppler *
      exteriorVisibility *
      ((ring1 + ring2 + ring3) * striation + topArch + topOuterSheet + botArch + botOuterSheet + corona);

    vec3 coolSilver = vec3(0.549, 0.573, 0.643);
    vec3 crispWhite = vec3(0.969, 0.973, 0.980);
    float coreMix = clamp(ring1 * 0.88 + ring2 * 0.55 + topArch * 0.4, 0.0, 1.0);
    vec3 color = mix(coolSilver, crispWhite, coreMix);

    float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * (1.2 / 255.0);
    float alpha = clamp(intensity + dither, 0.0, 1.0);
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(color * alpha, alpha);
  }
`;

const DISK_VERTEX_SHADER = /* glsl */ `
  attribute float aRadius;
  attribute float aAngle;
  attribute float aSpeed;
  attribute float aHeight;
  attribute float aSize;
  attribute float aSeed;

  varying float vRadialNorm;
  varying float vAlpha;
  varying float vDoppler;

  uniform float uTime;
  uniform float uInnerRadius;
  uniform float uOuterRadius;
  uniform float uHorizonRadius;
  uniform float uPixelRatio;
  uniform float uSceneScale;
  uniform float uReducedMotion;
  uniform float uPlunge;
  uniform float uDopplerStrength;
  uniform float uSpeedBoost;
  uniform vec3 uBhViewCenter;

  void main() {
    float motion = 1.0 - uReducedMotion * 0.85;
    float theta = aAngle + uTime * aSpeed * (0.58 + uSpeedBoost) * motion;

    float radialNorm = clamp(
      (aRadius - uInnerRadius) / max(0.001, uOuterRadius - uInnerRadius),
      0.0,
      1.0
    );

    float x = cos(theta) * aRadius;
    float z = sin(theta) * aRadius;
    float y = aHeight;

    // Tight spiral density filaments like rotating plasma bands
    float filament = 0.55 + 0.45 * sin(theta * 3.0 + aRadius * 2.8 + aSeed * 6.2831);

    // Transform into view space FIRST so 360-degree OrbitControls lensing stays camera-accurate
    vec4 mvPosition = modelViewMatrix * vec4(x, y, z, 1.0);
    vec3 relView = mvPosition.xyz - uBhViewCenter;
    float perpDist = length(relView.xy);

    // Any particle on the far side of the black hole in view space bends around the Einstein ring
    float behind = smoothstep(0.2, -uHorizonRadius * 1.15, relView.z);
    float axisFocus = smoothstep(uHorizonRadius * 2.85, 0.0, perpDist);
    float innerFocus = exp(-radialNorm * 1.75);

    // Bifurcate upper primary lensed arch & lower secondary lensed arch cleanly
    vec2 radialDir = normalize(relView.xy + vec2(0.0001, 0.001));
    float sidePolar = relView.y >= -0.08 ? 1.0 : -1.0;
    float archHeight = (0.58 + innerFocus * 0.72) * uHorizonRadius * (sidePolar > 0.0 ? 0.96 : 0.72);
    float bendMag = behind * axisFocus * archHeight * (1.0 - smoothstep(0.65, 0.90, uPlunge));

    mvPosition.xy += vec2(radialDir.x * 0.34, sidePolar) * bendMag;

    gl_Position = projectionMatrix * mvPosition;

    float radialFalloff = pow(1.0 - radialNorm, 1.25);
    float innerCrisp = smoothstep(0.0, 0.055, radialNorm);
    float plungeFade = 1.0 - smoothstep(0.50, 0.68, uPlunge);

    vRadialNorm = radialNorm;
    vDoppler = mix(1.0, 0.68 + 0.48 * clamp(-relView.x / max(perpDist, 0.001), -1.0, 1.0), uDopplerStrength);
    vAlpha = (0.16 + 0.84 * radialFalloff) * innerCrisp * filament * plungeFade;

    float perspectiveSize = aSize * uSceneScale * uPixelRatio * (10.5 / max(1.0, -mvPosition.z));
    gl_PointSize = clamp(perspectiveSize, 1.0, 12.0);
  }
`;

const DISK_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying float vRadialNorm;
  varying float vAlpha;
  varying float vDoppler;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;

    float sprite = exp(-dist * dist * 14.5);
    vec3 pureWhite = vec3(0.985, 0.988, 0.992);
    vec3 coolSilver = vec3(0.549, 0.573, 0.643);
    vec3 color = mix(pureWhite, coolSilver, smoothstep(0.03, 0.74, vRadialNorm));

    float alpha = clamp(sprite * vAlpha * vDoppler * 1.28, 0.0, 1.0);
    if (alpha < 0.003) discard;

    gl_FragColor = vec4(color * alpha, alpha);
  }
`;

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aTone;

  varying float vTone;

  uniform float uPixelRatio;
  uniform float uPlunge;

  void main() {
    vTone = aTone;
    vec3 pos = position;

    // Relativistic aberration during high-speed plunge: stars tunnel inward toward view axis
    float aberration = smoothstep(0.28, 0.88, uPlunge);
    pos.xy = mix(pos.xy, pos.xy * 0.42, aberration * 0.65);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float fadeInside = 1.0 - smoothstep(0.72, 0.92, uPlunge) * 0.65;
    vTone *= fadeInside;
    gl_PointSize = clamp((aSize + aberration * 0.9) * uPixelRatio * (20.0 / max(2.0, -mvPosition.z)), 1.0, 4.8);
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  varying float vTone;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float crisp = smoothstep(0.5, 0.08, dist);
    vec3 silver = vec3(0.549, 0.573, 0.643);
    vec3 white = vec3(0.957, 0.961, 0.969);
    vec3 col = mix(silver, white, vTone);
    float alpha = crisp * (0.28 + 0.56 * vTone);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

function buildAccretionDiskGeometry(particleCount) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);
  const radii = new Float32Array(particleCount);
  const angles = new Float32Array(particleCount);
  const speeds = new Float32Array(particleCount);
  const heights = new Float32Array(particleCount);
  const sizes = new Float32Array(particleCount);
  const seeds = new Float32Array(particleCount);

  for (let i = 0; i < particleCount; i++) {
    const u = Math.random();
    const r = DISK_INNER_RADIUS + Math.pow(u, 2.05) * (DISK_OUTER_RADIUS - DISK_INNER_RADIUS);
    const angle = Math.random() * Math.PI * 2;
    const keplerSpeed = Math.pow(DISK_INNER_RADIUS / r, 1.38) * (0.85 + Math.random() * 0.3);
    const thickness = 0.025 + ((r - DISK_INNER_RADIUS) / (DISK_OUTER_RADIUS - DISK_INNER_RADIUS)) * 0.11;
    const height = (Math.random() - 0.5) * 2 * thickness;

    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = height;
    positions[i * 3 + 2] = Math.sin(angle) * r;

    radii[i] = r;
    angles[i] = angle;
    speeds[i] = keplerSpeed;
    heights[i] = height;
    sizes[i] = 1.9 + Math.random() * 2.8;
    seeds[i] = Math.random();
  }

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aRadius", new THREE.BufferAttribute(radii, 1));
  geometry.setAttribute("aAngle", new THREE.BufferAttribute(angles, 1));
  geometry.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute("aHeight", new THREE.BufferAttribute(heights, 1));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  geometry.computeBoundingSphere();

  return geometry;
}

function buildOrbitalRingGroup() {
  const group = new THREE.Group();
  const ringCount = 20;
  const segments = 96;

  for (let i = 0; i < ringCount; i++) {
    const t = i / (ringCount - 1);
    const radius = DISK_INNER_RADIUS + Math.pow(t, 1.5) * (DISK_OUTER_RADIUS * 0.88 - DISK_INNER_RADIUS);
    const points = [];

    for (let s = 0; s <= segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
    }

    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const opacity = (1 - t) * 0.16 + 0.03;
    const material = new THREE.LineBasicMaterial({
      color: i < 6 ? 0xf4f5f7 : 0x8c92a4,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const line = new THREE.Line(geometry, material);
    line.userData.baseOpacity = opacity;
    line.rotation.x = (Math.random() - 0.5) * 0.025;
    group.add(line);
  }

  return group;
}

function buildStarfieldGeometry(starCount) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  const tones = new Float32Array(starCount);

  for (let i = 0; i < starCount; i++) {
    // Distribute across a full 360 spherical shell so OrbitControls sees stars everywhere
    const radius = 14 + Math.random() * 22;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = radius * Math.cos(phi);
    sizes[i] = 1.15 + Math.random() * 2.1;
    tones[i] = Math.random();
  }

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aTone", new THREE.BufferAttribute(tones, 1));
  geometry.computeBoundingSphere();

  return geometry;
}

function buildInteriorConstellation() {
  const group = new THREE.Group();

  // Asymmetric 3D spatial lattice of connecting nodes inside the singularity vault
  const coords = [
    [-1.15, 0.72, -0.55],
    [-0.35, 1.05, 0.62],
    [0.68, 0.82, -0.35],
    [1.24, -0.18, 0.45],
    [0.32, -0.96, 0.72],
    [-0.78, -0.84, -0.22],
    [-0.08, 0.14, -1.05],
    [0.08, -0.12, 0.16],
    [0.86, 0.24, 0.88]
  ];

  const edges = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0],
    [0, 6], [2, 6], [5, 6],
    [1, 7], [3, 7], [4, 7], [6, 7],
    [1, 8], [2, 8], [3, 8], [7, 8]
  ];

  const nodeGeo = new THREE.SphereGeometry(0.026, 16, 16);
  const haloGeo = new THREE.RingGeometry(0.048, 0.064, 32);
  const nodeMat = new THREE.MeshBasicMaterial({
    color: 0xf4f5f7,
    transparent: true,
    opacity: 0,
    depthWrite: false
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0x8c92a4,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const nodes = [];
  const nodeRings = [];
  for (let i = 0; i < coords.length; i++) {
    const [x, y, z] = coords[i];
    const core = new THREE.Mesh(nodeGeo, nodeMat);
    core.position.set(x, y, z);
    const ring = new THREE.Mesh(haloGeo, haloMat);
    core.add(ring);
    group.add(core);
    nodes.push(core);
    nodeRings.push(ring);
  }

  const linePositions = [];
  for (const [a, b] of edges) {
    linePositions.push(...coords[a], ...coords[b]);
  }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePositions, 3));
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xf4f5f7,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  group.add(lines);

  return {
    group,
    nodes,
    nodeRings,
    nodeGeo,
    haloGeo,
    nodeMat,
    haloMat,
    lineGeo,
    lineMat
  };
}

function buildTesseractField() {
  const group = new THREE.Group();

  // Generate 16 vertices of a unit 4D hypercube { -1, +1 }^4
  const verts4D = [];
  for (let i = 0; i < 16; i++) {
    verts4D.push([
      i & 1 ? 1 : -1,
      i & 2 ? 1 : -1,
      i & 4 ? 1 : -1,
      i & 8 ? 1 : -1
    ]);
  }

  // Generate all 32 4D edges (vertex pairs differing by exactly 1 bit)
  const edges = [];
  for (let i = 0; i < 16; i++) {
    for (let bit = 0; bit < 4; bit++) {
      const j = i ^ (1 << bit);
      if (i < j) edges.push([i, j]);
    }
  }

  // Generate all 24 2D square faces (for exact live w = w_slice 3D cross-section polygons)
  const squares = [];
  for (let a1 = 0; a1 < 4; a1++) {
    for (let a2 = a1 + 1; a2 < 4; a2++) {
      const fixedAxes = [0, 1, 2, 3].filter((x) => x !== a1 && x !== a2);
      for (const s0 of [0, 1]) {
        for (const s1 of [0, 1]) {
          const corners = [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1]
          ].map(([u, v]) => {
            let idx = 0;
            if (s0) idx |= 1 << fixedAxes[0];
            if (s1) idx |= 1 << fixedAxes[1];
            if (u) idx |= 1 << a1;
            if (v) idx |= 1 << a2;
            return idx;
          });
          squares.push(corners);
        }
      }
    }
  }

  const edgePositions = new Float32Array(edges.length * 2 * 3);
  const rotated4D = Array.from({ length: 16 }, () => [0, 0, 0, 0]);
  const projected = Array.from({ length: 16 }, () => [0, 0, 0]);
  const hyperGeo = new THREE.BufferGeometry();
  hyperGeo.setAttribute("position", new THREE.BufferAttribute(edgePositions, 3));
  const hyperMat = new THREE.LineBasicMaterial({
    color: 0x8c92a4,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const hyperLines = new THREE.LineSegments(hyperGeo, hyperMat);
  group.add(hyperLines);

  // Exact live w = w_slice 3D cross-section polyhedron (up to 24 segments)
  const maxSliceVerts = squares.length * 2 * 3;
  const slicePositions = new Float32Array(maxSliceVerts);
  const sliceGeo = new THREE.BufferGeometry();
  sliceGeo.setAttribute("position", new THREE.BufferAttribute(slicePositions, 3));
  const sliceMat = new THREE.LineBasicMaterial({
    color: 0xf4f5f7,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const sliceLines = new THREE.LineSegments(sliceGeo, sliceMat);
  group.add(sliceLines);

  // 4D Hypersphere (S^3) cross-section in 3D hyperplane w = w_slice: r_3d = sqrt(R4^2 - w^2)
  const sphereSliceGeo = new THREE.SphereGeometry(1, 36, 24);
  const sphereSliceMat = new THREE.MeshBasicMaterial({
    color: 0xf4f5f7,
    transparent: true,
    opacity: 0,
    depthWrite: false
  });
  const sphereSliceMesh = new THREE.Mesh(sphereSliceGeo, sphereSliceMat);
  const sPts = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    sPts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
  }
  const ringGeo = new THREE.BufferGeometry().setFromPoints(sPts);
  const ringMat = new THREE.LineBasicMaterial({
    color: 0xf4f5f7,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  for (const rot of [[0, 0, 0], [Math.PI / 2, 0, 0], [0, 0, Math.PI / 2]]) {
    const equator = new THREE.Line(ringGeo, ringMat);
    equator.rotation.set(rot[0], rot[1], rot[2]);
    sphereSliceMesh.add(equator);
  }
  group.add(sphereSliceMesh);

  // Interstellar-style infinite 3D corridor lattice extending deep into X, Y, Z
  const corridorPts = [];
  const step = 1.65;
  const span = 6.6;
  const count = 4;
  for (let a = -count; a <= count; a++) {
    for (let b = -count; b <= count; b++) {
      if (Math.abs(a) <= 1 && Math.abs(b) <= 1) continue;
      const u = a * step;
      const v = b * step;
      corridorPts.push(u, v, -span, u, v, span);
      if ((Math.abs(a) + Math.abs(b)) % 2 === 0) {
        corridorPts.push(-span, u, v, span, u, v);
        corridorPts.push(u, -span, v, u, span, v);
      }
    }
  }

  const corridorGeo = new THREE.BufferGeometry();
  corridorGeo.setAttribute("position", new THREE.Float32BufferAttribute(corridorPts, 3));
  const corridorMat = new THREE.LineBasicMaterial({
    color: 0x8c92a4,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const corridorLines = new THREE.LineSegments(corridorGeo, corridorMat);
  group.add(corridorLines);

  function update(elapsed, opacity, plungeFrac, motionScale) {
    group.visible = opacity > 0.01;
    if (!group.visible) return;

    // 4D SO(4) rotations producing inside-out topological inversion in perspective projection
    const aXW = elapsed * 0.55 * motionScale + plungeFrac * 2.2;
    const aYW = elapsed * 0.34 * motionScale;
    const aZW = elapsed * 0.22 * motionScale;
    const cosXW = Math.cos(aXW), sinXW = Math.sin(aXW);
    const cosYW = Math.cos(aYW), sinYW = Math.sin(aYW);
    const cosZW = Math.cos(aZW), sinZW = Math.sin(aZW);

    // Stronger 4D perspective (d4 = 2.08) amplifies the inside-out swelling behavior
    const d4 = 2.08;
    const baseScale = 1.08;

    for (let i = 0; i < 16; i++) {
      let [x, y, z, w] = verts4D[i];

      const x1 = x * cosXW - w * sinXW;
      const w1 = x * sinXW + w * cosXW;
      x = x1;
      w = w1;

      const y1 = y * cosYW - w * sinYW;
      const w2 = y * sinYW + w * cosYW;
      y = y1;
      w = w2;

      const z1 = z * cosZW - w * sinZW;
      const w3 = z * sinZW + w * cosZW;
      z = z1;
      w = w3;

      rotated4D[i][0] = x;
      rotated4D[i][1] = y;
      rotated4D[i][2] = z;
      rotated4D[i][3] = w;

      const persp = (d4 / (d4 - w)) * baseScale;
      projected[i][0] = x * persp;
      projected[i][1] = y * persp;
      projected[i][2] = z * persp;
    }

    for (let e = 0; e < edges.length; e++) {
      const [a, b] = edges[e];
      const off = e * 6;
      edgePositions[off] = projected[a][0];
      edgePositions[off + 1] = projected[a][1];
      edgePositions[off + 2] = projected[a][2];
      edgePositions[off + 3] = projected[b][0];
      edgePositions[off + 4] = projected[b][1];
      edgePositions[off + 5] = projected[b][2];
    }
    hyperGeo.attributes.position.needsUpdate = true;

    // Live 3D hyperplane w = w_slice intersection through the rotating 4D object
    const wSlice = Math.sin(elapsed * 0.62 * motionScale + plungeFrac * Math.PI * 1.6) * 0.98;
    let sliceDrawVerts = 0;

    for (let f = 0; f < squares.length; f++) {
      const c = squares[f];
      const facePts = [];
      for (let k = 0; k < 4; k++) {
        const va = rotated4D[c[k]];
        const vb = rotated4D[c[(k + 1) % 4]];
        const da = va[3] - wSlice;
        const db = vb[3] - wSlice;
        if ((da <= 0 && db > 0) || (da > 0 && db <= 0)) {
          const t = (wSlice - va[3]) / (vb[3] - va[3]);
          facePts.push([
            (va[0] + (vb[0] - va[0]) * t) * 1.35,
            (va[1] + (vb[1] - va[1]) * t) * 1.35,
            (va[2] + (vb[2] - va[2]) * t) * 1.35
          ]);
        }
      }
      if (facePts.length === 2) {
        const off = sliceDrawVerts * 3;
        slicePositions[off] = facePts[0][0];
        slicePositions[off + 1] = facePts[0][1];
        slicePositions[off + 2] = facePts[0][2];
        slicePositions[off + 3] = facePts[1][0];
        slicePositions[off + 4] = facePts[1][1];
        slicePositions[off + 5] = facePts[1][2];
        sliceDrawVerts += 2;
      }
    }
    sliceGeo.setDrawRange(0, sliceDrawVerts);
    sliceGeo.attributes.position.needsUpdate = true;

    // 4D Hypersphere slice appearing from 0 volume, swelling cleanly, and vanishing across W
    const r4 = 1.05;
    const wSq = wSlice * wSlice;
    if (wSq < r4 * r4) {
      const r3 = Math.sqrt(r4 * r4 - wSq);
      sphereSliceMesh.visible = true;
      sphereSliceMesh.scale.setScalar(r3 * 0.72);
      sphereSliceMesh.rotation.y = elapsed * 0.25 * motionScale;
      sphereSliceMat.opacity = opacity * 0.06 * (r3 / r4);
      ringMat.opacity = opacity * 0.52 * (r3 / r4);
    } else {
      sphereSliceMesh.visible = false;
    }

    hyperMat.opacity = opacity * 0.52;
    sliceMat.opacity = opacity * 0.94;
    corridorMat.opacity = opacity * 0.14;
    corridorLines.rotation.y = elapsed * 0.035 * motionScale;
    corridorLines.rotation.x = Math.sin(elapsed * 0.12 * motionScale) * 0.08;
  }

  return {
    group,
    update,
    dispose() {
      hyperGeo.dispose();
      hyperMat.dispose();
      sliceGeo.dispose();
      sliceMat.dispose();
      sphereSliceGeo.dispose();
      sphereSliceMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      corridorGeo.dispose();
      corridorMat.dispose();
    }
  };
}

function buildHigherDimGlimpse() {
  const group = new THREE.Group();

  // 5-Cube (Penteract): 32 vertices in {-1, +1}^5 and 80 edges
  const verts5D = [];
  for (let i = 0; i < 32; i++) {
    verts5D.push([
      i & 1 ? 1 : -1,
      i & 2 ? 1 : -1,
      i & 4 ? 1 : -1,
      i & 8 ? 1 : -1,
      i & 16 ? 1 : -1
    ]);
  }

  const edges = [];
  for (let i = 0; i < 32; i++) {
    for (let bit = 0; bit < 5; bit++) {
      const j = i ^ (1 << bit);
      if (i < j) edges.push([i, j]);
    }
  }

  const edgePositions = new Float32Array(edges.length * 2 * 3);
  const projected = Array.from({ length: 32 }, () => [0, 0, 0]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(edgePositions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xf4f5f7,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const lines = new THREE.LineSegments(geo, mat);
  group.add(lines);

  function update(elapsed, opacity, motionScale) {
    group.visible = opacity > 0.01;
    if (!group.visible) return;

    const aXV = elapsed * 0.44 * motionScale;
    const aWV = elapsed * 0.36 * motionScale;
    const aYW = elapsed * 0.25 * motionScale;
    const cosXV = Math.cos(aXV), sinXV = Math.sin(aXV);
    const cosWV = Math.cos(aWV), sinWV = Math.sin(aWV);
    const cosYW = Math.cos(aYW), sinYW = Math.sin(aYW);

    const d5 = 2.45;
    const d4 = 2.65;

    for (let i = 0; i < 32; i++) {
      let [x, y, z, w, v] = verts5D[i];

      const x1 = x * cosXV - v * sinXV;
      const v1 = x * sinXV + v * cosXV;
      x = x1;
      v = v1;

      const w1 = w * cosWV - v * sinWV;
      const v2 = w * sinWV + v * cosWV;
      w = w1;
      v = v2;

      const y1 = y * cosYW - w * sinYW;
      const w2 = y * sinYW + w * cosYW;
      y = y1;
      w = w2;

      // Stereographic / central cascade 5D -> 4D -> 3D
      const p5 = d5 / (d5 - v);
      const p4 = d4 / (d4 - w * p5);
      const s = p5 * p4 * 0.78;
      projected[i][0] = x * s;
      projected[i][1] = y * s;
      projected[i][2] = z * s;
    }

    for (let e = 0; e < edges.length; e++) {
      const [a, b] = edges[e];
      const off = e * 6;
      edgePositions[off] = projected[a][0];
      edgePositions[off + 1] = projected[a][1];
      edgePositions[off + 2] = projected[a][2];
      edgePositions[off + 3] = projected[b][0];
      edgePositions[off + 4] = projected[b][1];
      edgePositions[off + 5] = projected[b][2];
    }

    geo.attributes.position.needsUpdate = true;
    mat.opacity = opacity * 0.48;
    group.rotation.y = elapsed * 0.08 * motionScale;
  }

  return {
    group,
    update,
    dispose() {
      geo.dispose();
      mat.dispose();
    }
  };
}

function buildPlanckField() {
  const group = new THREE.Group();

  // Discrete 7x7x7 Planck lattice (~343 quantized cells) + discrete spatial bond lines
  const n = 7;
  const total = n * n * n;
  const positions = new Float32Array(total * 3);
  const phases = new Float32Array(total);
  const spacing = 0.72;
  const half = ((n - 1) * spacing) * 0.5;

  let idx = 0;
  const gridPts = [];
  for (let ix = 0; ix < n; ix++) {
    for (let iy = 0; iy < n; iy++) {
      for (let iz = 0; iz < n; iz++) {
        const px = ix * spacing - half;
        const py = iy * spacing - half;
        const pz = iz * spacing - half;
        positions[idx * 3] = px;
        positions[idx * 3 + 1] = py;
        positions[idx * 3 + 2] = pz;
        phases[idx] = ix * 0.7 + iy * 1.1 + iz * 1.3;
        gridPts.push([px, py, pz]);
        idx++;
      }
    }
  }

  // Faint discrete Planck-length grid edges (l_P quantization cells)
  const gridEdges = [];
  const gIdx = (x, y, z) => (x * n * n) + (y * n) + z;
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) {
      for (let z = 0; z < n; z++) {
        const p = gridPts[gIdx(x, y, z)];
        if (x + 1 < n) gridEdges.push(...p, ...gridPts[gIdx(x + 1, y, z)]);
        if (y + 1 < n) gridEdges.push(...p, ...gridPts[gIdx(x, y + 1, z)]);
        if (z + 1 < n) gridEdges.push(...p, ...gridPts[gIdx(x, y, z + 1)]);
      }
    }
  }
  const gridEdgeGeo = new THREE.BufferGeometry();
  gridEdgeGeo.setAttribute("position", new THREE.Float32BufferAttribute(gridEdges, 3));
  const gridEdgeMat = new THREE.LineBasicMaterial({
    color: 0x8c92a4,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const gridLines = new THREE.LineSegments(gridEdgeGeo, gridEdgeMat);
  group.add(gridLines);

  const latticeGeo = new THREE.BufferGeometry();
  latticeGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  latticeGeo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

  const latticeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: 1 }
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      varying float vPulse;
      uniform float uTime;
      uniform float uPixelRatio;

      void main() {
        float osc = sin(uTime * 1.8 + aPhase);
        vPulse = 0.55 + 0.45 * (osc * 0.5 + 0.5);
        vec3 p = position + normalize(position + vec3(0.001)) * osc * 0.05;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((5.4 + osc * 1.8) * uPixelRatio * (7.5 / max(1.0, -mv.z)), 2.5, 13.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying float vPulse;
      uniform float uOpacity;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = exp(-d * d * 9.5);
        vec3 col = mix(vec3(0.549, 0.573, 0.643), vec3(0.969, 0.973, 0.980), vPulse);
        float a = glow * vPulse * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const latticePoints = new THREE.Points(latticeGeo, latticeMat);
  group.add(latticePoints);

  // Quantized hbar standing-wave shells
  const shells = [];
  const ringSeg = 96;
  for (let s = 1; s <= 5; s++) {
    const rad = 0.65 + s * 0.45;
    const pts = [];
    for (let k = 0; k <= ringSeg; k++) {
      const a = (k / ringSeg) * Math.PI * 2;
      const harmonic = 1 + 0.035 * Math.sin(a * (s + 3));
      pts.push(new THREE.Vector3(Math.cos(a) * rad * harmonic, 0, Math.sin(a) * rad * harmonic));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: s <= 3 ? 0xf4f5f7 : 0x8c92a4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const ring = new THREE.Line(geo, mat);
    ring.rotation.x = (s * 0.55) % Math.PI;
    ring.rotation.z = (s * 0.42) % Math.PI;
    group.add(ring);
    shells.push(ring);
  }

  function update(elapsed, opacity, dpr, motionScale) {
    group.visible = opacity > 0.01;
    if (!group.visible) return;
    latticeMat.uniforms.uTime.value = elapsed * motionScale;
    latticeMat.uniforms.uOpacity.value = opacity;
    latticeMat.uniforms.uPixelRatio.value = dpr;
    gridEdgeMat.opacity = opacity * 0.14;
    group.rotation.y = elapsed * 0.14 * motionScale;
    for (let i = 0; i < shells.length; i++) {
      shells[i].material.opacity = opacity * (0.52 - i * 0.07);
      shells[i].rotation.z += 0.0025 * (i % 2 === 0 ? 1 : -1) * motionScale;
    }
  }

  return {
    group,
    update,
    dispose() {
      gridEdgeGeo.dispose();
      gridEdgeMat.dispose();
      latticeGeo.dispose();
      latticeMat.dispose();
      for (const s of shells) {
        s.geometry.dispose();
        s.material.dispose();
      }
    }
  };
}

export function initBlackHoleScene(canvas, callbacks = {}) {
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const status = {
    active: false,
    paused: true,
    inViewport: true,
    fallback: false,
    exploreMode: false,
    plungeProgress: 0,
    zoomFactor: 1,
    uTime: 0,
    uScrollProgress: 0,
    particleCount: 0,
    starCount: 0,
    dpr: 1,
    isMobile: false
  };

  const noopController = {
    setScrollProgress() {},
    setHeroScrollProgress() {},
    addScrollVelocity() {},
    setExploreMode() {},
    nudgePlunge() {},
    setPlunge() {},
    nudgeZoom() {},
    setZoom() {},
    destroy() {},
    status
  };

  if (!canvas) {
    status.fallback = true;
    return noopController;
  }

  const host = canvas.parentElement || canvas;
  const getIsMobile = () => window.innerWidth < DESKTOP_BREAKPOINT;
  const getIsTouchDevice = () =>
    window.matchMedia("(pointer: coarse)").matches ||
    window.matchMedia("(hover: none)").matches;

  function getHostBounds() {
    const rect = host.getBoundingClientRect();
    return {
      width: Math.max(1, Math.round(rect.width || window.innerWidth)),
      height: Math.max(1, Math.round(rect.height || window.innerHeight))
    };
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      stencil: false
    });
  } catch {
    canvas.dataset.fallback = "true";
    status.fallback = true;
    return noopController;
  }

  renderer.setClearColor(0x0b0b0d, 1);

  const scene = new THREE.Scene();
  const initialBounds = getHostBounds();
  const camera = new THREE.PerspectiveCamera(42, initialBounds.width / initialBounds.height, 0.08, 100);
  camera.position.set(0, 0, 12.2);

  // Interactive 360 OrbitControls (enabled strictly inside double-click Explore Mode)
  const controls = new OrbitControls(camera, canvas);
  controls.enabled = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.enableZoom = false; // Zoom & plunge handled cleanly so wheel strictly drives relativistic dive
  controls.rotateSpeed = 0.72;
  controls.minPolarAngle = 0.08;
  controls.maxPolarAngle = Math.PI - 0.08;

  const blackHoleGroup = new THREE.Group();
  scene.add(blackHoleGroup);

  // Layer 1: Pure matte pitch-black Event Horizon sphere (zero internal wireframe/dots)
  const horizonGeometry = new THREE.SphereGeometry(HORIZON_RADIUS, 64, 64);
  const horizonMaterial = new THREE.MeshBasicMaterial({
    color: 0x010102,
    transparent: true,
    opacity: 1,
    depthWrite: true,
    depthTest: true
  });
  const horizonMesh = new THREE.Mesh(horizonGeometry, horizonMaterial);
  horizonMesh.renderOrder = 1;
  blackHoleGroup.add(horizonMesh);

  // Layer 2: Billboarded Einstein Ring & Lensing Sheet Halo
  const haloGeometry = new THREE.PlaneGeometry(HORIZON_RADIUS * 7.8, HORIZON_RADIUS * 7.8);
  const haloMaterial = new THREE.ShaderMaterial({
    vertexShader: HALO_VERTEX_SHADER,
    fragmentShader: HALO_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uHorizonRadius: { value: HORIZON_RADIUS },
      uReducedMotion: { value: reducedMotionQuery.matches ? 1 : 0 },
      uPlunge: { value: 0 },
      uDopplerStrength: { value: 0.25 }
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending
  });
  const haloMesh = new THREE.Mesh(haloGeometry, haloMaterial);
  haloMesh.renderOrder = 2;
  blackHoleGroup.add(haloMesh);

  // Layer 3: Tilted Keplerian Accretion Disk + Rotating Concentric Orbital Trails
  const diskTiltGroup = new THREE.Group();
  diskTiltGroup.rotation.x = THREE.MathUtils.degToRad(15);
  diskTiltGroup.rotation.z = THREE.MathUtils.degToRad(-12);
  blackHoleGroup.add(diskTiltGroup);

  const orbitalRings = buildOrbitalRingGroup();
  diskTiltGroup.add(orbitalRings);

  let currentParticleCount = getIsMobile() ? 10000 : 32000;
  let diskGeometry = buildAccretionDiskGeometry(currentParticleCount);
  const diskMaterial = new THREE.ShaderMaterial({
    vertexShader: DISK_VERTEX_SHADER,
    fragmentShader: DISK_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uInnerRadius: { value: DISK_INNER_RADIUS },
      uOuterRadius: { value: DISK_OUTER_RADIUS },
      uHorizonRadius: { value: HORIZON_RADIUS },
      uPixelRatio: { value: 1 },
      uSceneScale: { value: 1 },
      uReducedMotion: { value: reducedMotionQuery.matches ? 1 : 0 },
      uPlunge: { value: 0 },
      uDopplerStrength: { value: 0.25 },
      uSpeedBoost: { value: 0 },
      uBhViewCenter: { value: new THREE.Vector3() }
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending
  });
  const diskPoints = new THREE.Points(diskGeometry, diskMaterial);
  diskPoints.renderOrder = 3;
  diskTiltGroup.add(diskPoints);

  // Layer 4: 360 Spherical Monochrome Starfield
  let currentStarCount = getIsMobile() ? 350 : 850;
  let starGeometry = buildStarfieldGeometry(currentStarCount);
  const starMaterial = new THREE.ShaderMaterial({
    vertexShader: STAR_VERTEX_SHADER,
    fragmentShader: STAR_FRAGMENT_SHADER,
    uniforms: {
      uPixelRatio: { value: 1 },
      uPlunge: { value: 0 }
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending
  });
  const starPoints = new THREE.Points(starGeometry, starMaterial);
  starPoints.renderOrder = 0;
  scene.add(starPoints);

  // Layer 5: Deep Interior Stages inside Event Horizon
  // 5a: Interstellar 4D Tesseract Manifold (0.60 .. 0.82)
  const tesseract = buildTesseractField();
  tesseract.group.visible = false;
  tesseract.group.renderOrder = 4;
  blackHoleGroup.add(tesseract.group);

  // 5b: Planck Scale Quantum Gravity Floor (0.72 -> 0.86)
  const planck = buildPlanckField();
  planck.group.visible = false;
  planck.group.renderOrder = 4;
  blackHoleGroup.add(planck.group);

  // 5c: Silent Unlabeled Higher-Dimensional Glimpse (0.83 -> 0.94, zero text/showcase)
  const higherDim = buildHigherDimGlimpse();
  higherDim.group.visible = false;
  higherDim.group.renderOrder = 4;
  blackHoleGroup.add(higherDim.group);

  // 5d: Internal Vault Constellation Connecting Nodes (0.91 -> 1.00)
  const constellation = buildInteriorConstellation();
  constellation.group.visible = false;
  constellation.group.renderOrder = 4;
  blackHoleGroup.add(constellation.group);

  status.active = true;
  status.particleCount = currentParticleCount;
  status.starCount = currentStarCount;

  // Composition & dive kinematics
  let heroCamZ = 12.2;
  let sceneScale = 1.0;
  const heroGroupPos = new THREE.Vector3();
  const currentGroupPos = new THREE.Vector3();
  const bhWorldCenter = new THREE.Vector3();
  const bhViewCenter = new THREE.Vector3();
  const sphericalOffset = new THREE.Spherical();

  const targetMouse = new THREE.Vector2(0, 0);
  const currentMouse = new THREE.Vector2(0, 0);
  let targetScrollProgress = 0;
  let currentScrollProgress = 0;
  let targetHeroScroll = 0;
  let heroScrollProgress = 0;
  let scrollVelocity = 0;

  let exploreMode = false;
  let targetPlunge = 0;
  let currentPlunge = 0;
  let targetZoom = 1;
  let currentZoom = 1;
  let baseFov = 42;

  let destroyed = false;
  let contextLost = false;
  let inViewport = true;
  let rafId = 0;
  let lastFrameTime = performance.now();
  let intersectionObserver = null;
  let resizeObserver = null;

  // OMEGA addition: optional callbacks.heroAnchor({ mobile }) -> { x, y } in -1..1 screen
  // coordinates to place the black hole for a different page layout. Without it, the
  // portfolio's default position is kept.
  function applyHeroAnchor(halfWidth, halfHeight, mobile) {
    if (typeof callbacks.heroAnchor !== "function") return;
    const anchor = callbacks.heroAnchor({ mobile });
    if (!anchor || !Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)) return;
    heroGroupPos.set(halfWidth * anchor.x, halfHeight * anchor.y, 0);
  }

  function applyLayoutAndDensity() {
    if (!renderer || destroyed) return;

    const { width, height } = getHostBounds();
    const aspect = width / Math.max(1, height);
    const mobile = getIsMobile();
    const touchOrMobile = mobile || getIsTouchDevice();

    status.isMobile = mobile;

    const desiredParticles = mobile ? 10000 : 32000;
    const desiredStars = mobile ? 350 : 850;

    if (desiredParticles !== currentParticleCount) {
      diskGeometry.dispose();
      diskGeometry = buildAccretionDiskGeometry(desiredParticles);
      diskPoints.geometry = diskGeometry;
      currentParticleCount = desiredParticles;
      status.particleCount = desiredParticles;
    }

    if (desiredStars !== currentStarCount) {
      starGeometry.dispose();
      starGeometry = buildStarfieldGeometry(desiredStars);
      starPoints.geometry = starGeometry;
      currentStarCount = desiredStars;
      status.starCount = desiredStars;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, touchOrMobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    status.dpr = dpr;

    camera.aspect = aspect;
    baseFov = mobile ? 44 : 42;
    camera.updateProjectionMatrix();

    if (mobile) {
      heroCamZ = aspect < 0.72 ? 15.8 : 13.4;
      const halfHeight = heroCamZ * Math.tan(THREE.MathUtils.degToRad(baseFov * 0.5));
      const halfWidth = halfHeight * aspect;
      const maxFitScale = (halfWidth * 0.96) / DISK_OUTER_RADIUS;
      sceneScale = Math.min(0.72, Math.max(0.56, maxFitScale));
      heroGroupPos.set(0, halfHeight * 0.46, 0);
      applyHeroAnchor(halfWidth, halfHeight, true);
    } else {
      heroCamZ = 12.2;
      const halfHeight = heroCamZ * Math.tan(THREE.MathUtils.degToRad(baseFov * 0.5));
      const halfWidth = halfHeight * aspect;
      sceneScale = width < 1260 ? 0.94 : 1.08;
      heroGroupPos.set(halfWidth * 0.40, halfHeight * 0.14, 0);
      applyHeroAnchor(halfWidth, halfHeight, false);
    }

    if (!exploreMode) {
      currentGroupPos.copy(heroGroupPos);
      blackHoleGroup.position.copy(heroGroupPos);
      blackHoleGroup.scale.setScalar(sceneScale);
    }

    diskMaterial.uniforms.uPixelRatio.value = dpr;
    diskMaterial.uniforms.uSceneScale.value = sceneScale;
    starMaterial.uniforms.uPixelRatio.value = dpr;
  }

  applyLayoutAndDensity();

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    status.paused = true;
  }

  function startLoop() {
    if (destroyed || contextLost || document.hidden || !inViewport || rafId) return;
    lastFrameTime = performance.now();
    status.paused = false;
    rafId = requestAnimationFrame(tick);
  }

  function handlePointerMove(event) {
    if (exploreMode || getIsMobile() || getIsTouchDevice() || !inViewport || event.pointerType === "touch") return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
    targetMouse.set(Math.max(-1, Math.min(1, nx)), Math.max(-1, Math.min(1, ny)));
  }

  function handleReducedMotionChange(event) {
    const val = event.matches ? 1 : 0;
    haloMaterial.uniforms.uReducedMotion.value = val;
    diskMaterial.uniforms.uReducedMotion.value = val;
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      stopLoop();
    } else {
      startLoop();
    }
  }

  function handleContextLost(event) {
    event.preventDefault();
    contextLost = true;
    status.active = false;
    status.fallback = true;
    stopLoop();
  }

  function handleContextRestored() {
    contextLost = false;
    status.fallback = false;
    status.active = true;
    startLoop();
  }

  function notifyTelemetry() {
    if (typeof callbacks.onTelemetry === "function") {
      callbacks.onTelemetry({
        exploreMode,
        plunge: currentPlunge,
        zoom: currentZoom
      });
    }
  }

  function setExploreMode(nextActive) {
    const active = Boolean(nextActive);
    if (active === exploreMode) return;
    exploreMode = active;
    status.exploreMode = active;
    controls.enabled = active;

    if (active) {
      // Position camera cleanly along the black hole's angle before handing off 360 OrbitControls
      targetPlunge = 0;
      currentPlunge = 0;
      targetZoom = 1;
      currentZoom = 1;
      camera.position.set(0, 1.35, getIsMobile() ? 13.8 : 11.8);
      controls.target.set(0, 0, 0);
      controls.update();
    } else {
      targetPlunge = 0;
      targetZoom = 1;
    }

    notifyTelemetry();
  }

  function tick(now) {
    if (destroyed || contextLost || document.hidden || !inViewport) {
      rafId = 0;
      status.paused = true;
      return;
    }

    const dt = Math.min((now - lastFrameTime) * 0.001, 0.05);
    lastFrameTime = now;

    const motionScale = reducedMotionQuery.matches ? 0.15 : 1.0;
    const elapsed = (haloMaterial.uniforms.uTime.value += dt);
    diskMaterial.uniforms.uTime.value = elapsed;

    const smoothAlpha = 1 - Math.exp(-6.0 * dt);
    const mouseAlpha = 1 - Math.exp(-2.8 * dt);
    const scrollAlpha = 1 - Math.exp(-5.0 * dt);

    currentMouse.lerp(targetMouse, mouseAlpha);
    currentScrollProgress += (targetScrollProgress - currentScrollProgress) * scrollAlpha;
    heroScrollProgress += (targetHeroScroll - heroScrollProgress) * scrollAlpha;
    scrollVelocity *= Math.pow(0.93, dt * 60);

    currentPlunge += (targetPlunge - currentPlunge) * smoothAlpha;
    currentZoom += (targetZoom - currentZoom) * smoothAlpha;
    status.plungeProgress = currentPlunge;
    status.zoomFactor = currentZoom;

    // Group scale & center position transition smoothly between Hero Composition and Centered 360 Dive
    const desiredPos = exploreMode ? new THREE.Vector3(0, 0, 0) : heroGroupPos;
    const desiredScale = exploreMode ? (getIsMobile() ? 0.84 : 1.06) : sceneScale;

    currentGroupPos.lerp(desiredPos, smoothAlpha);
    blackHoleGroup.position.copy(currentGroupPos);
    blackHoleGroup.scale.setScalar(
      THREE.MathUtils.lerp(blackHoleGroup.scale.x, desiredScale, smoothAlpha)
    );

    // Exterior horizon & photon ring dissolve BEFORE the 4D Tesseract chamber opens at 0.62
    const interiorFade = THREE.MathUtils.smoothstep(currentPlunge, 0.52, 0.63);
    horizonMaterial.opacity = 1 - interiorFade;
    horizonMesh.visible = horizonMaterial.opacity > 0.02;

    // Subtle rotation of orbital ring hairlines
    orbitalRings.rotation.y = elapsed * (0.18 + currentPlunge * 0.45) * motionScale;
    for (const line of orbitalRings.children) {
      line.material.opacity = line.userData.baseOpacity * (1 - interiorFade);
    }

    // Relativistic Doppler & speed surge during plunge
    const dopplerStrength = exploreMode ? 0.25 + currentPlunge * 0.48 : 0.24;
    haloMaterial.uniforms.uPlunge.value = currentPlunge;
    haloMaterial.uniforms.uDopplerStrength.value = dopplerStrength;
    diskMaterial.uniforms.uPlunge.value = currentPlunge;
    diskMaterial.uniforms.uDopplerStrength.value = dopplerStrength;
    diskMaterial.uniforms.uSpeedBoost.value = currentPlunge * 0.95;
    starMaterial.uniforms.uPlunge.value = currentPlunge;

    if (exploreMode) {
      controls.update();

      // Adjust radial distance cleanly along the user's chosen 360 orbit angle for the plunge
      const outerRadius = getIsMobile() ? 13.8 : 11.8;
      const targetRadius = THREE.MathUtils.lerp(outerRadius, 2.25, Math.pow(currentPlunge, 0.85));
      sphericalOffset.setFromVector3(camera.position);
      sphericalOffset.radius = targetRadius;
      camera.position.setFromSpherical(sphericalOffset);
      camera.lookAt(0, 0, 0);

      // Relativistic aberration FOV warp + pinch/button zoom
      const aberrationFov = currentPlunge * 22;
      const desiredFov = THREE.MathUtils.clamp((baseFov + aberrationFov) / currentZoom, 20, 78);
      if (Math.abs(camera.fov - desiredFov) > 0.05) {
        camera.fov = desiredFov;
        camera.updateProjectionMatrix();
      }

      diskTiltGroup.rotation.x = THREE.MathUtils.degToRad(15);
      diskTiltGroup.rotation.z = THREE.MathUtils.degToRad(-12);
      starPoints.position.set(0, 0, 0);
      starPoints.rotation.y = elapsed * 0.008 * motionScale;

      // Stage 5a: 4D Hyperplane Slice & Inside-Out Tesseract Manifold (0.55 -> 0.78)
      const tessIn = THREE.MathUtils.smoothstep(currentPlunge, 0.54, 0.62);
      const tessOut = THREE.MathUtils.smoothstep(currentPlunge, 0.73, 0.79);
      const tessVis = tessIn * (1 - tessOut);
      tesseract.update(elapsed, tessVis, currentPlunge, motionScale);

      // Stage 5b: Planck Constant Floor (0.72 -> 0.86)
      const planckIn = THREE.MathUtils.smoothstep(currentPlunge, 0.72, 0.77);
      const planckOut = THREE.MathUtils.smoothstep(currentPlunge, 0.83, 0.87);
      const planckVis = planckIn * (1 - planckOut);
      planck.update(elapsed, planckVis, renderer.getPixelRatio(), motionScale);

      // Stage 5c: Unlabeled Silent Glimpse Beyond Planck (0.83 -> 0.935)
      const glimpseIn = THREE.MathUtils.smoothstep(currentPlunge, 0.83, 0.865);
      const glimpseOut = THREE.MathUtils.smoothstep(currentPlunge, 0.905, 0.94);
      const glimpseVis = glimpseIn * (1 - glimpseOut);
      higherDim.update(elapsed, glimpseVis, motionScale);

      // Stage 5d: Quiet Connecting Nodes inside Deepest Internal Vault (0.915 -> 1.00)
      const nodeVis = THREE.MathUtils.smoothstep(currentPlunge, 0.915, 0.96);
      constellation.group.visible = nodeVis > 0.01;
      if (constellation.group.visible) {
        constellation.nodeMat.opacity = nodeVis * 0.72;
        constellation.haloMat.opacity = nodeVis * 0.28;
        constellation.lineMat.opacity = nodeVis * 0.22;
        constellation.group.rotation.y = elapsed * 0.04 * motionScale;
        for (const ring of constellation.nodeRings) {
          ring.quaternion.copy(camera.quaternion);
          ring.quaternion.premultiply(constellation.group.quaternion.clone().invert());
        }
      }

      notifyTelemetry();
    } else {
      tesseract.group.visible = false;
      planck.group.visible = false;
      higherDim.group.visible = false;
      constellation.group.visible = false;
      const parallaxActive = getIsMobile() || getIsTouchDevice() ? 0 : 1 * motionScale;

      if (Math.abs(camera.fov - baseFov) > 0.05) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, baseFov, smoothAlpha);
        camera.updateProjectionMatrix();
      }

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, currentMouse.x * 0.45 * parallaxActive, smoothAlpha);
      camera.position.y = THREE.MathUtils.lerp(
        camera.position.y,
        currentMouse.y * 0.3 * parallaxActive - heroScrollProgress * 0.45 * motionScale,
        smoothAlpha
      );
      camera.position.z = THREE.MathUtils.lerp(
        camera.position.z,
        heroCamZ - heroScrollProgress * 1.65 * motionScale,
        smoothAlpha
      );
      camera.lookAt(
        currentMouse.x * 0.14 * parallaxActive,
        currentMouse.y * 0.09 * parallaxActive,
        0
      );

      diskTiltGroup.rotation.x =
        THREE.MathUtils.degToRad(15) +
        currentMouse.y * 0.055 * parallaxActive -
        heroScrollProgress * 0.08 * motionScale;
      diskTiltGroup.rotation.z =
        THREE.MathUtils.degToRad(-12) -
        currentMouse.x * 0.045 * parallaxActive;

      starPoints.position.x = -currentMouse.x * 0.36 * parallaxActive;
      starPoints.position.y = -currentMouse.y * 0.24 * parallaxActive + heroScrollProgress * 0.35 * motionScale;
      starPoints.rotation.z = elapsed * 0.004 * motionScale;
    }

    // Update camera-space black hole center uniform so gravitational lensing bends behind horizon from any 360 angle
    camera.updateMatrixWorld();
    blackHoleGroup.updateMatrixWorld();
    blackHoleGroup.getWorldPosition(bhWorldCenter);
    bhViewCenter.copy(bhWorldCenter).applyMatrix4(camera.matrixWorldInverse);
    diskMaterial.uniforms.uBhViewCenter.value.copy(bhViewCenter);

    // Keep photon halo always facing camera
    haloMesh.quaternion.copy(camera.quaternion);

    renderer.render(scene, camera);
    status.uTime = elapsed;
    status.uScrollProgress = currentScrollProgress;

    rafId = requestAnimationFrame(tick);
  }

  if (typeof IntersectionObserver === "function") {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        inViewport = entry.isIntersecting;
        status.inViewport = inViewport;
        if (inViewport || exploreMode) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(host);
  }

  if (typeof ResizeObserver === "function" && canvas.parentElement) {
    resizeObserver = new ResizeObserver(applyLayoutAndDensity);
    resizeObserver.observe(canvas.parentElement);
  }

  window.addEventListener("resize", applyLayoutAndDensity, { passive: true });
  window.addEventListener("pointermove", handlePointerMove, { passive: true });
  document.addEventListener("visibilitychange", handleVisibilityChange);
  canvas.addEventListener("webglcontextlost", handleContextLost);
  canvas.addEventListener("webglcontextrestored", handleContextRestored);

  if (typeof reducedMotionQuery.addEventListener === "function") {
    reducedMotionQuery.addEventListener("change", handleReducedMotionChange);
  }

  if (!document.hidden && inViewport) {
    startLoop();
  }

  return {
    setScrollProgress(progress) {
      targetScrollProgress = Math.max(0, Math.min(1, progress));
    },
    setHeroScrollProgress(progress) {
      targetHeroScroll = Math.max(0, Math.min(1, progress));
    },
    addScrollVelocity(velocity) {
      scrollVelocity = Math.max(-10, Math.min(10, velocity));
    },
    setExploreMode,
    nudgePlunge(delta) {
      targetPlunge = Math.max(0, Math.min(1, targetPlunge + delta));
    },
    setPlunge(value) {
      targetPlunge = Math.max(0, Math.min(1, value));
    },
    nudgeZoom(delta) {
      targetZoom = Math.max(0.65, Math.min(2.4, targetZoom + delta));
    },
    setZoom(value) {
      targetZoom = Math.max(0.65, Math.min(2.4, value));
    },
    destroy() {
      destroyed = true;
      stopLoop();
      controls.dispose();
      intersectionObserver?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", applyLayoutAndDensity);
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored);
      if (typeof reducedMotionQuery.removeEventListener === "function") {
        reducedMotionQuery.removeEventListener("change", handleReducedMotionChange);
      }
      horizonGeometry.dispose();
      horizonMaterial.dispose();
      haloGeometry.dispose();
      haloMaterial.dispose();
      diskGeometry.dispose();
      diskMaterial.dispose();
      starGeometry.dispose();
      starMaterial.dispose();
      for (const line of orbitalRings.children) {
        line.geometry.dispose();
        line.material.dispose();
      }
      constellation.nodeGeo.dispose();
      constellation.haloGeo.dispose();
      constellation.nodeMat.dispose();
      constellation.haloMat.dispose();
      constellation.lineGeo.dispose();
      constellation.lineMat.dispose();
      tesseract.dispose();
      planck.dispose();
      higherDim.dispose();
      renderer.dispose();
    },
    status
  };
}
