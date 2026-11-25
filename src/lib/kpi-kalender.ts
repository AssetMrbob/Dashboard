/** Mulai periode 8 Desember 2026, konten KPI harus memiliki link di Kalender Konten. */
export const wajibLinkKalender = (mulaiPeriode: string) => mulaiPeriode >= "2026-12-08";

export const bolehHitungKonten = (
  mulaiPeriode: string,
  linkKalender: string | null | undefined,
) => !wajibLinkKalender(mulaiPeriode) || Boolean(linkKalender?.trim());
