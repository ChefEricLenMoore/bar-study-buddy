# Word maker (speech to text on the device)

Served as `asr/`. Turns a lecture's saved sound into words on the person's own device.

- `transformers.min.js`: @huggingface/transformers 4.3.2 (Apache-2.0), self-contained browser build.
- `ort-wasm-simd-threaded.mjs` / `.wasm`: onnxruntime-web (MIT), the version transformers.js 4.3.2 was built with.
- `worker.js` is copied from `src/asr-worker.js` by `src/build.py` (Paulina's: also `tools/patch_study_classes.py` copies it).

The Whisper model itself (Xenova/whisper-tiny(.en) on phones and tablets, Xenova/whisper-base(.en) on computers, 8-bit)
is downloaded from huggingface.co the first time and kept in the browser's cache, so later it works without internet.
To update: `npm install @huggingface/transformers@<ver>` in a scratch folder and copy the same three files.
