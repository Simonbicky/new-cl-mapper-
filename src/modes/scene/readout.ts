// What the 3D stage tells its controls: where each projector's picture lands, and how to save a picture.
import { useSyncExternalStore } from "react";
export type Hit = { dist: number; w: number; h: number; lux: number };
let hits: Record<string, Hit> = {};
const subs = new Set<() => void>();
export const setHits = (h: Record<string, Hit>) => { if (JSON.stringify(h) !== JSON.stringify(hits)) { hits = h; subs.forEach((f) => f()); } };
export const useHits = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => hits);
export const stageApi: { save?: () => Promise<boolean> } = {};
