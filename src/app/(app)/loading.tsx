/** Kerangka abu-abu sederhana selama halaman dimuat. */
export default function Loading() {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="animate-pulse">
      <span className="sr-only">Memuat halaman…</span>
      <div className="h-7 w-48 rounded-lg bg-sunken" />
      <div className="h-4 w-72 max-w-full rounded-md bg-sunken mt-2.5" />
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-2xl bg-sunken" />)}
      </div>
      <div className="mt-5 h-64 rounded-2xl bg-sunken" />
    </div>
  );
}
