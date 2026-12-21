import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { addMedia, listMedia, loadSession, saveSession, lastSessionId, MediaTooBig, MAX_MEDIA_BYTES } from "../src/store/db";
import { newSession } from "../src/store/session";

describe("db", () => {
  it("session round-trips", async () => {
    const s = newSession("frames");
    s.name = "Test show";
    await saveSession(s);
    expect(await loadSession(s.id)).toEqual(s);
    expect(await lastSessionId()).toBe(s.id);
  });

  it("rejects files over the cap", async () => {
    const big = { name: "huge.mp4", type: "video/mp4", size: MAX_MEDIA_BYTES + 1 } as File;
    await expect(addMedia(big)).rejects.toBeInstanceOf(MediaTooBig);
  });

  it("listMedia omits blobs", async () => {
    const f = new File([new Uint8Array(10)], "ghost.mp4", { type: "video/mp4" });
    const m = await addMedia(f);
    const list = await listMedia();
    const row = list.find((r) => r.id === m.id)!;
    expect(row.name).toBe("ghost");
    expect(row.kind).toBe("video");
    expect("blob" in row).toBe(false);
  });
});

import { mediaUrl, mediaInfo, deleteMedia } from "../src/store/db";
describe("media loading", () => {
  it("two views asking at once share one link", async () => {
    const m = await addMedia(new File([new Uint8Array(5)], "a.mp4", { type: "video/mp4" }));
    const [a, b] = await Promise.all([mediaUrl(m.id), mediaUrl(m.id)]);
    expect(a).toBe(b);
  });
  it("kind and link come together, so a video never shows as a picture first", async () => {
    const m = await addMedia(new File([new Uint8Array(5)], "clip.mp4", { type: "video/mp4" }));
    const info = await mediaInfo(m.id);
    expect(info?.kind).toBe("video"); expect(info?.url).toMatch(/^blob:/);
  });
  it("deleting frees the link", async () => {
    const m = await addMedia(new File([new Uint8Array(5)], "b.png", { type: "image/png" }));
    const u1 = await mediaUrl(m.id); await deleteMedia(m.id);
    expect(await mediaUrl(m.id)).toBeNull(); expect(u1).toBeTruthy();
  });
});
