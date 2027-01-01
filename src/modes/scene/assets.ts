import * as THREE from "three";
import { ghostPerson, person } from "../../three/people";
import { projectorModel, rounded, surface } from "../../three/look";
import type { AssetKind } from "../../store/session";

export { ASSETS } from "./library";

const std = (color: number, roughness = 0.6, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
/** Textures need a page to draw on, so they are made the first time an item is built. */
const tex = (kind: Parameters<typeof surface>[0], w: number, h: number, tile: number, o?: THREE.MeshStandardMaterialParameters) => (typeof document === "undefined" ? std(0x777777) : surface(kind, w, h, tile, o));
const M = {
  black: std(0x0e0e10, 0.85),
  satin: std(0x18181b, 0.45, 0.1),
  alu: std(0xb9bec7, 0.28, 1),
  chrome: std(0xe6e9ee, 0.12, 1),
  brass: std(0xc8a24a, 0.22, 1),
  tolex: std(0x1a1a1c, 0.95),
  grille: std(0x2b2723, 1),
  piping: std(0xd9c9a3, 0.5),
  shell: std(0x8c1d22, 0.3, 0.2, { envMapIntensity: 1.2 }),
  head: std(0xece9e2, 0.7),
  wood: std(0x5a3b22, 0.55),
  deck: std(0x16171b, 0.6, 0.05),
  white: std(0xf2f2f0, 0.35),
  card: std(0xf4f3ef, 0.95),
  lens: std(0x223344, 0.05, 0.6),
};

function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = h / 2, z = 0) {
  const o = new THREE.Mesh(rounded(w, h, d), m); o.position.set(x, y, z); return o;
}
function cyl(rt: number, rb: number, h: number, m: THREE.Material, x = 0, y = h / 2, z = 0, seg = 32) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); return o;
}
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) {
  const d = new THREE.Vector3().subVectors(b, a), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), m);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return o;
}
/** A plane named "media" that the stage puts the item's video or photo on. Blank, it is white card for a projector to hit. */
function mediaPlane(w: number, h: number, y: number, z: number) {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M.card);
  o.name = "media"; o.position.set(0, y, z); return o;
}
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Square box truss: four chords with zig-zag lacing, from a to b along x. */
function truss(len: number, y: number, size = 0.29) {
  const g = new THREE.Group(), s = size / 2, r = 0.024;
  const corners = [[-s, -s], [s, -s], [s, s], [-s, s]];
  for (const [cy, cz] of corners) g.add(rod(v(-len / 2, y + cy, cz), v(len / 2, y + cy, cz), r, M.alu));
  const n = Math.max(2, Math.round(len / size));
  for (let i = 0; i < n; i++) {
    const x0 = -len / 2 + (i * len) / n, x1 = -len / 2 + ((i + 1) * len) / n;
    for (let f = 0; f < 4; f++) {
      const [ay, az] = corners[f], [by, bz] = corners[(f + 1) % 4];
      g.add(rod(v(i % 2 ? x0 : x1, y + ay, az), v(i % 2 ? x1 : x0, y + by, bz), 0.011, M.alu));
    }
  }
  return g;
}
function tower(h: number, x: number, size = 0.29) {
  const t = truss(h, 0, size); t.rotation.z = Math.PI / 2; t.position.set(x, h / 2, 0); return t;
}

/** Moving-head style lamp; the stage adds the real light and beam where it finds userData.lamp. */
function lamp(x: number, y: number, z: number, color: number) {
  const g = new THREE.Group();
  g.add(box(0.22, 0.08, 0.22, M.black, 0, 0.04, 0), cyl(0.11, 0.13, 0.26, M.satin, 0, -0.14, 0));
  const lens = cyl(0.09, 0.09, 0.01, new THREE.MeshBasicMaterial({ color, toneMapped: false }), 0, -0.275, 0);
  g.add(lens);
  g.position.set(x, y, z);
  g.userData.lamp = color;
  return g;
}

function drum(r: number, h: number, x: number, y: number, z: number, tilt = 0) {
  const g = new THREE.Group();
  g.add(cyl(r, r, h, M.shell, 0, 0, 0), cyl(r * 1.02, r * 1.02, 0.012, M.chrome, 0, h / 2, 0), cyl(r * 1.02, r * 1.02, 0.012, M.chrome, 0, -h / 2, 0));
  g.add(cyl(r * 0.98, r * 0.98, 0.004, M.head, 0, h / 2 + 0.006, 0));
  g.position.set(x, y, z); g.rotation.x = tilt;
  return g;
}
function cymbal(r: number, x: number, h: number, z: number) {
  const g = new THREE.Group();
  g.add(rod(v(x, 0, z), v(x, h, z), 0.009, M.chrome));
  for (const a of [0, 2.1, 4.2]) g.add(rod(v(x, 0.25, z), v(x + Math.cos(a) * 0.22, 0, z + Math.sin(a) * 0.22), 0.007, M.chrome));
  const c = new THREE.Mesh(new THREE.ConeGeometry(r, 0.035, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xd4ad55, roughness: 0.25, metalness: 1, side: THREE.DoubleSide }));
  c.position.set(x, h + 0.01, z); c.rotation.x = 0.12;
  g.add(c);
  return g;
}

/** Recognisable stand-ins in metres. The group's origin sits on the floor. */
export function buildMesh(kind: AssetKind, seed = 0): THREE.Group {
  const g = new THREE.Group();
  const add = (...o: THREE.Object3D[]) => g.add(...o);
  switch (kind) {
    case "stage":
      add(box(6, 0.4, 3.5, M.black), box(6, 0.025, 3.5, tex("deck", 6, 3.5, 1.2, { roughness: 0.5 }), 0, 0.4125));
      for (let i = -2; i <= 2; i++) add(box(0.006, 0.36, 0.01, M.alu, i * 1.2, 0.2, 1.752)); // skirt joins
      add(box(6.02, 0.04, 0.04, M.alu, 0, 0.42, 1.75)); // nosing
      break;
    case "truss": {
      add(tower(3.2, -2.3), tower(3.2, 2.3), truss(4.9, 3.2));
      [-1.6, -0.55, 0.55, 1.6].forEach((x, i) => add(lamp(x, 3.03, 0, [0xff3d6e, 0x4f7bff, 0x4f7bff, 0xff3d6e][i])));
      break;
    }
    case "speaker":
      add(box(0.56, 0.9, 0.46, M.tolex), box(0.5, 0.84, 0.01, M.grille, 0, 0.45, 0.235));
      add(cyl(0.2, 0.2, 0.02, M.black, 0, 0.36, 0.24).rotateX(Math.PI / 2), cyl(0.08, 0.08, 0.02, M.black, 0, 0.73, 0.24).rotateX(Math.PI / 2));
      add(cyl(0.02, 0.02, 0.6, M.black, 0, -0.3, 0)); // pole stub hides under
      break;
    case "amp":
      add(box(0.74, 0.56, 0.3, M.tolex), box(0.64, 0.36, 0.01, M.grille, 0, 0.24, 0.152), box(0.74, 0.11, 0.3, M.piping, 0, 0.505));
      for (let i = 0; i < 6; i++) add(cyl(0.012, 0.012, 0.02, M.chrome, -0.25 + i * 0.1, 0.505, 0.16).rotateX(Math.PI / 2));
      add(box(0.16, 0.03, 0.03, M.black, 0, 0.58, 0)); // handle
      break;
    case "drums":
      add(drum(0.28, 0.42, 0, 0.3, 0, Math.PI / 2)); // kick
      add(drum(0.18, 0.14, -0.42, 0.62, 0.32, 0.15), drum(0.15, 0.13, -0.16, 0.8, -0.02, 0.35), drum(0.16, 0.14, 0.18, 0.8, -0.02, 0.35), drum(0.22, 0.38, 0.52, 0.42, 0.28));
      add(cymbal(0.2, -0.7, 0.95, 0.1), cymbal(0.26, 0.78, 1.15, -0.15), cymbal(0.24, -0.45, 1.25, -0.35));
      add(cyl(0.18, 0.18, 0.08, M.satin, 0, 0.48, 0.7)); // throne
      break;
    case "mic":
      for (const a of [0, 2.1, 4.2]) add(rod(v(0, 0.3, 0), v(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25), 0.01, M.black));
      add(rod(v(0, 0.3, 0), v(0, 1.45, 0), 0.012, M.black), rod(v(0, 1.45, 0), v(0, 1.52, 0.2), 0.01, M.black));
      add(cyl(0.022, 0.016, 0.16, M.satin, 0, 1.56, 0.26).rotateX(-0.6), new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), M.grille).translateY(1.62).translateZ(0.3));
      break;
    case "keyboard": {
      add(rod(v(-0.45, 0, -0.15), v(0.45, 0.8, 0.15), 0.016, M.black), rod(v(0.45, 0, -0.15), v(-0.45, 0.8, 0.15), 0.016, M.black));
      add(box(1.25, 0.1, 0.34, M.satin, 0, 0.85));
      add(box(1.15, 0.02, 0.15, M.white, 0, 0.905, 0.06));
      for (let i = 0; i < 25; i++) if ([0, 1, 3, 4, 5].includes(i % 7)) add(box(0.024, 0.025, 0.09, M.black, -0.538 + i * 0.044, 0.92, 0.025)); // black keys between whites
      break;
    }
    case "screen":
      add(box(0.05, 1.25, 0.05, M.black, -1.06, 0.62), box(0.05, 1.25, 0.05, M.black, 1.06, 0.62));
      add(box(2.18, 1.4, 0.05, M.black, 0, 1.92), mediaPlane(2.06, 1.26, 1.92, 0.027));
      break;
    case "frame":
      add(box(0.36, 0.46, 0.03, tex("wood", 1, 1, 1, { roughness: 0.4 }), 0, 1.4), box(0.32, 0.42, 0.031, std(0xd8ccb0, 0.9), 0, 1.4), mediaPlane(0.26, 0.36, 1.4, 0.018));
      add(rod(v(0, 1.18, -0.02), v(0, 0, -0.25), 0.012, M.black), rod(v(-0.15, 1.18, -0.02), v(-0.15, 0, 0.1), 0.01, M.black), rod(v(0.15, 1.18, -0.02), v(0.15, 0, 0.1), 0.01, M.black));
      break;
    case "pane": {
      const glass = new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.16, roughness: 0.02, metalness: 0, clearcoat: 1, reflectivity: 0.9, side: THREE.DoubleSide });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), glass); p.position.set(0, 0.45, 0); p.rotation.x = -Math.PI / 4; add(p);
      add(box(1.24, 0.03, 0.03, M.alu, 0, 0.03, 0.42), box(1.24, 0.03, 0.03, M.alu, 0, 0.87, -0.42));
      add(rod(v(-0.62, 0.03, 0.42), v(-0.62, 0.87, -0.42), 0.015, M.alu), rod(v(0.62, 0.03, 0.42), v(0.62, 0.87, -0.42), 0.015, M.alu));
      break;
    }
    case "projector": add(projectorModel()); break;
    case "person": add(person(seed)); break;
    case "ghost": add(ghostPerson("lady")); break;
    case "seated": {
      const wood = std(0x3a2a1e, 0.5);
      add(person(seed, "sit"), box(0.42, 0.03, 0.42, wood, 0, 0.43, -0.06));
      for (const x of [-0.19, 0.19]) add(box(0.03, 0.42, 0.03, wood, x, 0.21, 0.13), box(0.03, 0.9, 0.03, wood, x, 0.45, -0.25));
      add(box(0.38, 0.14, 0.02, wood, 0, 0.8, -0.255));
      break;
    }
    case "plinth": add(box(0.5, 1, 0.5, std(0xf1f0ec, 0.9))); break;
    case "table": {
      const top = tex("wood", 2, 1, 1, { roughness: 0.45 });
      add(box(1.2, 0.035, 0.7, top, 0, 0.732)); for (const x of [-0.55, 0.55]) for (const z of [-0.3, 0.3]) add(box(0.05, 0.715, 0.05, M.wood, x, 0.357, z));
      break;
    }
  }
  g.userData.kind = kind;
  return g;
}
