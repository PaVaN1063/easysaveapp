"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FileError, fetchFile, percent, type Progress } from "@/lib/fetch-file";
import { fileUrl } from "@/lib/file-url";
import { saveFile } from "@/lib/save";

type State = { step: "idle" | "done" } | { step: "loading"; progress: Progress } | { step: "ready"; file: File } | { step: "failed"; message: string };

/** Downloads with progress, then saves. "ready" means the file has arrived and the phone wants one more tap to save it. */
export function useDownload(url: string, name: string) {
  const [state, setState] = useState<State>({ step: "idle" });
  const job = useRef<AbortController | null>(null);

  const reset = useCallback(() => { job.current?.abort(); job.current = null; setState({ step: "idle" }); }, []);
  useEffect(() => reset, [url, reset]); // another file, or the card is gone

  async function save(file: File, tapped: boolean) {
    const saved = await saveFile(file, tapped);
    setState(saved ? { step: "done" } : { step: "ready", file });
    if (saved) setTimeout(() => setState((s) => (s.step === "done" ? { step: "idle" } : s)), 3000);
  }
  async function start() {
    if (state.step === "loading") return;
    if (state.step === "ready") return save(state.file, true);
    const controller = new AbortController();
    job.current = controller;
    setState({ step: "loading", progress: { got: 0, total: 0 } });
    try {
      let shown = -1, last = 0;
      const file = await fetchFile(fileUrl(url), name, (progress) => {
        const now = percent(progress) ?? -2;
        if (controller.signal.aborted || (now === shown && Date.now() - last < 200)) return;
        shown = now; last = Date.now();
        setState({ step: "loading", progress });
      }, controller.signal);
      if (!controller.signal.aborted) await save(file, false);
    } catch (error) {
      if (!controller.signal.aborted) setState({ step: "failed", message: error instanceof FileError ? error.message : "The connection was lost. Try again." });
    }
  }
  return { state, start, cancel: reset };
}
