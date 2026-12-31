"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { InstagramProfile, LinkedInProfile, Reel } from "@/lib/shape";
import Footer from "./Footer";
import Icon from "./Icon";
import InstagramMedia from "./InstagramMedia";
import Logo from "./Logo";
import MoreTools, { type ToolTab } from "./MoreTools";
import { InstagramCard, LinkedInCard, ReelCard } from "./Results";

// Loaded only when the tab is opened, so the other tools stay quick.
const Merge = dynamic(() => import("./Merge"), { ssr: false });
const PhotoResizer = dynamic(() => import("./PhotoResizer"), { ssr: false });

const ICONS = {
  youtube: "M4 5h16v14H4z M10 9l5 3-5 3z",
  instagram: "M4 8h4l2-3h4l2 3h4v11H4z M12 10a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7z",
  linkedin: "M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M4 20c1-4 4-6 8-6s7 2 8 6",
  photo: "M4 4h16v16H4z M4 16l5-5 4 4 2-2 5 5 M15.500 7.500a1.500 1.500 0 1 0 0 3a1.500 1.500 0 1 0 0-3z",
  more: "M5 5h5v5H5z M14 5h5v5h-5z M5 14h5v5H5z M14 14h5v5h-5z",
  merge: "M4 4h6v6H4z M4 14h6v6H4z M13 12h7 M17 9l3 3-3 3",
};
/** The sidebar lists them all. On phones the ones marked extra live behind the More tab. */
const TABS = [
  { id: "youtube", label: "YouTube", ready: false, extra: true },
  { id: "instagram", label: "Instagram", ready: true, extra: false },
  { id: "linkedin", label: "LinkedIn", ready: true, extra: false },
  { id: "merge", label: "Merge", ready: true, extra: false },
  { id: "photo", label: "Photo resizer", short: "Photo", ready: true, extra: true },
] as const;
type Tab = (typeof TABS)[number]["id"];
const EXTRA: ToolTab[] = TABS.filter((t) => t.extra).map(({ id, label, ready }) => ({ id, label, ready, icon: ICONS[id] })).sort((a, b) => Number(b.ready) - Number(a.ready));

const TOOLS = {
  profile: { title: "View an Instagram profile", hint: "Username or profile link", api: "/api/instagram/profile" },
  reel: { title: "Download a reel", hint: "Paste a reel link", api: "/api/instagram/reel" },
  linkedin: { title: "View a LinkedIn profile", hint: "Username or profile link", api: "/api/linkedin" },
  // These run on the device, so there is nothing to look up.
  merge: { title: "Merge video clips", hint: "", api: "" },
  photo: { title: "Resize a photo", hint: "", api: "" },
};
type Tool = keyof typeof TOOLS;
type Result = { tool: "reel"; data: Reel } | { tool: "profile"; data: InstagramProfile } | { tool: "linkedin"; data: LinkedInProfile };
type Usage = { used: number; limit: number } | null;

export default function Toolkit() {
  const [tool, setTool] = useState<Tool>("profile");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [usage, setUsage] = useState<Usage>(null);
  const request = useRef<AbortController | null>(null);
  const [more, setMore] = useState(false);
  const tab: Tab = tool === "profile" || tool === "reel" ? "instagram" : tool;
  const onDevice = tab === "merge" || tab === "photo";
  const openTab = (id: string) => { setMore(false); if (id !== tab) open(id === "instagram" ? "profile" : (id as Tool)); };
  const active = TABS.find((t) => t.id === tab)!;
  const { title, hint, api } = TOOLS[tool];
  // Stay quiet until 80% of the free monthly credit is gone.
  const low = !!usage && usage.limit > 0 && usage.used / usage.limit >= 0.8;

  const loadUsage = useCallback(() => {
    fetch("/api/usage").then((r) => (r.ok ? r.json() : null)).then(setUsage).catch(() => {});
  }, []);
  useEffect(loadUsage, [loadUsage]);

  function open(next: Tool) {
    if (next === tool) return;
    request.current?.abort();
    setTool(next); setText(""); setError(""); setResult(null); setBusy(false);
  }

  async function find(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !text.trim()) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true); setError(""); setResult(null);
    try {
      const res = await fetch(api, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: text }), signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (controller.signal.aborted) return;
      if (res.status === 401) return window.location.assign("/login");
      if (res.ok) setResult({ tool, data } as Result);
      else setError(data.error ?? "Something went wrong. Try again.");
      setBusy(false);
      loadUsage();
    } catch {
      if (controller.signal.aborted) return;
      setError("Can't connect. Check your internet and try again.");
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch("/api/logout", { method: "POST" }).catch(() => {});
    window.location.assign("/login");
  }

  return (
    <div className={`shell ${tab}`}>
      <aside className="side">
        <div className="brand"><Logo height={36} /></div>
        <nav aria-label="Tools" className="nav">
          <span className="pill" aria-hidden="true" />
          {TABS.map(({ id, label, ready, extra }) => (
            <button key={id} type="button" className={extra ? "extra" : undefined} disabled={!ready} aria-current={id === tab ? "page" : undefined}
              onClick={() => openTab(id)}>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d={ICONS[id]} /></svg>
              {label}{!ready && <span className="soon">Soon</span>}
            </button>
          ))}
          <button type="button" className="more" aria-haspopup="dialog" aria-expanded={more} aria-current={active.extra ? "page" : undefined} onClick={() => setMore(true)}>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d={active.extra ? ICONS[active.id] : ICONS.more} /></svg>{"short" in active ? active.short : "More"}
          </button>
        </nav>
        <div className="side-foot">
          <button type="button" className="link" onClick={signOut}>Sign out</button>
        </div>
      </aside>

      <main className="main">
        <div className="mobile-top"><Logo height={32} /><button type="button" className="link" onClick={signOut}>Sign out</button></div>
        <div className="stack">
          <h1 key={tool} className="rise">{title}</h1>
          {tab === "instagram" && (
            <div className={`segment rise ${tool}`} role="group" aria-label="Instagram tools">
              <span aria-hidden="true" />
              <button type="button" aria-pressed={tool === "profile"} onClick={() => open("profile")}>Profile</button>
              <button type="button" aria-pressed={tool === "reel"} onClick={() => open("reel")}>Reel downloader</button>
            </div>
          )}
          {tab === "merge" ? <Merge /> : tab === "photo" ? <PhotoResizer /> : <form className="finder" onSubmit={find}>
            <input value={text} onChange={(e) => setText(e.target.value)} aria-label={hint} placeholder={hint}
              autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="search" />
            <button className="btn" disabled={busy || !text.trim()}><Icon name="search" /> Find</button>
          </form>}
          {low && !onDevice && <p className="notice rise">Your free lookups are almost used up. They renew next month.</p>}
          {error && <p className="error rise" role="alert">{error}</p>}
          {busy && (
            <div className="card two" role="status" aria-label="Looking it up. This can take up to a minute.">
              <div className="media shimmer" />
              <div className="details">
                <p className="muted">Looking it up. This can take up to a minute.</p>
                <div className="shimmer bar" /><div className="shimmer bar short" /><div className="shimmer bar tall" />
              </div>
            </div>
          )}
          {result?.tool === "reel" && <ReelCard reel={result.data} />}
          {result?.tool === "profile" && <><InstagramCard profile={result.data} /><InstagramMedia key={result.data.username} profile={result.data} /></>}
          {result?.tool === "linkedin" && <LinkedInCard profile={result.data} />}
        </div>
        <Footer />
      </main>
      {more && <MoreTools tools={EXTRA} current={tab} onOpen={openTab} onClose={() => setMore(false)} />}
    </div>
  );
}
