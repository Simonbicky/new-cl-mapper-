import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mediaInfo } from "../../store/db";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { uid, type SceneItem, type SceneState, type Session } from "../../store/session";
import { mediaEl } from "../fx/paint";
import { LENS, label, metres, savePicture, surface } from "../../three/look";
import { cone, picture, PROJECTOR } from "../../three/optics";
import { EYE, seedOf } from "../../three/people";
import { ASSETS, sizeOf } from "./library";
import { drawGrid, drawMap } from "./mapPicture";
import { setHits, stageApi, type Hit } from "./readout";
import type { ModeProps } from "../types";
import { buildMesh } from "./assets";
import { drawnVideo, playEverything } from "../../media/play";
import { acquireLive, live as liveFeed, LIVE_ID, releaseLive, startLive } from "../../media/live";

const VIEWS = {
  audience: { pos: [0.5, 2.5, 8.2], target: [0, 1.15, -0.5] },
  front: { pos: [0, 1.4, 6], target: [0, 1.2, 0] },
  top: { pos: [0, 11, 0.01], target: [0, 0, 0] },
  side: { pos: [6.2, 2, 1.5], target: [0, 1, -0.5] },
} as const;
type View = NonNullable<SceneState["cam"]>["view"];

/** Room light in lux, how much of the stage lighting is up, and how far the "eye" opens in the dark. */
const LIGHTS = { dark: { lux: 8, rig: 0.07, open: 1.6 }, dim: { lux: 50, rig: 0.6, open: 1.3 }, bright: { lux: 300, rig: 1, open: 0.72 } };
const LUX = 1 / 190; // real lux to the light units used here
export const roomLux = (sc: SceneState) => LIGHTS[sc.lights ?? "dim"].lux;
const BACK = -3.2; // where the back wall stands (m)

const textures = new Map<string, THREE.Texture>();
const liveTex = new THREE.CanvasTexture(liveFeed.canvas);
liveTex.colorSpace = THREE.SRGBColorSpace;
const sceneVideos = new Set<HTMLVideoElement>();
async function textureFor(id: string): Promise<THREE.Texture | null> {
  if (id === LIVE_ID) { acquireLive(); if (liveFeed.status === "off") startLive(); return liveTex; }
  if (textures.has(id)) return textures.get(id)!;
  const info = await mediaInfo(id);
  if (!info) return null;
  const { url, kind } = info;
  let tex: THREE.Texture;
  if (kind === "video") {
    const v = drawnVideo(url, id);
    sceneVideos.add(v);
    tex = new THREE.VideoTexture(v);
  } else tex = await new THREE.TextureLoader().loadAsync(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  textures.set(id, tex);
  return tex;
}

/** A projector: a spotlight that carries a picture, with real brightness, spread and shadows. */
type Beam = { light: THREE.SpotLight; x: CanvasRenderingContext2D; tex: THREE.CanvasTexture; rect: [number, number, number, number]; haze: THREE.Mesh; drawn: string; at: number };
const SQ = 1024;

export function SceneStage({ session, update, perform, setFocusRight, toast, backdrop }: ModeProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const live = useRef({ sc: session.scene, perform, toast, session, backdrop });
  live.current = { sc: session.scene, perform, toast, session, backdrop };
  const api = useRef<{ sync: () => void; view: (v: View) => void; lockCamera: (on: boolean) => void } | null>(null);
  const set = (p: Partial<SceneState>) => update({ scene: { ...live.current.sc, ...p } });

  useEffect(() => {
    const el = wrap.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
        el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050608);
    scene.fog = new THREE.FogExp2(0x0a0b10, 0.045); // light haze, like a gig
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; // gives metal and glass something to reflect
    const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minDistance = 0.4; controls.maxDistance = 22;

    const sky = new THREE.HemisphereLight(0xc9d2ea, 0x55504a, 1); scene.add(sky);
    const key = new THREE.SpotLight(0xffe7c4, 110, 22, 0.55, 0.6, 1.4);
    key.position.set(2.5, 6.5, 6.5); key.target.position.set(0, 0.8, -0.8); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
    scene.add(key, key.target);
    const fill = new THREE.SpotLight(0xa9b8ff, 45, 22, 0.6, 0.8, 1.4);
    fill.position.set(-4, 5, 5); fill.target.position.set(0, 0.8, -0.8); scene.add(fill, fill.target);

    // the place: a floor and something behind
    const room = new THREE.Group(); scene.add(room);
    let place = "";
    const setPlace = (p: NonNullable<SceneState["place"]>) => {
      if (p === place) return; place = p;
      for (const o of [...room.children]) { room.remove(o); const m = o as THREE.Mesh; m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
      const floorMat = p === "drape" ? surface("cloth", 32, 32, 4, { color: 0x1a1b1f, roughness: 0.38, metalness: 0.15 })
        : p === "white" ? surface("boards", 32, 32, 1.1, { color: 0xb9aa9c, roughness: 0.5 })
        : p === "brick" ? surface("plaster", 32, 32, 5, { color: 0x6c6a68, roughness: 0.7 }) : surface("flags", 32, 32, 3.2, { roughness: 0.75 });
      const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 64), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; room.add(floor);
      const wall = (w: number, h: number, m: THREE.Material, x: number, y: number, z: number, ry = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.y = ry; o.receiveShadow = true; room.add(o); return o; };
      if (p === "drape") {
        const g = new THREE.CylinderGeometry(7.5, 7.5, 6, 560, 1, true, Math.PI * 0.62, Math.PI * 0.76), q = g.attributes.position;
        for (let i = 0; i < q.count; i++) { // pleats, uneven like real cloth, looser at the bottom
          const x = q.getX(i), z = q.getZ(i), a = Math.atan2(x, z), low = q.getY(i) < 0 ? 1.5 : 0.8;
          const k = 1 + 0.012 * low * (Math.sin(a * 150 + Math.sin(a * 23) * 2) + 0.35 * Math.sin(a * 331));
          q.setX(i, x * k); q.setZ(i, z * k);
        }
        g.computeVertexNormals();
        const o = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0x14141a, roughness: 0.95, sheen: 1, sheenColor: new THREE.Color(0x3a3a4c), sheenRoughness: 0.5, side: THREE.BackSide }));
        o.position.set(0, 3, 1.5); o.receiveShadow = true; room.add(o);
      } else if (p === "station") {
        const m = new THREE.MeshStandardMaterial({ roughness: 1, color: 0x000000 }), W = 11;
        const o = wall(W, 6, m, 0, 3, BACK);
        new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}library/platform-night.jpg`, (t) => {
          if (place !== "station") return t.dispose();
          t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
          const h = (W * t.image.height) / t.image.width;
          o.geometry.dispose(); o.geometry = new THREE.PlaneGeometry(W, h); o.position.y = h / 2 - h * 0.17; // the platform in the picture meets the floor
          m.map = t; m.emissiveMap = t; m.color.set(0xffffff); m.emissive.set(0xffffff); m.emissiveIntensity = 0.32; m.needsUpdate = true;
        });
      } else {
        const W = 12, H = 3.6, mat = (w: number) => (p === "white" ? surface("plaster", w, H, 3, { color: 0xffffff, roughness: 0.95 }) : surface("brick", w, H, 1.75, { roughness: 0.95 }));
        wall(W, H, mat(W), 0, H / 2, BACK); wall(9, H, mat(9), -W / 2, H / 2, BACK + 4.5, Math.PI / 2); wall(9, H, mat(9), W / 2, H / 2, BACK + 4.5, -Math.PI / 2);
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, 0.02), new THREE.MeshStandardMaterial({ color: p === "white" ? 0xe9e7e2 : 0x1c1b1a, roughness: 0.5 })); skirt.position.set(0, 0.06, BACK + 0.012); skirt.receiveShadow = true; room.add(skirt);
      }
    };
    // a soft reflection in the floor, as a polished stage or wet platform has
    const shine = new Reflector(new THREE.CircleGeometry(9, 48), { textureWidth: 384, textureHeight: 384, clipBias: 0.003, multisample: 0, shader: {
      name: "Shine", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, k: { value: 0.16 } },
      vertexShader: "uniform mat4 textureMatrix; varying vec4 u; varying vec3 w; void main(){ u = textureMatrix * vec4(position,1.0); vec4 q = modelMatrix*vec4(position,1.0); w = q.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * q; }",
      fragmentShader: "uniform sampler2D tDiffuse; uniform float k; varying vec4 u; varying vec3 w; void main(){ vec2 p = u.xy/u.w; vec3 s = vec3(0.0); float t = 0.0; for(int x=-2;x<=2;x++) for(int y=-3;y<=3;y++){ float g = exp(-float(x*x)*0.3-float(y*y)*0.16); s += min(texture2D(tDiffuse, p + vec2(float(x)*0.0035, float(y)*0.0042)).rgb, vec3(1.5))*g; t += g; } float graze = pow(1.0 - abs(normalize(w).y), 2.5); gl_FragColor = vec4(s/t * k * (0.25 + 1.6*graze), 1.0); }",
    } });
    shine.rotation.x = -Math.PI / 2; shine.position.y = 0.004; shine.raycast = () => {};
    const shineMat = shine.material as THREE.ShaderMaterial; shineMat.transparent = true; shineMat.blending = THREE.AdditiveBlending; shineMat.depthWrite = false; scene.add(shine);
    const grid = new THREE.GridHelper(20, 40, 0x2a2e37, 0x14161b); grid.position.y = 0.002;
    (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.5;
    scene.add(grid);
    const items = new THREE.Group(); scene.add(items);
    const notes = new THREE.Group(); scene.add(notes);
    const selBox = new THREE.BoxHelper(new THREE.Object3D(), 0xf5b04c); selBox.visible = false; scene.add(selBox);

    const beamMat = (c: number, soft = 0.22) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { color: { value: new THREE.Color(c) } },
      vertexShader: "varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }",
      fragmentShader: `uniform vec3 color; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN, vV)), 1.6); gl_FragColor = vec4(color * edge * ${soft.toFixed(2)} * pow(vY, 1.3), 1.0); }`,
    });
    const beams: THREE.SpotLight[] = [];
    function addBeam(head: THREE.Object3D, color: number) {
      // shortcut: lights are shared across every truss lamp up to 8, then beams only (phones slow down with many lights)
      const len = 3.4;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, len, 32, 1, true), beamMat(color));
      cone.position.set(0, -0.28 - len / 2, 0.45); cone.rotation.x = -0.28; cone.raycast = () => {};
      cone.name = "haze"; head.add(cone);
      if (beams.length < 8) {
        const s = new THREE.SpotLight(color, 26, 9, 0.32, 0.5, 1.2);
        s.position.set(0, -0.28, 0); s.target.position.set(0, -3, 1); head.add(s, s.target); beams.push(s);
      }
    }
    // ---- projectors
    const projectors = new Map<string, Beam>();
    const wall = Object.assign(document.createElement("canvas"), { width: 1024, height: 626 }), wallX = wall.getContext("2d")!, wallTex = new THREE.CanvasTexture(wall); // the Map on stage screens
    wallTex.colorSpace = THREE.SRGBColorSpace; wallTex.generateMipmaps = false; wallTex.minFilter = THREE.LinearFilter;
    let wallAt = 0;
    const shape = cone();
    function addProjector(o: THREE.Group, id: string) {
      if (projectors.size >= 2) return; // shortcut: each real projector costs a shadow pass and a texture, and phones only have 16 textures
      const c = Object.assign(document.createElement("canvas"), { width: SQ, height: SQ }), x = c.getContext("2d")!;
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
      const light = new THREE.SpotLight(0xffffff, 1, 0, 1, 0, 2); light.name = "throw"; light.map = tex; light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024); light.shadow.camera.near = 0.06; light.shadow.camera.far = 20; light.shadow.bias = -0.0006; light.shadow.normalBias = 0.01;
      light.position.set(LENS.x, LENS.y, LENS.z + 0.03); light.target.position.set(LENS.x, LENS.y, 2); o.add(light, light.target);
      // the beam you see in haze: four faint sides, brightest at the lens
      const g = new THREE.BufferGeometry(), hw = 0.5 / PROJECTOR.throwRatio, hh = hw / PROJECTOR.shape, L = 1, q = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]], pos: number[] = [], far: number[] = [];
      q.forEach(([x0, y0], i) => { const [x1, y1] = q[(i + 1) % 4]; pos.push(0, 0, 0, x0 * L, y0 * L, L, x1 * L, y1 * L, L); far.push(0, 1, 1); });
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("far", new THREE.Float32BufferAttribute(far, 1));
      const haze = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: "attribute float far; varying float f; void main(){ f = far; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader: "varying float f; void main(){ gl_FragColor = vec4(vec3(0.62,0.72,1.0) * 0.05 * pow(1.0-f, 1.4) , 1.0); }" }));
      haze.name = "haze"; haze.raycast = () => {}; haze.position.copy(light.position); o.add(haze);
      const w = shape.u * SQ, h = shape.v * SQ;
      projectors.set(id, { light, x, tex, rect: [(SQ - w) / 2, (SQ - h) / 2, w, h], haze, drawn: "", at: 0 });
    }
    const dropProjector = (id: string) => { const b = projectors.get(id); if (b) { b.tex.dispose(); b.light.dispose(); projectors.delete(id); } };
    /** Put this moment's picture in each projector. */
    const feed = (now: number) => {
      const { sc, session: ses, backdrop: bd } = live.current;
      if (now - wallAt > 50 && sc.items.some((i) => i.kind === "screen" && !i.mediaId && i.shows === "map")) { wallAt = now; if (bd) { wallX.fillStyle = "#000"; wallX.fillRect(0, 0, 1024, 626); } else drawMap(wallX, ses, 0, 0, 1024, 626); wallTex.needsUpdate = true; }
      for (const [id, b] of projectors) {
        const it = sc.items.find((i) => i.id === id); if (!it || it.off) continue;
        const shows = it.mediaId ? "media" : bd || it.shows === "grid" || (!it.shows && !ses.frames.surfaces.length) ? "grid" : "map";
        if (shows === "grid" && b.drawn === "grid") continue;
        if (now - b.at < 40) continue; // 25 pictures a second is plenty for a preview
        const [x, y, w, h] = b.rect, c = b.x;
        if (shows === "media") {
          const el = it.mediaId === LIVE_ID ? liveFeed.canvas : mediaEl(it.mediaId!);
          const iw = !el ? 0 : "videoWidth" in el ? el.videoWidth : "naturalWidth" in el ? el.naturalWidth : el.width, ih = !el ? 0 : "videoHeight" in el ? el.videoHeight : "naturalHeight" in el ? el.naturalHeight : el.height;
          if (!el || !iw || !ih) continue;
          const key = `${it.mediaId}:${iw}`; if (el instanceof HTMLImageElement && b.drawn === key) continue;
          const k = Math.min(w / iw, h / ih); c.fillStyle = "#000"; c.fillRect(0, 0, SQ, SQ); c.drawImage(el, x + (w - iw * k) / 2, y + (h - ih * k) / 2, iw * k, ih * k); b.drawn = key;
        } else { c.fillStyle = "#000"; c.fillRect(0, 0, SQ, SQ); if (shows === "grid") drawGrid(c, x, y, w, h); else drawMap(c, ses as Session, x, y, w, h); b.drawn = shows; }
        b.at = now; b.tex.needsUpdate = true;
      }
    };
    /** Where each projector's picture lands, and the size tags. */
    const look = new THREE.Raycaster();
    const measure = () => {
      const { sc, perform: p } = live.current, hits: Record<string, Hit> = {};
      for (const o of [...notes.children]) { notes.remove(o); const m = o as THREE.Sprite; (m.material.map as THREE.Texture | undefined)?.dispose(); m.material.dispose(); }
      scene.updateMatrixWorld();
      const tag = (text: string, at: THREE.Vector3) => { const t = label(text); t.position.copy(at); notes.add(t); };
      for (const [id, b] of projectors) {
        const it = sc.items.find((i) => i.id === id); if (!it || it.off) continue;
        const from = b.light.getWorldPosition(new THREE.Vector3()), to = b.light.target.getWorldPosition(new THREE.Vector3()).sub(from).normalize();
        look.set(from, to); look.far = 20;
        const others = items.children.filter((o) => o.userData.id !== id && !["person", "seated", "ghost", "pane", "mic"].includes(o.userData.kind));
        const hit = look.intersectObjects([...room.children, ...others], true)[0];
        if (!hit) continue;
        const size = picture(hit.distance); hits[id] = { dist: hit.distance, ...size };
        b.haze.scale.setScalar(Math.min(hit.distance, 6));
        if (sc.sizes && !p) tag(`${metres(hit.distance)} away · picture ${metres(size.w)} × ${metres(size.h)}`, hit.point.clone().add(new THREE.Vector3(0, Math.min(size.h / 2, 1.2), 0)));
      }
      const told = new Set<string>();
      if (sc.sizes && !p) for (const it of sc.items) {
        if (it.kind === "projector") continue;
        const s = sizeOf(it.kind), same = `${it.kind}${it.scale}`; if (!s || told.has(same)) continue; told.add(same); // one tag for a row of matching items
        tag(`${ASSETS.find((a) => a.kind === it.kind)!.label} ${s.map((n) => metres(n * it.scale)).join(" × ")}`, new THREE.Vector3(it.x, (it.y ?? 0) + s[1] * it.scale + 0.12, it.z));
      }
      setHits(hits);
    };
    const objs = new Map<string, THREE.Group>();
    const sync = () => {
      const { sc, perform: p } = live.current;
      const seen = new Set<string>();
      for (const it of sc.items) {
        seen.add(it.id);
        let o = objs.get(it.id);
        if (!o || o.userData.kind !== it.kind) {
          if (o) { items.remove(o); dropProjector(it.id); }
          o = buildMesh(it.kind, seedOf(it.id)); o.userData.id = it.id; o.rotation.order = "YXZ";
          o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { const mat = (m as THREE.Mesh).material as THREE.Material; m.castShadow = !mat.transparent; m.receiveShadow = true; m.userData.itemId = it.id; } });
          o.traverse((m) => { if (m.userData.lamp !== undefined) addBeam(m, m.userData.lamp); });
          if (it.kind === "projector") addProjector(o, it.id);
          objs.set(it.id, o); items.add(o);
        }
        o.position.set(it.x, it.y ?? 0, it.z); o.rotation.set(-((it.tilt ?? 0) * Math.PI) / 180, it.rot, 0); o.scale.setScalar(it.scale);
        const plane = o.getObjectByName("media") as THREE.Mesh | undefined;
        const showing = it.mediaId ?? (it.kind === "screen" && it.shows === "map" ? "map" : "");
        if (plane && o.userData.mediaId !== showing) {
          o.userData.mediaId = showing;
          const lit = (m: THREE.Material) => { if (plane.userData.own) (plane.material as THREE.Material).dispose(); plane.material = m; plane.userData.own = true; };
          plane.userData.card ??= plane.material;
          if (showing === "map") lit(new THREE.MeshBasicMaterial({ map: wallTex, color: new THREE.Color().setScalar(1.5) }));
          else if (!it.mediaId) { if (plane.userData.own) (plane.material as THREE.Material).dispose(); plane.material = plane.userData.card; plane.userData.own = false; }
          else { const id = it.mediaId; textureFor(id).then((t) => { if (t && o!.userData.mediaId === id) lit(new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color().setScalar(it.kind === "screen" ? 1.5 : 0.95) })); }); }
        }
      }
      for (const [id, o] of objs) if (!seen.has(id)) { dropProjector(id); items.remove(o); objs.delete(id); }
      const sel = sc.sel && objs.get(sc.sel);
      selBox.visible = !!sel && !p;
      if (sel) { // the light beam isn't part of the item's size
        const beam: [THREE.Object3D, THREE.Object3D][] = []; sel.traverse((m) => { if (m.name === "haze" && m.parent) beam.push([m, m.parent]); });
        beam.forEach(([m]) => m.removeFromParent()); selBox.setFromObject(sel); beam.forEach(([m, q]) => q.add(m));
      }
      grid.visible = !p && !live.current.backdrop && !!(sc.add || sc.sel);
      setPlace(sc.place ?? "drape");
      const L = LIGHTS[sc.lights ?? "dim"], rig = sc.place === "station" ? L.rig * 0.5 : L.rig;
      sky.intensity = L.lux * LUX * 1.6; key.intensity = 110 * rig; fill.intensity = 45 * rig; scene.environmentIntensity = 0.03 + 0.22 * rig;
      renderer.toneMappingExposure = L.open;
      (scene.fog as THREE.FogExp2).density = sc.noHaze ? 0 : 0.028; (scene.fog as THREE.FogExp2).color.setHex(sc.lights === "bright" ? 0x15161a : 0x08090d);
      items.traverse((m) => { if (m.name === "haze") m.visible = !sc.noHaze; });
      for (const [id, b] of projectors) {
        const it = sc.items.find((i) => i.id === id)!, on = !it.off;
        b.light.visible = on; b.haze.visible = on && !sc.noHaze; b.light.angle = shape.angle;
        b.light.intensity = on ? picture(1).lux * LUX : 0; // lux at 1 m, and it falls off with distance as the picture grows
        const lens = objs.get(id)?.getObjectByName("lens") as THREE.Mesh | undefined; if (lens) (lens.material as THREE.MeshPhysicalMaterial).emissiveIntensity = on ? 4 : 0;
      }
      measure();
    };
    const view = (v: View) => {
      const { sc } = live.current; camera.fov = 48;
      if (v === "projector" || v === "person") {
        const pick = (ks: string[]) => { const s = sc.items.find((i) => i.id === sc.sel); return s && ks.includes(s.kind) ? s : sc.items.filter((i) => ks.includes(i.kind)).sort((a, b) => b.z - a.z)[0]; };
        const it = v === "projector" ? pick(["projector"]) : pick(["person", "seated"]), o = it && objs.get(it.id);
        if (!it || !o) { live.current.toast?.(v === "projector" ? "Add a projector first" : "Add a person first"); return; }
        o.updateMatrixWorld();
        const eye = v === "projector" ? new THREE.Vector3(LENS.x, LENS.y, LENS.z + 0.12) : new THREE.Vector3(0, it.kind === "seated" ? EYE.sit : EYE.man, 0.16);
        camera.position.copy(o.localToWorld(eye.clone()));
        const ahead = o.localToWorld(eye.clone().add(new THREE.Vector3(0, v === "person" ? -0.12 : 0, 2.5)));
        controls.target.copy(ahead); if (v === "projector") camera.fov = (2 * Math.atan(0.5 / PROJECTOR.throwRatio / PROJECTOR.shape) * 180) / Math.PI;
        camera.updateProjectionMatrix(); controls.update(); return;
      }
      camera.updateProjectionMatrix();
      controls.target.fromArray(VIEWS[v].target as unknown as number[]);
      const a = el.clientWidth / Math.max(1, el.clientHeight), k = a < 1 ? 0.8 / a : 1; // step back on a portrait phone
      camera.position.fromArray(VIEWS[v].pos as unknown as number[]).sub(controls.target).multiplyScalar(k).add(controls.target); controls.update();
    };
    api.current = { sync, view, lockCamera: (on: boolean) => { controls.enabled = !on; } }; // Perform: triple-tap must not move the camera
    view("audience");
    sync();

    // pointer: tap an item to select, drag it across the floor, or tap the floor to place a new one
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    let drag: { id: string; off: THREE.Vector3; moved: boolean; x0: number; y0: number } | null = null;
    const cast = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
    };
    const floorPoint = () => ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    const onDown = (e: PointerEvent) => {
      if (live.current.perform) return;
      cast(e);
      const { sc } = live.current;
      if (sc.add) {
        const hit = ray.intersectObjects(items.children, true).find((h) => ["stage", "plinth", "table"].includes(h.object.parent?.userData.kind));
        const p = hit?.point ?? floorPoint();
        if (!p) return;
        const surface = hit ? hit.object.parent!.position.y + (sizeOf(hit.object.parent!.userData.kind)?.[1] ?? 0) * hit.object.parent!.scale.y : 0; // sit on top of a stage, box or table
        const item: SceneItem = { id: uid(), kind: sc.add, x: p.x, y: surface, z: p.z, rot: sc.add === "projector" || ((sc.add === "person" || sc.add === "seated") && p.z > 1.5) ? Math.PI : 0, scale: 1 }; // projectors and audience face the stage
        set({ items: [...sc.items, item], sel: item.id, add: undefined });
        live.current.toast?.("Added ✓ — drag it to move, or tap Controls to edit");
        return;
      }
      const hit = ray.intersectObjects(items.children, true).find((h) => h.object.userData.itemId);
      if (!hit) { drag = null; return; }
      const id = hit.object.userData.itemId as string, it = sc.items.find((i) => i.id === id)!;
      const fp = floorPoint();
      drag = { id, off: fp ? new THREE.Vector3(it.x - fp.x, 0, it.z - fp.z) : new THREE.Vector3(), moved: false, x0: e.clientX, y0: e.clientY };
      controls.enabled = false;
      if (sc.sel !== id) set({ sel: id });
    };
    const onMove = (e: PointerEvent) => {
      if (!drag) return;
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6 && !drag.moved) return;
      drag.moved = true;
      cast(e);
      const fp = floorPoint(); if (!fp) return;
      const { sc } = live.current;
      set({ items: sc.items.map((i) => (i.id === drag!.id ? { ...i, x: fp.x + drag!.off.x, z: fp.z + drag!.off.z } : i)) });
    };
    const onUp = (e: PointerEvent) => {
      if (!drag && !live.current.perform && !live.current.sc.add) {
        // a tap on empty space clears the selection; an orbit drag doesn't
        if (downAt) { // only a tap that started on the 3D view clears the selection, never a tap in the panel
          const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6;
          if (!moved && live.current.sc.sel) set({ sel: undefined });
        }
      }
      drag = null; downAt = null; controls.enabled = !live.current.perform;
    };
    let downAt: { x: number; y: number } | null = null;
    const rec = (e: PointerEvent) => { downAt = { x: e.clientX, y: e.clientY }; };
    renderer.domElement.addEventListener("pointerdown", rec);
    renderer.domElement.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    // ---- drawing: glow around bright things and a floor reflection, dropped one at a time if the device can't keep up
    const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    const glow = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.32, 0.65, 1.0);
    composer.addPass(new RenderPass(scene, camera)); composer.addPass(glow); composer.addPass(new OutputPass());
    let level = backdrop ? 2 : 0, slow = 0, frames = 0, lastT = 0;
    const ratio = () => (level >= 3 ? 1 : Math.min(2, devicePixelRatio));
    const size = (W: number, H: number, r: number) => { renderer.setPixelRatio(r); renderer.setSize(W, H); composer.setPixelRatio(r); composer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); };
    const draw = () => { shine.visible = level < 1; if (level < 2) composer.render(); else renderer.render(scene, camera); };
    let sized = "";
    stageApi.save = backdrop ? stageApi.save : async () => {
      const was = level, { clientWidth: W, clientHeight: H } = el, s = selBox.visible, g = grid.visible;
      level = 0; selBox.visible = grid.visible = false; size(W, H, Math.min(4, 2400 / Math.max(W, H))); draw();
      const done = savePicture(renderer.domElement, "tree-frames-3d.png"); // the picture is read before the next frame is drawn
      level = was; selBox.visible = s; grid.visible = g;
      const ok = await done; sized = ""; return ok;
    };
    let raf = 0;
    const loop = (now = 0) => {
      raf = requestAnimationFrame(loop);
      const W = el.clientWidth, H = el.clientHeight, key = `${W}x${H}x${ratio()}`; if (!W || !H) return;
      if (sized !== key) { sized = key; size(W, H, ratio()); }
      const dt = now - lastT; lastT = now;
      if (dt < 500 && ++frames > 25) { slow = dt > 40 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 30 && level < 3) { level++; slow = 0; frames = 0; } }
      controls.update();
      if (liveFeed.status === "on") liveTex.needsUpdate = true;
      feed(now); draw();
    };
    loop();
    return () => {
      cancelAnimationFrame(raf); if (!backdrop) { stageApi.save = undefined; setHits({}); }
      sceneVideos.forEach((v) => v.pause()); // stop decoding off-screen video after leaving Scene
      if (liveFeed.status !== "off") releaseLive();
      window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("pointerdown", rec); renderer.domElement.removeEventListener("pointerdown", onDown);
      controls.dispose(); pmrem.dispose(); [...projectors.keys()].forEach(dropProjector); shine.dispose(); wallTex.dispose(); glow.dispose(); composer.dispose();
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose()); } });
      renderer.dispose(); renderer.forceContextLoss(); el.removeChild(renderer.domElement);
    };
  }, []);

  useEffect(() => { api.current?.sync(); api.current?.lockCamera(perform); }, [session.scene, perform]);
  useEffect(() => { if (session.scene.cam) api.current?.view(session.scene.cam.view); }, [session.scene.cam?.n]);
  useEffect(() => { setFocusRight(false); playEverything(); }, []);

  return (
    <div ref={wrap} className="stage scene-stage">
      {!perform && session.scene.add && <div className="view-tag">Tap the floor or stage to place it</div>}
    </div>
  );
}
