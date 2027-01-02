import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/** Writes sw.js after the build, listing every file the app needs to run with no internet. */
function offline(): Plugin {
  let out = "";
  return {
    name: "offline", apply: "build",
    configResolved(c) { out = resolve(c.root, c.build.outDir); },
    closeBundle() {
      const all = (readdirSync(out, { recursive: true, withFileTypes: true })).filter((f) => f.isFile()).map((f) => relative(out, join(f.parentPath, f.name)).replaceAll("\\", "/")).filter((f) => f !== "sw.js" && !f.endsWith(".map") && !/^models\/(people|tap_to_cut)\./.test(f)).sort();
      const print = (b: Buffer | string) => createHash("sha256").update(b).digest("hex").slice(0, 12);
      const files = all.map((f) => [f.split("/").map(encodeURIComponent).join("/"), print(readFileSync(join(out, f)))]);
      const src = readFileSync(resolve("src/offline/sw.js"), "utf8");
      writeFileSync(join(out, "sw.js"), src.replace("/*FILES*/[]", JSON.stringify(files)).replace('/*VERSION*/"dev"', JSON.stringify(print(JSON.stringify(files) + src))));
    },
  };
}

export default defineConfig({
  base: "/new-cl-mapper-/",
  plugins: [react(), offline()],
});
