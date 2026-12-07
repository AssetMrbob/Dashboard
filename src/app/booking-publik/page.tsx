import { PublicBooking } from "./public-booking";

export const metadata = { title: "Booking Alat • Creative Marketing" };
export const dynamic = "force-dynamic";

/** Jalur publik booking: tanpa login & tanpa sidebar. Data masuk ke tabel booking yang sama. */
export default async function BookingPublikPage({ searchParams }: { searchParams: Promise<{ k?: string }> }) {
  const sp = await searchParams;
  const code = /^\d{4}$/.test(sp.k ?? "") ? sp.k! : null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  return <PublicBooking initialCode={code} today={today} />;
}
