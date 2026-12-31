/** Phones save through their own share panel, which has the gallery. A PC has no gallery, so it gets a normal download. */
export const canSaveToGallery = (file: File) => matchMedia("(pointer:coarse)").matches && !!navigator.canShare?.({ files: [file] });

function download(file: File) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
/** Returns false when the share panel was closed without saving. */
export async function saveFile(file: File): Promise<boolean> {
  if (canSaveToGallery(file)) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if ((error as Error).name === "AbortError") return false;
    }
  }
  download(file);
  return true;
}
