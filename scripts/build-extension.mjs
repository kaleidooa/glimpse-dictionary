import { build } from "vite";
import react from "@vitejs/plugin-react";
import { renderPolicy } from "./render-policy.mjs";
import { mkdir, copyFile, readFile, writeFile, cp, rm } from "node:fs/promises";
import { resolve, dirname, basename } from "node:path";
const outDir = resolve("dist-extension");
if (dirname(outDir) !== resolve(".") || basename(outDir) !== "dist-extension")
  throw new Error("Refusing to clean an unexpected output directory");
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
await build({
  configFile: false,
  base: "./",
  plugins: [react()],
  build: {
    outDir: resolve(outDir, "lab"),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve("index.html"),
        dashboard: resolve("dashboard.html"),
        pdf: resolve("pdf.html"),
      },
    },
  },
});
await build({
  configFile: false,
  publicDir: false,
  build: {
    outDir,
    emptyOutDir: false,
    lib: {
      entry: {
        background: resolve("extension/background.ts"),
        popup: resolve("extension/popup.ts"),
      },
      formats: ["es"],
      fileName: (_format, name) => `${name}.js`,
    },
  },
});
await build({
  configFile: false,
  publicDir: false,
  build: {
    outDir,
    emptyOutDir: false,
    lib: {
      entry: resolve("extension/content.ts"),
      name: "GlimpseContent",
      formats: ["iife"],
      fileName: () => "content.js",
    },
  },
});
for (const name of ["manifest.json", "popup.html", "popup.css"])
  await copyFile(`extension/${name}`, resolve(outDir, name));
await writeFile(resolve(outDir, "privacy.html"), await renderPolicy());
await writeFile(resolve(outDir, "privacy.ko.html"), await renderPolicy("ko"));
await cp("extension/_locales", resolve(outDir, "_locales"), {
  recursive: true,
});
await cp("extension/icons", resolve(outDir, "icons"), { recursive: true });
for (const asset of ["cmaps", "standard_fonts", "wasm", "iccs"])
  await cp(
    resolve("node_modules/pdfjs-dist", asset),
    resolve(outDir, "pdf-assets", asset),
    { recursive: true },
  );
await cp(
  "node_modules/pdfjs-dist/web/images",
  resolve(outDir, "pdf-assets/images"),
  { recursive: true },
);
const thirdParty = [];
for (const [name, path] of [
  ["PDF.js", "pdfjs-dist/LICENSE"],
  ["idb", "idb/LICENSE"],
  ["React", "react/LICENSE"],
  ["React DOM", "react-dom/LICENSE"],
  ["scheduler", "scheduler/LICENSE"],
  ["Lucide", "lucide-react/LICENSE"],
]) {
  thirdParty.push(
    `${name}\n${"=".repeat(50)}\n${await readFile(resolve("node_modules", path), "utf8")}`,
  );
}
thirdParty.push(
  `MediaPipe Tasks Vision\n${"=".repeat(50)}\n${await readFile("extension/licenses/mediapipe.txt", "utf8")}`,
);
thirdParty.push(
  "Face Landmarker model source: https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task\nModel information: https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker",
);
for (const name of [
  "README.txt",
  "WORDNET-LICENSE.txt",
  "CC-BY-SA-4.0.txt",
  "MPL-2.0.txt",
  "GPL-3.0.txt",
  "KOREADER-ATTRIBUTION.txt",
])
  thirdParty.push(
    `Dictionary data — ${name}\n${"=".repeat(50)}\n${await readFile("public/dictionary/" + name, "utf8")}`,
  );
await writeFile(
  resolve(outDir, "THIRD-PARTY-NOTICES.txt"),
  thirdParty.join("\n\n"),
);
await copyFile(
  "scripts/import-stardict.py",
  resolve(outDir, "lab/dictionary/import-stardict.py"),
);
await copyFile("docs/DEVELOPMENT.md", resolve(outDir, "DEVELOPMENT.txt"));
await copyFile("LICENSE", resolve(outDir, "LICENSE.txt"));
await copyFile("PRIVACY.md", resolve(outDir, "PRIVACY.txt"));
await copyFile("docs/ko/PRIVACY.md", resolve(outDir, "PRIVACY.ko.txt"));
await writeFile(
  resolve(outDir, "BUILD.txt"),
  `Glimpse ${JSON.parse(await readFile("package.json", "utf8")).version}\nBuilt ${new Date().toISOString()}\n`,
);
console.log(
  `\nChrome → chrome://extensions → Developer mode → Load unpacked → ${outDir}`,
);
