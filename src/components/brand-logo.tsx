import Image from "next/image";

type BrandLogoProps = {
  className?: string;
  theme?: "light" | "dark";
  /** Tidak lagi punya gambar terpisah; wordmark yang sama dipakai di ruang sempit. */
  compact?: boolean;
};

const fullLogo = {
  light: { src: "/logo-creative-light.png", width: 1200, height: 452 },
  dark: { src: "/logo-creative-dark.png", width: 1200, height: 452 },
} as const;

export function BrandLogo({ className = "", theme }: BrandLogoProps) {
  const wrapper = `inline-flex shrink-0 items-center justify-center ${className}`;

  if (theme) {
    const logo = fullLogo[theme];
    return <span className={wrapper}><Image {...logo} alt="Creative-nya Mr.BOB" unoptimized className="block h-auto w-full object-contain" /></span>;
  }

  return (
    <span className={wrapper}>
      <Image {...fullLogo.light} alt="Creative-nya Mr.BOB" unoptimized className="block h-auto w-full object-contain dark:hidden" />
      <Image {...fullLogo.dark} alt="Creative-nya Mr.BOB" unoptimized className="hidden h-auto w-full object-contain dark:block" />
    </span>
  );
}
