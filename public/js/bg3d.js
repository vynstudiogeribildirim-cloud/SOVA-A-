// SOVA DeepMind 3D arka plan: dalga parcacik alani + yildizlar + tel kafes cekirdek
import * as THREE from "/vendor/three.module.min.js";

const canvas = document.getElementById("bg3d");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function init() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    canvas.remove();
    return;
  }

  const small = window.innerWidth < 768;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x06070c, 0.011);

  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 400);
  camera.position.set(0, 4, 42);

  // --- Dalga parcacik alani (GPU tarafinda hareket eder) ---
  const cols = small ? 110 : 170;
  const rows = small ? 60 : 95;
  const count = cols * rows;
  const positions = new Float32Array(count * 3);
  let i = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      positions[i++] = (c / (cols - 1) - 0.5) * 150; // x
      positions[i++] = 0;                            // y (shader dalgalandirir)
      positions[i++] = (r / (rows - 1) - 0.5) * 90;  // z
    }
  }
  const waveGeo = new THREE.BufferGeometry();
  waveGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  const waveMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vGlow;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.16 + uTime * 0.9);
        float w2 = cos(p.z * 0.22 + uTime * 0.6);
        float w3 = sin((p.x + p.z) * 0.09 + uTime * 0.45);
        p.y = w1 * w2 * 2.6 + w3 * 1.8;
        vGlow = clamp(0.25 + (p.y + 4.4) / 8.8, 0.0, 1.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.1 + vGlow * 2.2) * uPixelRatio * (52.0 / -mv.z);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vGlow;
      void main() {
        vec2 uv = gl_PointCoord.xy - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.05, d);
        vec3 dim = vec3(0.05, 0.11, 0.30);
        vec3 lit = vec3(0.18, 0.42, 1.0);
        gl_FragColor = vec4(mix(dim, lit, vGlow), a * (0.28 + vGlow * 0.5));
      }
    `,
  });

  const wave = new THREE.Points(waveGeo, waveMat);
  wave.position.set(0, -12, -18);
  scene.add(wave);

  // --- Uzak yildiz alani ---
  const starCount = small ? 500 : 900;
  const starPos = new Float32Array(starCount * 3);
  for (let s = 0; s < starCount; s++) {
    const rr = 120 + Math.random() * 140;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPos[s * 3] = rr * Math.sin(phi) * Math.cos(theta);
    starPos[s * 3 + 1] = rr * Math.cos(phi) * 0.6;
    starPos[s * 3 + 2] = -Math.abs(rr * Math.sin(phi) * Math.sin(theta)) - 30;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0x8fb0ff, size: 0.7, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false })
  );
  scene.add(stars);

  // --- Tel kafes cekirdek (marka mavisi) ---
  const dotCanvas = document.createElement("canvas");
  dotCanvas.width = dotCanvas.height = 64;
  const dctx = dotCanvas.getContext("2d");
  const grad = dctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(170,197,255,0.85)");
  grad.addColorStop(1, "rgba(170,197,255,0)");
  dctx.fillStyle = grad;
  dctx.fillRect(0, 0, 64, 64);
  const dotTex = new THREE.CanvasTexture(dotCanvas);

  const core = new THREE.Group();
  const icoOuter = new THREE.Mesh(
    new THREE.IcosahedronGeometry(11, 1),
    new THREE.MeshBasicMaterial({ color: 0x2e6bff, wireframe: true, transparent: true, opacity: small ? 0.2 : 0.34, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  const icoInner = new THREE.Mesh(
    new THREE.IcosahedronGeometry(6.4, 0),
    new THREE.MeshBasicMaterial({ color: 0x7ea4ff, wireframe: true, transparent: true, opacity: small ? 0.32 : 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  const nodeGeo = new THREE.BufferGeometry();
  nodeGeo.setAttribute("position", icoOuter.geometry.getAttribute("position").clone());
  const nodes = new THREE.Points(
    nodeGeo,
    new THREE.PointsMaterial({
      color: 0x9dbcff,
      size: 1.7,
      map: dotTex,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  core.add(icoOuter, icoInner, nodes);
  core.position.set(small ? 0 : -19, small ? 26 : 5, small ? -32 : -14);
  scene.add(core);

  // --- Etkilesim durumu ---
  const pointer = { x: 0, y: 0 };
  let scrollN = 0;
  let running = true;
  const clock = new THREE.Clock();

  function render() {
    const t = clock.getElapsedTime();
    waveMat.uniforms.uTime.value = t;

    core.rotation.y = t * 0.14 + pointer.x * 0.25;
    core.rotation.x = Math.sin(t * 0.11) * 0.18 + pointer.y * 0.18 + scrollN * 0.7;
    icoInner.rotation.y = -t * 0.32;
    icoInner.rotation.z = t * 0.18;
    stars.rotation.y = t * 0.006;

    camera.position.x += (pointer.x * 3.2 - camera.position.x) * 0.045;
    camera.position.y += (4 - pointer.y * 2.4 - scrollN * 10 - camera.position.y) * 0.045;
    camera.lookAt(0, 0, -12);

    renderer.render(scene, camera);
  }

  if (reduceMotion) {
    // Hareket azaltilmis: tek kare, sabit kompozisyon
    waveMat.uniforms.uTime.value = 2.4;
    core.rotation.set(0.35, 0.7, 0);
    renderer.render(scene, camera);
    return;
  }

  window.addEventListener("pointermove", (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  window.addEventListener("scroll", () => {
    const max = Math.max(1, document.body.scrollHeight - window.innerHeight);
    scrollN = Math.min(1, window.scrollY / max);
  }, { passive: true });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    waveMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
  });

  let rafId = 0;

  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) {
      cancelAnimationFrame(rafId);
      loop();
    }
  });

  function loop() {
    if (!running) return;
    render();
    rafId = requestAnimationFrame(loop);
  }
  loop();
}

init();
