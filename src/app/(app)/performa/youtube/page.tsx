import { YoutubeIsiHalaman } from "./content";

export const metadata = { title: "Performa YouTube" };

export default async function YoutubePage({ searchParams }: { searchParams: Promise<{ hari?: string }> }) {
  return <YoutubeIsiHalaman sp={await searchParams} basePath="/performa/youtube" />;
}
