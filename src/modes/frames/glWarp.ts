// One shared WebGL canvas that bends a flat picture onto the stage. Each shape copies its result into its own
// canvas, so any number of shapes use one graphics context (phones only allow a few).
import type { Pt } from "../../store/session";
import type { Geo } from "./warp";

const VS = `attribute vec3 p; attribute vec2 uv; varying vec2 v; void main(){ v = uv; gl_Position = vec4(p.xy * p.z, 0.0, p.z); }`;
const FS = `precision mediump float; varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor = texture2D(t, v); }`;

type Gl = { c: HTMLCanvasElement; gl: WebGLRenderingContext; pos: WebGLBuffer; uvb: WebGLBuffer; idx: WebGLBuffer; aP: number; aUv: number };
let shared: Gl | null | undefined;

function start(): Gl | null {
  const c = document.createElement("canvas"), gl = c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return null;
  const sh = (type: number, src: string) => { const x = gl.createShader(type)!; gl.shaderSource(x, src); gl.compileShader(x); return x; };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  c.addEventListener("webglcontextlost", () => { shared = undefined; }); // e.g. after the app was in the background: start again
  const aP = gl.getAttribLocation(prog, "p"), aUv = gl.getAttribLocation(prog, "uv");
  gl.enableVertexAttribArray(aP); gl.enableVertexAttribArray(aUv);
  return { c, gl, pos: gl.createBuffer()!, uvb: gl.createBuffer()!, idx: gl.createBuffer()!, aP, aUv };
}

/** Draw `flat` through `geo` into `out`. `place` turns a stage point (0–1) into pixels of `out`; `edge` is the outline to cut to. */
export function drawWarped(out: CanvasRenderingContext2D, flat: HTMLCanvasElement, geo: Geo, edge: Pt[], place: (x: number, y: number) => Pt) {
  const w = out.canvas.width, h = out.canvas.height;
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.clearRect(0, 0, w, h);
  out.save();
  out.beginPath();
  edge.forEach((p, i) => { const q = place(p.x, p.y); if (i) out.lineTo(q.x, q.y); else out.moveTo(q.x, q.y); });
  out.closePath();
  out.clip("evenodd"); // whatever happens, nothing lands outside the outline
  if (shared === undefined) shared = start();
  if (shared && !shared.gl.isContextLost()) {
    const { c, gl, pos, uvb, idx, aP, aUv } = shared;
    if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
    gl.viewport(0, c.height - h, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, flat);
    gl.bindBuffer(gl.ARRAY_BUFFER, pos);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.pos.flatMap(([x, y, z]) => { const q = place(x, y); return [(q.x / w) * 2 - 1, 1 - (q.y / h) * 2, z]; })), gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, uvb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.uv.flat()), gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(geo.idx), gl.DYNAMIC_DRAW);
    gl.drawElements(gl.TRIANGLES, geo.idx.length, gl.UNSIGNED_SHORT, 0);
    out.drawImage(c, 0, 0, w, h, 0, 0, w, h);
  } else for (let i = 0; i < geo.idx.length; i += 3) { // no graphics chip: triangle by triangle (perspective is approximate)
    const t = geo.idx.slice(i, i + 3).map((k) => ({ ...place(geo.pos[k][0], geo.pos[k][1]), u: geo.uv[k][0] * flat.width, v: geo.uv[k][1] * flat.height }));
    const [a, b, c] = t, d = (b.u - a.u) * (c.v - a.v) - (c.u - a.u) * (b.v - a.v); if (!d) continue;
    const m = (k: "x" | "y") => [((b[k] - a[k]) * (c.v - a.v) - (c[k] - a[k]) * (b.v - a.v)) / d, ((c[k] - a[k]) * (b.u - a.u) - (b[k] - a[k]) * (c.u - a.u)) / d];
    const [xu, xv] = m("x"), [yu, yv] = m("y");
    out.save(); out.beginPath(); t.forEach((p, j) => (j ? out.lineTo(p.x, p.y) : out.moveTo(p.x, p.y))); out.clip();
    out.setTransform(xu, yu, xv, yv, a.x - xu * a.u - xv * a.v, a.y - yu * a.u - yv * a.v); out.drawImage(flat, 0, 0); out.restore();
  }
  out.restore();
}
