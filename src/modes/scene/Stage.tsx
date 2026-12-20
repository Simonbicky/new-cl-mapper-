import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { listMedia, mediaUrl } from "../../store/db";
import { uid, type SceneItem, type SceneState } from "../../store/session";
import type { ModeProps } from "../types";
import { buildMesh } from "./assets";
import { offscreenVideos, playEverything } from "../../media/play";

const VIEWS = {
  audience: { pos: [0, 2.2, 7.5], target: [0, 1, -0.5] },
  front: { pos: [0, 1.4, 6], target: [0, 1.2, 0] },
  top: { pos: [0, 11, 0.01], target: [0, 0, 0] },
  side: { pos: [8, 2, 0], target: [0, 1, 0] },
} as const;

const textures = new Map<string, THREE.Texture>();
async function textureFor(id: string): Promise<THREE.Texture | null> {
  if (textures.has(id)) return textures.get(id)!;
  const url = await mediaUrl(id);
  if (!url) return null;
  const kind = (await listMedia()).find((m) => m.id === id)?.kind;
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

export function SceneStage({ session, update, perform, setFocusRight }: ModeProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const live = useRef({ sc: session.scene, perform });
  live.current = { sc: session.scene, perform };
  const api = useRef<{ sync: () => void; view: (v: keyof typeof VIEWS) => void } | null>(null);
  const set = (p: Partial<SceneState>) => update({ scene: { ...live.current.sc, ...p } });

  useEffect(() => {
    const el = wrap.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07080a);
    scene.fog = new THREE.Fog(0x07080a, 14, 30);
    const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;

    scene.add(new THREE.HemisphereLight(0x99a6c8, 0x18181c, 1.8));
    const key = new THREE.SpotLight(0xffe2b8, 160, 25, 0.7, 0.5, 1.2);
    key.position.set(3, 6, 5); key.castShadow = true; scene.add(key);
    const back = new THREE.SpotLight(0x6c7cff, 80, 25, 0.8, 0.6, 1.2);
    back.position.set(-3, 5, -4); scene.add(back);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.name = "floor"; scene.add(floor);
    const grid = new THREE.GridHelper(20, 20, 0x2a2e37, 0x16181d); grid.position.y = 0.002; scene.add(grid);
    const items = new THREE.Group(); scene.add(items);
    const selBox = new THREE.BoxHelper(new THREE.Object3D(), 0xf5b04c); selBox.visible = false; scene.add(selBox);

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
          o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.userData.itemId = it.id; } });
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
    api.current = { sync, view };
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
        const moved = Math.hypot(e.clientX - (downAt?.x ?? e.clientX), e.clientY - (downAt?.y ?? e.clientY)) > 6;
        if (!moved && live.current.sc.sel) set({ sel: undefined });
      }
      drag = null; controls.enabled = true;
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
      if (renderer.domElement.width !== Math.round(W * renderer.getPixelRatio())) { renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); }
      controls.update();
      renderer.render(scene, camera);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      offscreenVideos.forEach((v) => v.pause()); // stop decoding off-screen video after leaving Scene
      window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp);
      controls.dispose(); renderer.dispose(); el.removeChild(renderer.domElement);
    };
  }, []);

  useEffect(() => { api.current?.sync(); }, [session.scene, perform]);
  useEffect(() => { if (session.scene.cam) api.current?.view(session.scene.cam.view); }, [session.scene.cam?.n]);
  useEffect(() => { setFocusRight(false); playEverything(); }, []);

  return (
    <div ref={wrap} className="stage scene-stage">
      {!perform && session.scene.add && <div className="view-tag">Tap the floor or stage to place it</div>}
    </div>
  );
}
