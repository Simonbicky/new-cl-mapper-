import type { FontId } from "../../store/session";

/** `size` evens the fonts out: some draw much smaller than others at the same size. */
export const FONTS: { id: FontId; label: string; family: string; weight: number; size: number }[] = [
  { id: "modern", label: "Modern", family: "-apple-system, system-ui, sans-serif", weight: 800, size: 1 },
  { id: "poster", label: "Poster", family: '"Bebas Neue", sans-serif', weight: 400, size: 1.25 },
  { id: "elegant", label: "Elegant", family: '"Abril Fatface", serif', weight: 400, size: 1 },
  { id: "classic", label: "Classic", family: '"Cinzel", serif', weight: 700, size: 1 },
  { id: "script", label: "Wedding script", family: '"Great Vibes", cursive', weight: 400, size: 1.3 },
  { id: "hand", label: "Handwritten", family: '"Caveat", cursive', weight: 700, size: 1.3 },
  { id: "type", label: "Typewriter", family: '"Special Elite", monospace', weight: 400, size: 1 },
  { id: "neon", label: "Neon", family: '"Monoton", sans-serif', weight: 400, size: 1 },
  { id: "spooky", label: "Spooky", family: '"Creepster", fantasy', weight: 400, size: 1.15 },
  { id: "gothic", label: "Gothic", family: '"UnifrakturCook", serif', weight: 700, size: 1.15 },
  { id: "dancing", label: "Dancing script", family: '"Dancing Script", cursive', weight: 700, size: 1.2 },
  { id: "brush", label: "Brush", family: '"Pacifico", cursive', weight: 400, size: 1 },
  { id: "romantic", label: "Romantic", family: '"Playfair Display", serif', weight: 800, size: 1 },
  { id: "heavy", label: "Heavy", family: '"Anton", sans-serif', weight: 400, size: 1.05 },
  { id: "disco", label: "Disco", family: '"Righteous", sans-serif', weight: 400, size: 1 },
  { id: "comic", label: "Comic", family: '"Bangers", cursive', weight: 400, size: 1.15 },
  { id: "celtic", label: "Celtic", family: '"Uncial Antiqua", serif', weight: 400, size: 1 },
  { id: "slab", label: "Slab", family: '"Alfa Slab One", serif', weight: 400, size: 0.92 },
];
export const fontOf = (id?: FontId) => FONTS.find((f) => f.id === id) ?? FONTS[0];

let loaded = 0;
/** Goes up each time a font arrives, so anything measured before then is measured again. */
export const fontsLoaded = () => loaded;
const asked = new Set<FontId>();
/** The canvas font setting. Fonts load the first time they're used; the words redraw every frame, so they switch over by themselves. */
export function canvasFont(id: FontId | undefined, px: number): string {
  const f = fontOf(id), css = `${f.weight} ${px * f.size}px ${f.family}`;
  if (!asked.has(f.id) && typeof document !== "undefined" && document.fonts) {
    asked.add(f.id);
    document.fonts.load(css).then(() => { loaded++; }).catch(() => asked.delete(f.id)); // offline: try again next time
  }
  return css;
}
