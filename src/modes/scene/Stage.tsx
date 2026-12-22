import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mediaInfo } from "../../store/db";
import { uid, type SceneItem, type SceneState } from "../../store/session";
import type { ModeProps } from "../types";
import { buildMesh } from "./assets";
import { offscreenVideos, playEverything } from "../../media/play";
import { acquireLive, live as liveFeed, LIVE_ID, releaseLive, startLive } from "../../media/live";

const VIEWS = {
  audience: { pos: [0, 2.2, 7.5], target: [0, 1, -0.5] },
  front: { pos: [0, 1.4, 6], target: [0, 1.2, 0] },
  top: { pos: [0, 11, 0.01], target: [0, 0, 0] },
  side: { pos: [8, 2, 0], target: [0, 1, 0] },
} as const;

const textures = new Map<string, THREE.Texture>();
const liveTex = new THREE.CanvasTexture(liveFeed.canvas);
liveTex.colorSpace = THREE.SRGBColorSpace;
async function textureFor(id: string): Promise<THREE.Texture | null> {
  if (id === LIVE_ID) { acquireLive(); if (liveFeed.status === "off") startLive(); return liveTex; }
  if (textures.has(id)) return textures.get(id)!;
  const info = await mediaInfo(id);
  if (!info) return null;
  const { url, kind } = info;
  let tex: THREE.Texture;
  if (kind === "video") {
    const v = Object.assign(document.createElement("video"), { src: url, muted: true, loop: true, playsInline: true, autoplay: true, crossOrigin: "anonymous" });
    v.setAttribute("playsinline", "");
    v.play().catch(() => {});
    offscreenVideos.add(v);
    tex = new THREE.VideoTexture(v);
  } else tex = await new THREE.TextureLoader().loadAsync(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  textures.set(id, tex);
  return tex;
}

export function SceneStage({ session, update, perform, setFocusRight, toast }: ModeProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const live = useRef({ sc: session.scene, perform, toast });
  live.current = { sc: session.scene, perform, toast };
  const api = useRef<{ sync: () => void; view: (v: keyof typeof VIEWS) => void; lockCamera: (on: boolean) => void } | null>(null);
  const set = (p: Partial<SceneState>) => update({ scene: { ...live.current.sc, ...p } });

  useEffect(() => {
    const el = wrap.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050608);
    scene.fog = new THREE.FogExp2(0x0a0b10, 0.045); // light haze, like a gig
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; // gives metal and glass something to reflect
    scene.environmentIntensity = 0.25;
    const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minDistance = 1.2; controls.maxDistance = 22;

    scene.add(new THREE.HemisphereLight(0x8a96b8, 0x0b0b0e, 0.35));
    const key = new THREE.SpotLight(0xffe7c4, 70, 22, 0.55, 0.6, 1.4);
    key.position.set(2.5, 6.5, 6.5); key.target.position.set(0, 0.8, -0.8); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004;
    scene.add(key, key.target);
    const fill = new THREE.SpotLight(0xa9b8ff, 25, 22, 0.6, 0.8, 1.4);
    fill.position.set(-4, 5, 5); fill.target.position.set(0, 0.8, -0.8); scene.add(fill, fill.target);

    // venue: semi-gloss floor and a black drape wrapped round the back
    const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 64), new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.32, metalness: 0.4 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.name = "floor"; scene.add(floor);
    const drapeGeo = new THREE.CylinderGeometry(7.5, 7.5, 6, 220, 1, true, Math.PI * 0.62, Math.PI * 0.76);
    const pos = drapeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) { // pleats
      const x = pos.getX(i), z = pos.getZ(i), a = Math.atan2(x, z), k = 1 + 0.012 * Math.sin(a * 140);
      pos.setX(i, x * k); pos.setZ(i, z * k);
    }
    drapeGeo.computeVertexNormals();
    const drape = new THREE.Mesh(drapeGeo, new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.92, side: THREE.BackSide }));
    drape.position.set(0, 3, 1.5); drape.receiveShadow = true; scene.add(drape);
    const grid = new THREE.GridHelper(20, 40, 0x2a2e37, 0x14161b); grid.position.y = 0.002;
    (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.5;
    scene.add(grid);
    const items = new THREE.Group(); scene.add(items);
    const selBox = new THREE.BoxHelper(new THREE.Object3D(), 0xf5b04c); selBox.visible = false; scene.add(selBox);

    const beamMat = (c: number) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { color: { value: new THREE.Color(c) } },
      vertexShader: "varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }",
      fragmentShader: "uniform vec3 color; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN, vV)), 1.6); gl_FragColor = vec4(color * edge * 0.22 * pow(vY, 1.3), 1.0); }",
    });
    const beams: THREE.SpotLight[] = [];
    function addBeam(head: THREE.Object3D, color: number) {
      // shortcut: lights are shared across every truss lamp up to 8, then beams only (phones slow down with many lights)
      const len = 3.4;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, len, 32, 1, true), beamMat(color));
      cone.position.set(0, -0.28 - len / 2, 0.45); cone.rotation.x = -0.28; cone.raycast = () => {};
      head.add(cone);
      if (beams.length < 8) {
        const s = new THREE.SpotLight(color, 18, 9, 0.32, 0.5, 1.2);
        s.position.set(0, -0.28, 0); s.target.position.set(0, -3, 1); head.add(s, s.target); beams.push(s);
      }
    }
    const objs = new Map<string, THREE.Group>();
    const sync = () => {
      const { sc, perform: p } = live.current;
      const seen = new Set<string>();
      for (const it of sc.items) {
        seen.add(it.id);
        let o = objs.get(it.id);
        if (!o || o.userData.kind !== it.kind) {
          if (o) items.remove(o);
          o = buildMesh(it.kind);
          o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; m.userData.itemId = it.id; } });
          o.traverse((m) => { if (m.userData.lamp !== undefined) addBeam(m, m.userData.lamp); });
          objs.set(it.id, o); items.add(o);
        }
        o.position.set(it.x, it.y ?? 0, it.z); o.rotation.y = it.rot; o.scale.setScalar(it.scale);
        const plane = o.getObjectByName("media") as THREE.Mesh | undefined;
        if (plane && o.userData.mediaId !== it.mediaId) {
          o.userData.mediaId = it.mediaId;
          const m = plane.material as THREE.MeshBasicMaterial;
          if (!it.mediaId) { m.map = null; m.color.set(0x1a1d24); m.needsUpdate = true; }
          else textureFor(it.mediaId).then((t) => { if (t) { m.map = t; m.color.set(0xffffff); m.needsUpdate = true; } });
        }
      }
      for (const [id, o] of objs) if (!seen.has(id)) { items.remove(o); objs.delete(id); }
      const sel = sc.sel && objs.get(sc.sel);
      selBox.visible = !!sel && !p;
      if (sel) selBox.setFromObject(sel);
      grid.visible = !p;
    };
    const view = (v: keyof typeof VIEWS) => {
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
        const hit = ray.intersectObjects(items.children, true)[0];
        const p = hit?.point ?? floorPoint();
        if (!p) return;
        const surface = hit && hit.object.parent?.userData.kind === "stage" ? hit.point.y : 0; // sit on top of a stage
        const item: SceneItem = { id: uid(), kind: sc.add, x: p.x, y: surface, z: p.z, rot: 0, scale: 1 };
        set({ items: [...sc.items, item], sel: item.id, add: undefined });
        live.current.toast?.("Added ✓ — drag it to move, or tap the panel to edit");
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

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const W = el.clientWidth, H = el.clientHeight;
      if (renderer.domElement.width !== Math.round(W * renderer.getPixelRatio()) || renderer.domElement.height !== Math.round(H * renderer.getPixelRatio())) { renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); }
      controls.update();
      if (liveFeed.status === "on") liveTex.needsUpdate = true;
      renderer.render(scene, camera);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      offscreenVideos.forEach((v) => v.pause()); // stop decoding off-screen video after leaving Scene
      if (liveFeed.status !== "off") releaseLive();
      window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("pointerdown", rec); renderer.domElement.removeEventListener("pointerdown", onDown);
      controls.dispose(); pmrem.dispose();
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
