"use client";
import { useRef } from "react";
import Icon from "./Icon";

export type ToolTab = { id: string; label: string; icon: string; ready: boolean };

/** The panel behind the More tab on phones. New tools go here, so the bottom bar never gets crowded. */
export default function MoreTools({ tools, current, onOpen, onClose }: { tools: ToolTab[]; current: string; onOpen: (id: string) => void; onClose: () => void }) {
  const pulled = useRef<number | null>(null);
  return (
    <dialog className="sheet" aria-labelledby="more-title" onClose={onClose} ref={(d) => { if (d && !d.open) d.showModal(); }}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      onPointerDown={(e) => { pulled.current = e.clientY; }}
      onPointerUp={(e) => { if (pulled.current !== null && e.clientY - pulled.current > 50) e.currentTarget.close(); pulled.current = null; }}>
      <div className="sheet-in">
        <i className="sheet-grip" aria-hidden="true" />
        <div className="sheet-head"><h2 id="more-title">More tools</h2><form method="dialog"><button aria-label="Close"><Icon name="close" /></button></form></div>
        <div className="sheet-tools">
          {tools.map(({ id, label, icon, ready }) => (
            <button key={id} type="button" className={id} disabled={!ready} aria-current={id === current ? "page" : undefined} onClick={() => onOpen(id)}>
              <span><svg aria-hidden="true" viewBox="0 0 24 24"><path d={icon} /></svg></span>{label}{!ready && <small>Soon</small>}
            </button>
          ))}
        </div>
      </div>
    </dialog>
  );
}
