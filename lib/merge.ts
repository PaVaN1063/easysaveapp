import {
  ALL_FORMATS, AudioSample, AudioSampleSink, AudioSampleSource, BlobSource, BufferTarget, CanvasSink, CanvasSource, Input,
  Mp4OutputFormat, Output, QUALITY_HIGH, VideoSampleSink, canEncodeAudio, canEncodeVideo, type InputAudioTrack, type VideoSample,
} from "mediabunny";
import { AudioJoiner, RATE, frameSize, type Sound } from "./join-audio";

export type Clip = { id: string; file: File; seconds: number; width: number; height: number; thumb: string };
/** A problem we can explain. Its message is shown as it is. */
export class MergeError extends Error {}

const OLD_BROWSER = "This browser can't merge videos. Update it, or use the latest Chrome, Edge or Safari.";
const open = (file: File) => new Input({ source: new BlobSource(file), formats: ALL_FORMATS });

async function openVideo(file: File) {
  const input = open(file);
  const video = await input.getPrimaryVideoTrack().catch(() => null);
  if (!video) { input.dispose(); throw new MergeError(`${file.name} isn't a video this tool can read.`); }
  const start = Math.max(0, await video.getFirstTimestamp());
  const seconds = (await video.computeDuration()) - start;
  return { input, video, start, seconds };
}

/** Reads the length, shape and a small picture of a video. Nothing leaves the device. */
export async function readClip(file: File): Promise<Clip> {
  if (typeof VideoDecoder === "undefined" || typeof VideoEncoder === "undefined") throw new MergeError(OLD_BROWSER);
  const { input, video, start, seconds } = await openVideo(file);
  try {
    if (!(await video.canDecode())) throw new MergeError(`This browser can't play ${file.name}. Try saving it as an MP4 (H.264) first.`);
    const width = await video.getDisplayWidth(), height = await video.getDisplayHeight();
    const small = await new CanvasSink(video, width > height ? { width: 160 } : { height: 160 }).getCanvas(start + Math.min(0.5, seconds / 2));
    const canvas = small?.canvas as HTMLCanvasElement | undefined;
    return { id: crypto.randomUUID(), file, seconds, width, height, thumb: canvas?.toDataURL("image/jpeg", 0.7) ?? "" };
  } finally {
    input.dispose();
  }
}

/** Draws a frame whole, in the middle. If its shape is different, a soft blurred copy fills the space around it. */
function painter(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const tiny = document.createElement("canvas");
  tiny.width = tiny.height = 24;
  const tinyCtx = tiny.getContext("2d", { alpha: false })!;
  ctx.imageSmoothingQuality = "high";
  return (frame: VideoSample) => {
    const W = canvas.width, H = canvas.height, w = frame.displayWidth, h = frame.displayHeight;
    const fit = Math.min(W / w, H / h);
    let fw = Math.round(w * fit), fh = Math.round(h * fit);
    if (W - fw <= 4 && H - fh <= 4) { fw = W; fh = H; } // the same shape, give or take a rounding
    else {
      // Shrinking to a few pixels and stretching back is a blur that every browser supports.
      frame.draw(tinyCtx, 0, 0, 24, 24);
      const cover = Math.max(W / w, H / h) * 1.15;
      ctx.drawImage(tiny, (W - w * cover) / 2, (H - h * cover) / 2, w * cover, h * cover);
      ctx.fillStyle = "rgba(10,12,18,.35)";
      ctx.fillRect(0, 0, W, H);
    }
    frame.draw(ctx, (W - fw) / 2, (H - fh) / 2, fw, fh);
  };
}

function toSound(sample: AudioSample, start: number): Sound {
  const planes = Array.from({ length: Math.min(sample.numberOfChannels, 6) }, (_, planeIndex) => {
    const data = new Float32Array(sample.numberOfFrames);
    sample.copyTo(data, { planeIndex, format: "f32-planar" });
    return data;
  });
  return { ...stereo(planes), rate: sample.sampleRate, time: sample.timestamp - start };
}
function stereo(planes: Float32Array[]) {
  const [left, right = left, centre] = planes;
  // In surround sound the voice is in the centre channel, so keep it.
  if (planes.length < 5) return { left, right };
  const mix = (side: Float32Array) => side.map((v, i) => (v + centre[i] * 0.7) * 0.6);
  return { left: mix(left), right: mix(right) };
}

async function* sounds(track: InputAudioTrack, file: File, start: number, seconds: number): AsyncGenerator<Sound> {
  if (await track.canDecode()) {
    for await (const sample of new AudioSampleSink(track).samples(start, start + seconds)) {
      try { yield toSound(sample, start); } finally { sample.close(); }
    }
    return;
  }
  // Older iPhones can't decode sound piece by piece, but can decode the whole file at once.
  const context = new AudioContext();
  try {
    const all = await context.decodeAudioData(await file.arrayBuffer());
    yield { ...stereo(Array.from({ length: Math.min(all.numberOfChannels, 6) }, (_, i) => all.getChannelData(i))), rate: all.sampleRate, time: -start };
  } catch {
    throw new MergeError(`The sound in ${file.name} can't be read by this browser.`);
  } finally {
    await context.close();
  }
}

type Progress = (done: number, clip: number) => void;

/** Joins the clips in order into one MP4, on this device. */
export async function mergeClips(clips: Clip[], onProgress: Progress, signal: AbortSignal): Promise<Blob> {
  const size = frameSize(clips[0].width, clips[0].height);
  if (!(await canEncodeVideo("avc", { ...size, quality: QUALITY_HIGH }))) throw new MergeError(OLD_BROWSER);

  const canvas = document.createElement("canvas");
  Object.assign(canvas, size);
  const paint = painter(canvas);
  const picture = new CanvasSource(canvas, { codec: "avc", quality: QUALITY_HIGH });
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  output.addVideoTrack(picture);

  const opened: (Awaited<ReturnType<typeof openVideo>> & { audio: InputAudioTrack | null; file: File })[] = [];
  try {
    for (const { file } of clips) {
      const clip = await openVideo(file);
      opened.push({ ...clip, file, audio: await clip.input.getPrimaryAudioTrack() });
    }
    const total = opened.reduce((sum, c) => sum + c.seconds, 0);

    let sound: AudioSampleSource | null = null;
    if (opened.some((c) => c.audio)) {
      if (!(await canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: RATE }))) (await import("@mediabunny/aac-encoder")).registerAacEncoder();
      sound = new AudioSampleSource({ codec: "aac", quality: QUALITY_HIGH });
      output.addAudioTrack(sound);
    }
    const joiner = sound && new AudioJoiner(async (left, right, frame) => {
      const data = new Float32Array(left.length * 2);
      data.set(left); data.set(right, left.length);
      const sample = new AudioSample({ data, format: "f32-planar", numberOfChannels: 2, sampleRate: RATE, timestamp: frame / RATE });
      await sound.add(sample);
      sample.close();
    });
    await output.start();

    let offset = 0;
    for (const [index, { video, audio, start, seconds, file }] of opened.entries()) {
      const from = offset;
      const drawPicture = async () => {
        let last = -1;
        for await (const frame of new VideoSampleSink(video).samples(start, start + seconds)) {
          try {
            signal.throwIfAborted();
            const time = Math.max(0, frame.timestamp - start);
            if (last >= 0 && time - last < 1 / 62) continue; // slow motion clips hold up to 240 frames a second; 60 is plenty
            last = time;
            paint(frame);
            await picture.add(from + time, Math.min(Math.max(frame.duration, 1 / 60), Math.max(seconds - time, 1 / 1000)));
            onProgress((from + time) / total, index);
          } finally {
            frame.close();
          }
        }
        if (last < 0) throw new MergeError(`${file.name} has no pictures that can be read.`);
      };
      const joinSound = async () => {
        if (!joiner) return;
        await joiner.startClip(from, from + seconds);
        if (audio) for await (const piece of sounds(audio, file, start, seconds)) { signal.throwIfAborted(); await joiner.add(piece); }
        await joiner.endClip();
      };
      const jobs = await Promise.allSettled([drawPicture(), joinSound()]);
      signal.throwIfAborted();
      const failed = jobs.find((j) => j.status === "rejected");
      if (failed) throw failed.reason;
      offset += seconds;
    }
    await joiner?.finish();
    await output.finalize();
    signal.throwIfAborted();
    return new Blob([target.buffer!], { type: "video/mp4" });
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  } finally {
    opened.forEach((c) => c.input.dispose());
  }
}
