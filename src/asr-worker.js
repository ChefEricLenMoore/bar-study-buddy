// Study Buddy's word maker: turns a lecture's saved sound into words on this device (Whisper, via transformers.js).
// No paid AI and the sound never leaves the device. The model is downloaded once from Hugging Face and kept by the browser.
import { pipeline, env } from './transformers.min.js';
const here = new URL('./', import.meta.url).href;
env.allowLocalModels = false; env.useBrowserCache = true;
env.backends.onnx.wasm.wasmPaths = { mjs: here + 'ort-wasm-simd-threaded.mjs', wasm: here + 'ort-wasm-simd-threaded.wasm' };
let asr = null, name = '';
self.onmessage = async e => { const m = e.data || {};
  try {
    if (m.type === 'load') {
      if (!asr || name !== m.model) { asr = null;
        asr = await pipeline('automatic-speech-recognition', m.model, { dtype: 'q8', device: 'wasm',
          progress_callback: p => { if (p && p.status === 'progress' && p.total > 1e6) postMessage({ type: 'dl', job: m.job, loaded: p.loaded, total: p.total }); } });
        name = m.model; }
      postMessage({ type: 'ready', job: m.job });
    } else if (m.type === 'run') {
      const out = await asr(m.audio, { chunk_length_s: 30, stride_length_s: 5, return_timestamps: false });
      postMessage({ type: 'text', job: m.job, text: (Array.isArray(out) ? out.map(x => x.text).join(' ') : out.text || '').trim() });
    }
  } catch (err) { postMessage({ type: 'err', job: m.job, msg: String(err && err.message || err) }); }
};
