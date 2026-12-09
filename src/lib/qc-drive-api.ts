/**
 * Kunci API Google (publik, dibatasi ke Drive API + referrer domain dashboard).
 * Dipakai supaya <video> mengambil file langsung dari Google Drive API.
 */
export const DRIVE_API_KEY: string | undefined = process.env.NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY || undefined;

export function driveApiMediaUrl(driveId: string, key: string): string {
  const url = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveId)}`);
  url.searchParams.set("alt", "media");
  url.searchParams.set("supportsAllDrives", "true");
  url.searchParams.set("key", key);
  return url.toString();
}
