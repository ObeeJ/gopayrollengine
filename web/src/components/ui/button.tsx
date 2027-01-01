import { ArrowRight, Loader2 } from "lucide-react";

type Variant = "primary" | "secondary" | "danger" | "danger-outline" | "ghost";
type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  variant?: Variant;
  /** full width (forms) vs. natural width (toolbars) */
  block?: boolean;
  size?: "md" | "sm";
  /** pill shape reserved for marketing/landing CTAs; app controls stay 8px */
  pill?: boolean;
};

const VARIANT: Record<Variant, string> = {
  primary: "bg-brand-dark text-white hover:bg-dark",
  secondary: "border border-line bg-white text-ink hover:bg-brand-soft",
  danger: "bg-danger text-white hover:opacity-90",
  "danger-outline": "border border-danger/60 bg-white text-danger hover:bg-danger-soft",
  ghost: "text-brand hover:bg-brand-soft",
};

export function Button({
  loading,
  children,
  disabled,
  variant = "primary",
  block = true,
  size = "md",
  pill = false,
  className = "",
  type = "button",
  ...rest
}: Props) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`springy flex cursor-pointer whitespace-nowrap items-center justify-center gap-2 font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${
        pill ? "rounded-full" : "rounded-lg"
      } ${
        size === "md" ? "h-11 px-4 text-sm" : "h-11 px-4 text-sm lg:h-9 lg:px-3.5"
      } ${block ? "w-full" : "w-auto"} ${VARIANT[variant]} ${className}`}
      {...rest}
    >
      {loading && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

/** The one orange call to action on a page. Its text stays large and bold so white on orange is readable. */
export function MainLink({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a href={href} className={`springy shine group inline-flex h-14 items-center justify-center gap-2 bg-accent px-8 text-xl font-bold text-white hover:bg-dark ${className}`}>
      {children}
      <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" aria-hidden="true" />
    </a>
  );
}
