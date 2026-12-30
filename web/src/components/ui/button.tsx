import { Loader2 } from "lucide-react";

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
  primary: "bg-brand text-white hover:bg-brand-dark",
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
      className={`flex cursor-pointer items-center justify-center gap-2 font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${
        pill ? "rounded-full" : "rounded-lg"
      } ${
        size === "md" ? "h-11 px-4 text-sm" : "h-9 px-3.5 text-sm"
      } ${block ? "w-full" : "w-auto"} ${VARIANT[variant]} ${className}`}
      {...rest}
    >
      {loading && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
