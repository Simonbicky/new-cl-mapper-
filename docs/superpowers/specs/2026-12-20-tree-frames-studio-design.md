# Tree Frames Studio — design

20 Dec 2026. Minor Project (DkIT, Collaborative Creative Project, 40%). Hand-in: within 1–2 days (Week 13 date has passed).

## Intent

A phone-first projection mapping app that Simon screen-records to show each feature working. The app is the showcase. It replaces the Muse builds (`ghost-mapper`, `stage-visualiser`), which only run inside Muse, keep the whole UI in one ~90 KB file, and felt fragile.

## Goals

- Four features, core only, each with one clean demo moment for the video:
  1. **3 Frames** — mapping onto frames/shapes.
  2. **Pepper's Ghost** — rig planner using Simon's projector.
  3. **Scene Builder** — Capture-style 3D stage.
  4. **Live FX** — effects for live bands.
- Works on iPhone 15 (primary) and the Mac, in the browser.
- Looks good. Beginner-friendly by default, deep for advanced users.
- Controls never cover the thing being edited.

## Non-goals (now)

- MIDI choir, talk-to-ghost, DMX.
- 3-phone sync, cues timeline.
- Code explainers (markers know it is vibe coded).

## Anti-goals

- Buttons over the stage while editing.
- A demo that stalls or drops a surface mid-recording.
- Locking into a host (no Muse, no server needed to run).

## Constraints

- iPhone Safari: no Fullscreen API → app is installable to the Home Screen (web app manifest, standalone display) for an edge-to-edge stage. Screen Wake Lock in Perform.
- Output is either the iPhone (cable to projector) or the laptop.
- 1–2 days of build time.
- Brief requires an AI declaration (tools, prompts, outputs, use) → keep `docs/build-log.md`.

## Approaches considered

| | What | Trade-off |
|---|---|---|
| **A. All four, core only** (picked) | Every feature works at a basic level | Less depth per feature |
| B. Two polished, two light | 3 Frames + Ghost deep, others thin | Thin clips look unfinished on video |
| (dropped) Port the Muse code | Rewire Muse SDK | Inherits the fragile one-file UI; slower than rebuilding |

Simon picked **A**. Extras only if time is left.

## How it works (as decided)

**One app, four modes**, sharing one media library and one shell. Each mode in its own folder.

**Shell (all modes)**
- Stage fills the screen.
- One small floating button (corner, moves away from the selected item) opens a bottom sheet. Sheet has three heights: hidden, peek strip (key controls), full. Drag or swipe to change.
- **Simple / Advanced** switch in the sheet. Simple shows 4–5 controls per mode; Advanced shows exact numbers, blend, layers, timing.
- **Perform** view: all UI hidden, wake lock on; triple-tap to exit.
- Media library: upload any image/video from Photos/Files; stored on the device; reused by every mode.
- Sessions save automatically on the device; New blank session, Duplicate, Delete.

**1. 3 Frames**
- Default session: three frames side by side. "New blank" starts empty.
- Add: frame, rectangle, circle, triangle (polygon later).
- Drag the 4 corners to warp; drag the middle to move. Per item: media, fit (fit/fill/stretch), opacity, brightness. Advanced: blend, layer order, lock, rotate, numeric corners.
- Test pattern and blackout.

**2. Pepper's Ghost**
- Simon's projector: **NEC NP-M260XS** (2,600 lm, 1024×768, 0.47:1 throw, image width = throw ÷ 0.47, 10° tilt limit) — reused from `stage-visualiser/layout.ts`.
- Sources: projector, or phone/tablet/TV lying flat.
- Reflective surface: width, height, thickness; material (acrylic, glass, PET film, teleprompter glass) with reflectance/notes.
- Layout drawn as a side view + top view with measurements: pane angle (45° default), distance, ghost position (mirror construction), image size.
- Preset: **Ardee Railway Box** — 27 × 21 cm backdrop, 23 cm deep, phone flat, pane at 45°, matte backdrop; computes the pane size and figure height guide (8–10 cm).
- Preview the ghost video on a black stage.

**3. Scene Builder**
- Three.js 3D view, orbit/pinch.
- Asset library: stage, truss, speakers/PA, amps, drum kit, mic stand, keyboard, screen, frame, pane, projector, person.
- Tap to add, drag to move, rotate/scale in Advanced.
- Media plays on screens/frames (from the library).
- Presets: Three Frames, Ardee platform, Live band stage. Save your own.

**4. Live FX**
- Draw shapes over a backdrop (a photo of the stage/band or a live preview).
- Each shape holds a stack of effects: colour wash, strobe, pulse, chase, gradient sweep, sparkle, scrolling/flash text.
- Speed set by tap tempo (BPM).
- Preset: Live band (stage photo with shapes on kit, amps, backdrop).

**Second-phone remote (last, if time)**
- Output screen shows a QR; controller phone scans it and runs the show. Shares session state; media copied once.

## Builder's calls (Claude)

- Vite + React + TypeScript; Three.js only in Scene Builder. Plain CSS with design tokens (no Tailwind).
- Device storage: IndexedDB for media and sessions.
- Hosting: GitHub Pages via a GitHub Action → a link Simon opens on his phone.
- Remote: PeerJS (free public broker) — the only extra dependency, added last.
- Reuse old maths: perspective warp (`ghost-mapper/draw.ts`), projector + mirror geometry (`stage-visualiser/layout.ts`).
- Small tests on the warp and ghost maths (Ponytail rule).
- App name in the UI: "Tree Frames".

## Open (for Simon)

- Is the NEC NP-M260XS the "new projector"? If not, its specs.

## Left to the builder

- Exact visuals, effect parameters, asset shapes, preset content.
