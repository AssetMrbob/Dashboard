import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "s3-focus inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        primary: "bg-[var(--s3-action)] text-[var(--s3-on-action)] hover:bg-[var(--s3-action-hover)]",
        secondary: "bg-[var(--s3-nested)] text-[var(--s3-text)] border border-[var(--s3-border)] hover:bg-[var(--s3-soft)]",
        ghost: "text-[var(--s3-text)] hover:bg-[var(--s3-soft)]",
        link: "text-[var(--s3-action-text)] hover:underline",
        danger: "bg-[var(--s3-bad-soft)] text-[var(--s3-bad)] hover:brightness-95",
      },
      size: {
        sm: "h-9 px-3 text-[13px] rounded-xl",
        md: "h-11 px-4 text-[14px] rounded-xl",
        pill: "h-11 px-5 text-[14px] rounded-full",
        icon: "size-11 rounded-xl",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
