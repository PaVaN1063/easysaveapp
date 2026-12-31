"use client";
import { useEffect, useRef, useState } from "react";
import type { Clip } from "@/lib/merge";
import { clock } from "@/lib/join-audio";
import Icon from "./Icon";

const COLORS = ["#FF5F2E", "#0A66C2", "#D6246E", "#2A3246", "#C93A2E", "#0B6E75"];
const color = (i: number) => COLORS[i % COLORS.length];
const megabytes = (bytes: number) => (bytes < 1e6 ? "under 1 MB" : `${Math.round(bytes / 1e6)} MB`);
const shape = (c: Clip) => (c.width === c.height ? "square" : c.width > c.height ? "horizontal" : "vertical");
const plural = (n: number) => `${n} ${n === 1 ? "clip" : "clips"}`;
type Done = { url: string; file: File };
function download({ url, file }: Done) {
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
}

/** Joins videos from the phone or PC into one. Everything happens on the device. */
export default function Merge() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState<{ done: number; clip: number } | null>(null);
  const [result, setResult] = useState<Done | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [dragged, setDragged] = useState<number | null>(null);
  const [over, setOver] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const job = useRef<AbortController | null>(null);

  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);
  // Closing the page would lose the work, so ask first.
  useEffect(() => {
    if (!progress) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [progress]);

  async function add(files: FileList | File[]) {
    const list = [...files];
    if (!list.length || reading) return;
    setReading(true); setErrors([]);
    const { MergeError, readClip } = await import("@/lib/merge");
    for (const file of list) {
      try {
        const clip = await readClip(file);
        setClips((now) => [...now, clip]);
      } catch (error) {
        const message = error instanceof MergeError ? error.message : `${file.name} can't be read. It may be damaged.`;
        setErrors((now) => (now.includes(message) ? now : [...now, message]));
      }
    }
    setReading(false);
  }
  const move = (from: number, to: number) => setClips((now) => {
    if (to < 0 || to >= now.length) return now;
    const next = [...now];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  });

  async function merge() {
    const controller = new AbortController();
    job.current = controller;
    setErrors([]); setProgress({ done: 0, clip: 0 });
    const lock = await navigator.wakeLock?.request("screen").catch(() => null); // keeps the phone awake
    try {
      const { mergeClips } = await import("@/lib/merge");
      let shown = 0;
      const blob = await mergeClips(clips, (done, clip) => {
        const percent = Math.floor(done * 100);
        if (percent !== shown) { shown = percent; setProgress({ done, clip }); }
      }, controller.signal);
      const file = new File([blob], "easysave-merged.mp4", { type: "video/mp4" });
      setCanShare(matchMedia("(pointer:coarse)").matches && !!navigator.canShare?.({ files: [file] }));
      setResult({ url: URL.createObjectURL(blob), file });
    } catch (error) {
      if (!controller.signal.aborted) {
        const { MergeError } = await import("@/lib/merge");
        console.error(error);
        setErrors([error instanceof MergeError ? error.message : "Merging stopped. Try fewer or shorter clips, or use a laptop for big files."]);
      }
    } finally {
      lock?.release().catch(() => {});
      if (job.current === controller) setProgress(null);
    }
  }
  /** Phones save through their own share panel, which has the gallery. Everywhere else it is a normal download. */
  async function save() {
    if (!result) return;
    try {
      if (canShare) await navigator.share({ files: [result.file] });
      else download(result);
    } catch (error) {
      if ((error as Error).name === "AbortError") return; // the panel was closed without saving
      download(result);
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  }
  function restart() { setResult(null); setClips([]); setErrors([]); setSaved(false); }

  const total = clips.reduce((sum, c) => sum + c.seconds, 0);
  const at = (progress?.done ?? 0) * total;
  const startOf = (i: number) => clips.slice(0, i).reduce((sum, c) => sum + c.seconds, 0);
  const left = (i: number) => (progress ? 100 - Math.min(1, Math.max(0, (at - startOf(i)) / clips[i].seconds)) * 100 : 0);
  const idle = !progress && !result;
  const choose = () => picker.current?.click();
  const dropZone = {
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => { if (e.dataTransfer.files.length) { e.preventDefault(); add(e.dataTransfer.files); } setOver(false); },
  };

  return (
    <>
      <input ref={picker} type="file" accept="video/*,.mkv" multiple hidden aria-label="Video clips"
        onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }} />

      {clips.length > 0 && (
        <section className="card m-strip-card rise">
          <div className="m-strip-head"><b>{plural(clips.length)}</b><span className="muted">{clock(total)} total</span></div>
          <div className={`m-strip ${result ? "joined" : ""}`} aria-hidden="true">
            {clips.map((c, i) => <div key={c.id} style={{ flexGrow: c.seconds, background: color(i) }}>{i + 1}<i style={{ width: `${left(i)}%` }} /></div>)}
          </div>
        </section>
      )}

      {errors.length > 0 && <div className="error rise" role="alert">{errors.map((e) => <p key={e}>{e}</p>)}</div>}

      {idle && clips.length === 0 && (
        <>
          <button type="button" className={`m-pick grow ${over ? "over" : ""}`} onClick={choose} disabled={reading} {...dropZone}>
            <span className="m-fan" aria-hidden="true"><i /><i><Icon name="plus" size={30} /></i><i /></span>
            <span aria-live="polite"><b>{reading ? "Reading your clips" : "Choose video clips"}</b>
              <span className="muted">{reading ? "This takes a moment." : <>Pick two or more<span className="m-desk">, or drop them here</span>.</>}</span></span>
          </button>
          <p className="muted small m-center">Your clips stay on this device. Nothing is uploaded.</p>
        </>
      )}

      {idle && clips.length > 0 && (
        <>
          <section className={`card m-list rise ${over ? "over" : ""}`} {...dropZone}>
            <ol>
              {clips.map((c, i) => (
                <li key={c.id} draggable className={dragged === i ? "dragged" : ""}
                  onDragStart={(e) => { setDragged(i); e.dataTransfer.effectAllowed = "move"; }}
                  onDragEnter={() => { if (dragged !== null && dragged !== i) { move(dragged, i); setDragged(i); } }}
                  onDragOver={(e) => dragged !== null && e.preventDefault()} onDragEnd={() => setDragged(null)}>
                  <span className="m-thumb">{c.thumb && <img src={c.thumb} alt="" draggable={false} />}<b style={{ background: color(i) }}>{i + 1}</b></span>
                  <span className="m-name"><b>{c.file.name}</b><span className="muted">{clock(c.seconds)}, {megabytes(c.file.size)}, {shape(c)}</span></span>
                  <span className="m-tools">
                    <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move clip ${i + 1} up`}><Icon name="up" /></button>
                    <button type="button" onClick={() => move(i, i + 1)} disabled={i === clips.length - 1} aria-label={`Move clip ${i + 1} down`}><Icon name="down" /></button>
                    <button type="button" onClick={() => setClips(clips.filter((x) => x !== c))} aria-label={`Remove clip ${i + 1}`}><Icon name="close" /></button>
                  </span>
                </li>
              ))}
            </ol>
            <button type="button" className="btn plain m-wide" onClick={choose} disabled={reading}><Icon name="plus" />{reading ? "Reading your clips" : "Add more clips"}</button>
          </section>
          <div className="m-go">
            {clips.length === 1 && !reading && <p className="muted m-center">Add one more clip to merge.</p>}
            <button type="button" className="btn wide" onClick={merge} disabled={clips.length < 2 || reading}><Icon name="arrow" />{clips.length < 2 ? "Merge" : `Merge ${plural(clips.length)}`}</button>
            <p className="muted small m-center"><span className="m-desk">Drag a clip or use the arrows to change the order. </span><span className="m-phone">Use the arrows to change the order. </span>The video takes the shape of clip 1.</p>
          </div>
        </>
      )}

      {progress && (
        <section className="card m-busy rise">
          <div className="m-percent" role="progressbar" aria-label="Merging" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(progress.done * 100)}>{Math.floor(progress.done * 100)}%</div>
          <div><b>Joining clip {progress.clip + 1} of {clips.length}</b><p className="muted">Keep this page open until it finishes.</p></div>
          <button type="button" className="btn plain" onClick={() => { job.current?.abort(); job.current = null; setProgress(null); }}><Icon name="close" />Cancel</button>
        </section>
      )}

      {result && (
        <section className="card two rise">
          <video className="media m-video grow" src={result.url} controls playsInline style={{ aspectRatio: `${clips[0].width}/${clips[0].height}` }} />
          <div className="details">
            <div><h2>Your video is ready</h2><p className="muted">{plural(clips.length)} joined, {clock(total)}, {megabytes(result.file.size)}, MP4</p></div>
            <button type="button" className={`btn wide ${saved ? "done" : ""}`} onClick={save}><Icon name={saved ? "check" : "download"} />{saved ? "Saved" : canShare ? "Save to gallery" : "Download video"}</button>
            <button type="button" className="btn plain m-wide" onClick={() => setResult(null)}><Icon name="back" />Change the order</button>
            <button type="button" className="btn plain m-wide" onClick={restart}><Icon name="redo" />Merge other clips</button>
          </div>
        </section>
      )}
    </>
  );
}
