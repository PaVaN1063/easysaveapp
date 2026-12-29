import type { Entry, LinkedInProfile } from "./shape";

const PAGE = { width: 210, height: 297, margin: 18 };
const INK = "#171B26", MUTED = "#566074", BLUE = "#0A66C2";
// The embedded font covers Latin, Greek and Cyrillic letters. Anything else, such as emoji, is left out.
const UNSUPPORTED = /[^\n\u0020-\u024F\u0370-\u04FF\u1E00-\u1EFF\u2010-\u2027\u2030-\u203A\u20A0-\u20BF\u2122\u2212]/gu;

async function fontData(weight: string) {
  const res = await fetch(`/fonts/noto-sans-${weight}.ttf`);
  if (!res.ok) throw new Error("The PDF font didn't load");
  const bytes = new Uint8Array(await res.arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}

/** Loads the picture and crops it to a circle on white. Returns null if it can't be loaded. */
async function roundPicture(src: string): Promise<string | null> {
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    const size = 480, canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const draw = canvas.getContext("2d")!;
    draw.fillStyle = "#fff";
    draw.fillRect(0, 0, size, size);
    draw.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    draw.clip();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    draw.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.9);
  } catch {
    return null;
  }
}

export async function profilePdf(p: LinkedInProfile, pictureSrc: string | null): Promise<Blob> {
  const [{ jsPDF }, regular, bold, picture] = await Promise.all([
    import("jspdf"), fontData("400"), fontData("700"), pictureSrc ? roundPicture(pictureSrc) : null,
  ]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  for (const [style, data] of [["normal", regular], ["bold", bold]] as const) {
    doc.addFileToVFS(`${style}.ttf`, data);
    doc.addFont(`${style}.ttf`, "Noto", style);
  }
  doc.setProperties({ title: `${p.name} - LinkedIn profile` });

  let y = PAGE.margin, dropped = false;
  const clean = (s: string) => {
    const out = s.replace(/\r/g, "").replace(/[\u00A0\t]/g, " ").replace(UNSUPPORTED, "");
    if (out.length < s.replace(/\r/g, "").length) dropped = true;
    return out.trim();
  };
  const write = (value: string, size: number, o: { bold?: boolean; color?: string; x?: number; gap?: number } = {}) => {
    const text = clean(value);
    if (!text) return;
    const x = o.x ?? PAGE.margin, line = size * 0.5;
    const style = () => { doc.setFont("Noto", o.bold ? "bold" : "normal"); doc.setFontSize(size); doc.setTextColor(o.color ?? INK); };
    style();
    for (const row of doc.splitTextToSize(text, PAGE.width - PAGE.margin - x) as string[]) {
      if (y + line > PAGE.height - PAGE.margin) { doc.addPage(); y = PAGE.margin; style(); }
      doc.text(row, x, y + line * 0.75);
      y += line;
    }
    y += o.gap ?? 0;
  };
  const heading = (title: string) => {
    if (y > PAGE.height - PAGE.margin - 26) { doc.addPage(); y = PAGE.margin; } else y += 5;
    write(title, 14, { bold: true, gap: 1.5 });
    doc.setDrawColor("#D5DAE3");
    doc.line(PAGE.margin, y, PAGE.width - PAGE.margin, y);
    y += 3.5;
  };
  const entries = (title: string, items: Entry[]) => {
    if (!items.length) return;
    heading(title);
    for (const e of items) {
      write(e.title || e.place, 11, { bold: true });
      write([e.title && e.place, e.when].filter(Boolean).join(", "), 10, { color: MUTED, gap: 3 });
    }
  };

  const x = picture ? PAGE.margin + 40 : PAGE.margin;
  if (picture) doc.addImage(picture, "JPEG", PAGE.margin, y, 32, 32);
  y += picture ? 3 : 0;
  write(clean(p.name) || p.handle, 21, { bold: true, x, gap: 1 });
  write(p.headline, 11, { x, gap: 1 });
  write([p.location, p.followers !== null && `${p.followers.toLocaleString("en")} followers`].filter(Boolean).join(", "), 10, { x, color: MUTED, gap: 1 });
  const url = `https://www.linkedin.com/in/${encodeURIComponent(p.handle)}/`, linkY = y;
  write(`linkedin.com/in/${p.handle}`, 10, { x, color: BLUE });
  if (y > linkY) doc.link(x, linkY, 90, y - linkY, { url });
  if (picture) y = Math.max(y, PAGE.margin + 34);

  if (p.about) { heading("About"); write(p.about, 10.5, { gap: 1 }); }
  entries("Experience", p.experience);
  entries("Education", p.education);
  if (p.skills.length) { heading("Skills"); write(p.skills.join(", "), 10.5); }
  if (dropped) { y += 5; write("Some characters, such as emoji, could not be shown in this PDF.", 8.5, { color: MUTED }); }
  return doc.output("blob");
}
