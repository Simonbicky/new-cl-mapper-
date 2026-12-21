import { describe, expect, it } from "vitest";
import { History } from "../src/store/history";

describe("undo history", () => {
  it("undo goes back to before the change", () => {
    const h = new History<number>(10);
    h.record(1, 0); h.record(2, 1000);
    expect(h.undo(3)).toBe(2); expect(h.undo(2)).toBe(1); expect(h.undo(1)).toBeNull();
  });
  it("a drag (many quick changes) undoes in one step", () => {
    const h = new History<number>(10);
    h.record(0, 0); h.record(1, 50); h.record(2, 100); h.record(3, 150);
    expect(h.undo(4)).toBe(0);
  });
  it("redo goes forward again, and a new change clears redo", () => {
    const h = new History<number>(10);
    h.record(1, 0); h.record(2, 1000);
    expect(h.undo(3)).toBe(2); expect(h.redo(2)).toBe(3);
    h.undo(3); h.record(2, 5000);
    expect(h.redo(9)).toBeNull();
  });
  it("keeps only the last N steps", () => {
    const h = new History<number>(3);
    for (let i = 0; i < 10; i++) h.record(i, i * 1000);
    let n = 0; let v: number | null = 10;
    while ((v = h.undo(v!)) !== null) n++;
    expect(n).toBe(3);
  });
});
