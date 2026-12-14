export type MicrophonePlatform = "mac-app" | "windows-app" | "mac-browser" | "windows-browser" | "ios" | "android" | "browser";

export function microphonePlatform(userAgent: string, desktopApp: boolean, touchPoints = 0): MicrophonePlatform {
  const ios = /iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && touchPoints > 1);
  if (ios) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  if (/Macintosh|Mac OS X/i.test(userAgent)) return desktopApp ? "mac-app" : "mac-browser";
  if (/Windows/i.test(userAgent)) return desktopApp ? "windows-app" : "windows-browser";
  return "browser";
}

export function microphoneHelpSteps(platform: MicrophonePlatform): string[] {
  switch (platform) {
    case "mac-app": return ["Buka Pengaturan Sistem → Privasi & Keamanan → Mikrofon.", "Aktifkan Creative Dashboard.", "Kembali ke aplikasi, lalu pilih Coba lagi."];
    case "windows-app": return ["Buka Pengaturan Windows → Privasi & keamanan → Mikrofon.", "Aktifkan akses mikrofon untuk perangkat dan aplikasi desktop.", "Kembali ke aplikasi, lalu pilih Coba lagi."];
    case "mac-browser": return ["Di browser, buka pengaturan situs di dekat alamat website dan izinkan Mikrofon untuk situs ini.", "Jika masih ditolak, aktifkan izin browser di Pengaturan Sistem → Privasi & Keamanan → Mikrofon.", "Kembali ke halaman dan pilih Coba lagi."];
    case "windows-browser": return ["Klik ikon pengaturan situs di samping alamat website, lalu izinkan Mikrofon.", "Jika masih ditolak, aktifkan akses mikrofon untuk browser di Pengaturan Windows → Privasi & keamanan → Mikrofon.", "Kembali ke halaman dan pilih Coba lagi."];
    case "ios": return ["Di Safari, buka menu halaman → Pengaturan Situs Web → Mikrofon → Izinkan. Di browser lain, izinkan saat diminta.", "Jika izin aplikasi ditolak, buka Pengaturan iPhone/iPad → aplikasi browser → Mikrofon.", "Kembali ke halaman dan pilih Coba lagi."];
    case "android": return ["Di browser, buka pengaturan situs di samping alamat website → Izin → Mikrofon → Izinkan.", "Jika izin browser ditolak, buka Setelan HP → Aplikasi → browser → Izin → Mikrofon.", "Kembali ke halaman dan pilih Coba lagi."];
    default: return ["Buka pengaturan situs di browser dan izinkan Mikrofon untuk website ini.", "Periksa juga izin mikrofon browser di pengaturan perangkat.", "Kembali ke halaman dan pilih Coba lagi."];
  }
}
