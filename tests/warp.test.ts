import { describe, expect, it } from "vitest";
import { makeMesh, meshPoint } from "../src/modes/frames/mesh";
import { makeSurface } from "../src/modes/frames/model";
import { quadMap, setCorners, surfaceGeo, surfaceOutline, UNIT } from "../src/modes/frames/warp";
import type { Pt, Quad } from "../src/store/session";

const area = (p: Pt[]) => Math.abs(p.reduce((a, c, i) => { const n = p[(i + 1) % p.length]; return a + c.x * n.y - n.x * c.y; }, 0)) / 2;
const Q = (...v: number[]): Quad => [0, 2, 4, 6].map((i) => ({ x: v[i], y: v[i + 1] })) as Quad;
const CASES: [string, Quad][] = [
  ["square", Q(0.3, 0.3, 0.6, 0.3, 0.6, 0.6, 0.3, 0.6)],
  ["the reported drag (top right pulled far up)", Q(0.33, 0.3, 0.86, 0.077, 0.63, 0.6, 0.33, 0.6)],
  ["dented (a corner pushed inside)", Q(0.3, 0.3, 0.4, 0.5, 0.6, 0.6, 0.3, 0.6)],
  ["other corner dented", Q(0.5, 0.52, 0.6, 0.3, 0.6, 0.6, 0.3, 0.6)],
  ["three corners in a line", Q(0.3, 0.3, 0.45, 0.45, 0.6, 0.6, 0.3, 0.6)],
];

describe("the fill follows the outline", () => {
  for (const [name, c] of CASES) it(name, () => {
    const s = makeSurface("rect", c, "x"), g = surfaceGeo(s), at = quadMap(c);
    UNIT.forEach((u, i) => { const p = at(u.x, u.y); expect(p.x).toBeCloseTo(c[i].x, 9); expect(p.y).toBeCloseTo(c[i].y, 9); });
    // triangles cover exactly the outline's area: nothing outside it, no gaps
    let sum = 0;
    for (let i = 0; i < g.idx.length; i += 3) sum += area(g.idx.slice(i, i + 3).map((k) => ({ x: g.pos[k][0], y: g.pos[k][1] })));
    expect(sum).toBeCloseTo(area(surfaceOutline(s)), 9);
    expect(g.pos.every((p) => p[2] > 0)).toBe(true);
  });
  it("still fills when the sides cross", () => {
    const g = surfaceGeo(makeSurface("rect", Q(0.3, 0.3, 0.6, 0.6, 0.6, 0.3, 0.3, 0.6), "x"));
    expect(g.idx.length).toBeGreaterThan(6);
    expect(g.pos.every((p) => p[0] > 0.299 && p[0] < 0.601)).toBe(true);
  });
  it("putting a corner back restores the original exactly", () => {
    const s = makeSurface("rect", CASES[0][1], "x");
    expect(surfaceGeo(setCorners(setCorners(s, CASES[1][1]), CASES[0][1]))).toEqual(surfaceGeo(s));
  });
  for (const n of [3, 4, 5]) it(`${n}×${n} mesh: typed-in corners move the mesh, and its edge is the fill's edge`, () => {
    const s = { ...makeSurface("rect", CASES[0][1], "x"), mesh: makeMesh(CASES[0][1], n) };
    s.mesh.pts[1] = { x: s.mesh.pts[1].x, y: s.mesh.pts[1].y - 0.05 };
    const t = setCorners(s, CASES[1][1]);
    UNIT.forEach((u, i) => { const p = meshPoint(t.mesh!, u.x, u.y); expect(p.x).toBeCloseTo(CASES[1][1][i].x, 6); expect(p.y).toBeCloseTo(CASES[1][1][i].y, 6); });
    const g = surfaceGeo(t), pts = new Set(g.pos.map((p) => `${p[0].toFixed(6)},${p[1].toFixed(6)}`));
    for (const p of surfaceOutline(t)) expect(pts.has(`${p.x.toFixed(6)},${p.y.toFixed(6)}`)).toBe(true);
  });
});
