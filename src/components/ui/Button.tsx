import { forwardRef, type ButtonHTMLAttributes } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

type Variant = "primary" | "coral" | "dark" | "outline" | "ghost" | "sun" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-deep shadow-[0_6px_20px_-8px_rgb(121_85_233/0.7)]",
  coral: "bg-coral text-white hover:brightness-95 shadow-[0_6px_20px_-8px_rgb(255_102_90/0.8)]",
  dark: "bg-night text-white hover:bg-black dark:bg-ink dark:text-night dark:hover:bg-white dark:hover:text-night",
  sun: "bg-sun text-ink hover:brightness-95",
  outline: "border border-line bg-white text-ink hover:border-ink/30 hover:bg-paper",
  ghost: "text-ink hover:bg-ink/5",
  danger: "bg-red-600 text-white hover:bg-red-700",
};
const sizes: Record<Size, string> = { sm: "h-9 px-3.5 text-sm gap-1.5", md: "h-11 px-5 text-[15px] gap-2", lg: "h-14 px-7 text-base gap-2.5" };

export const buttonClass = (variant: Variant = "primary", size: Size = "md", extra = "") =>
  `inline-flex items-center justify-center rounded-full font-semibold transition-[background-color,border-color,color,box-shadow,filter,scale,opacity] duration-200 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap ${variants[variant]} ${sizes[size]} ${extra}`;

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean };

export const Button = forwardRef<HTMLButtonElement, Props>(function Button({ variant, size, loading, className = "", children, disabled, ...rest }, ref) {
  return (
    <button ref={ref} className={buttonClass(variant, size, className)} disabled={disabled || loading} {...rest}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

export function ButtonLink({ href, variant, size, className = "", children, ...rest }: { href: string; variant?: Variant; size?: Size; className?: string; children: React.ReactNode } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </Link>
  );
}
