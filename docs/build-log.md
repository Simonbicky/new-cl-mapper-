# Build log (for the AI declaration)

Tool: Claude (Anthropic), Opus 5.5, in the Claude app, with the superpowers brainstorming/planning skills and the Ponytail skill. Media prompts were written for Muse and Gemini.

| Date | What Simon asked | What was built / decided | What failed or changed |
|---|---|---|---|
| 20 Dec | Rebuild the projection mapping app; reuse the Muse versions? | Read `ghost-mapper` and `stage-visualiser`: both only run inside Muse. Decided to rebuild clean and reuse the warp and projector maths. | Muse builds tied to Muse storage; one ~90 KB UI file each. |
| 20 Dec | Four features, phone-first, no buttons over the stage, Simple/Advanced, iPhone 15, remote phone | Design + plan written (`docs/superpowers/`). One app, four modes, on-device storage, GitHub Pages. | Deadline passed: cut to core of all four. MIDI left out. |
| 20 Dec | Start building | Shell: full-screen stage, floating button, three-height sheet, Perform (wake lock, triple-tap exit), shows saved on the device, media library (100 MB cap per file). | Dev tool versions clashed on install; moved to current versions. Tab names shortened to fit the phone. |
