"use client";
import { useEffect, useRef, useState } from "react";
import { KB, cropOf, fitSize, makePhoto, minZoom, moveView, type Made, type Size, type View } from "@/lib/photo";
import { canSaveToGallery, saveFile } from "@/lib/save";
import Icon from "./Icon";

const PRESETS = [
  { id: "original", name: "Original", note: "Same as photo" },
  { id: "passport", name: "Passport", note: "35 × 45 mm", width: 413, height: 531 },
  { id: "exam", name: "Exam photo", note: "200 × 230 px", width: 200, height: 230 },
  { id: "signature", name: "Signature", note: "140 × 60 px", width: 140, height: 60 },
  { id: "square", name: "Square", note: "1080 × 1080 px", width: 1080, height: 1080 },
  { id: "custom", name: "Custom", note: "Your own size" },
] as const;
type Preset = (typeof PRESETS)[number]["id"];
const QUICK = [20, 50, 100, 200];
const MAX_KB = 20_000, MAX_SIDE = 6000;
const FRESH: View = { zoom: 1, x: 0.5, y: 0.5 };
const digits = (text: string, length: number) => text.replace(/\D/g, "").slice(0, length);
const step = (kb: number, up: boolean) => (kb > 1000 || (up && kb === 1000) ? 100 : kb > 100 || (up && kb === 100) ? 10 : 1);

type Photo = { image: HTMLImageElement; url: string; name: string };
type Output = { made: Made; url: string } | { smallest: number };

/** Crops a photo and saves it at an exact size in pixels and KB. Everything happens on the device. */
export default function PhotoResizer() {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [error, setError] = useState("");
  const [opening, setOpening] = useState(false);
  const [over, setOver] = useState(false);
  const [preset, setPreset] = useState<Preset>("original");
  const [custom, setCustom] = useState({ width: "413", height: "531" });
  const [view, setView] = useState<View>(FRESH);
  const [target, setTarget] = useState<number | null>(null); // null is the best quality
  const [typing, setTyping] = useState<string | null>(null);
  const [best, setBest] = useState(0);
  const [output, setOutput] = useState<Output | null>(null);
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState(false);
  const [saved, setSaved] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: 300, height: 240 });
  const fingers = useRef(new Map<number, { x: number; y: number }>());

  const full: Size = photo ? { width: photo.image.naturalWidth, height: photo.image.naturalHeight } : { width: 1, height: 1 };
  const chosen = PRESETS.find((p) => p.id === preset)!;
  const own = { width: Math.min(MAX_SIDE, Number(custom.width)), height: Math.min(MAX_SIDE, Number(custom.height)) };
  const valid = preset !== "custom" || (own.width >= 10 && own.height >= 10);
  const frame = fitSize("width" in chosen ? chosen : preset === "original" || !valid ? full : own);
  const smallestZoom = minZoom(full, frame);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  useEffect(() => () => { if (output && "url" in output) URL.revokeObjectURL(output.url); }, [output]);
  useEffect(() => {
    if (!stage.current) return;
    const watch = new ResizeObserver(([entry]) => setRoom({ width: entry.contentRect.width - 24, height: entry.contentRect.height - 24 }));
    watch.observe(stage.current);
    return () => watch.disconnect();
  }, [photo]);

  // Makes the photo again a moment after the last change.
  useEffect(() => {
    if (!photo || !valid) return;
    let old = false;
    setBusy(true);
    const wait = setTimeout(async () => {
      try {
        const made = await makePhoto(photo.image, { width: frame.width, height: frame.height }, view, target);
        if (old) return;
        setBest(made.best);
        setOutput("smallest" in made ? made : { made, url: URL.createObjectURL(made.blob) });
        setError("");
      } catch {
        if (!old) { setOutput(null); setError("This photo is too big for this device. Pick a smaller photo size."); }
      }
      if (!old) setBusy(false);
    }, 200);
    return () => { old = true; clearTimeout(wait); };
  }, [photo, frame.width, frame.height, view, target, valid]);

  async function choose(file?: File) {
    if (!file) return;
    setOpening(true); setError("");
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      setPhoto({ image, url, name: file.name.replace(/\.[^.]*$/, "") || "photo" });
      setView(FRESH); setTarget(null); setTyping(null); setOutput(null); setBest(0);
    } catch {
      URL.revokeObjectURL(url);
      setError(/hei[cf]$/i.test(file.name) || /hei[cf]/.test(file.type) ? "This browser can't open HEIC photos. Save it as a JPG first, or use your iPhone." : `${file.name} isn't a photo this browser can open.`);
    }
    setOpening(false);
  }
  function pick(id: Preset) {
    if (id === "custom" && preset !== "custom") setCustom({ width: String(frame.width), height: String(frame.height) });
    setPreset(id); setView(FRESH);
  }

  // The frame on screen has the same shape as the finished photo.
  const fit = Math.min(room.width / frame.width, room.height / frame.height);
  const shown = { width: frame.width * fit, height: frame.height * fit };
  const crop = cropOf(full, frame, view);
  const perPixel = crop.width / shown.width; // photo pixels under one screen pixel
  const zoomTo = (zoom: number) => setView((v) => ({ ...v, zoom: Math.min(4, Math.max(smallestZoom, zoom)) }));

  function drag(event: React.PointerEvent) {
    const all = fingers.current, was = all.get(event.pointerId);
    if (!was) return;
    const now = { x: event.clientX, y: event.clientY };
    if (all.size === 2) {
      const other = [...all].find(([id]) => id !== event.pointerId)![1];
      const apart = (a: typeof now) => Math.hypot(a.x - other.x, a.y - other.y);
      const change = apart(now) / Math.max(1, apart(was));
      setView((v) => ({ ...v, zoom: Math.min(4, Math.max(smallestZoom, v.zoom * change)) }));
    } else setView((v) => moveView(full, frame, v, (was.x - now.x) * perPixel, (was.y - now.y) * perPixel));
    all.set(event.pointerId, now);
  }
  const drop = (event: React.PointerEvent) => { fingers.current.delete(event.pointerId); if (!fingers.current.size) setMoving(false); };
  const nudge = (event: React.KeyboardEvent) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!by) return;
    event.preventDefault();
    setView((v) => moveView(full, frame, v, by[0] * crop.width * 0.03, by[1] * crop.height * 0.03));
  };

  const made = output && "made" in output ? output.made : null;
  const kb = target ?? (made ? Math.ceil(made.bytes / KB) : best);
  const latest = useRef(kb);
  latest.current = kb;
  const change = (up: boolean) => {
    const next = latest.current + (up ? 1 : -1) * step(latest.current, up);
    latest.current = Math.min(MAX_KB, Math.max(1, next));
    setTyping(null); setTarget(latest.current);
  };
  const hold = useRef<ReturnType<typeof setTimeout>>(undefined);
  const letGo = () => clearTimeout(hold.current);
  useEffect(() => letGo, []);
  const stepper = (up: boolean) => ({
    type: "button" as const, disabled: !kb, "aria-label": up ? "Make the file bigger" : "Make the file smaller",
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button) return;
      change(up);
      const again = () => { change(up); hold.current = setTimeout(again, 70); }; // keeps going while pressed
      hold.current = setTimeout(again, 450);
    },
    onPointerUp: letGo, onPointerLeave: letGo, onPointerCancel: letGo, onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: (e: React.MouseEvent) => { if (e.detail === 0) change(up); }, // from the keyboard
  });

  async function save() {
    if (!made || !photo || busy) return;
    const file = new File([made.blob], `${photo.name}-${kb}kb.jpg`, { type: "image/jpeg" });
    if (!(await saveFile(file))) return;
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  }
  const [gallery, setGallery] = useState(false);
  useEffect(() => setGallery(canSaveToGallery(new File(["x"], "x.jpg", { type: "image/jpeg" }))), []);

  const dropZone = {
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); choose(e.dataTransfer.files[0]); },
  };
  const input = <input ref={picker} type="file" accept="image/*" hidden aria-label="Photo" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />;
  const problem = error && <p className="error rise" role="alert">{error}</p>;

  if (!photo) return (
    <>
      {input}{problem}
      <button type="button" className={`pick p-pick grow ${over ? "over" : ""}`} onClick={() => picker.current?.click()} disabled={opening} {...dropZone}>
        <span className="p-art" aria-hidden="true"><i /><i><Icon name="photo" size={30} /></i></span>
        <span aria-live="polite"><b>{opening ? "Opening your photo" : "Choose a photo"}</b>
          <span className="muted"><span className="m-desk">Pick one, or drop it here.</span><span className="m-phone">From your gallery or camera.</span></span></span>
      </button>
      <p className="muted small m-center">Your photo stays on this device. Nothing is uploaded.</p>
    </>
  );

  return (
    <>
      {input}{problem}
      <section className={`card p-edit rise ${over ? "over" : ""}`} {...dropZone}>
        <div className="p-left">
          <div className="p-stage" ref={stage}>
            <div className="p-frame" style={shown} tabIndex={0} role="group" aria-label="Your photo. Drag it, or use the arrow keys, to move it inside the frame."
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); setMoving(true); }}
              onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} onKeyDown={nudge}>
              {/* The photo itself while something changes, then the finished file, so what you see is what you get. */}
              <img src={photo.url} alt="" draggable={false} style={{ width: full.width / perPixel, height: full.height / perPixel, transform: `translate(${-crop.left / perPixel}px,${-crop.top / perPixel}px)` }} />
              {output && "url" in output && !busy && !moving && <img className="p-result" src={output.url} alt="Your finished photo" draggable={false} />}
            </div>
          </div>
          <label className="p-zoom"><span className="muted">Zoom</span>
            <input type="range" min={Math.ceil(smallestZoom * 100)} max={400} value={Math.round(view.zoom * 100)} onChange={(e) => zoomTo(Number(e.target.value) / 100)} />
            <span>{Math.round(view.zoom * 100)}%</span></label>
        </div>

        <div className="p-right">
          <div className="p-group">
            <h3>Photo size</h3>
            <div className="p-sizes" role="group" aria-label="Photo size">
              {PRESETS.map((p) => <button key={p.id} type="button" className="p-chip" aria-pressed={p.id === preset} onClick={() => pick(p.id)}><b>{p.name}</b><span>{p.id === "original" ? `${full.width} × ${full.height} px` : p.note}</span></button>)}
            </div>
            {preset === "custom" && (
              <div className="p-own rise">
                {(["width", "height"] as const).map((side) => (
                  <label key={side}><span>{side === "width" ? "W" : "H"}</span>
                    <input inputMode="numeric" aria-label={side === "width" ? "Width in pixels" : "Height in pixels"} value={custom[side]} onChange={(e) => setCustom({ ...custom, [side]: digits(e.target.value, 4) })} /><span>px</span></label>
                ))}
              </div>
            )}
            {!valid && <p className="field-error">Use at least 10 pixels for each side.</p>}
          </div>

          <div className="p-group">
            <div className="p-head"><h3>File size</h3>
              {target === null ? <span className="muted">Best quality</span> : <button type="button" className="p-best" onClick={() => { setTarget(null); setTyping(null); }}>{best ? `Best quality is ${best} KB` : "Use best quality"}</button>}</div>
            <div className="p-kb">
              <button {...stepper(false)}><Icon name="minus" size={26} /></button>
              <label><input inputMode="numeric" enterKeyHint="done" aria-label="File size in KB" value={typing ?? (kb || "")} placeholder="…" style={{ width: `${Math.max(1, (typing ?? String(kb || "…")).length) * 0.62}em` }}
                onFocus={(e) => e.target.select()} onBlur={() => setTyping(null)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                onChange={(e) => { const text = digits(e.target.value, 5); setTyping(text); if (Number(text) > 0) setTarget(Math.min(MAX_KB, Number(text))); }} /><span>KB</span></label>
              <button {...stepper(true)}><Icon name="plus" size={26} /></button>
            </div>
            <div className="p-quick" role="group" aria-label="Common sizes">{QUICK.map((n) => <button key={n} type="button" className="p-chip" aria-pressed={target === n} onClick={() => { setTyping(null); setTarget(n); }}>{n} KB</button>)}</div>
            {output && "smallest" in output && !busy && <p className="notice rise" role="status"><b>{target} KB is too small for this photo size.</b> The lowest is {output.smallest} KB. Pick a smaller photo size to go lower.</p>}
            {made?.blurry && !busy && <p className="notice rise" role="status"><b>This may look blurry.</b> Pick a smaller photo size or a bigger file size.</p>}
          </div>

          <div className="p-save">
            <p className="muted small" aria-live="polite">{busy ? "Making your photo" : made ? `${frame.width} × ${frame.height} px, ${target === null ? "" : "exactly "}${kb} KB, JPG` : " "}</p>
            <button type="button" className={`btn wide ${saved ? "done" : ""}`} onClick={save} disabled={!made || busy || !valid}><Icon name={saved ? "check" : "download"} />{saved ? "Saved" : gallery ? "Save to gallery" : "Download photo"}</button>
            <button type="button" className="btn plain m-wide" onClick={() => picker.current?.click()} disabled={opening}><Icon name="photo" />Choose another photo</button>
          </div>
        </div>
      </section>
    </>
  );
}
