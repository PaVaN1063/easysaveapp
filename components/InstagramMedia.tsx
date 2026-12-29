"use client";
import { useEffect, useRef, useState } from "react";
import { fileUrl } from "@/lib/file-url";
import type { Album, InstagramProfile, InstagramStories } from "@/lib/shape";
import Icon from "./Icon";
import Viewer, { type View } from "./Viewer";

const TABS = ["Posts", "Stories", "Highlights"] as const;

function Thumb({ image, video, count, label, onOpen }: { image: string | null; video: boolean; count: number; label: string; onOpen: () => void }) {
  return (
    <button type="button" className="thumb" onClick={onOpen} aria-label={label}>
      {image && <img src={fileUrl(image)} alt="" loading="lazy" />}
      {(video || count > 1) && <span className="thumb-tag">{video && <Icon name="play" size={16} />}{count > 1 && count}</span>}
    </button>
  );
}

/** Posts arrive with the profile. Stories and highlights are looked up only when one of their tabs is opened. */
export default function InstagramMedia({ profile }: { profile: InstagramProfile }) {
  const [tab, setTab] = useState(0);
  const [extra, setExtra] = useState<InstagramStories | null>(null);
  const [state, setState] = useState<"idle" | "busy" | string>("idle");
  const [view, setView] = useState<View | null>(null);
  const request = useRef<AbortController | null>(null);
  const user = `instagram-${profile.username}`;
  useEffect(() => () => request.current?.abort(), []);

  async function load() {
    const controller = new AbortController();
    request.current = controller;
    setState("busy");
    try {
      const res = await fetch("/api/instagram/stories", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: profile.username }), signal: controller.signal,
      });
      const data = await res.json();
      if (res.status === 401) return window.location.assign("/login");
      if (res.ok) { setExtra(data); setState("idle"); } else setState(data.error);
    } catch {
      if (!controller.signal.aborted) setState("Can't connect. Check your internet and try again.");
    }
  }
  function open(next: number) {
    setTab(next);
    if (next > 0 && !extra && state === "idle") load();
  }
  const openAlbum = (album: Album, kind: string) => setView({ title: album.title.split("\n")[0].slice(0, 80) || `@${profile.username}`, name: `${user}-${kind}-${album.id}`, items: album.items });

  if (profile.isPrivate) return <section className="card empty">This account is private, so its posts, stories and highlights can&apos;t be shown.</section>;
  return (
    <section className="card media-card rise">
      <div className="subtabs" role="group" aria-label="What to view">
        {TABS.map((label, i) => <button key={label} type="button" aria-pressed={tab === i} onClick={() => open(i)}>{label}</button>)}
      </div>
      <div key={tab} className="rise">
        {tab === 0 && (profile.recent.length
          ? <div className="grid">{profile.recent.map((p) => <Thumb key={p.id} image={p.cover} video={!!p.items[0].video} count={p.items.length} label="Open post" onOpen={() => openAlbum(p, "post")} />)}</div>
          : <p className="empty">No posts to show.</p>)}
        {tab > 0 && state === "busy" && <div className="grid" role="status" aria-label="Loading">{Array.from({ length: 4 }, (_, i) => <div key={i} className="thumb shimmer" />)}</div>}
        {tab > 0 && state !== "busy" && state !== "idle" && <div className="empty"><p role="alert">{state}</p><button type="button" className="btn plain" onClick={load}>Try again</button></div>}
        {tab === 1 && extra && (extra.stories.length
          ? <div className="grid tall">{extra.stories.map((s, i) => <Thumb key={s.id} image={s.image} video={!!s.video} count={1} label={`Open story ${i + 1}`} onOpen={() => setView({ title: `@${profile.username}`, name: `${user}-story`, items: extra.stories, start: i })} />)}</div>
          : <p className="empty">No stories in the last 24 hours.</p>)}
        {tab === 2 && extra && (extra.highlights.length
          ? <div className="highlights">{extra.highlights.map((h) => (
              <button key={h.id} type="button" onClick={() => openAlbum(h, "highlight")}>
                <span className="ring">{h.cover && <img src={fileUrl(h.cover)} alt="" loading="lazy" />}</span>
                <b>{h.title || "Highlight"}</b><span className="muted small">{h.items.length} {h.items.length === 1 ? "item" : "items"}</span>
              </button>))}</div>
          : <p className="empty">No highlights on this profile.</p>)}
      </div>
      {tab === 0 && profile.recent.length > 0 && <p className="muted small">Showing the {profile.recent.length} latest posts.</p>}
      {view && <Viewer view={view} onClose={() => setView(null)} />}
    </section>
  );
}
