import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { defineConfig } from "vite";

/** 빌드된 파일의 목록과 내용의 해시를 넣은 sw.js를 만든다 */
function serviceWorker() {
  let publicDir = "";
  return {
    name: "offline-service-worker",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      publicDir = config.publicDir;
    },
    generateBundle(_, bundle) {
      const hash = createHash("sha256");
      const files = [];
      const add = (name, content) => {
        files.push(name);
        hash.update(name).update(content);
      };
      for (const item of Object.values(bundle)) add(item.fileName, item.type === "chunk" ? item.code : item.source);
      for (const entry of readdirSync(publicDir, { recursive: true, withFileTypes: true })) {
        if (!entry.isFile() || entry.name.startsWith(".")) continue;
        const path = join(entry.parentPath, entry.name);
        add(relative(publicDir, path).replaceAll("\\", "/"), readFileSync(path));
      }
      const template = readFileSync(new URL("./src/sw.js", import.meta.url), "utf8");
      hash.update(template);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: template
          .replace("__VERSION__", hash.digest("hex").slice(0, 12))
          .replace("__FILES__", JSON.stringify(files.sort())),
      });
    },
  };
}

export default defineConfig({
  // 어느 주소의 어느 폴더에 올려도 열린다
  base: "./",
  plugins: [serviceWorker()],
});
