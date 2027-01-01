// Shared looks for the 3D views: surface textures drawn in code, labels, the NEC projector and saving a picture.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

type Kind = "boards" | "deck" | "plaster" | "brick" | "flags" | "cloth" | "wood";
const made = new Map<Kind, HTMLCanvasElement>();
function rng(seed: number) { let s = seed; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296; }
function speckle(x: CanvasRenderingContext2D, S: number, amount: number, r: () => number) {
  const d = x.getImageData(0, 0, S, S);
  for (let i = 0; i < d.data.length; i += 4) { const n = (r() - 0.5) * amount; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
  x.putImageData(d, 0, 0);
}
function draw(kind: Kind) {
  const S = 512, c = Object.assign(document.createElement("canvas"), { width: S, height: S }), x = c.getContext("2d", { willReadFrequently: true })!, r = rng(kind.length * 977 + kind.charCodeAt(1));
  const fill = (s: string) => { x.fillStyle = s; x.fillRect(0, 0, S, S); };
  const planks = (n: number, hue: number, sat: number, light: number, joints: boolean) => {
    const w = S / n;
    for (let i = 0; i < n; i++) {
      const l = light + (r() - 0.5) * 9;
      x.fillStyle = `hsl(${hue + (r() - 0.5) * 6} ${sat}% ${l}%)`; x.fillRect(i * w, 0, w, S);
      for (let k = 0; k < 26; k++) { // grain
        const gx = i * w + r() * w, b = (r() - 0.5) * 14;
        x.strokeStyle = `hsla(${hue} ${sat}% ${l - 9}% / ${0.1 + r() * 0.25})`; x.lineWidth = 0.5 + r() * 1.4;
        x.beginPath(); x.moveTo(gx, 0); x.bezierCurveTo(gx + b, S * 0.3, gx - b, S * 0.7, gx, S); x.stroke();
      }
      x.fillStyle = "rgba(0,0,0,.6)"; x.fillRect(i * w, 0, 1.6, S);
      if (joints) x.fillRect(i * w, r() * S, w, 1.6);
    }
  };
  if (kind === "boards") planks(5, 27, 38, 30, true);
  if (kind === "wood") planks(1, 24, 45, 25, false);
  if (kind === "deck") planks(4, 30, 7, 13, true);
  if (kind === "plaster" || kind === "cloth") { fill("#c9c6c0"); for (let i = 0; i < 70; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${r() > 0.5 ? "255,255,255" : "90,85,80"},.035)`); g.addColorStop(1, "rgba(0,0,0,0)"); x.save(); x.translate(r() * S, r() * S); x.scale(30 + r() * 100, 30 + r() * 100); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); } }
  if (kind === "brick") {
    fill("#77706a"); const h = S / 16, w = S / 8;
    for (let y = 0; y < 16; y++) for (let i = -1; i < 9; i++) { x.fillStyle = `hsl(${10 + r() * 10} ${28 + r() * 16}% ${24 + r() * 13}%)`; x.fillRect((i + (y % 2) / 2) * w + 2, y * h + 2, w - 4, h - 4); }
  }
  if (kind === "flags") { fill("#35353a"); const n = 4, w = S / n; for (let y = 0; y < n; y++) for (let i = -1; i < n + 1; i++) { const l = 31 + r() * 9; x.fillStyle = `hsl(35 5% ${l}%)`; x.fillRect((i + (y % 2) / 2) * w + 2, y * w + 2, w - 4, w - 4); } }
  speckle(x, S, kind === "cloth" ? 30 : kind === "plaster" ? 9 : 16, r);
  return c;
}
/** A surface material whose pattern repeats every `tile` metres over a w × h metre face. */
export function surface(kind: Kind, w: number, h: number, tile: number, o: THREE.MeshStandardMaterialParameters = {}) {
  if (!made.has(kind)) made.set(kind, draw(kind));
  const t = new THREE.CanvasTexture(made.get(kind)!); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / tile, h / tile); t.anisotropy = 8;
  const map = t.clone(); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, bumpMap: t, bumpScale: kind === "brick" ? 3 : 0.9, roughness: 0.85, ...o });
}

export function rounded(w: number, h: number, d: number, r = 0.012) { return new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.24)); }

/** The NEC NP-M260XS: 398 × 140 × 310 mm, lens at the front (+z), 0.11 m right of centre. */
export const LENS = { x: 0.11, y: 0.085, z: 0.16 };
export function projectorModel() {
  const g = new THREE.Group(), m = (c: number, roughness = 0.45, metalness = 0) => new THREE.MeshStandardMaterial({ color: c, roughness, metalness });
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
  const white = m(0xdfe0e2), dark = m(0x1b1c1f, 0.6);
  put(rounded(0.398, 0.115, 0.31, 0.024), white, 0, 0.08, 0); put(rounded(0.38, 0.02, 0.29, 0.008), m(0x85898f, 0.5), 0, 0.02, 0);
  for (let i = 0; i < 9; i++) put(new THREE.BoxGeometry(0.1, 0.004, 0.004), dark, -0.11, 0.045 + i * 0.009, 0.154);
  for (const x of [-0.15, 0.15]) put(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 16), dark, x, 0.008, 0.1);
  put(new THREE.CylinderGeometry(0.052, 0.056, 0.03, 40), dark, LENS.x, LENS.y, 0.15, Math.PI / 2); put(new THREE.TorusGeometry(0.043, 0.005, 12, 40), m(0x9a9da2, 0.25, 1), LENS.x, LENS.y, 0.166);
  const glass = put(new THREE.SphereGeometry(0.05, 32, 12, 0, Math.PI * 2, 0, 0.9), new THREE.MeshPhysicalMaterial({ color: 0x101830, roughness: 0.03, clearcoat: 1, emissive: 0xcfe0ff, emissiveIntensity: 0 }), LENS.x, LENS.y, 0.128, Math.PI / 2);
  glass.name = "lens";
  for (let i = 0; i < 4; i++) put(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 14), dark, -0.12 + i * 0.022, 0.139, -0.05);
  return g;
}

/** A readable tag that stays the same size on screen. */
export function label(text: string, size = 0.034) {
  const c = document.createElement("canvas"), x = c.getContext("2d")!, f = "600 30px Inter, system-ui, sans-serif";
  x.font = f; c.width = Math.ceil(x.measureText(text).width) + 36; c.height = 52;
  x.font = f; x.fillStyle = "rgba(12,13,17,.86)"; x.beginPath(); x.roundRect(1, 1, c.width - 2, c.height - 2, 14); x.fill();
  x.strokeStyle = "rgba(245,176,76,.75)"; x.lineWidth = 2; x.stroke(); x.fillStyle = "#fff"; x.textBaseline = "middle"; x.fillText(text, 18, 27);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false, sizeAttenuation: false, toneMapped: false, fog: false }));
  s.scale.set((size * c.width) / c.height, size, 1); s.renderOrder = 50; s.raycast = () => {};
  return s;
}
export { metres } from "./metres";

/** Save what a canvas shows now. Phones get the share sheet, computers a download. */
export function savePicture(c: HTMLCanvasElement, name: string): Promise<boolean> {
  return new Promise((done) => c.toBlob(async (b) => {
    if (!b) return done(false);
    const file = new File([b], name, { type: "image/png" });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return done(true); } catch (e) { if ((e as Error).name === "AbortError") return done(false); }
    }
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(b), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); done(true);
  }, "image/png"));
}
export function disposeAll(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh; m.geometry?.dispose();
    for (const x of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) x.dispose();
  });
}
