# Tree Frames Studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A phone-first web app with four modes (3 Frames, Pepper's Ghost, Scene Builder, Live FX) sharing one shell and one on-device media library.

**Architecture:** Vite + React + TypeScript single-page app. Each mode is a folder under `src/modes/` exporting a `Stage` (full-screen view) and a `Panel` (sheet contents). Pure maths lives in small tested files. Media and sessions live in IndexedDB. Warping uses CSS `matrix3d` from a homography, so `<video>`/`<img>` play natively with no canvas loop.

**Tech Stack:** Vite 6, React 19, TypeScript 5, Vitest + fake-indexeddb (tests), Three.js (Scene Builder only), PeerJS (remote, last task only). Plain CSS with tokens.

**Spec:** `docs/superpowers/specs/2026-12-20-tree-frames-studio-design.md`

## Global Constraints

- iPhone 15 Safari is the primary target; also works on the Mac.
- Controls never sit over the stage while editing: one floating button + bottom sheet (hidden / peek / full).
- Simple / Advanced switch: Simple shows 4–5 controls per mode.
- Perform: all UI hidden, Screen Wake Lock on, triple-tap exits.
- Installable: `manifest.webmanifest` with `"display": "standalone"`, `apple-mobile-web-app-capable` meta.
- Every `<video>`: `muted`, `playsInline`, `loop`, `autoPlay`.
- Projector: NEC NP-M260XS — 2,600 lm, 1024×768, throw ratio 0.47 (image width = throw ÷ 0.47), 10° tilt limit, body 398 × 140 × 309.5 mm.
- Ardee Railway Box: backdrop 27 × 21 cm, box 23 cm deep, phone flat, pane 45°, figures 8–10 cm tall.
- No MIDI, choir, DMX, sync group.
- UI name: "Tree Frames". Base path for Pages: `/new-cl-mapper-/`.
- Keep `docs/build-log.md` updated each task (prompt summary, what was built, what failed).

## Review Focus

1. **Large video upload on iPhone** (e.g. 200 MB): expect a clear "too big / storage full" message, not a silent failure. → Task 2 test `rejects files over the cap`.
2. **Corners dragged into a crossed or collapsed shape**: expect the warp to stay finite (no blank/NaN transform). → Task 3 test `degenerate quad returns null`.
3. **Reload mid-session**: expect the last session to come back exactly. → Task 2 test `session round-trips`.
4. **Phone rotated portrait ↔ landscape**: expect surfaces to keep their place relative to the stage. Corners stored as 0–1 fractions of the stage. → Task 3 test `corners stored as fractions`.
5. **iOS blocks autoplay of unmuted video**: expect videos to play. → Global constraint (muted + playsInline); checked in Task 3 manual check.

---

## File Structure

```
index.html, vite.config.ts, package.json, tsconfig.json
public/manifest.webmanifest, public/icon-512.png
.github/workflows/pages.yml
src/main.tsx, src/App.tsx            mode switch + shell wiring
src/shell/Sheet.tsx                  bottom sheet, snap logic
src/shell/snap.ts                    pure snap maths
src/shell/Fab.tsx                    floating button
src/shell/perform.ts                 wake lock + triple tap
src/shell/tokens.css                 colours, spacing, type
src/store/db.ts                      IndexedDB: media + sessions
src/store/useSession.ts              React hook: load/save current session
src/media/MediaPicker.tsx            upload + choose from library
src/modes/frames/{Stage,Panel}.tsx, homography.ts, model.ts
src/modes/ghost/{Stage,Panel}.tsx, optics.ts, presets.ts
src/modes/scene/{Stage,Panel}.tsx, assets.ts, presets.ts
src/modes/fx/{Stage,Panel}.tsx, effects.ts, tempo.ts
src/remote/peer.ts                   (Task 7)
tests/*.test.ts
```

---

### Task 1: Shell, scaffold, deploy

**Files:** Create everything under `src/shell/`, `src/main.tsx`, `src/App.tsx`, config files, `public/manifest.webmanifest`, `.github/workflows/pages.yml`, `docs/build-log.md`. Test: `tests/snap.test.ts`.

**Interfaces:**
- Produces: `type Snap = "hidden" | "peek" | "full"`; `snapFor(dragEndY: number, velocityY: number, viewportH: number): Snap` in `snap.ts`; `<Sheet snap onSnap advanced onAdvanced>{children}</Sheet>`; `<Fab onClick />`; `usePerform(): { on: boolean; enter(): void; exit(): void }`; `type ModeId = "frames" | "ghost" | "scene" | "fx"`; each mode module exports `Stage: React.FC<ModeProps>` and `Panel: React.FC<ModeProps>` where `ModeProps = { session: Session; update(p: Partial<Session>): void; advanced: boolean }`.

- [ ] **Step 1: Write failing test** `tests/snap.test.ts`: `snapFor(800, 0, 844)` → `"hidden"`; `snapFor(600, 0, 844)` → `"peek"`; `snapFor(200, 0, 844)` → `"full"`; fast downward flick `snapFor(300, 1.5, 844)` → `"peek"` (drops one level).
- [ ] **Step 2:** `npx vitest run tests/snap.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Scaffold Vite React TS (`base: "/new-cl-mapper-/"`), add Vitest. Implement `snapFor`: peek height 120 px, full 70% of viewport; nearest snap point, a flick > 1 px/ms moves one level in its direction.
- [ ] **Step 4:** Test passes.
- [ ] **Step 5:** Build shell: full-screen stage, Fab bottom-right (moves to bottom-left when a selected item's centre is in the right third), Sheet with drag handle, mode tabs at the top of the sheet, Simple/Advanced toggle, Perform button. Tokens: near-black stage `#07080a`, panel `#15171c`, accent amber `#f5b04c`, system font stack, 44 px minimum touch targets.
- [ ] **Step 6:** Pages workflow (build → `actions/deploy-pages`). `npm run build` succeeds.
- [ ] **Step 7:** Commit `shell, scaffold, pages deploy`.

### Task 2: Storage — media library and sessions

**Files:** Create `src/store/db.ts`, `src/store/useSession.ts`, `src/media/MediaPicker.tsx`. Test: `tests/db.test.ts`.

**Interfaces:**
- Produces: `type Media = { id: string; name: string; kind: "video" | "image"; blob: Blob }`; `addMedia(file: File): Promise<Media>` (throws `MediaTooBig` over 100 MB); `listMedia(): Promise<Omit<Media,"blob">[]>`; `mediaUrl(id: string): Promise<string>` (object URL, cached); `deleteMedia(id)`; `type Session = { id: string; name: string; mode: ModeId; frames: FramesState; ghost: GhostState; scene: SceneState; fx: FxState; updated: number }`; `saveSession(s)`, `loadSession(id)`, `listSessions()`, `lastSessionId()`; `useSession(): { session, update, newBlank(mode) }` (debounced save 400 ms).

- [ ] **Step 1: Failing tests:** `session round-trips` (save then load deep-equals); `rejects files over the cap` (101 MB fake File → `MediaTooBig`); `listMedia omits blobs`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement with raw IndexedDB (two stores: `media`, `sessions`); no wrapper library.
- [ ] **Step 4:** Tests pass.
- [ ] **Step 5:** MediaPicker: grid of thumbnails, "Upload" uses `<input type="file" accept="image/*,video/*">`; shows `MediaTooBig` / quota errors as a toast.
- [ ] **Step 6:** Commit `media library and sessions`.

### Task 3: 3 Frames mode

**Files:** Create `src/modes/frames/homography.ts`, `model.ts`, `Stage.tsx`, `Panel.tsx`. Test: `tests/homography.test.ts`, `tests/frames-model.test.ts`.

**Interfaces:**
- Consumes: `ModeProps`, `mediaUrl`, `MediaPicker`.
- Produces: `homography(src: Quad, dst: Quad): number[] | null` (3×3, null if degenerate); `matrix3d(h: number[]): string`; `type Pt = { x: number; y: number }` (0–1 fractions of stage); `type Quad = [Pt, Pt, Pt, Pt]` (TL, TR, BR, BL); `type Surface = { id; name; kind: "frame"|"rect"|"circle"|"triangle"; corners: Quad; mediaId?: string; fit: "fit"|"fill"|"stretch"; opacity: number; brightness: number; blend: "normal"|"screen"; locked: boolean }`; `type FramesState = { surfaces: Surface[]; test: boolean; blackout: boolean }`; `threeFrames(): FramesState`; `blank(): FramesState`; `addSurface(s: FramesState, kind): FramesState`.

- [ ] **Step 1: Failing tests:** `identity maps corners` (unit square → unit square maps (0.5,0.5) to (0.5,0.5)); `maps each corner` (unit square → arbitrary quad, each corner within 1e-9); `degenerate quad returns null` (three collinear corners); `corners stored as fractions` (`threeFrames()` corners all in [0,1]); `threeFrames has 3 surfaces`, `blank has 0`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement homography by solving the 8×8 system (Gaussian elimination); `matrix3d` converts to CSS column-major 4×4.
- [ ] **Step 4:** Tests pass.
- [ ] **Step 5:** Stage: each surface is an absolutely positioned element of fixed base size with `transform: matrix3d(...)`; frame kind draws a frame border; circle/triangle use `clip-path`. Corner handles (28 px, amber) only when selected and not Perform; drag middle to move. Pointer events, not touch-only.
- [ ] **Step 6:** Panel Simple: Add shape, Media, Fit, Opacity, Blackout. Advanced adds: Brightness, Blend, Layer up/down, Lock, Duplicate, Delete, numeric corners, Test pattern.
- [ ] **Step 7:** Manual check in browser (iPhone-size viewport): add shape, warp, assign uploaded video, it plays; reload keeps it.
- [ ] **Step 8:** Commit `3 Frames mode`.

### Task 4: Pepper's Ghost mode

**Files:** Create `src/modes/ghost/optics.ts`, `presets.ts`, `Stage.tsx`, `Panel.tsx`. Test: `tests/optics.test.ts`.

**Interfaces:**
- Produces: `NEC` constant (values from Global Constraints); `imageSize(throwM: number): { w: number; h: number; diagIn: number }`; `type Material = { id; name; reflectance: number; note: string }` — acrylic 0.08, glass 0.08, PET film 0.10, teleprompter glass 0.30 (beam-splitter coating) — label all as "approx."; `type GhostState = { source: "projector" | "phone"; throwM: number; pane: { w: number; h: number; thicknessMm: number; angleDeg: number; material: string }; box?: { w: number; h: number; d: number }; mediaId?: string; figureCm: number }`; `paneFor(box: {w,h,d}, angleDeg: number): { w: number; h: number }` (pane height = hypotenuse fitting inside depth and height); `ghostDistance(sourceToPane: number): number` (equals input — mirror); `ardeeBox(): GhostState`.

- [ ] **Step 1: Failing tests:** `imageSize(0.57).w ≈ 1.213` (±0.001), `h = w × 0.75`; `paneFor({w:27,h:21,d:23},45)` → `w = 27`, `h ≈ 29.7` (min(21,23)·√2, ±0.1); `ardeeBox().figureCm` between 8 and 10; `tilt warning when angle > 10`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Tests pass.
- [ ] **Step 5:** Stage: SVG side view (source, pane line at angle, reflected ghost, viewer eye) and top view, with measurement labels; toggle to "Preview" = chosen ghost video on black. Panel Simple: Preset (Ardee Railway Box / Projector rig / Phone in frame), Source, Pane size, Material, Video. Advanced: angle, thickness, throw distance, box w/h/d, figure height.
- [ ] **Step 6:** Commit `Pepper's Ghost mode`.

### Task 5: Live FX mode

**Files:** Create `src/modes/fx/effects.ts`, `tempo.ts`, `Stage.tsx`, `Panel.tsx`. Test: `tests/fx.test.ts`.

**Interfaces:**
- Produces: `type EffectId = "wash"|"strobe"|"pulse"|"chase"|"sweep"|"sparkle"|"text"`; `type Effect = { id: EffectId; color: string; speed: number; intensity: number; text?: string }`; `type FxShape = { id; points: Pt[]; effects: Effect[] }`; `type FxState = { backdropId?: string; bpm: number; shapes: FxShape[] }`; `effectAlpha(e: Effect, beat: number, index: number): number` (0–1, pure); `tapTempo(times: number[]): number | null` (BPM from last 4 taps, null if < 2); `livebandPreset(): FxState`.

- [ ] **Step 1: Failing tests:** `tapTempo([0,500,1000,1500]) === 120`; `tapTempo([0]) === null`; `strobe on then off within a beat` (`effectAlpha(strobe, 0.0)` = 1, `effectAlpha(strobe, 0.5)` = 0); `wash constant` (= intensity at any beat); `chase offsets by index`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Tests pass.
- [ ] **Step 5:** Stage: backdrop image, one `<canvas>` overlay, rAF loop drawing each shape's effect stack; draw shapes by tapping points (double-tap closes) or Rect tool. Panel Simple: Draw, Add effect, Colour, Tap tempo, Preset. Advanced: speed, intensity, per-effect order, text content.
- [ ] **Step 6:** Commit `Live FX mode`.

### Task 6: Scene Builder mode

**Files:** Create `src/modes/scene/assets.ts`, `presets.ts`, `Stage.tsx`, `Panel.tsx`. Test: `tests/scene.test.ts`.

**Interfaces:**
- Produces: `type AssetKind = "stage"|"truss"|"speaker"|"amp"|"drums"|"mic"|"keyboard"|"screen"|"frame"|"pane"|"projector"|"person"`; `type SceneItem = { id; kind: AssetKind; x: number; z: number; rot: number; scale: number; mediaId?: string }`; `type SceneState = { items: SceneItem[] }`; `buildMesh(kind: AssetKind): THREE.Object3D` (simple boxes/cylinders); `presets: Record<"threeFrames"|"ardee"|"liveBand", SceneState>`.

- [ ] **Step 1: Failing tests:** each preset has ≥ 3 items; every `AssetKind` builds a mesh without throwing (Three.js runs in Node).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Three.js loaded only in this mode (dynamic import).
- [ ] **Step 4:** Tests pass.
- [ ] **Step 5:** Stage: Three.js canvas, OrbitControls (pinch/rotate), tap floor to place selected asset, drag to move; screens/frames use `VideoTexture` from library media. Panel Simple: Preset, Add asset (grid), Media on selected. Advanced: rotate, scale, delete, camera views (front/top/side).
- [ ] **Step 6:** Commit `Scene Builder mode`.

### Task 7 (only if time): Second-phone remote

**Files:** Create `src/remote/peer.ts`; modify `App.tsx`. No automated test (network).

**Interfaces:**
- Produces: `hostOutput(onState: (s: Session) => void): Promise<{ code: string; close(): void }>`; `joinAsController(code: string): Promise<{ send(s: Session): void; sendMedia(m: Media): void; close(): void }>`.

- [ ] **Step 1:** Add PeerJS. Output view shows QR (generated locally) of `…/#join=<code>`.
- [ ] **Step 2:** Controller sends full session on each change (throttled 100 ms) and any media the output lacks.
- [ ] **Step 3:** Manual check with two browser tabs.
- [ ] **Step 4:** Commit `second-phone remote`.

### Task 8: Finish

- [ ] **Step 1:** `npm test` all pass; `npm run build` clean.
- [ ] **Step 2:** README: the link, Add to Home Screen steps, one line per mode.
- [ ] **Step 3:** Update `docs/build-log.md`.
- [ ] **Step 4:** Commit and push; confirm Pages deploy is live.
