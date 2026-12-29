"use client";
import { useState } from "react";
import { fileUrl } from "@/lib/file-url";
import Icon from "./Icon";
import Viewer from "./Viewer";

/** A round profile picture. Clicking it opens the full image. */
export default function Picture({ url, name, title, className }: { url: string; name: string; title: string; className: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`picture ${className}`} onClick={() => setOpen(true)} aria-label={`Preview the picture of ${title}`}>
        <img className="grow" src={fileUrl(url)} alt="" />
        <span className="picture-badge"><Icon name="expand" size={18} /></span>
      </button>
      {open && <Viewer view={{ title, name, items: [{ id: "picture", image: url, video: null }] }} onClose={() => setOpen(false)} />}
    </>
  );
}
