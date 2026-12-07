import { PublicBooking } from "./public-booking";

export const metadata = { title: "Booking Alat • Creative Marketing" };
export const dynamic = "force-dynamic";

/** Jalur publik booking: tanpa login, tanpa sidebar, tanpa kode. Data masuk ke tabel booking yang sama. */
export default function BookingPublikPage() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  return <PublicBooking today={today} />;
}
