import { forwardRef } from "react";
import type { LucideProps } from "lucide-react";

// Local monochrome brand silhouettes. No network dependency or brand icon export.
export const InstagramMark = forwardRef<SVGSVGElement, LucideProps>(function InstagramMark({size=24,strokeWidth=1.8, ...props},ref){
  return <svg ref={ref} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" {...props}><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none"/></svg>;
});
export const TikTokMark = forwardRef<SVGSVGElement, LucideProps>(function TikTokMark({size=24,strokeWidth: _strokeWidth, ...props},ref){
  return <svg ref={ref} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" {...props}><path d="M16 2c.4 3.1 2.2 5 5 5.3v3.4a9 9 0 0 1-5-1.8v7a6.5 6.5 0 1 1-6.5-6.5c.4 0 .8 0 1.2.1V13a3 3 0 1 0 1.8 2.8V2H16z"/></svg>;
});
