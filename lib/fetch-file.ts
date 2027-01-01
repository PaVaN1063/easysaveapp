/** A problem we can explain. Its message is shown as it is. */
export class FileError extends Error {}
export type Progress = { got: number; /** 0 when the server doesn't say how big the file is. */ total: number };

/** Downloads a file and reports how much has arrived, so a slow connection never looks stuck. */
export async function fetchFile(url: string, name: string, onProgress: (p: Progress) => void, signal: AbortSignal): Promise<File> {
  const res = await fetch(url, { signal });
  if (res.status === 401) throw new FileError("Please sign in again.");
  if (!res.ok || !res.body) throw new FileError(res.status === 502 ? "This link has expired. Press Find again." : "The download didn't start. Try again.");
  const type = (res.headers.get("content-type") ?? "").split(";")[0];
  const total = Number(res.headers.get("content-length")) || 0;
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let got = 0;
  onProgress({ got, total });
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    onProgress({ got, total });
  }
  if (!got || (total && got < total)) throw new FileError("The download stopped halfway. Try again.");
  const extension = type.startsWith("video/") ? "mp4" : type.replace("image/", "").replace("jpeg", "jpg");
  return new File(parts, `${name}.${extension}`, { type });
}

export const megabytes = (bytes: number) => (bytes < 1e5 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`);
export const percent = ({ got, total }: Progress) => (total ? Math.min(100, Math.floor((got / total) * 100)) : null);
/** For example "4.4 of 9.7 MB". */
export const amount = ({ got, total }: Progress) => (!total ? megabytes(got) : total >= 1e5 ? `${(got / 1e6).toFixed(1)} of ${megabytes(total)}` : megabytes(total));
