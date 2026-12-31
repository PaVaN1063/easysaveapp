/** Forms and phones count 1 KB as 1,000 bytes. It is also the safe choice where 1 KB means 1,024. */
export const KB = 1000;
/** Phones can't draw more than about 16 million pixels at once. */
const MAX_PIXELS = 16_000_000;
const BEST = 0.92, HIGHEST = 0.98, LOWEST = 0.02, BLURRY = 0.4;

export type Size = { width: number; height: number };
/** Zoom 1 fills the frame. x and y say which point of the photo is in the middle, from 0 to 1. */
export type View = { zoom: number; x: number; y: number };

export function fitSize({ width, height }: Size): Size {
  const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (width * height)));
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
}
/** The zoom at which the whole photo is visible, with white at the sides. */
export const minZoom = (photo: Size, frame: Size) =>
  Math.min(frame.width / photo.width, frame.height / photo.height) / Math.max(frame.width / photo.width, frame.height / photo.height);

/** The part of the photo that is inside the frame, in photo pixels. */
export function cropOf(photo: Size, frame: Size, { zoom, x, y }: View) {
  const scale = Math.max(frame.width / photo.width, frame.height / photo.height) * zoom;
  const width = frame.width / scale, height = frame.height / scale;
  // Never show space beside the photo while there is still photo to show.
  const start = (centre: number, seen: number, all: number) => (seen >= all ? (all - seen) / 2 : Math.min(all - seen, Math.max(0, centre * all - seen / 2)));
  return { left: start(x, width, photo.width), top: start(y, height, photo.height), width, height };
}
/** Moves the view by a distance in photo pixels, and stops at the edges. */
export function moveView(photo: Size, frame: Size, view: View, dx: number, dy: number): View {
  const now = cropOf(photo, frame, view);
  const next = cropOf(photo, frame, { ...view, x: (now.left + now.width / 2 + dx) / photo.width, y: (now.top + now.height / 2 + dy) / photo.height });
  return { ...view, x: (next.left + next.width / 2) / photo.width, y: (next.top + next.height / 2) / photo.height };
}

/** Marks the photo as 300 dpi, so 413 × 531 pixels print as 35 × 45 mm. */
function setDpi(jpeg: Uint8Array) {
  if (jpeg[2] === 0xff && jpeg[3] === 0xe0 && jpeg[6] === 0x4a && jpeg[7] === 0x46) jpeg.set([1, 300 >> 8, 300 & 255, 300 >> 8, 300 & 255], 13);
}
/** Fills a JPEG up to an exact number of bytes with empty comments. The picture itself doesn't change. */
export function padJpeg(jpeg: Uint8Array, bytes: number): Uint8Array {
  let gap = bytes - jpeg.length;
  if (gap === 0) return jpeg;
  if (gap < 4) throw new RangeError("Too little room for a comment");
  const out = new Uint8Array(bytes);
  // Comments go after the first header, where every reader expects them.
  const at = jpeg[2] === 0xff && jpeg[3] === 0xe0 ? 4 + jpeg[4] * 256 + jpeg[5] : 2;
  out.set(jpeg.subarray(0, at));
  let to = at;
  while (gap > 0) {
    let part = Math.min(gap, 65_000);
    if (gap - part > 0 && gap - part < 4) part -= 4; // a comment needs at least 4 bytes, so leave enough for the last one
    out.set([0xff, 0xfe, (part - 2) >> 8, (part - 2) & 255], to);
    to += part;
    gap -= part;
  }
  out.set(jpeg.subarray(at), to);
  return out;
}

export type Encode = (quality: number) => Promise<Uint8Array>;
/** Finds the best quality that fits. Returns the smallest possible size instead when nothing fits. */
export async function fitBytes(encode: Encode, bytes: number): Promise<{ data: Uint8Array; quality: number } | { smallest: number }> {
  const fits = (d: Uint8Array) => d.length === bytes || d.length <= bytes - 4;
  const top = await encode(HIGHEST);
  if (fits(top)) return { data: padJpeg(top, bytes), quality: HIGHEST };
  const bottom = await encode(LOWEST);
  if (!fits(bottom)) return { smallest: bottom.length };
  let best = { data: bottom, quality: LOWEST }, low = LOWEST, high = HIGHEST;
  for (let i = 0; i < 8 && best.data.length < bytes * 0.98; i++) {
    const quality = (low + high) / 2, data = await encode(quality);
    if (fits(data)) { best = { data, quality }; low = quality; } else high = quality;
  }
  return { data: padJpeg(best.data, bytes), quality: best.quality };
}

function draw(photo: HTMLImageElement, frame: Size, view: View): HTMLCanvasElement {
  const { left, top, width, height } = cropOf({ width: photo.naturalWidth, height: photo.naturalHeight }, frame, view);
  const canvas = (w: number, h: number) => {
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const ctx = c.getContext("2d", { alpha: false })!;
    ctx.fillStyle = "#fff"; // see-through photos and empty sides become white
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = "high";
    return { c, ctx };
  };
  // Shrinking in steps of a half keeps small photos sharp. One big step would leave jagged edges.
  let steps = 0;
  while (width / (frame.width * 2 ** (steps + 1)) >= 1 && frame.width * frame.height * 4 ** (steps + 1) <= MAX_PIXELS) steps++;
  let w = frame.width * 2 ** steps, h = frame.height * 2 ** steps;
  let now = canvas(w, h);
  const scale = w / width;
  now.ctx.drawImage(photo, -left * scale, -top * scale, photo.naturalWidth * scale, photo.naturalHeight * scale);
  while (steps-- > 0) {
    w /= 2; h /= 2;
    const next = canvas(w, h);
    next.ctx.drawImage(now.c, 0, 0, w, h);
    now = next;
  }
  return now.c;
}

export type Made = { blob: Blob; bytes: number; blurry: boolean };
export type Result = { /** The size in KB at the best quality. */ best: number } & (Made | { smallest: number });
/** Makes the finished photo. Without a size in KB it uses the best quality. */
export async function makePhoto(photo: HTMLImageElement, frame: Size, view: View, kb: number | null): Promise<Result> {
  const canvas = draw(photo, frame, view);
  const encode: Encode = async (quality) => {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (!blob) throw new Error("The photo is too big for this device.");
    const data = new Uint8Array(await blob.arrayBuffer());
    setDpi(data);
    return data;
  };
  const top = await encode(BEST), best = Math.ceil(top.length / KB);
  const made = kb === null ? { data: top, quality: BEST } : await fitBytes(encode, kb * KB);
  if ("smallest" in made) return { best, smallest: Math.ceil((made.smallest + 4) / KB) };
  return { best, blob: new Blob([made.data as Uint8Array<ArrayBuffer>], { type: "image/jpeg" }), bytes: made.data.length, blurry: made.quality < BLURRY };
}
