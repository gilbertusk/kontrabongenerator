/** Buang karakter yang tidak boleh ada di nama file, spasi tetap dipertahankan. */
function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|\r\n]+/g, "_").slice(0, 150);
}

/** Header Content-Disposition untuk unduhan, aman untuk nama file non-ASCII. */
export function contentDisposition(filename: string): string {
  return `attachment; filename="${sanitizeFilename(filename)}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}
