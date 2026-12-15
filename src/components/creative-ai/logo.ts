import { createElement as h, forwardRef } from "react";
import type { LucideProps } from "lucide-react";

/** Logo Creative AI: kepala robot = balon percakapan. Vektor murni, viewBox tetap 48, tanpa aset luar. Modul ini tanpa JSX karena ikut dimuat role-nav di uji Node. */
export type LogoVariant = "auto" | "light" | "dark" | "mono" | "floating" | "icon";
const HEAD = "M19 12h10a11 11 0 0 1 11 11v3a11 11 0 0 1-11 11h-7.5l-6.6 5.2c-.9.7-2.2.1-2.1-1.1l.4-5.6A11 11 0 0 1 8 26v-3a11 11 0 0 1 11-11z";
const SPARKLE = "M42.4 2.6c.5 3 1.5 4 4.5 4.5-3 .5-4 1.5-4.5 4.5-.5-3-1.5-4-4.5-4.5 3-.5 4-1.5 4.5-4.5z";
const TONE: Record<LogoVariant, { body: string; face: string; accent: string }> = {
  auto: { body: "var(--s3-brand, #13c4e9)", face: "var(--s3-on-action, #06313b)", accent: "var(--s3-action-text, #006d82)" },
  light: { body: "#13c4e9", face: "#06313b", accent: "#006d82" },
  dark: { body: "#13c4e9", face: "#062c36", accent: "#63d9f1" },
  mono: { body: "currentColor", face: "var(--cai-cut, #fff)", accent: "currentColor" },
  floating: { body: "var(--s3-on-action, #06313b)", face: "var(--s3-action, #13c4e9)", accent: "var(--s3-on-action, #06313b)" },
  icon: { body: "var(--s3-brand, #13c4e9)", face: "var(--s3-on-action, #06313b)", accent: "var(--s3-action-text, #006d82)" },
};

export function CreativeAILogo({ variant = "auto", size = 32, typing = false, title, className }: { variant?: LogoVariant; size?: number; typing?: boolean; title?: string; className?: string }) {
  const c = TONE[variant], eye = typing ? "cai-eye" : undefined;
  return h("svg", { width: size, height: size, viewBox: "0 0 48 48", fill: "none", className, role: title ? "img" : undefined, "aria-label": title, "aria-hidden": title ? undefined : true, focusable: "false" },
    h("path", { d: "M24 12.5V8", stroke: c.body, strokeWidth: 2.6, strokeLinecap: "round" }), h("circle", { cx: 24, cy: 5.8, r: 2.5, fill: c.body }),
    h("rect", { x: 2.8, y: 20.2, width: 3.6, height: 8.6, rx: 1.8, fill: c.body }), h("rect", { x: 41.6, y: 20.2, width: 3.6, height: 8.6, rx: 1.8, fill: c.body }),
    h("path", { d: HEAD, fill: c.body }),
    h("rect", { className: eye, x: 16.9, y: 18.6, width: 4.4, height: 8.6, rx: 2.2, fill: c.face }), h("rect", { className: eye, x: 26.7, y: 18.6, width: 4.4, height: 8.6, rx: 2.2, fill: c.face }),
    h("path", { d: "M19.8 30.6c2.6 1.9 5.8 1.9 8.4 0", stroke: c.face, strokeWidth: 2, strokeLinecap: "round" }),
    variant === "icon" ? null : h("path", { d: SPARKLE, fill: c.accent }));
}

/** Logo lengkap dengan tulisan. */
export function CreativeAIBrand({ size = 28, tagline = false, className }: { size?: number; tagline?: boolean; className?: string }) {
  return h("span", { className: "inline-flex min-w-0 items-center gap-2 " + (className ?? "") }, h(CreativeAILogo, { size, className: "shrink-0" }),
    h("span", { className: "min-w-0" }, h("strong", { className: "block truncate text-[15px] font-bold leading-tight tracking-[-0.01em]" }, "Creative AI"),
      tagline ? h("span", { className: "block truncate text-[11px] text-[var(--s3-muted)]" }, "Your personal creative intelligence.") : null));
}

/** Versi garis untuk menu navigasi; mengikuti bentuk ikon Lucide. */
export const CreativeAIMark = forwardRef<SVGSVGElement, LucideProps>(function CreativeAIMark({ size = 24, strokeWidth = 1.8, ...props }, ref) {
  return h("svg", { ref, width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth, strokeLinecap: "round", strokeLinejoin: "round", ...props },
    h("path", { d: "M9.5 6.5h5A5.5 5.5 0 0 1 20 12v1a5.5 5.5 0 0 1-5.5 5.5h-3.3L7.6 21.2v-3A5.5 5.5 0 0 1 4 13v-1a5.5 5.5 0 0 1 5.5-5.5z" }),
    h("path", { d: "M12 6.5V4" }), h("circle", { cx: 12, cy: 3, r: 0.9, fill: "currentColor", stroke: "none" }), h("path", { d: "M9.6 11v2.2M14.4 11v2.2" }), h("path", { d: "M1.8 11.5v2M22.2 11.5v2" }));
});
