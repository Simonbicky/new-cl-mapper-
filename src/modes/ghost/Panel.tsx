import { MediaPicker } from "../../media/MediaPicker";
import { Btn, Group, NumberIn, Row, Seg, Slider, Toggle } from "../../shell/ui";
import type { GhostAuto, GhostState } from "../../store/session";
import type { ModeProps } from "../types";
import { bestSide, biggestThatFits, brightness, cm, ghostContrast, ghostForSpace, liftBox, rig, seatMap, SPACES } from "./auto";
import { doubleImageMm, MATERIALS, NEC } from "./optics";
import { autoOf, needsSetup } from "./Stage";
import { roomApi } from "./roomApi";
import { GhostWizard } from "./Wizard";

const ICON: Record<string, string> = {
  box: "M4 8l8-4 8 4v9l-8 4-8-4z M4 8l8 4 8-4 M12 12v9",
  room: "M3 20V8l9-5 9 5v12z M9 20v-6h6v6",
  pub: "M3 20h18 M5 20v-5h14v5 M8 15V8 M16 15V8 M6 8h12",
};

export function GhostPanel(props: ModeProps) {
  if (needsSetup(props.session.ghost)) return <GhostWizard {...props} />;
  return <GhostSetup {...props} />;
}

function GhostSetup({ session, update, advanced, toast }: ModeProps) {
  const g = session.ghost, a = autoOf(g), r = rig(a);
  const set = (p: Partial<GhostState>) => update({ ghost: { ...g, ...p } });
  const setA = (p: Partial<GhostAuto>) => {
    const next = { ...a, ...p };
    // moving things keeps the rig on the side with room, unless the person picked the side
    set({ auto: p.side ? next : { ...next, side: bestSide(next) } });
  };
  const mat = MATERIALS.find((m) => m.id === g.pane.material) ?? MATERIALS[0];
  const nits = brightness(a, mat.id, r);
  const lux = a.lux ?? 5, strong = ghostContrast(nits, lux);
  const dbl = doubleImageMm(mat.id, g.pane.thicknessMm);

  return (
    <>
      <Group title="1 · Where" tip="Pick the kind of space. Everything else is worked out for you: you just drag the viewer and the ghost on the plan.">
        <div className="chip-grid">
          {SPACES.map((s) => (
            <button key={s.id} className={`chip ${a.space === s.id ? "on" : ""}`} onClick={() => set({ ...ghostForSpace(s.id, g) })}>
              <svg viewBox="0 0 24 24"><path d={ICON[s.id]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>{s.label}
            </button>
          ))}
        </div>
        <p className="note">{SPACES.find((s) => s.id === a.space)!.blurb}</p>
        <div className="btns"><Btn onClick={() => set({ auto: undefined, setup: { step: 0, device: a.device, space: a.space } })}>Start the set-up questions again</Btn></div>
      </Group>

      <Group title="2 · What makes the ghost" tip="Phone laid flat: the classic tabletop box. Projector: the NEC shines onto a screen hidden to the side, for a person-sized ghost.">
        <Seg value={a.device} onChange={(device) => { if (device === "projector" && a.space === "box") return toast("The projector is too big for the tabletop box — pick a room first."); const next = { ...a, device }; set({ auto: { ...next, side: bestSide(next) }, source: device, fig: { ...g.fig, flip: device === "phone" } }); }}
          options={[{ id: "phone", label: "Phone laid flat" }, { id: "projector", label: "NEC projector" }]} />
      </Group>

      <Group title="3 · Your ghost" tip="The clip that becomes the ghost. Videos on pure black work best — black turns invisible.">
        <MediaPicker value={g.mediaId} onPick={(id) => set({ mediaId: id })} accept="video/*,image/*" toast={toast} />
        {a.device === "projector" && <>
          <Slider label="Ghost height" tip="How tall the ghost appears. Bigger needs a bigger pane and more room to the side for the screen and projector." value={a.size} min={0.3} max={2.2} step={0.05} onChange={(size) => setA({ size })} format={(v) => cm(v)} />
          <div className="btns">
            <Btn onClick={() => { const b = biggestThatFits(a); if (b) set({ auto: { ...a, ...b } }); else toast("Nothing fits there — move the ghost spot towards the middle of the room."); }}>Biggest that fits</Btn>
          </div>
          <Row label="Screen side" tip="Which side of the ghost the hidden screen and projector go. It picks the side with room automatically."><Seg value={a.side > 0 ? "r" : "l"} onChange={(v) => setA({ side: v === "r" ? 1 : -1 })} options={[{ id: "l", label: "Left" }, { id: "r", label: "Right" }]} /></Row>
        </>}
      </Group>

      <Group title="4 · Place it" tip="Plan: drag the viewer, the ghost spot and the projector. 3D: look around the set-up. Viewer's view: what the audience sees. Output: what to play on the phone or projector.">
        <Seg value={a.view} onChange={(view) => set({ auto: { ...a, view } })} options={[{ id: "plan", label: "Plan" }, { id: "3d", label: "3D" }, { id: "eye", label: "Viewer's view" }, { id: "output", label: "Output" }]} />
        <p className="note">{a.view === "plan" ? (a.space === "box" ? "Drag the viewer. The box sets everything else." : a.device === "projector" ? "Drag the viewer and the ghost. Drag the projector to choose the side — further away makes a bigger ghost." : "Drag the viewer and where the ghost should appear.")
          : a.view === "3d" ? "Drag to look around. Like the real thing, the ghost only shows through the glass. Look past the pane and it fades to a hint." : a.view === "eye" ? "What the viewer sees from where they are, in the light you set below." : "Press Perform to show this full screen on the phone or projector."}</p>
        {a.view === "3d" && <>
          <div className="btns"><Btn onClick={() => roomApi.look?.("round")}>Whole room</Btn><Btn onClick={() => roomApi.look?.("above")}>From above</Btn><Btn onClick={() => roomApi.look?.("kit")}>Backstage</Btn></div>
          <Toggle label="Name everything" tip="Labels each part with its size, so you can build from the picture." value={a.names !== false} onChange={(names) => setA({ names })} />
          {a.space !== "box" && <Toggle label="Where people can stand" tip="Colours the floor. Green: they see the whole ghost. Amber: part of it. Red: they can see the hidden screen or projector. No colour: no ghost from there." value={!!a.seats} onChange={(seats) => setA({ seats })} />}
          {a.seats && a.space !== "box" && <p className="note">The whole ghost shows from {Math.round(seatMap(a).good * 100)}% of the audience floor (green), at {a.seated ? "sitting" : "standing"} eye height.</p>}
        </>}
        {a.view === "eye" && <>
          <Slider label="Room light" tip="About 1 lux is blackout, 5 a dark theatre, 50 a dim pub, 300 a lit room." value={Math.log10(lux)} min={0} max={2.5} step={0.05} onChange={(v) => setA({ lux: Math.round(10 ** v) })} format={() => `${lux} lux`} />
          <p className={strong >= 3 ? "ok-line" : "warn"}>{strong >= 12 ? "Strong ghost" : strong >= 3 ? "Ghost shows, a bit faint" : "Too bright in here: the ghost is washed out"}</p>
        </>}
        {(a.view === "3d" || a.view === "eye") && <div className="btns"><Btn onClick={async () => { if (await roomApi.save?.()) toast("Picture saved"); }}>Save a picture</Btn></div>}
        <Row label="Viewer" tip="Eye height changes what they can see past the pane."><Seg value={a.seated ? "s" : "t"} onChange={(v) => setA({ seated: v === "s" })} options={[{ id: "s", label: "Sitting" }, { id: "t", label: "Standing" }]} /></Row>
      </Group>

      <Group title="Photo from the audience's view" tip="Optional. Take a photo from where the audience will be. The Viewer's view then shows the ghost in your own room, instead of a plain 3D one.">
        <MediaPicker value={a.photoId} onPick={(photoId) => set({ auto: { ...a, photoId, view: photoId ? "eye" : a.view } })} accept="image/*" toast={toast} />
      </Group>

      <Group title="Build list" tip="Worked out from the space, the device and where you dragged things.">
        {r.warnings.map((w) => <p key={w} className="warn">⚠ {w}</p>)}
        {liftBox(a) > 0.01 && <p className="warn">⚠ From here the viewer looks down on the box and the top of the ghost is cut off. Lift the box about {cm(liftBox(a))}, on some books say.</p>}
        {!r.warnings.length && <p className="ok-line">✓ It fits. The ghost appears {cm(r.ghost.h)} tall, {cm(r.dist)} from the viewer.</p>}
        <div className="build-list">
          <div><b>Pane</b><span>{cm(r.pane.w)} wide × {cm(r.pane.h)} {r.kind === "side" ? "tall, standing upright, turned 45° across the viewer's line of sight" : "long, leaning towards the viewer at 45°"}.</span></div>
          <div><b>{r.kind === "side" ? "Screen" : "Phone"}</b><span>{r.kind === "side" ? `${cm(r.source.w)} × ${cm(r.source.h)} rear-projection screen, standing ${a.side > 0 ? "right" : "left"} of the pane, facing it. Tracing paper or a shower curtain works.` : `Under the pane, top of the video towards the viewer.`}</span></div>
          {r.projector && <div><b>Projector</b><span>{cm(r.projector.throw)} behind the screen, lens at {cm(r.projector.pos.y)} high, set to rear projection.</span></div>}
          {r.blocker && <div><b>Black flat</b><span>{cm(r.blocker.w)} × {cm(r.blocker.h)} in front of the {r.kind === "side" ? "screen and projector" : "phone"}, so the audience can't see them.</span></div>}
          <div><b>Ghost</b><span>Appears {cm(r.ghost.h)} tall{r.ghost.bottom > 0.01 ? `, ${cm(r.ghost.bottom)} off the ${a.space === "box" ? "box floor" : "floor"}` : ""}. Keep the area behind it dark.</span></div>
        </div>
        <Row label="Pane material" tip="Brighter materials give a brighter, sharper ghost.">
          <select className="sel" value={mat.id} onChange={(e) => set({ pane: { ...g.pane, material: e.target.value } })}>{MATERIALS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        </Row>
        <p className="note">{mat.note} · {mat.cost}</p>
        <p className="note">Ghost brightness ≈ {Math.round(nits)} nits{nits < 15 ? " — needs a dark room" : nits < 40 ? " — dim room" : " — works with some light"}.</p>
      </Group>

      <Group title="Output">
        <Toggle tip="If the ghost looks upside-down or back-to-front in the pane, switch this." label="Flip picture" value={g.fig.flip} onChange={(v) => set({ fig: { ...g.fig, flip: v } })} />
        <Slider label="Size on screen" tip="Shrinks or grows the ghost inside the phone or projector picture." value={g.fig.scale} min={0.2} max={2} onChange={(v) => set({ fig: { ...g.fig, scale: v } })} format={(v) => `${Math.round(v * 100)}%`} />
      </Group>

      {advanced && (
        <Group title="Check my build" tip="The finer details, for when you're building it for real.">
          <NumberIn tip="Thicker sheets show a second, fainter ghost from their back face." label="Pane thickness" value={g.pane.thicknessMm} step={0.5} unit="mm" onChange={(v) => set({ pane: { ...g.pane, thicknessMm: v } })} />
          <p className="note">Double image: {dbl < 0.1 ? "none visible" : `${dbl.toFixed(1)} mm apart${dbl > 1 ? " — use a thinner sheet or PET film" : ""}`}.</p>
          {a.device === "projector" && <p className="note">{NEC.name}: {NEC.lumens} lm, {NEC.throwRatio}:1 throw, so a {cm(r.source.w)} wide picture needs {cm(r.projector!.throw)} from lens to screen. Keep it level (max tilt {NEC.tiltMax}°).</p>}
          <p className="note">Viewer's eye height: {cm(r.eye.y)}. Pane edges: keep them out of the light, and tape any frame matt black.</p>
          <p className="note">If the ghost looks dim or vanishes with a phone, turn the phone 90° — phone screens are polarised.</p>
        </Group>
      )}
    </>
  );
}
