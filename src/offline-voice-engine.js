import { env, pipeline } from "@huggingface/transformers";

const MODEL_ID = "onnx-community/whisper-base";
const MODEL_REVISION = "27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c";
const MODEL_FILES = [
  "added_tokens.json",
  "config.json",
  "generation_config.json",
  "merges.txt",
  "normalizer.json",
  "preprocessor_config.json",
  "quantize_config.json",
  "special_tokens_map.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "vocab.json",
  "onnx/decoder_model_merged_quantized.onnx",
  "onnx/encoder_model_quantized.onnx",
];

env.useBrowserCache = true;
env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = "/static/models/";
env.cacheKey = "transformers-cache";
env.backends.onnx.wasm.wasmPaths = "/static/vendor/";
env.backends.onnx.wasm.numThreads = 1;

let transcriberPromise;

export async function cacheModelFiles(onProgress) {
  if (typeof caches === "undefined") {
    throw new Error("This browser does not support offline model storage.");
  }

  const cache = await caches.open(env.cacheKey);
  const modelPath = `${env.localModelPath}${MODEL_ID}/`;

  for (let index = 0; index < MODEL_FILES.length; index += 1) {
    const file = MODEL_FILES[index];
    const url = `${modelPath}${file}`;

    if (!(await cache.match(url))) {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Could not load bundled offline voice file (${response.status}): ${url}`);
      }
      await cache.put(url, response);
    }

    if (onProgress) {
      onProgress({
        status: "progress",
        file,
        filesCompleted: index + 1,
        filesTotal: MODEL_FILES.length,
      });
    }
  }

  if (onProgress) {
    onProgress({ status: "ready" });
  }
}

export function loadTranscriber(onProgress) {
  if (!transcriberPromise) {
    transcriberPromise = pipeline(
      "automatic-speech-recognition",
      MODEL_ID,
      {
        dtype: "q8",
        revision: MODEL_REVISION,
        progress_callback: onProgress,
      },
    ).catch((error) => {
      transcriberPromise = undefined;
      throw error;
    });
  }
  return transcriberPromise;
}

export async function transcribe(audio, language, onProgress) {
  const transcriber = await loadTranscriber(onProgress);
  return transcriber(audio, {
    language,
    task: "transcribe",
    num_beams: 5,
  });
}
