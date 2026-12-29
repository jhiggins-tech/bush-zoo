// Turns one channel of samples into an MP3, off the page's main thread.
importScripts('../../vendor/lame.min.js');
onmessage = ({ data: { samples, rate, kbps } }) => {
  try {
    const enc = new lamejs.Mp3Encoder(1, rate, kbps), out = [], STEP = 1152;
    for (let i = 0; i < samples.length; i += STEP) {
      const pcm = new Int16Array(Math.min(STEP, samples.length - i));
      for (let k = 0; k < pcm.length; k++) { const v = Math.max(-1, Math.min(1, samples[i + k])); pcm[k] = v * 32767; }
      const part = enc.encodeBuffer(pcm); if (part.length) out.push(new Uint8Array(part));
    }
    const last = enc.flush(); if (last.length) out.push(new Uint8Array(last));
    postMessage({ blob: new Blob(out, { type: 'audio/mpeg' }) });
  } catch (e) { postMessage({ error: String(e.message || e) }); }
};
