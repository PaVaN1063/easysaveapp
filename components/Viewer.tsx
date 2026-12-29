"use client";
import { useEffect, useRef, useState } from "react";
import { fileUrl } from "@/lib/file-url";
import type { Media } from "@/lib/shape";
import Icon from "./Icon";

export type View = { title: string; name: string; items: Media[]; start?: number };

/** Full-screen preview for pictures and videos, with previous, next and download. */
export default function Viewer({ view, onClose }: { view: View; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(view.start ?? 0);
  const [size, setSize] = useState("");
  const { items, title, name } = view;
  const item = items[index], many = items.length > 1;
  const source = item.video ?? item.image!;

  useEffect(() => dialog.current?.showModal(), []);
  function move(step: number) {
    const next = index + step;
    if (next < 0 || next >= items.length) return;
    setSize("");
    setIndex(next);
  }
  return (
    <dialog ref={dialog} className="preview" aria-label={`Preview of ${title}`} onClose={onClose}
      onKeyDown={(e) => { if (e.key === "ArrowLeft") move(-1); if (e.key === "ArrowRight") move(1); }}
      onClick={(e) => { if (e.target === e.currentTarget || (e.target as Element).classList.contains("stage")) dialog.current?.close(); }}>
      <div className="preview-bar">
        <div><b>{title}</b><span>{[many && `${index + 1} of ${items.length}`, size].filter(Boolean).join(", ")}</span></div>
        <a className="round-btn" href={fileUrl(source, many ? `${name}-${index + 1}` : name)} download aria-label={item.video ? "Download video" : "Download picture"}><Icon name="download" size={22} /></a>
        <button type="button" className="round-btn" onClick={() => dialog.current?.close()} aria-label="Close preview"><Icon name="close" size={22} /></button>
      </div>
      <div className="stage">
        {item.video
          ? <video key={source} src={fileUrl(item.video)} poster={item.image ? fileUrl(item.image) : undefined} controls autoPlay playsInline onLoadedMetadata={(e) => setSize(`${e.currentTarget.videoWidth} × ${e.currentTarget.videoHeight}`)} />
          : <img key={source} src={fileUrl(source)} alt={title} onLoad={(e) => setSize(`${e.currentTarget.naturalWidth} × ${e.currentTarget.naturalHeight}`)} />}
        {many && <button type="button" className="round-btn step back" disabled={index === 0} onClick={() => move(-1)} aria-label="Previous"><Icon name="back" size={24} /></button>}
        {many && <button type="button" className="round-btn step next" disabled={index === items.length - 1} onClick={() => move(1)} aria-label="Next"><Icon name="next" size={24} /></button>}
      </div>
    </dialog>
  );
}
