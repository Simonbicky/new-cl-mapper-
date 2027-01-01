import { lazy, Suspense } from "react";
import type { ModeDef, ModeProps } from "../types";
import { ScenePanel } from "./Panel";
import { PRESETS } from "./presets";

const Lazy = lazy(() => import("./Stage").then((m) => ({ default: m.SceneStage }))); // Three.js loads only when this mode opens
const Stage = (p: ModeProps) => <Suspense fallback={<div className="stage" />}><Lazy {...p} /></Suspense>;

export const mode: ModeDef = { id: "scene", name: "3D scene", Stage, Panel: ScenePanel, seed: () => ({ scene: PRESETS.liveBand.scene() }) };
