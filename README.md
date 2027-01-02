# Mapster

The main app. It was called Tree Frames until January 2027, and keeps its own address and every show saved in it.

There is a separate [demo copy](https://github.com/Simonbicky/tree-frames-demo), made for recording the college demo, with its own shows, videos and settings. Changes here do not affect it. To take a show from one to the other: Shows, export; then import it in the other app.

Phone-first projection mapping app for Simon Byrne's Minor Project (DkIT, MA Creative Practice).

**Open it:** https://simonbicky.github.io/new-cl-mapper-/

**On iPhone:** open the link in Safari → Share → **Add to Home Screen**. Open it from the Home Screen icon for a full-screen stage with no browser bars.

## The pages

| Page | What it does |
|---|---|
| **Map** | Add shapes and 3D shapes, drag the corners onto real things, and put a video, photo, colour or effect on each. |
| **Band** | Looks, words and big moments for a wedding band in front of backdrops. |
| **Sensory** | A calm space that the person in it can control. |
| **Ghost** | Pepper's ghost planner: projector or a phone lying flat, pane size, angle and material, measurements, sightlines and a 3D preview. |
| **Cues, Output, Shows** | Saved looks and GO; projector, remote and MIDI; saving, moving and opening shows. |

Railway Walk and the 3D scene builder were taken out on 2 January 2027. Old shows that used them open on the Map, with their shapes, cues and pictures. The last version with them is on the branch `before-mapster-features`, and they are still in the demo copy.

## Using it

- The stage fills the screen, with one slim toolbar that changes with what you tap: nothing selected (Add, Shapes, Backdrop, More, Undo, Redo), a shape (Media, Warp, Mask, Look, More, Undo, Redo), or a corner (nudge arrows and Done). Each tool opens its own short panel, and the shape slides up to stay in view.
- Dragging a corner shows it magnified. Hold a nudge arrow to keep moving.
- The button at the top left goes to every page, and says which one you're on. **More → Hide tools** clears the stage.
- The box on the Map is the picture that gets projected, always in its true shape. On an upright phone, the 1× button zooms in. Phone on its end as the screen: **Output → Picture shape → Tall**.
- **Starts**: a blank map offers Three frames, Drum kit and Wedding backdrop.
- **Shapes**: everything on the map, front to back. Pick, rename, hide, lock, or drag to reorder.
- **Advanced** shows every setting, on the pages that have more to show.
- **Perform** (always top right) hides everything and keeps the screen awake. On a phone, swipe sideways for the next or last cue, down for black and up to bring it back, and **hold** the exit button to leave. On a laptop, press **Esc** or click **✕ Exit**.
- Shows and media save on the device. **New blank show** (top-left button, or **Shows**) saves the current show and starts clean. **Shows** tab: duplicate, open saved shows.

- **Camera Snap** (Map → Add): photograph a real frame and a shape is fitted to its corners. **Real frame size** makes 6×4 in and other sizes at true proportions.
- **Line up shapes**: align, space evenly, make the same size.
- **Real frame size** (Map → Add): measure the projection once (two lines on the wall, with a tape) and frames come out at their real size. Measure again after moving the projector, changing its zoom or turning the phone.
- **Turn a shape**: drag the ↻ button above it, twist with two fingers, or use Warp, which also has quarter turns, flip, centre, fill the picture and square up.
- **Turn and crop what's inside**: under a shape's video, photo or effect, turn, flip, zoom and slide it without moving the shape. **Look** has brightness, contrast, saturation and hue.
- **Band in front** (Map → Backdrop, with a photo, video or the camera): a preview of a projection on the backdrop behind a band. People are found and put back in front of it by themselves. For drums, amps and stands, press **Bring something forward** and tap each one. **Dim the room** turns the lights down. It is only a preview: a real projector also lands on the band. It needs the internet the first time.
- **Resize a whole shape**: drag the ⤢ button above it, pinch with two fingers, or use Smaller and Bigger in Warp. **More → Size · Everything** resizes every shape together.
- **Try effects quickly**: once a shape has an effect, the ▲ ▼ arrows above the toolbar step through the rest, keeping its colour and settings.
- **Camera backdrop** (Map → Backdrop → Camera): the laptop webcam or phone camera, live behind your shapes. Off in Perform unless **Show in Perform** is on.
- **Text** effect: eleven ways to move (scroll, pulse, wave, type out, ghost fade…), four fills, a size slider, and the ▲ ▼ arrows step through the moves. Pick from ten fonts. Nine come with the app, so they look the same on every device; Modern uses the device's own font.
- **Projector screen** (laptop, **Output**, or the **Projector** button at the top): a second window for the projector showing only the finished picture, while you edit on the laptop. Set the projector to *extend* the display. **Outlines on the wall** helps line up empty shapes.
- **Stop** (Live, keyboard S, phone remote) fades to black and goes back to the start of the cues; **Hold** (H) pauses a timed cue and keeps its look. A timed cue can also end in a stop by itself.
- **Ghost in 3D**: the ghost only shows through the glass, labels give each part's size, and the floor shows where people can stand. The viewer's view has a room light control.
- **Clip** (Map → Media, for a video): where it starts and ends, its speed, and how late it runs, for each shape. **Spread them out** staggers every shape showing the same video.
- **No internet needed**: the app saves itself on the device the first time it opens (Shows shows when it is done), with the built-in clips. The live camera cut-out is a separate 14 MB download there. On an iPhone, open it once from the Home Screen icon while online. The phone remote still needs internet.
- **MIDI** (Output, in Chrome or Edge on a computer): program 1 plays cue 1, and so on. Or teach any note, program or control to do GO, Back, Stop, Hold, Blackout, a cue or a scene.
- **Song timeline** (in Cues): add a song to a scene, then drag cues onto it or press Record and tap them as it plays. Play it here with sound, or let one MIDI program change start it silently while Stage Traxx plays the track.
- **Cues**: a grid of buttons with pictures, with scenes as tabs. Save cue on the Map saves the look on screen. Tap a cue to play it, ⋯ for its settings, drag to reorder or onto a tab to move it.
- **Edit from the phone remote** (Edit the projection): the same shapes, tools and effects, changing the wall as you go. Photos and videos added on the remote are sent to the show device. Camera Snap there measures from the projector's lit picture.
- **Loop**: per video, plus **Loop all videos** (Map → More). With loop off a video holds its last frame.

## 3D shapes and googly eyes (Map)

- **Add › 3D shapes**: box, drum or tin, ball, wedding cake, pyramid, gem, house, steps, two walls and a room corner. Drag each dot onto the same corner of the real thing. Sides that meet stay joined, and dragging a side moves the whole shape. Pictures wrap round drums and balls. On a drum or cake tier, a dot on the top oval sets how far down you're looking.
- **👀** above any picked shape gives it googly eyes, on top of whatever it shows. The pupils rattle on the beat. With the mic on, the mouth sings along, and it falls asleep when the music stops. Off in a sensory space.

## Band (top-left menu, or the Band tab on a laptop)

For a wedding band in front of one, two or three white backdrops. It works from an empty show: the first tap makes a backdrop.

- **Play**: twenty looks in three groups, each one picture running across every backdrop. Slow: Names, First dance, Fairy lights, Starry night, Silk, Liquid gold, Champagne, Last song. Dancefloor: Party, Disco, Rock, Trad, Lasers, Equaliser (follows the mic), Neon hearts, Flames. 3D: Light tunnel, Cube wall, Light bars, The 80s. Under the look are its colours (its own, the couple's or six pairs) and its speed. Three big moments: Confetti, The drop, Big hit (keys 1 to 3, MIDI, or the phone remote). Tap the tempo or turn on the mic. Break puts up fairy lights and a clock, and coming back brings back what was there.
- **Your videos and photos** (in Play): add a file and it runs across every backdrop, or repeats on each one. Fill the cloth, or show all of it with a soft copy behind. Words and big moments go on top, cues remember it, and the phone remote can switch between them. Videos are silent, and up to 300 MB each on a laptop or 100 MB on a phone. On a laptop you can also drag a file from the computer straight onto a shape.
- **Text**: cards to put up and take down, in eight designs (gold, signature, neon, light bulbs, retro, big block, party, clean) and eighteen fonts. The first line is big and the rest sit under it. Choose colour, size, movement, height and where. Changes show as you type, and a message can be sent from the phone remote.
- **Set-up**: how many backdrops, the couple's names, date and colours.
- Cues save the look and the words. Above 130 beats a minute the looks move at half time, so they never flash more than three times a second.

## Sensory (top-left menu, or the Sensory tab on a laptop)

A calm space that the person in it can control. Everyone's needs differ, so nothing here is a treatment or a promise.

- **Eight scenes**: koi pond, glow garden, fireflies, sky lanterns, bubble tubes, jellyfish, northern lights and a breathing circle (4 seconds in, 6 out).
- **Every scene notices the person**: fish and fireflies come over, flowers grow, lanterns go up, tubes light.
- **Three ways to play**: touch with any number of fingers, hum, or one big button (an adapted switch or the Space key works). On the breathing circle, holding the button sets the breath.
- **Comfort**: brightness, movement (right down to still) and soft notes, which start off. **All quiet** fades to one low, warm light.
- **Controller**: with the remote on, other devices get the same things to play with. Choose which scenes they offer.
- **While it's on**: effects that flash, or have strong stripes or sweeping beams, become a slow colour. Hit pads stop, effects ignore sound, and every change fades. Your own videos aren't changed.

## Laptop layout

On a screen at least 1000 × 600, controls stay open down the left (Map, Band, Sensory, Ghost, Output, Shows), with the picture top right in its true shape. The bottom row is slim until there are cues, then holds the cues, GO and the big moments. Sensory shows the comfort sliders there instead. **Big picture** goes back to the full-window stage; **Show panels** returns. Phones keep the full-screen stage.

## Built-in ghosts

Clips in `public/library/`, listed in `public/library/library.json` (`[{ "file": "name.mp4", "name": "Label" }]`), appear on everyone's Ghosts shelf. This repo and site are public, so anything there can be seen and downloaded by anyone. Clips added inside the app stay on that device.

## Build

```
npm install
npm test
npm run dev
```

Pushing to `main` runs the tests, builds and deploys to GitHub Pages (`.github/workflows/pages.yml`).

Design and plan: `docs/superpowers/`. Build log for the AI declaration: `docs/build-log.md`.
