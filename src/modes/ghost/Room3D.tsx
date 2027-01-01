// 3D view of the set-up: the room, the viewer, the pane, the hidden source and projector, and the ghost
// standing where the illusion appears. "eye" puts the camera in the viewer's head; with a photo from the
// audience's view, that photo becomes the background so you see the ghost in your own room.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { mediaInfo } from "../../store/db";
import { drawnVideo } from "../../media/play";
import type { GhostAuto } from "../../store/session";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { disposeAll, label, metres, projectorModel, rounded, savePicture, surface } from "../../three/look";
import { EYE, person } from "../../three/people";
import { rig, seatMap, spaceOf, type Rig, type V3 } from "./auto";
import { roomApi } from "./roomApi";

const texCache = new Map<string, Promise<{ tex: THREE.Texture; aspect: number } | null>>();
function loadTex(id: string) {
  if (!texCache.has(id)) texCache.set(id, (async () => {
    const m = await mediaInfo(id);
    if (!m) return null;
    if (m.kind === "video") {
      const v = drawnVideo(m.url, id);
      await new Promise((ok) => { if (v.readyState >= 1) ok(null); else v.onloadedmetadata = () => ok(null); setTimeout(ok, 3000); });
      const tex = new THREE.VideoTexture(v); tex.colorSpace = THREE.SRGBColorSpace;
      return { tex, aspect: (v.videoWidth || 9) / (v.videoHeight || 16) };
    }
    const tex = await new THREE.TextureLoader().loadAsync(m.url); tex.colorSpace = THREE.SRGBColorSpace;
    const img = tex.image as HTMLImageElement;
    return { tex, aspect: (img.width || 1) / (img.height || 1) };
  })());
  return texCache.get(id)!;
}

/** A soft glowing figure, until a ghost clip is chosen. */
let placeholder: THREE.CanvasTexture | null = null;
function placeholderTex() {
  if (placeholder) return placeholder;
  const c = Object.assign(document.createElement("canvas"), { width: 128, height: 256 }), x = c.getContext("2d")!;
  x.filter = "blur(6px)";
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "rgba(200,230,255,0.95)"); g.addColorStop(1, "rgba(200,230,255,0)");
  x.fillStyle = g;
  x.beginPath(); x.arc(64, 44, 22, 0, 7); x.fill();
  x.beginPath(); x.moveTo(30, 78); x.quadraticCurveTo(64, 62, 98, 78); x.lineTo(108, 250); x.lineTo(20, 250); x.closePath(); x.fill();
  placeholder = new THREE.CanvasTexture(c); placeholder.colorSpace = THREE.SRGBColorSpace;
  return placeholder;
}

/** A flat quad through 4 corners (BL, BR, TR, TL) with its picture the right way round. */
function quad(cs: V3[], mat: THREE.Material, uvs = [0, 0, 1, 0, 1, 1, 0, 1]) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(cs.flatMap((c) => [c.x, c.y, c.z]), 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}
/** The plan is drawn with x to the viewer's right; three.js has it to their left. Turn the plan round so left is left. */
function turned(r: Rig, w: number): Rig {
  const f = <T extends { x: number }>(v: T): T => ({ ...v, x: w - v.x }), q = <T extends { corners: V3[] }>(o: T): T => ({ ...o, corners: o.corners.map(f) });
  return { ...r, eye: f(r.eye), d: { x: -r.d.x, z: r.d.z }, p: { x: -r.p.x, z: r.p.z }, ghost: { ...q(r.ghost), base: f(r.ghost.base) }, pane: q(r.pane), source: q(r.source), blocker: r.blocker && q(r.blocker), projector: r.projector && { ...r.projector, pos: f(r.projector.pos), aim: f(r.projector.aim) } };
}
const SEAT = { good: "rgba(70,220,120,.85)", part: "rgba(245,190,70,.7)", kit: "rgba(240,80,80,.7)", none: "rgba(0,0,0,0)" };

export function Room3D({ a, mediaId, mode, nits }: { a: GhostAuto; mediaId?: string; mode: "3d" | "eye"; nits: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const api = useRef<{ build: () => void } | null>(null);
  const live = useRef({ a, mediaId, mode, nits });
  live.current = { a, mediaId, mode, nits };

  useEffect(() => {
    const el = wrap.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.01, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.62;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const sky = new THREE.HemisphereLight(0xdfe6f5, 0x6b6055, 1); scene.add(sky);
    const lamp = new THREE.SpotLight(0xffe2b8, 1, 0, 1.05, 0.9, 2); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.normalBias = 0.02; lamp.shadow.bias = -0.0003; lamp.shadow.radius = 5;
    scene.add(lamp, lamp.target);
    let content = new THREE.Group(); scene.add(content);
    let seen = () => {};
    let lastKey = "", lastMode = "", home = new THREE.Vector3();
    const shared = new Set<THREE.Texture>([placeholderTex()]); // pictures kept between rebuilds

    const build = () => {
      const { a, mediaId, mode } = live.current;
      const s = spaceOf(a.space), r = turned(rig(a), s.room.w);
      scene.remove(content);
      content.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined; if (m?.map && [...shared].includes(m.map)) m.map = null; });
      disposeAll(content);
      content = new THREE.Group(); scene.add(content);
      const { w, d, h } = s.room, std = (color: number, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
      const photoEye = mode === "eye" && !!a.photoId, box = s.box;
      scene.background = new THREE.Color(0x07080a);
      const room = new THREE.Group(); content.add(room);
      room.visible = !photoEye;
      const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.castShadow = o.receiveShadow = true; room.add(o); return o; };

      // light: working light for looking around; the real level for the viewer's view
      const lux = mode === "eye" ? a.lux ?? 5 : 160, unit = 1 / 26;
      const open = 1 / (0.55 + (lux * 0.11) / 40); // eyes adjust to the room
      sky.intensity = lux * unit * (mode === "eye" ? 0.75 : 0.6); scene.environmentIntensity = Math.min(0.5, lux * 0.003);
      renderer.toneMappingExposure = open;
      const mid = box ? new THREE.Vector3(box.x, 0, box.z0) : new THREE.Vector3(w / 2, 0, d * 0.5), up = box ? 1.5 : h - 0.15;
      lamp.position.set(mid.x + (box ? 0.5 : w * 0.12), up, mid.z - (box ? 0.5 : d * 0.18)); lamp.target.position.copy(mid); lamp.intensity = lux * unit * up * up * 1.1;
      scene.backgroundIntensity = photoEye ? Math.min(1, 0.22 + lux / 90) : 1;

      if (!box) {
        put(new THREE.PlaneGeometry(w, d), surface("boards", w, d, 1.1, { roughness: 0.55 }), w / 2, 0, d / 2, 0, -Math.PI / 2);
        const pub = !!s.stage, wallMat = (len: number) => surface("plaster", len, h, 2.5, { color: pub ? 0x4c6157 : 0xb9b4aa, roughness: 0.95 });
        const back = put(new THREE.PlaneGeometry(w, h), pub ? surface("brick", w, h, 1.75) : wallMat(w), w / 2, h / 2, d, Math.PI);
        put(new THREE.PlaneGeometry(d, h), wallMat(d), 0, h / 2, d / 2, Math.PI / 2); put(new THREE.PlaneGeometry(d, h), wallMat(d), w, h / 2, d / 2, -Math.PI / 2);
        const trim = std(pub ? 0x2a1c14 : 0xe6e2da, 0.5), high = pub ? 0.95 : 0.11; // dark panelling in the pub, skirting at home
        put(new THREE.BoxGeometry(0.02, high, d), trim, 0.01, high / 2, d / 2); put(new THREE.BoxGeometry(0.02, high, d), trim, w - 0.01, high / 2, d / 2);
        if (!pub) put(new THREE.BoxGeometry(w, high, 0.02), trim, w / 2, high / 2, d - 0.01);
        if (a.photoId) loadTex(a.photoId).then((t) => { if (t && back.parent === room) { (back.material as THREE.Material).dispose(); back.material = new THREE.MeshStandardMaterial({ map: t.tex }); } });
        if (s.stage) {
          const sd = d - s.stage.z0, sh = s.stage.h;
          put(new THREE.BoxGeometry(w, sh, sd), std(0x121214), w / 2, sh / 2 - 0.002, (d + s.stage.z0) / 2); put(new THREE.PlaneGeometry(w, sd), surface("deck", w, sd, 1.2, { roughness: 0.6 }), w / 2, sh, (d + s.stage.z0) / 2, 0, -Math.PI / 2);
          put(new THREE.BoxGeometry(w, 0.03, 0.03), std(0xb9bec7, 0.3, 1), w / 2, sh, s.stage.z0);
        }
      } else {
        // a wooden box with an open front, black inside, on a real table
        const y0 = -0.74, tz = 0.5;
        put(new THREE.PlaneGeometry(5, 5), surface("boards", 5, 5, 1.1, { color: 0x9a8f86, roughness: 0.6 }), w / 2, y0, 0.8, 0, -Math.PI / 2);
        put(rounded(1.3, 0.035, 0.8), surface("wood", 2, 1, 1, { roughness: 0.4 }), w / 2, -0.019, tz + 0.4);
        for (const x of [-0.58, 0.58]) for (const z of [0.06, 0.74]) put(new THREE.BoxGeometry(0.05, 0.7, 0.05), std(0x3f2817, 0.5), w / 2 + x, -0.387, tz + z);
        const t = 0.006, out = surface("wood", 1, 1, 1.5, { roughness: 0.45 }), black = std(0x08080a, 0.97), zc = box.z0 + box.d / 2;
        const wallOf = (bw: number, bh: number, bd: number, x: number, y: number, z: number, inX: number, inZ: number) => { put(new THREE.BoxGeometry(bw, bh, bd), out, x, y, z); put(new THREE.BoxGeometry(bw * (inX ? 0.3 : 0.99), bh * 0.99, bd * (inZ ? 0.3 : 0.99)), black, x + (inX * bw) / 2, y, z + (inZ * bd) / 2); };
        wallOf(t, box.h, box.d, box.x - box.w / 2 - t / 2, box.h / 2, zc, 1, 0); wallOf(t, box.h, box.d, box.x + box.w / 2 + t / 2, box.h / 2, zc, -1, 0); wallOf(box.w + 2 * t, box.h, t, box.x, box.h / 2, box.z0 + box.d + t / 2, 0, -1);
        put(new THREE.PlaneGeometry(box.w, box.d), black, box.x, 0.0008, zc, 0, -Math.PI / 2);
        if (mode === "eye") put(new THREE.BoxGeometry(box.w + 2 * t, t, box.d), out, box.x, box.h + t / 2, zc); // lid off in 3D so you can see in
        if (a.photoId) loadTex(a.photoId).then((p) => { if (p && room.parent) put(new THREE.PlaneGeometry(box.w * 0.98, box.h * 0.98), new THREE.MeshBasicMaterial({ map: p.tex }), box.x, box.h / 2, box.z0 + box.d - 0.003, Math.PI); });
      }

      // the viewer, with their eyes exactly where the sums put them
      const tags: [string, THREE.Vector3][] = [], at = (v: V3) => new THREE.Vector3(v.x, v.y, v.z);
      const middle = (cs: V3[]) => cs.reduce<THREE.Vector3>((m, c) => m.add(at(c)), new THREE.Vector3()).multiplyScalar(0.25);
      if (mode !== "eye") {
        const pose = a.seated ? "sit" as const : "man" as const, seat = new THREE.Group(), man = person(4210, pose);
        man.castShadow = man.receiveShadow = true; seat.add(man); seat.position.set(r.eye.x, r.eye.y - EYE[pose], r.eye.z); seat.rotation.y = Math.atan2(r.d.x, r.d.z); room.add(seat);
        if (a.seated) {
          const wood = std(0x3a2a1e, 0.5), leg = (x: number, lh: number, z: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.03, lh, 0.03), wood); o.position.set(x, lh / 2, z); o.castShadow = true; seat.add(o); };
          const pad = new THREE.Mesh(rounded(0.42, 0.03, 0.42), wood); pad.position.set(0, 0.43, -0.06); const rest = new THREE.Mesh(rounded(0.38, 0.14, 0.02), wood); rest.position.set(0, 0.8, -0.255); seat.add(pad, rest);
          for (const x of [-0.19, 0.19]) { leg(x, 0.42, 0.13); leg(x, 0.9, -0.25); }
        }
        const sightGeo = new THREE.BufferGeometry().setFromPoints([at(r.eye), new THREE.Vector3(r.ghost.base.x, r.ghost.bottom + r.ghost.h / 2, r.ghost.base.z)]);
        room.add(new THREE.Line(sightGeo, new THREE.LineDashedMaterial({ color: 0xf5b04c, dashSize: 0.08, gapSize: 0.06 })).computeLineDistances());
        tags.push([`Viewer · ${metres(r.dist)} from the ghost`, at(r.eye).add(new THREE.Vector3(0, box ? 0.16 : 0.28, 0))]);
        if (a.seats && !box) { // green where the trick works
          const m = seatMap(a), c = Object.assign(document.createElement("canvas"), { width: m.nx * 8, height: m.nz * 8 }), x = c.getContext("2d")!;
          m.cells.forEach((k, i) => { x.fillStyle = SEAT[k]; x.beginPath(); x.roundRect((i % m.nx) * 8 + 0.7, Math.floor(i / m.nx) * 8 + 0.7, 6.6, 6.6, 2); x.fill(); });
          const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false;
          const o = quad([{ x: w, y: 0.012, z: 0 }, { x: 0, y: 0.012, z: 0 }, { x: 0, y: 0.012, z: m.depth }, { x: w, y: 0.012, z: m.depth }], new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); room.add(o);
        }
      }

      // the hidden kit: source, projector, black flat
      const ghostUV = (cs: V3[]) => {
        // u runs to the viewer's right, so the picture is never mirrored
        const right = { x: -r.d.z, z: r.d.x }, c = r.ghost.base;
        return cs.flatMap((p, i) => [((p.x - c.x) * right.x + (p.z - c.z) * right.z) / r.ghost.w + 0.5, i < 2 ? 0 : 1]);
      };
      const srcMat = new THREE.MeshBasicMaterial({ color: 0xffffff, map: placeholderTex(), transparent: true, opacity: 0.9, side: THREE.DoubleSide });
      const src = quad(r.source.corners, srcMat, r.kind === "side" ? (a.side > 0 ? undefined : [1, 0, 0, 0, 0, 1, 1, 1]) : undefined); room.add(src);
      tags.push([r.source.label, middle(r.source.corners).add(new THREE.Vector3(0, r.kind === "side" ? r.source.h / 2 : 0.02, 0))]);
      if (r.kind === "flat") { // the phone itself
        const c = middle(r.source.corners), ph = new THREE.Mesh(rounded(r.source.w + 0.008, 0.008, r.source.h + 0.012, 0.004), std(0x17181c, 0.3, 0.6)); ph.position.copy(c).y -= 0.0055; ph.rotation.y = Math.atan2(r.d.x, r.d.z); room.add(ph); src.position.y += 0.0012;
      } else { // a frame and feet to hold the rear-projection screen up
        const bar = (p: V3, q: V3, k = 0.016) => { const A = at(p), B = at(q), o = new THREE.Mesh(new THREE.CylinderGeometry(k, k, A.distanceTo(B), 10), std(0x1a1b1e, 0.5)); o.position.copy(A).lerp(B, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); o.castShadow = true; room.add(o); };
        r.source.corners.forEach((c, i) => bar(c, r.source.corners[(i + 1) % 4]));
      }
      const srcBack = quad(r.source.corners, new THREE.MeshBasicMaterial({ color: r.kind === "side" ? 0xdddddd : 0x050505, side: THREE.DoubleSide, transparent: true, opacity: r.kind === "side" ? 0.25 : 1 }));
      srcBack.position.y -= 0.001; room.add(srcBack);
      if (r.projector) {
        const pj = projectorModel(); pj.traverse((o) => { o.castShadow = true; });
        pj.position.set(r.projector.pos.x, r.projector.pos.y - 0.085, r.projector.pos.z);
        const floorY = r.ghost.bottom, tall = r.projector.pos.y - 0.085 - floorY; // a stand to hold it at the right height
        if (tall > 0.05) { put(rounded(0.46, 0.025, 0.38), std(0x24262b, 0.5), pj.position.x, pj.position.y - 0.013, pj.position.z); put(new THREE.CylinderGeometry(0.02, 0.02, tall - 0.03, 12), std(0x24262b, 0.5), pj.position.x, floorY + tall / 2 - 0.015, pj.position.z); put(new THREE.CylinderGeometry(0.16, 0.18, 0.02, 24), std(0x24262b, 0.5), pj.position.x, floorY + 0.01, pj.position.z); }
        tags.push([`Projector · ${metres(r.projector.throw)} behind the screen`, at(r.projector.pos).add(new THREE.Vector3(0, 0.22, 0))]);
        pj.lookAt(r.projector.aim.x, r.projector.aim.y - 0.085, r.projector.aim.z); room.add(pj);
        const beam = new THREE.BufferGeometry();
        const P = r.projector.pos, C = r.source.corners;
        // four thin triangles from the lens to the screen's edges
        beam.setAttribute("position", new THREE.Float32BufferAttribute(
          [[0, 1], [1, 2], [2, 3], [3, 0]].flatMap(([i, j]) => [P.x, P.y, P.z, C[i].x, C[i].y, C[i].z, C[j].x, C[j].y, C[j].z]), 3));
        room.add(new THREE.Mesh(beam, new THREE.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })));
      }
      if (r.blocker) { const b = quad(r.blocker.corners, box ? surface("wood", 1, 1, 1.5, { roughness: 0.45, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: 0x0c0c0e, side: THREE.DoubleSide, roughness: 0.95 })); b.castShadow = true; room.add(b); if (r.kind === "side") tags.push(["Black flat", middle(r.blocker.corners)]); }

      // pane: real glass, and the only place the ghost can be seen
      const pane = quad(r.pane.corners, new THREE.MeshPhysicalMaterial({ color: 0xcfeaff, transparent: true, opacity: photoEye ? 0 : 0.07, roughness: 0.02, clearcoat: 1, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false }));
      pane.renderOrder = 4; content.add(pane);
      const hole = quad(r.pane.corners, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
      hole.renderOrder = 2; content.add(hole);
      if (!photoEye) {
        const c = r.pane.corners.map(at), k = box ? 0.0015 : 0.008;
        if (mode !== "eye") c.forEach((p, i) => { const q = c[(i + 1) % 4], e = new THREE.Mesh(new THREE.CylinderGeometry(k, k, p.distanceTo(q), 8), new THREE.MeshBasicMaterial({ color: 0x7fd6ff })); e.position.copy(p).lerp(q, 0.5); e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()); content.add(e); });
        tags.push([`Pane ${metres(r.pane.w)} × ${metres(r.pane.h)}`, at(r.pane.corners[box ? 0 : 1]).lerp(at(r.pane.corners[box ? 3 : 0]), box ? 0.55 : 0.1)]);
      }

      // the ghost: a reflection, so it stands still behind the glass and vanishes when you look past the pane
      const power = mode === "eye" ? Math.min(6, nits * unit) : 2.2 / open / 1.6;
      const gMat = new THREE.MeshBasicMaterial({ map: placeholderTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: !!box && mode === "eye" ? false : true, side: THREE.DoubleSide, color: new THREE.Color().setScalar(power), stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc });
      const ghost = quad(r.ghost.corners, gMat, ghostUV(r.ghost.corners)); ghost.renderOrder = 3; content.add(ghost);
      const pn = new THREE.Plane().setFromCoplanarPoints(...(r.pane.corners.slice(0, 3).map(at) as [THREE.Vector3, THREE.Vector3, THREE.Vector3])), front = Math.sign(pn.distanceToPoint(at(r.eye)));
      seen = () => { ghost.visible = Math.sign(pn.distanceToPoint(camera.position)) === front; }; // nobody sees a reflection from behind the glass
      const hintMat = new THREE.MeshBasicMaterial({ map: placeholderTex(), transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      if (mode !== "eye") { const faint = quad(r.ghost.corners, hintMat, ghostUV(r.ghost.corners)); faint.renderOrder = 3; content.add(faint); tags.push([`Ghost appears here · ${metres(r.ghost.h)} tall`, new THREE.Vector3(r.ghost.base.x, r.ghost.bottom + r.ghost.h + (box ? 0.02 : 0.1), r.ghost.base.z)]); }
      if (mode !== "eye" && a.names !== false) for (const [text, p] of tags) { const t = label(text, 0.025); t.position.copy(p); content.add(t); }
      if (mediaId) loadTex(mediaId).then((t) => {
        if (!t || live.current.mediaId !== mediaId) return;
        shared.add(t.tex); gMat.map = t.tex; gMat.needsUpdate = true; hintMat.map = t.tex; hintMat.needsUpdate = true;
        srcMat.map = t.tex; srcMat.needsUpdate = true;
      });

      // camera
      const gc = new THREE.Vector3(r.ghost.base.x, r.ghost.bottom + r.ghost.h / 2, r.ghost.base.z);
      if (mode === "eye") {
        controls.enabled = false;
        camera.position.set(r.eye.x, r.eye.y, r.eye.z);
        camera.lookAt(gc);
        camera.fov = s.box ? 40 : 55;
        if (photoEye) loadTex(a.photoId!).then((t) => {
          if (!t || live.current.mode !== "eye") return;
          // cover the screen with the photo without stretching it
          const view = el.clientWidth / Math.max(1, el.clientHeight), tex = t.tex.clone();
          tex.needsUpdate = true;
          if (t.aspect > view) { tex.repeat.set(view / t.aspect, 1); tex.offset.set((1 - view / t.aspect) / 2, 0); }
          else { tex.repeat.set(1, t.aspect / view); tex.offset.set(0, (1 - t.aspect / view) / 2); }
          scene.background = tex;
        });
      } else if (lastMode !== mode || lastKey.split("|")[0] !== a.space) {
        controls.enabled = true;
        // from above the audience end, inside the side walls, looking towards the ghost
        const span = Math.max(w, d);
        const tgt = s.box ? new THREE.Vector3(s.box.x, 0.08, s.box.z0 + s.box.d / 2) : new THREE.Vector3(w / 2, 0.9, d * 0.55);
        controls.target.copy(tgt);
        if (s.box) camera.position.set(s.box.x - 0.3, 0.17, s.box.z0 - 0.42);
        else camera.position.set(w * 0.8, h + span * 0.3, -span * 0.45);
        home = camera.position.clone();
        camera.fov = 50;
      }
      camera.updateProjectionMatrix();
      lastMode = mode; lastKey = `${a.space}|`;
    };
    api.current = { build };
    roomApi.look = (v) => {
      const { a } = live.current, s = spaceOf(a.space), r = turned(rig(a), s.room.w), g = new THREE.Vector3(r.ghost.base.x, r.ghost.bottom + r.ghost.h / 2, r.ghost.base.z), { w, d, h } = s.room;
      if (v === "round") { camera.position.copy(home); controls.target.copy(s.box ? new THREE.Vector3(s.box.x, 0.08, s.box.z0 + s.box.d / 2) : new THREE.Vector3(w / 2, 0.9, d * 0.55)); }
      else if (v === "above") { camera.position.set(w / 2, s.box ? 1.5 : h + Math.max(w, d) * 0.95, (s.box ? s.box.z0 : d / 2) - 0.01); controls.target.set(w / 2, 0, s.box ? s.box.z0 : d / 2); }
      else if (r.projector) { // beside the hidden projector, looking back at the glass
        const p = r.projector.pos; camera.position.set(p.x - r.d.x * 0.25, p.y + 0.75, p.z - r.d.z * 0.25 + 0.5); controls.target.copy(g); }
      else { camera.position.set(g.x + 0.32, g.y + 0.32, g.z + (s.box ? 0.35 : 0.6)); controls.target.copy(g); }
      controls.update();
    };
    roomApi.save = () => { renderer.setPixelRatio(Math.min(4, 2400 / Math.max(el.clientWidth, el.clientHeight))); resize(); renderer.render(scene, camera); const done = savePicture(renderer.domElement, "peppers-ghost-3d.png"); renderer.setPixelRatio(Math.min(2, devicePixelRatio)); resize(); return done; };

    const resize = () => {
      const W = el.clientWidth, H = el.clientHeight;
      renderer.setSize(W, H); camera.aspect = W / Math.max(1, H); camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(() => { resize(); if (live.current.mode === "eye" && live.current.a.photoId) build(); });
    ro.observe(el); resize();
    build();
    let raf = 0;
    const loop = () => { raf = requestAnimationFrame(loop); if (controls.enabled) controls.update(); seen(); renderer.render(scene, camera); };
    loop();
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); pmrem.dispose(); roomApi.look = roomApi.save = undefined;
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); });
      renderer.dispose(); el.removeChild(renderer.domElement);
    };
  }, []);

  useEffect(() => { api.current?.build(); }, [JSON.stringify(a), mediaId, mode, nits]);
  return <div ref={wrap} className="stage ghost-3d" />;
}
