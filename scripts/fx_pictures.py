"""Draws the small picture of every effect for the effects list, by running the real effects.
First: npx vite --port 5199     Then: python3 scripts/fx_pictures.py     Needs: playwright, Chrome"""
import base64, os
from playwright.sync_api import sync_playwright
OUT = os.path.join(os.path.dirname(__file__), "../public/fx"); os.makedirs(OUT, exist_ok=True)
JS = """async () => {
  const at = '/new-cl-mapper-/src/modes/';
  const { EFFECTS, startColour, makeEffect } = await import(at + 'fx/effects.ts'), { paintSurface } = await import(at + 'frames/surfaceCanvas.ts'), { makeSurface, rect } = await import(at + 'frames/model.ts');
  const { setBand } = await import('/new-cl-mapper-/src/live/band.ts'), { holdTime, isSlow, addTouch } = await import('/new-cl-mapper-/src/live/sensory.ts');
  await document.fonts.ready; const out = {}, best = { strobe: 0.05, pulse: 0.05, chase: 0.1, breathe: 2, lightning: 0, burst: 0.35, trace: 2.6 };
  for (const e of EFFECTS) { if (e.id === 'media' || e.id === 'dance') continue;
    const c = Object.assign(document.createElement('canvas'), { width: 320, height: 200 }), x = c.getContext('2d'), s = { ...makeSurface('rect', rect(0, 0, 1, 1), 'a'), id: e.id, content: { kind: 'effects', effects: [makeEffect(e.id, startColour(e.id), e.id === 'text' ? { text: 'Abc', move: 'still' } : e.id === 'band' ? { look: 'fairy', blend: 'normal' } : {})] } };
    setBand({}, [s], 1.6, 120); const bands = Array.from({ length: 16 }, (_, i) => 0.35 + 0.5 * Math.abs(Math.sin(i * 1.3)));
    const score = () => { const d = x.getImageData(0, 0, 320, 200).data; let n = 0; for (let i = 0; i < d.length; i += 40) n += d[i] + d[i + 1] + d[i + 2]; return n; };
    let pick = null, top = -1; const many = e.id === 'lightning' ? 90 : isSlow(e.id) ? 130 : 26;
    for (let f = 0; f < many; f++) { const beat = e.id in best && e.id !== 'lightning' ? best[e.id] + (f < many - 1 ? 0 : 0) : 20 + f * 0.11; if (isSlow(e.id)) { holdTime(40 + f * 0.05); if (e.id === 'touch') addTouch(0.3 + 0.4 * (f / many), 0.5 + 0.2 * Math.sin(f / 14)); } x.setTransform(1, 0, 0, 1, 0, 0); paintSurface(x, s, 320, 200, beat, 0.9, bands, false, false, (p) => p); if (f % 6 === 0) await new Promise((r) => setTimeout(r, 30)); if (e.id === 'lightning') { const n = score(); if (n > top) { top = n; pick = c.toDataURL('image/jpeg', 0.8); } } }
    out[e.id] = pick ?? c.toDataURL('image/jpeg', 0.8); }
  return out; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--no-sandbox", "--no-proxy-server", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    g = b.new_page(); g.goto("http://127.0.0.1:5199/new-cl-mapper-/"); g.wait_for_timeout(4000)
    for k, v in g.evaluate(JS).items(): open(f"{OUT}/{k}.jpg", "wb").write(base64.b64decode(v.split(",")[1]))
    b.close()
# These are a whole shape of one colour that comes and goes, so a single moment of them says nothing: drawn by hand instead.
from PIL import Image, ImageDraw, ImageFilter
W, H, C = 320, 200, (74, 168, 255)
def pic(name, draw): i = Image.new("RGB", (W, H)); draw(ImageDraw.Draw(i), i); i.save(f"{OUT}/{name}.jpg", quality=84)
mix = lambda k: tuple(int(c * k) for c in C)
pic("strobe", lambda d, i: [d.rectangle([x * 64, 0, x * 64 + 31, H], fill=(255, 255, 255)) for x in range(5)])
pic("pulse", lambda d, i: [d.rectangle([x, 0, x, H], fill=mix(2.718 ** (-3.2 * ((x / W * 3) % 1)))) for x in range(W)])
pic("breathe", lambda d, i: [d.rectangle([x, 0, x, H], fill=mix(max(0, __import__("math").sin(x / W * 3.1416)))) for x in range(W)])
pic("chase", lambda d, i: [d.rounded_rectangle([14 + n * 75, 56, 78 + n * 75, 144], 8, fill=mix([.12, .3, 1, .12][n])) for n in range(4)])
def people(d, i):
    for x, k, c in [(70, 1, (255, 90, 190)), (160, 1.12, C), (250, .95, (120, 255, 190))]:
        h = 74 * k; top = 190 - h * 2; d.ellipse([x - 15 * k, top - 8, x + 15 * k, top + 24 * k], fill=c); d.rounded_rectangle([x - 21 * k, top + 30 * k, x + 21 * k, top + 92 * k], 12, fill=c); d.line([x - 18 * k, top + 38 * k, x - 40 * k, top + 2], fill=c, width=11); d.line([x + 18 * k, top + 38 * k, x + 38 * k, top + 4], fill=c, width=11); d.line([x - 10 * k, top + 88 * k, x - 16 * k, 196], fill=c, width=14); d.line([x + 10 * k, top + 88 * k, x + 17 * k, 196], fill=c, width=14)
    i.paste(Image.blend(i.filter(ImageFilter.GaussianBlur(9)), i, .62))
pic("dance", people)
def glow(d, i):
    for x, y, r in [(90, 120, 46), (160, 84, 62), (236, 62, 80)]: d.ellipse([x - r / 2, y - r / 2, x + r / 2, y + r / 2], fill=mix(.95))
    i.paste(i.filter(ImageFilter.GaussianBlur(22)))
pic("touch", glow)
