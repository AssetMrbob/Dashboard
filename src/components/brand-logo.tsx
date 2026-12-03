import Image from "next/image";

type BrandLogoProps = {
  className?: string;
  theme?: "light" | "dark";
  compact?: boolean;
};

const fullLogo = {
  light: { src: "/logo-mrbob-light.png", width: 5600, height: 5586 },
  dark: { src: "/logo-mrbob-dark.png", width: 200, height: 200 },
} as const;

export function BrandLogo({ className = "", theme, compact = false }: BrandLogoProps) {
  const wrapper = `inline-flex shrink-0 items-center justify-center ${className}`;

  if (compact) {
    return <span className={wrapper}><Image src="/logo-mrbob-mark.png" alt="Mr.BOB" width={4745} height={2661} unoptimized className="block h-auto w-full object-contain" /></span>;
  }

  if (theme) {
    const logo = fullLogo[theme];
    return <span className={wrapper}><Image {...logo} alt="Mr.BOB Super Seru!" unoptimized className="block h-auto w-full object-contain" /></span>;
  }

  return (
    <span className={wrapper}>
      <Image {...fullLogo.light} alt="Mr.BOB Super Seru!" unoptimized className="block h-auto w-full object-contain dark:hidden" />
      <Image {...fullLogo.dark} alt="Mr.BOB Super Seru!" unoptimized className="hidden h-auto w-full object-contain dark:block" />
    </span>
  );
}
