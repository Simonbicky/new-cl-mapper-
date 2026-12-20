const c = (v: number) => Math.round(Math.min(0.95, Math.max(0.05, v)) * 1e6) / 1e6;
/** Keep the ghost figure's centre on screen so it can't be lost. */
export const clampFig = (x: number, y: number) => ({ x: c(x), y: c(y) });
