/** Phones save through their own share panel, which has the gallery. A PC has no gallery, so it gets a normal download. */
export const canSaveToGallery = (file: File) => matchMedia("(pointer:coarse)").matches && !!navigator.canShare?.({ files: [file] });

function download(file: File) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
/**
 * Returns false when nothing was saved: the share panel was closed, or it couldn't open by itself.
 * Phones open it only right after a tap. With `tapped` false, a refusal means "ask for a tap" and not "download instead".
 */
export async function saveFile(file: File, tapped = true): Promise<boolean> {
  if (canSaveToGallery(file)) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if ((error as Error).name === "AbortError" || !tapped) return false;
    }
  }
  download(file);
  return true;
}
