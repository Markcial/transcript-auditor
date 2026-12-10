// Decode an uploaded audio/video file to mono PCM at the rate Whisper expects (16 kHz),
// using Web Audio; ffmpeg.wasm is avoided. Browser-only — NOT runtime-verified in the
// sandbox. Import is safe in non-browser contexts (AudioContext is only touched when called).
export interface DecodedAudio {
  pcm: Float32Array;
  sampleRate: number;
  durationSec: number;
}

export const WHISPER_SAMPLE_RATE = 16000;

type AudioCtor = typeof AudioContext;

function audioContext(): AudioContext {
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) throw new Error("Web Audio is not available in this browser.");
  return new Ctor();
}

export async function decodeAudio(
  file: Blob,
  targetRate: number = WHISPER_SAMPLE_RATE,
): Promise<DecodedAudio> {
  const bytes = await file.arrayBuffer();
  const ctx = audioContext();
  let buffer: AudioBuffer;
  try {
    buffer = await ctx.decodeAudioData(bytes);
  } finally {
    void ctx.close();
  }

  // Resample to targetRate and downmix to mono in one offline render.
  const frames = Math.ceil(buffer.duration * targetRate);
  const offline = new OfflineAudioContext(1, frames, targetRate);
  const source = offline.createBufferSource();
  source.buffer = buffer;
  source.connect(offline.destination);
  source.start();
  const rendered = await offline.startRendering();

  return {
    pcm: rendered.getChannelData(0),
    sampleRate: targetRate,
    durationSec: buffer.duration,
  };
}
