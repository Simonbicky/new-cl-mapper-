import { MediaPicker } from "../../media/MediaPicker";
import { Group, NumberIn, Row, Seg, Slider, Toggle } from "../../shell/ui";
import type { GhostState } from "../../store/session";
import type { ModeProps } from "../types";
import { ardeeBox, doubleImageMm, ghostNits, imageSize, MATERIALS, NEC, paneFor, phoneInFrame, projectorRig, tiltWarning } from "./optics";
import { sideGeometry } from "./Stage";

const PRESETS: { id: string; label: string; make: () => GhostState }[] = [
  { id: "ardee", label: "Ardee Railway Box", make: ardeeBox },
  { id: "frame", label: "Phone in a 6×4 frame", make: phoneInFrame },
  { id: "projector", label: "NEC projector rig", make: projectorRig },
];

export function GhostPanel({ session, update, advanced, toast }: ModeProps) {
  const g = session.ghost;
  const set = (p: Partial<GhostState>) => update({ ghost: { ...g, ...p } });
  const pane = (p: Partial<GhostState["pane"]>) => set({ pane: { ...g.pane, ...p } });
  const mat = MATERIALS.find((m) => m.id === g.pane.material)!;
  const geo = sideGeometry(g);
  const ghostH = Math.abs(geo.ghost[0].y - geo.ghost[1].y);
  const img = imageSize(g.throwM);
  const fit = g.box ? paneFor(g.box, g.pane.angleDeg) : null;
  const tooBig = fit && (g.pane.w > fit.w + 0.05 || g.pane.h > fit.h + 0.05);
  const tooSmall = g.source === "projector" && g.pane.w < img.w * 100;
  const tilt = g.source === "projector" ? tiltWarning(0) : null;

  return (
    <>
      <Group title="View" tip="Plan: side diagram with measurements. Preview: how the audience sees it over your backdrop. Phone output: what the phone under the pane should play.">
        <Seg value={g.view} onChange={(v) => set({ view: v })} options={[{ id: "plan", label: "Plan" }, { id: "preview", label: "Preview" }, { id: "output", label: "Phone output" }]} />
        <p className="note">{g.view === "plan" ? "Side view with real measurements." : g.view === "preview" ? "Your backdrop with the ghost blended in. Drag the ghost to place it." : "What the source screen plays. Press Perform and lay the phone under the pane."}</p>
      </Group>

      <Group title="Rig">
        <Row label="Preset" tip="Ready-made rigs. Ardee Railway Box is your 27 × 21 × 23 cm box with the phone lying flat.">
          <select className="sel" value={g.preset} onChange={(e) => { const p = PRESETS.find((x) => x.id === e.target.value); if (p) set({ ...p.make(), mediaId: g.mediaId, backdropId: g.backdropId }); }}>
            {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            <option value="custom">Custom</option>
          </select>
        </Row>
        <Row label="Source" tip="Phone flat: a phone lies screen-up under the pane. Projector: the NEC shines onto a hidden screen that the pane reflects."><Seg value={g.source} onChange={(v) => set({ source: v, preset: "custom" })} options={[{ id: "phone", label: "Phone flat" }, { id: "projector", label: "Projector" }]} /></Row>
        <Row label="Material" tip="The clear sheet the ghost reflects in. Brighter materials give a brighter, sharper ghost."><select className="sel" value={g.pane.material} onChange={(e) => pane({ material: e.target.value })}>{MATERIALS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Row>
        <p className="note">{mat.note}<br />Reflects about {+(mat.reflectance * 100).toFixed(1)}% at 45° · {mat.cost}.</p>
        <NumberIn tip="Width of the reflective sheet. It must be at least as wide as the picture it reflects." label="Pane width" value={g.pane.w} step={0.5} unit="cm" onChange={(v) => pane({ w: v })} />
        <NumberIn tip="Length of the sheet from its bottom edge to its top edge, along the slope." label="Pane height" value={g.pane.h} step={0.5} unit="cm" onChange={(v) => pane({ h: v })} />
        {fit && <p className="note">Largest pane that fits this box at {g.pane.angleDeg}°: <b>{fit.w.toFixed(1)} × {fit.h.toFixed(1)} cm</b>. <button className="btn" onClick={() => pane({ w: +fit.w.toFixed(1), h: +fit.h.toFixed(1) })}>Use it</button></p>}
        {tooBig && <p className="warn">This pane is bigger than the box allows — it won't sit at {g.pane.angleDeg}°.</p>}
        {tooSmall && <p className="warn">The projected image is {(img.w * 100).toFixed(0)} cm wide — wider than the pane, so the edges of the ghost will be cut off.</p>}
      </Group>

      <Group title="Ghost video" tip="The clip that becomes the ghost. Videos on pure black work best — black turns invisible. Photo → ghost turns any photo of a person into an 8-second ghost clip.">
        <MediaPicker value={g.mediaId} onPick={(id) => set({ mediaId: id })} accept="video/*,image/*" toast={toast} />
        <Slider label="Size" tip="How big the ghost plays on the source screen, so its feet land where you want." value={g.fig.scale} min={0.2} max={2} onChange={(v) => set({ fig: { ...g.fig, scale: v } })} format={(v) => `${Math.round(v * 100)}%`} />
        <Toggle tip="The pane mirrors the picture. Flip it so the ghost appears the right way up." label="Flip for reflection" value={g.fig.flip} onChange={(v) => set({ fig: { ...g.fig, flip: v } })} />
        <p className="note">If the ghost looks upside-down in the pane, switch Flip. If it looks dim or vanishes, turn the phone 90° — phone screens are polarised and plain sheets reflect one direction far better.</p>
      </Group>

      <Group title="Backdrop (for Preview)" tip="The picture behind the ghost, so you can check placement before building.">
        <MediaPicker value={g.backdropId} onPick={(id) => set({ backdropId: id })} accept="image/*,video/*" toast={toast} />
        <p className="note">Print backdrops on matte paper — gloss acts like a mirror and washes the ghost out.</p>
      </Group>

      <Group title="Measurements" tip="Worked out from your rig. Ghost height is the tallest the ghost can appear; brightness is a rough guide for comparing set-ups.">
        <div className="measures">
          {g.box && <><span>Box (w × h × d)</span><b>{g.box.w} × {g.box.h} × {g.box.d} cm</b></>}
          <span>Pane</span><b>{g.pane.w} × {g.pane.h} cm at {g.pane.angleDeg}°</b>
          <span>Ghost height (max)</span><b>{ghostH.toFixed(1)} cm</b>
          {g.source === "phone" && g.box && <><span>Figure in the video</span><b>{g.figureCm} cm of {g.box.h} cm backdrop</b></>}
          {g.source === "projector" && <><span>Throw distance</span><b>{g.throwM.toFixed(2)} m</b><span>Image size</span><b>{(img.w * 100).toFixed(0)} × {(img.h * 100).toFixed(0)} cm ({img.diagIn.toFixed(0)}″)</b></>}
          <span>Ghost brightness</span><b>≈ {Math.round(ghostNits(g))} nits</b>
          <span>Double image</span><b>{doubleImageMm(g.pane.material, g.pane.thicknessMm) < 0.1 ? "none visible" : `${doubleImageMm(g.pane.material, g.pane.thicknessMm).toFixed(1)} mm apart`}</b>
        </div>
        {tilt && <p className="warn">{tilt}</p>}
        {g.source === "projector" && <p className="note">{NEC.name}: {NEC.lumens} lm, {NEC.resolution}, {NEC.throwRatio}:1 throw, max tilt {NEC.tiltMax}°.</p>}
      </Group>

      {advanced && (
        <Group title="Advanced">
          <Slider tip="45° is the classic angle. Changing it moves where the ghost appears and how big a pane fits." label="Pane angle" value={g.pane.angleDeg} min={30} max={60} step={1} unit="°" onChange={(v) => pane({ angleDeg: v })} />
          <NumberIn tip="Thicker sheets show a second, fainter ghost from their back face." label="Thickness" value={g.pane.thicknessMm} step={0.5} unit="mm" onChange={(v) => pane({ thicknessMm: v })} />
          {doubleImageMm(g.pane.material, g.pane.thicknessMm) > 1 && <p className="warn">The back face makes a second ghost {doubleImageMm(g.pane.material, g.pane.thicknessMm).toFixed(1)} mm away — thinner sheet, PET film or teleprompter glass fixes it.</p>}
          {g.source === "projector" && <Slider label="Throw" tip="Distance from the projector lens to the screen. Further away gives a bigger picture." value={g.throwM} min={0.4} max={1.1} unit=" m" onChange={(v) => set({ throwM: v })} />}
          {g.box && <>
            <NumberIn label="Box width" value={g.box.w} step={0.5} unit="cm" onChange={(v) => set({ box: { ...g.box!, w: v }, preset: "custom" })} />
            <NumberIn label="Box height" value={g.box.h} step={0.5} unit="cm" onChange={(v) => set({ box: { ...g.box!, h: v }, preset: "custom" })} />
            <NumberIn label="Box depth" value={g.box.d} step={0.5} unit="cm" onChange={(v) => set({ box: { ...g.box!, d: v }, preset: "custom" })} />
            <NumberIn tip="How tall the figure should look against the backdrop (8–10 cm suits the Ardee box)." label="Figure height" value={g.figureCm} step={0.5} unit="cm" onChange={(v) => set({ figureCm: v })} />
          </>}
          {!g.box && g.source === "phone" && <button className="btn" onClick={() => set({ box: { w: 27, h: 21, d: 23 } })}>Add a box</button>}
        </Group>
      )}
    </>
  );
}
