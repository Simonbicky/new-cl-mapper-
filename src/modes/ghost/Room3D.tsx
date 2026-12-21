// 3D view of the set-up: the room, the viewer, the pane, the hidden source and projector, and the ghost
// standing where the illusion appears. "eye" puts the camera in the viewer's head; with a photo from the
// audience's view, that photo becomes the background so you see the ghost in your own room.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { mediaInfo } from "../../store/db";
import { offscreenVideos } from "../../media/play";
import type { GhostAuto } from "../../store/session";
import { rig, spaceOf, type V3 } from "./auto";

const texCache = new Map<string, Promise<{ tex: THREE.Texture; aspect: number } | null>>();
function loadTex(id: string) {
  if (!texCache.has(id)) texCache.set(id, (async () => {
    const m = await mediaInfo(id);
    if (!m) return null;
    if (m.kind === "video") {
      const v = Object.assign(document.createElement("video"), { src: m.url, muted: true, loop: true, playsInline: true, autoplay: true });
      v.setAttribute("playsinline", ""); v.play().catch(() => {}); offscreenVideos.add(v);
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
function outline(cs: V3[], color: number) {
  const geo = new THREE.BufferGeometry().setFromPoints([...cs, cs[0]].map((c) => new THREE.Vector3(c.x, c.y, c.z)));
  return new THREE.Line(geo, new THREE.LineBasicMaterial({ color }));
}

export function Room3D({ a, mediaId, mode }: { a: GhostAuto; mediaId?: string; mode: "3d" | "eye" }) {
  const wrap = useRef<HTMLDivElement>(null);
  const api = useRef<{ build: () => void } | null>(null);
  const live = useRef({ a, mediaId, mode });
  live.current = { a, mediaId, mode };

  useEffect(() => {
    const el = wrap.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.01, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    scene.add(new THREE.HemisphereLight(0xaab8d8, 0x2a2a30, 2.2));
    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(3, 6, -2); scene.add(sun);
    let content = new THREE.Group(); scene.add(content);
    let lastKey = "", lastMode = "";

    const build = () => {
      const { a, mediaId, mode } = live.current;
      const s = spaceOf(a.space), r = rig(a);
      scene.remove(content);
      content.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mat = m.material as THREE.Material | undefined; if (mat && !(mat as THREE.MeshBasicMaterial).map) mat.dispose(); });
      content = new THREE.Group(); scene.add(content);
      const { w, d, h } = s.room;
      const photoEye = mode === "eye" && !!a.photoId;
      scene.background = new THREE.Color(0x07080a);
      const room = new THREE.Group(); content.add(room);
      room.visible = !photoEye;

      // floor or table top
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: s.box ? 0x5a4230 : 0x2a2d35, roughness: 0.9 }));
      floor.rotation.x = -Math.PI / 2; floor.position.set(w / 2, 0, d / 2); room.add(floor);
      if (!s.box) {
        const grid = new THREE.GridHelper(Math.max(w, d), Math.round(Math.max(w, d) * 2), 0x2a2e38, 0x20232b);
        grid.position.set(w / 2, 0.001, d / 2); room.add(grid);
        const wallMat = new THREE.MeshStandardMaterial({ color: 0x3a3f4b, side: THREE.DoubleSide, roughness: 1 });
        const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat); back.position.set(w / 2, h / 2, d); room.add(back);
        const left = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wallMat); left.rotation.y = Math.PI / 2; left.position.set(0, h / 2, d / 2); room.add(left);
        const right = left.clone(); right.position.x = w; room.add(right);
        if (a.photoId) loadTex(a.photoId).then((t) => { if (!t) return; (back.material as THREE.MeshStandardMaterial) = new THREE.MeshStandardMaterial({ map: t.tex, side: THREE.DoubleSide }); });
        if (s.stage) {
          const st = new THREE.Mesh(new THREE.BoxGeometry(w, s.stage.h, d - s.stage.z0), new THREE.MeshStandardMaterial({ color: 0x2b2118, roughness: 0.8 }));
          st.position.set(w / 2, s.stage.h / 2, (d + s.stage.z0) / 2); room.add(st);
        }
      } else {
        // the box: open front, black inside
        const b = s.box, black = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, side: THREE.DoubleSide });
        const panel = (gw: number, gh: number, x: number, y: number, z: number, ry = 0, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), black); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); room.add(m); };
        panel(b.w, b.h, b.x, b.h / 2, b.z0 + b.d);
        panel(b.d, b.h, b.x - b.w / 2, b.h / 2, b.z0 + b.d / 2, Math.PI / 2);
        panel(b.d, b.h, b.x + b.w / 2, b.h / 2, b.z0 + b.d / 2, Math.PI / 2);
        if (mode === "eye") panel(b.w, b.d, b.x, b.h, b.z0 + b.d / 2, 0, Math.PI / 2); // lid off in 3D so you can see in
        if (a.photoId) loadTex(a.photoId).then((t) => { if (!t) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(b.w * 0.98, b.h * 0.98), new THREE.MeshBasicMaterial({ map: t.tex })); m.position.set(b.x, b.h / 2, b.z0 + b.d - 0.002); m.rotation.y = Math.PI; room.add(m); });
      }

      // viewer
      if (mode !== "eye") {
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, Math.max(0.2, r.eye.y - 0.45), 6, 12), new THREE.MeshStandardMaterial({ color: 0x4d5d80 }));
        body.position.set(r.eye.x, (r.eye.y - 0.12) / 2, r.eye.z); room.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshStandardMaterial({ color: 0x8796b8 }));
        head.position.set(r.eye.x, r.eye.y, r.eye.z); room.add(head);
        const sightGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(r.eye.x, r.eye.y, r.eye.z), new THREE.Vector3(r.ghost.base.x, r.ghost.bottom + r.ghost.h / 2, r.ghost.base.z)]);
        room.add(new THREE.Line(sightGeo, new THREE.LineDashedMaterial({ color: 0xf5b04c, dashSize: 0.08, gapSize: 0.06 })).computeLineDistances());
      }

      // the hidden kit: source, projector, black flat
      const ghostUV = (cs: V3[]) => {
        // u runs to the viewer's right, so the picture is never mirrored
        const right = { x: r.d.z, z: -r.d.x }, c = r.ghost.base;
        return cs.flatMap((p, i) => [((p.x - c.x) * right.x + (p.z - c.z) * right.z) / r.ghost.w + 0.5, i < 2 ? 0 : 1]);
      };
      const srcMat = new THREE.MeshBasicMaterial({ color: 0xffffff, map: placeholderTex(), transparent: true, opacity: 0.9, side: THREE.DoubleSide });
      const src = quad(r.source.corners, srcMat); room.add(src);
      const srcBack = quad(r.source.corners, new THREE.MeshBasicMaterial({ color: r.kind === "side" ? 0xdddddd : 0x050505, side: THREE.DoubleSide, transparent: true, opacity: r.kind === "side" ? 0.25 : 1 }));
      srcBack.position.y -= 0.001; room.add(srcBack);
      if (r.projector) {
        const pj = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.31), new THREE.MeshStandardMaterial({ color: 0x2b2f36, metalness: 0.3, roughness: 0.5 }));
        pj.position.set(r.projector.pos.x, r.projector.pos.y, r.projector.pos.z);
        pj.lookAt(r.projector.aim.x, r.projector.aim.y, r.projector.aim.z); room.add(pj);
        const beam = new THREE.BufferGeometry();
        const P = r.projector.pos, C = r.source.corners;
        // four thin triangles from the lens to the screen's edges
        beam.setAttribute("position", new THREE.Float32BufferAttribute(
          [[0, 1], [1, 2], [2, 3], [3, 0]].flatMap(([i, j]) => [P.x, P.y, P.z, C[i].x, C[i].y, C[i].z, C[j].x, C[j].y, C[j].z]), 3));
        room.add(new THREE.Mesh(beam, new THREE.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })));
      }
      if (r.blocker) room.add(quad(r.blocker.corners, new THREE.MeshStandardMaterial({ color: 0x0c0c0e, side: THREE.DoubleSide })));

      // pane
      const pane = quad(r.pane.corners, new THREE.MeshPhysicalMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.1, roughness: 0, side: THREE.DoubleSide, depthWrite: false }));
      if (!photoEye) { content.add(pane); content.add(outline(r.pane.corners, 0x5fd0ff)); }

      // ghost, where the illusion appears
      const gMat = new THREE.MeshBasicMaterial({ map: placeholderTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0.9 });
      const ghost = quad(r.ghost.corners, gMat, ghostUV(r.ghost.corners)); content.add(ghost);
      if (mediaId) loadTex(mediaId).then((t) => {
        if (!t || live.current.mediaId !== mediaId) return;
        gMat.map = t.tex; gMat.needsUpdate = true;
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
        if (s.box) camera.position.set(s.box.x + 0.42, 0.5, s.box.z0 - 0.5);
        else camera.position.set(w * 0.8, h + span * 0.35, -span * 0.5);
        camera.fov = 50;
      }
      camera.updateProjectionMatrix();
      lastMode = mode; lastKey = `${a.space}|`;
    };
    api.current = { build };

    const resize = () => {
      const W = el.clientWidth, H = el.clientHeight;
      renderer.setSize(W, H); camera.aspect = W / Math.max(1, H); camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(() => { resize(); if (live.current.mode === "eye" && live.current.a.photoId) build(); });
    ro.observe(el); resize();
    build();
    let raf = 0;
    const loop = () => { raf = requestAnimationFrame(loop); if (controls.enabled) controls.update(); renderer.render(scene, camera); };
    loop();
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); controls.dispose();
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); });
      renderer.dispose(); el.removeChild(renderer.domElement);
    };
  }, []);

  useEffect(() => { api.current?.build(); }, [JSON.stringify(a), mediaId, mode]);
  return <div ref={wrap} className="stage ghost-3d" />;
}
