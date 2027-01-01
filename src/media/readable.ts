// Make sure this browser can open a file before it goes in the library, so nothing is saved that would only ever show black.
export class CantOpen extends Error {}
const ext = (f: File) => f.name.toLowerCase().match(/\.([^.]+)$/)?.[1] ?? "";
export const isVideo = (f: File) => f.type.startsWith("video") || ["mov", "mp4", "m4v", "webm"].includes(ext(f));
export const isHeic = (f: File) => /hei[cf]/.test(f.type) || ["heic", "heif"].includes(ext(f));

const opensPhoto = (f: Blob) => new Promise<boolean>((ok) => {
  const url = URL.createObjectURL(f), im = new Image(), done = (v: boolean) => { URL.revokeObjectURL(url); ok(v); };
  im.onload = () => done(im.naturalWidth > 0); im.onerror = () => done(false); im.src = url;
});
const opensVideo = (f: Blob) => new Promise<boolean>((ok) => {
  const url = URL.createObjectURL(f), v = Object.assign(document.createElement("video"), { muted: true, playsInline: true, preload: "metadata" });
  let over = false;
  const done = (r: boolean) => { if (over) return; over = true; clearTimeout(slow); v.removeAttribute("src"); v.load(); URL.revokeObjectURL(url); ok(r); };
  const slow = setTimeout(() => done(true), 10000); // no answer isn't a no
  v.onloadedmetadata = () => done(v.videoWidth > 0); // sound without a picture means the picture can't be read
  v.onerror = () => done(false); v.src = url;
});

/** The file, ready to use. iPhone photos (HEIC) are changed to JPEG where the browser needs it. */
export async function readable(f: File): Promise<File> {
  if (isVideo(f)) {
    if (await opensVideo(f)) return f;
    throw new CantOpen(`This browser can't play ${f.name}. If it's from an iPhone, try the app in Safari, or set the iPhone to Settings › Camera › Formats › Most Compatible and film it again.`);
  }
  if (await opensPhoto(f)) return f;
  if (isHeic(f)) try {
    const { heicTo } = await import("heic-to"); // large, so only fetched when it's needed
    const jpg = await heicTo({ blob: f, type: "image/jpeg", quality: 0.9 });
    return new File([jpg], f.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch { /* fall through */ }
  throw new CantOpen(`This browser can't open ${f.name}. Save it as a JPEG or PNG and add that.`);
}
