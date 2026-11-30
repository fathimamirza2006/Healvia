import { copyFile, mkdir, readFile } from "node:fs/promises";
import { build } from "esbuild";

const outputDirectory = new URL("../static/vendor/", import.meta.url);
await mkdir(outputDirectory, { recursive: true });

await build({
  entryPoints: ["src/offline-voice-engine.js"],
  outfile: "static/vendor/offline-voice-engine.js",
  bundle: true,
  minify: true,
  platform: "browser",
  format: "iife",
  globalName: "HealviaOfflineVoice",
  target: "es2020",
  legalComments: "none",
  plugins: [
    {
      name: "whisper-only-models",
      setup(build) {
        build.onLoad({ filter: /[\\/]transformers\.web\.js$/ }, async (args) => {
          const contents = await readFile(args.path, "utf8");
          const registration = contents.match(/\["mistral3", "[^"]+"\],/);
          const modelExport = contents.match(/  Mistral3[A-Za-z]+: \(\) => Mistral3[A-Za-z]+,\n/);
          if (!registration || !modelExport) {
            throw new Error(`Could not exclude the unused Mistral3 registration from ${args.path}`);
          }
          return {
            contents: contents
              .replace(registration[0], "")
              .replace(modelExport[0], ""),
            loader: "js",
          };
        });
      },
    },
  ],
});

const engine = await readFile(new URL("../static/vendor/offline-voice-engine.js", import.meta.url), "utf8");
if (/Mistral3[A-Za-z]{20,}/.test(engine)) {
  throw new Error("The generated Whisper engine still contains the unused Mistral3 model.");
}

for (const file of [
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
  "ort-wasm-simd-threaded.asyncify.mjs",
  "ort-wasm-simd-threaded.asyncify.wasm",
]) {
  await copyFile(
    new URL(`../node_modules/onnxruntime-web/dist/${file}`, import.meta.url),
    new URL(file, outputDirectory),
  );
}
