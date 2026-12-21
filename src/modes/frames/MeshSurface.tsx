// A mesh-warped shape: its picture is drawn flat, then bent across the mesh with WebGL.
import { useEffect, useRef } from "react";
import type { Surface } from "../../store/session";
import { micBands, micLevel, micOn } from "../fx/audio";
import { beatAt } from "../fx/tempo";
import { meshPoint } from "./mesh";
import { paintSurface } from "./surfaceCanvas";

const N = 24; // smoothness: squares per side

const VS = `attribute vec2 p; attribute vec2 uv; varying vec2 v; void main(){ v = uv; gl_Position = vec4(p, 0.0, 1.0); }`;
const FS = `precision mediump float; varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor = texture2D(t, v); }`;

export function MeshSurface({ s, test, bpm }: { s: Surface; test: boolean; bpm: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ s, test, bpm });
  live.current = { s, test, bpm };
  useEffect(() => {
    const c = ref.current!;
    const gl = c.getContext("webgl", { premultipliedAlpha: false, alpha: true });
    if (!gl) return;
    const sh = (type: number, src: string) => { const x = gl.createShader(type)!; gl.shaderSource(x, src); gl.compileShader(x); return x; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
    const pos = gl.createBuffer(), uvb = gl.createBuffer(), idx = gl.createBuffer();
    const uvs: number[] = [], ids: number[] = [];
    for (let r = 0; r <= N; r++) for (let k = 0; k <= N; k++) uvs.push(k / N, r / N);
    for (let r = 0; r < N; r++) for (let k = 0; k < N; k++) { const a = r * (N + 1) + k; ids.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, uvb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
    const aUv = gl.getAttribLocation(prog, "uv"); gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ids), gl.STATIC_DRAW);
    const aP = gl.getAttribLocation(prog, "p");
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const flat = document.createElement("canvas"), fctx = flat.getContext("2d")!;
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const { s, test, bpm } = live.current;
      const m = s.mesh; if (!m) return;
      const dpr = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight;
      if (!W || !H) return;
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      // flat picture sized like the shape on screen, capped for speed
      const top = Math.hypot((m.pts[m.cols].x - m.pts[0].x) * W, (m.pts[m.cols].y - m.pts[0].y) * H);
      const side = Math.hypot((m.pts[m.rows * (m.cols + 1)].x - m.pts[0].x) * W, (m.pts[m.rows * (m.cols + 1)].y - m.pts[0].y) * H);
      const k = Math.min(1, 1024 / Math.max(top, side, 1));
      const fw = Math.max(32, Math.round(top * k * dpr)), fh = Math.max(32, Math.round(side * k * dpr));
      if (flat.width !== fw || flat.height !== fh) { flat.width = fw; flat.height = fh; }
      paintSurface(fctx, s, fw, fh, beatAt(performance.now(), bpm), micLevel(), micOn() ? micBands(16) : [], test);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, flat);
      const v: number[] = [];
      for (let r = 0; r <= N; r++) for (let q = 0; q <= N; q++) { const p = meshPoint(m, q / N, r / N); v.push(p.x * 2 - 1, 1 - p.y * 2); }
      gl.bindBuffer(gl.ARRAY_BUFFER, pos); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 2, gl.FLOAT, false, 0, 0);
      gl.viewport(0, 0, c.width, c.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, ids.length, gl.UNSIGNED_SHORT, 0);
    };
    loop();
    return () => { cancelAnimationFrame(raf); gl.getExtension("WEBGL_lose_context")?.loseContext(); };
  }, []);
  return <canvas ref={ref} className="mesh-gl" style={{ opacity: s.opacity, mixBlendMode: s.blend, filter: s.brightness !== 1 ? `brightness(${s.brightness})` : undefined }} />;
}
