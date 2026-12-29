"use client";
import { useState } from "react";
import { fileUrl as file } from "@/lib/file-url";
import type { Entry, InstagramProfile, LinkedInProfile, Reel } from "@/lib/shape";
import Icon from "./Icon";
import Picture from "./Picture";

const count = (n: number | null) => (n === null ? "–" : new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n));

function Save({ url, name, children }: { url: string; name: string; children: string }) {
  const [started, setStarted] = useState(false);
  return (
    <a className={`btn wide ${started ? "done" : ""}`} href={file(url, name)} download onClick={() => { setStarted(true); setTimeout(() => setStarted(false), 3000); }}>
      <Icon name={started ? "check" : "download"} /><span aria-live="polite">{started ? "Started" : children}</span>
    </a>
  );
}

export function ReelCard({ reel }: { reel: Reel }) {
  return (
    <section className="card two rise">
      <video className="media reel" src={file(reel.video)} poster={reel.cover ? file(reel.cover) : undefined} controls playsInline preload="metadata" />
      <div className="details">
        <div><h2>{reel.creator ? `Reel by @${reel.creator}` : "Reel"}</h2>{reel.caption && <p className="muted clamp">{reel.caption}</p>}</div>
        <Save url={reel.video} name={`reel-${reel.creator || "instagram"}`}>Download reel</Save>
        <p className="muted small">Save only reels you own or have permission to use.</p>
      </div>
    </section>
  );
}

export function InstagramCard({ profile: p }: { profile: InstagramProfile }) {
  return (
    <section className="card two center rise">
      <div className="round-wrap"><Picture className="round" url={p.picture} name={`instagram-${p.username}`} title={`@${p.username}`} /></div>
      <div className="details">
        <div><h2>@{p.username}</h2><p className="muted">{p.name}{p.isPrivate && " (private account)"}</p>{p.bio && <p className="bio">{p.bio}</p>}</div>
        <dl className="stats">
          <div><dd>{count(p.posts)}</dd><dt>Posts</dt></div>
          <div><dd>{count(p.followers)}</dd><dt>Followers</dt></div>
          <div><dd>{count(p.following)}</dd><dt>Following</dt></div>
        </dl>
        <Save url={p.picture} name={`instagram-${p.username}`}>Save picture</Save>
      </div>
    </section>
  );
}

function Entries({ title, items }: { title: string; items: Entry[] }) {
  if (!items.length) return null;
  return (
    <div><h3>{title}</h3>
      <ul className="entries">{items.map((e, i) => (
        <li key={i}><b>{e.title || e.place}</b><span className="muted">{[e.title && e.place, e.when].filter(Boolean).join(", ")}</span></li>
      ))}</ul>
    </div>
  );
}

export function LinkedInCard({ profile: p }: { profile: LinkedInProfile }) {
  const [pdf, setPdf] = useState<"idle" | "busy" | "done" | "failed">("idle");
  async function savePdf() {
    setPdf("busy");
    try {
      const { profilePdf } = await import("@/lib/profile-pdf");
      const url = URL.createObjectURL(await profilePdf(p, p.picture && file(p.picture)));
      Object.assign(document.createElement("a"), { href: url, download: `linkedin-${p.handle}.pdf` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setPdf("done");
      setTimeout(() => setPdf("idle"), 3000);
    } catch (error) {
      console.error(error);
      setPdf("failed");
    }
  }
  return (
    <section className="card flush rise">
      <div className="banner" style={p.banner ? { backgroundImage: `url("${file(p.banner)}")` } : undefined} />
      <div className="li-body">
        <div className="li-head">
          {p.picture ? <Picture className="avatar" url={p.picture} name={`linkedin-${p.handle}`} title={p.name} />
            : <div className="avatar empty" aria-hidden="true">{p.name.slice(0, 1)}</div>}
          <div className="li-name"><h2>{p.name}</h2><p>{p.headline}</p>
            <p className="muted small">{[p.location, p.followers !== null && `${count(p.followers)} followers`].filter(Boolean).join(", ")}</p></div>
          <div className="li-actions">
            {p.picture ? <Save url={p.picture} name={`linkedin-${p.handle}`}>Save picture</Save> : <p className="muted small">No public picture</p>}
            <button type="button" className="btn plain" onClick={savePdf} disabled={pdf === "busy"}>
              {pdf === "busy" ? <span className="spinner" aria-hidden="true" /> : <Icon name={pdf === "done" ? "check" : "file"} />}
              <span aria-live="polite">{{ idle: "Save as PDF", busy: "Making PDF", done: "Started", failed: "Try again" }[pdf]}</span>
            </button>
          </div>
        </div>
        {p.about && <div><h3>About</h3><p className="about">{p.about}</p></div>}
        <div className="li-grid"><Entries title="Experience" items={p.experience} /><Entries title="Education" items={p.education} /></div>
        {p.skills.length > 0 && <div><h3>Skills</h3><p className="muted">{p.skills.join(", ")}</p></div>}
      </div>
    </section>
  );
}
