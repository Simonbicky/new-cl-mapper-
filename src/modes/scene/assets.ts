import * as THREE from "three";
import type { AssetKind } from "../../store/session";

export { ASSETS } from "./library";

const mat = (color: number, rough = 0.7, metal = 0.1) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const BLACK = mat(0x141416), METAL = mat(0x8a8f99, 0.35, 0.8), WOOD = mat(0x6b4a2f), GREY = mat(0x2b2e35), CHROME = mat(0xd8dbe0, 0.2, 1);

function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = h / 2, z = 0) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o;
}
function cyl(r: number, h: number, m: THREE.Material, x = 0, y = h / 2, z = 0, rx = 0) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), m); o.position.set(x, y, z); o.rotation.x = rx; return o;
}
/** A plane named "media" that the stage paints the item's video or photo onto. */
function mediaPlane(w: number, h: number, y: number, z: number) {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0x1a1d24 }));
  o.name = "media"; o.position.set(0, y, z); return o;
}

/** Simple, recognisable stand-ins in metres. The group's origin sits on the floor. */
export function buildMesh(kind: AssetKind): THREE.Group {
  const g = new THREE.Group();
  const add = (...o: THREE.Object3D[]) => g.add(...o);
  switch (kind) {
    case "stage": add(box(6, 0.4, 3.5, mat(0x1b1c20, 0.9)), box(6.02, 0.02, 3.52, mat(0x2a2c33), 0, 0.41)); break;
    case "truss": add(box(0.29, 3.2, 0.29, METAL, -2.2, 1.6), box(0.29, 3.2, 0.29, METAL, 2.2, 1.6), box(4.7, 0.29, 0.29, METAL, 0, 3.2)); break;
    case "speaker": add(box(0.55, 0.85, 0.45, BLACK), cyl(0.2, 0.03, GREY, 0, 0.5, 0.23, Math.PI / 2), cyl(0.07, 0.03, GREY, 0, 0.75, 0.23, Math.PI / 2)); break;
    case "amp": add(box(0.72, 0.55, 0.3, BLACK), box(0.62, 0.38, 0.01, mat(0x3a3a3a, 1), 0, 0.24, 0.155), box(0.72, 0.08, 0.3, mat(0x9a7b4f), 0, 0.51)); break;
    case "drums": {
      add(cyl(0.28, 0.45, mat(0x7a1f1f), 0, 0.3, 0, Math.PI / 2)); // kick on its side
      add(cyl(0.18, 0.16, CHROME, -0.45, 0.62, 0.3), cyl(0.16, 0.16, mat(0x7a1f1f), -0.18, 0.78, -0.05), cyl(0.16, 0.16, mat(0x7a1f1f), 0.18, 0.78, -0.05));
      add(cyl(0.22, 0.32, mat(0x7a1f1f), 0.5, 0.36, 0.25), cyl(0.012, 1, METAL, -0.7, 0.5, -0.1), cyl(0.012, 1.2, METAL, 0.75, 0.6, -0.2));
      add(cyl(0.22, 0.01, mat(0xc9a44a, 0.3, 1), -0.7, 1, -0.1), cyl(0.28, 0.01, mat(0xc9a44a, 0.3, 1), 0.75, 1.2, -0.2));
      break;
    }
    case "mic": add(cyl(0.15, 0.02, BLACK, 0, 0.01), cyl(0.012, 1.55, METAL), new THREE.Mesh(new THREE.SphereGeometry(0.035), GREY).translateY(1.58)); break;
    case "keyboard": add(box(0.04, 0.78, 0.04, METAL, -0.45, 0.39), box(0.04, 0.78, 0.04, METAL, 0.45, 0.39), box(1.25, 0.1, 0.32, BLACK, 0, 0.83), box(1.15, 0.015, 0.14, mat(0xeeeeee, 0.4), 0, 0.885, 0.06)); break;
    case "screen": add(box(0.04, 1.2, 0.04, METAL, -1.05, 0.6), box(0.04, 1.2, 0.04, METAL, 1.05, 0.6), box(2.16, 1.36, 0.04, BLACK, 0, 1.88), mediaPlane(2.04, 1.53 * 0.82, 1.88, 0.025)); break;
    case "frame": add(box(0.36, 0.46, 0.03, WOOD, 0, 1.4), mediaPlane(0.3, 0.4, 1.4, 0.017), box(0.04, 1.4, 0.04, BLACK, 0, 0.7, -0.03)); break;
    case "pane": {
      const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.18, roughness: 0, metalness: 0.2, side: THREE.DoubleSide });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), glass); p.position.set(0, 0.45, 0); p.rotation.x = -Math.PI / 4; add(p);
      add(box(1.24, 0.03, 0.03, METAL, 0, 0.03, 0.42), box(1.24, 0.03, 0.03, METAL, 0, 0.87, -0.42));
      break;
    }
    case "projector": add(box(0.4, 0.14, 0.31, mat(0xe8e8ea, 0.5)), cyl(0.04, 0.02, BLACK, 0.12, 0.09, 0.16, Math.PI / 2)); break;
    case "person": {
      const body = new THREE.MeshStandardMaterial({ color: 0xdfe6ff, transparent: true, opacity: 0.55, emissive: 0x334466 });
      add(new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.05, 6, 12), body).translateY(0.75), new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), body).translateY(1.62));
      break;
    }
  }
  g.userData.kind = kind;
  return g;
}
