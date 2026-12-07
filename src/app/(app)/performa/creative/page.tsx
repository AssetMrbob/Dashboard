import { CreativeIklan, type CreativeSearch } from "./content";

export const metadata = { title: "Performa Creative Marketing" };

export default async function CreativePage({ searchParams }: { searchParams: Promise<CreativeSearch> }) {
  return <CreativeIklan sp={await searchParams} basePath="/performa/creative" />;
}
