// People for the 3D views, modelled by scripts/figures.py.
import * as THREE from "three";
import { FIGURES } from "./figures";

export type Pose = keyof typeof FIGURES;
/** Eye height of each figure, in metres. */
export const EYE: Record<Pose, number> = { man: 1.65, woman: 1.65, sit: 1.22, lady: 1.65 };
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
type Base = { pos: Float32Array; idx: Uint16Array; part: Uint8Array; normal: Float32Array };
const bases = new Map<Pose, Base>();
function base(p: Pose): Base {
  let b = bases.get(p);
  if (!b) {
    const f = FIGURES[p], pos = Float32Array.from(new Int16Array(bytes(f.p)), (v) => v / 8000), idx = new Uint16Array(bytes(f.i));
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    b = { pos, idx, part: new Uint8Array(bytes(f.l)), normal: g.attributes.normal.array as Float32Array };
    bases.set(p, b);
  }
  return b;
}
const SKIN = [0xe0ac8c, 0xc98d68, 0x8a5a3c, 0xf0c3a4], HAIR = [0x2a1c14, 0x4a2f1c, 0x14110f, 0x8a6a42, 0x6b655f];
const TOPS = [0x35507a, 0x7a2f33, 0x2f5b4a, 0x4b4b52, 0x8a7a5c, 0x1f2430, 0x6a4a78], LEGS = [0x20242f, 0x2c3f5e, 0x17181b, 0x4a4438];
/** The same seed always gives the same person. */
export const seedOf = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

function geometry(p: Pose, colours?: number[]) {
  const b = base(p), g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(b.pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(b.normal, 3)); g.setIndex(new THREE.BufferAttribute(b.idx, 1));
  if (colours) {
    const pal = colours.map((c) => new THREE.Color(c)), out = new Float32Array(b.part.length * 3);
    b.part.forEach((k, i) => pal[k].toArray(out, i * 3));
    g.setAttribute("color", new THREE.BufferAttribute(out, 3));
  }
  return g;
}
export function person(seed: number, pose: Pose = seed % 2 ? "woman" : "man") {
  const pick = (a: number[], n: number) => a[(seed >>> n) % a.length];
  const g = geometry(pose, [pick(SKIN, 3), pick(HAIR, 5), pick(TOPS, 2), pick(LEGS, 7), 0x171514, 0x1b1a1e]);
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }));
}
/** A see-through figure that glows at its edges and fades out towards the ground. */
export function ghostPerson(pose: Pose = "lady", strength = 1) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { k: { value: strength }, c: { value: new THREE.Color(0xbcd4ff) } },
    vertexShader: "varying vec3 n; varying vec3 v; varying float y; void main(){ y = position.y; vec4 mv = modelViewMatrix * vec4(position,1.0); n = normalize(normalMatrix*normal); v = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }",
    fragmentShader: "uniform float k; uniform vec3 c; varying vec3 n; varying vec3 v; varying float y; void main(){ float d = max(0.0, dot(normalize(n), normalize(v))); float lit = 0.22 + 0.35*max(0.0, dot(normalize(n), normalize(vec3(-0.4,0.7,0.6)))) + 0.7*pow(1.0-d, 2.0); gl_FragColor = vec4(c * lit * k * smoothstep(-0.05, 0.75, y), 1.0); }",
  });
  const o = new THREE.Mesh(geometry(pose), m); o.castShadow = false;
  return o;
}
