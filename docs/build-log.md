# Build log (for the AI declaration)

Tool: Claude (Anthropic), Opus 5.5, in the Claude app, with the superpowers brainstorming/planning skills and the Ponytail skill. Media prompts were written for Muse and Gemini.

| Date | What Simon asked | What was built / decided | What failed or changed |
|---|---|---|---|
| 20 Dec | Rebuild the projection mapping app; reuse the Muse versions? | Read `ghost-mapper` and `stage-visualiser`: both only run inside Muse. Decided to rebuild clean and reuse the warp and projector maths. | Muse builds tied to Muse storage; one ~90 KB UI file each. |
| 20 Dec | Four features, phone-first, no buttons over the stage, Simple/Advanced, iPhone 15, remote phone | Design + plan written (`docs/superpowers/`). One app, four modes, on-device storage, GitHub Pages. | Deadline passed: cut to core of all four. MIDI left out. |
| 20 Dec | Start building | Shell: full-screen stage, floating button, three-height sheet, Perform (wake lock, triple-tap exit), shows saved on the device, media library (100 MB cap per file). | Dev tool versions clashed on install; moved to current versions. Tab names shortened to fit the phone. |
| 20 Dec | 3 Frames | Shapes, true perspective corner warp (homography → CSS matrix3d), media on each, nudge pad for projector alignment, blackout, test pattern. | — |
| 20 Dec | Pepper's Ghost with the new projector, pane sizes and materials, phone as source | NEC NP-M260XS specs, pane-fit maths, material list (approx. reflectance), side view with measurements, preview over backdrop, phone output view (flipped), Ardee Railway Box preset (27 × 21 × 23 cm → pane 27 × 29.7 cm). | First diagram cut off its labels; widened. |
| 20 Dec | Live FX for bands | Draw / rectangle tools with corner snapping, stacked effects per shape, scrolling text, tap tempo locked to the beat, Live band preset. | Strobe first flashed twice a beat; set to once per beat (speed control for faster). Panel buttons wrapped on the phone; fixed. |
| 20 Dec | Capture-style 3D scene builder | Three.js stage, 12-item asset library, tap to place, drag to move, video/photos on screens and frames, three presets, save your own. | Too dark and too close on a portrait phone; camera steps back in portrait, lights brightened. |
| 20 Dec | Gemini / Muse help | Prompts written for ghost videos (Muse), stage photo and portraits (Gemini) and a materials research table (Gemini Deep Research). | — |
| 20 Dec | Gemini Deep Research on pane materials | Ghost mode now uses its figures: usable reflectance at 45° (acrylic 4.9%, glass 5.3%, PET ~12%, teleprompter 30%), double-image offset per mm, Irish/UK cost ranges, PET tensioning and teleprompter coating-side tips, and the phone-polarisation tip. | Earlier placeholder reflectance values (8–10%) replaced. |
