/** Undo/redo of whole states. Changes less than 600 ms apart (a drag, a slider) count as one step. */
export class History<T> {
  private past: T[] = [];
  private future: T[] = [];
  private last = -Infinity;
  constructor(private cap = 40) {}

  /** Call with the state as it was *before* a change. */
  record(before: T, now = performance.now()) {
    if (now - this.last >= 600) {
      this.past.push(before);
      if (this.past.length > this.cap) this.past.shift();
      this.future = [];
    }
    this.last = now;
  }
  /** Keep this state as a step of its own, whatever came just before. */
  mark(before: T) { this.past.push(before); if (this.past.length > this.cap) this.past.shift(); this.future = []; this.last = -Infinity; }
  undo(current: T): T | null {
    const prev = this.past.pop();
    if (prev === undefined) return null;
    this.future.push(current); this.last = -Infinity;
    return prev;
  }
  redo(current: T): T | null {
    const next = this.future.pop();
    if (next === undefined) return null;
    this.past.push(current); this.last = -Infinity;
    return next;
  }
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
}
