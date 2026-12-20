import type { Pt, Quad } from "../../store/session";

const cross = (a: Pt, b: Pt, c: Pt) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/** 3×3 row-major projective map taking src corners to dst corners, or null if either quad is folded or flat. */
export function homography(src: Quad, dst: Quad): number[] | null {
  for (const q of [src, dst]) {
    const s = [0, 1, 2, 3].map((i) => Math.sign(cross(q[i], q[(i + 1) % 4], q[(i + 2) % 4])));
    if (s.some((v) => v === 0) || s.some((v) => v !== s[0])) return null; // collinear or crossed
  }
  const A: number[][] = [];
  src.forEach((p, i) => {
    const { x: u, y: v } = dst[i];
    A.push([p.x, p.y, 1, 0, 0, 0, -u * p.x, -u * p.y, u]);
    A.push([0, 0, 0, p.x, p.y, 1, -v * p.x, -v * p.y, v]);
  });
  // Gaussian elimination with partial pivoting on the 8×9 augmented matrix
  for (let c = 0; c < 8; c++) {
    let piv = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    if (Math.abs(A[piv][c]) < 1e-12) return null;
    [A[c], A[piv]] = [A[piv], A[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
    }
  }
  return [...A.map((row, i) => row[8] / A[i][i]), 1];
}

export function apply(h: number[], p: Pt): Pt {
  const w = h[6] * p.x + h[7] * p.y + h[8];
  return { x: (h[0] * p.x + h[1] * p.y + h[2]) / w, y: (h[3] * p.x + h[4] * p.y + h[5]) / w };
}

/** CSS transform for an element whose own box is the src quad (top-left origin). */
export function matrix3d(h: number[]): string {
  const [a, b, c, d, e, f, g, i, j] = h;
  return `matrix3d(${[a, d, 0, g, b, e, 0, i, 0, 0, 1, 0, c, f, 0, j].join(",")})`;
}
