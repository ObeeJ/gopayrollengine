const TONE = {
  success: "border-brand-line bg-brand-soft text-brand-dark",
  danger: "border-danger/30 bg-danger-soft text-danger",
  warning: "border-amber-300 bg-amber-50 text-amber",
  neutral: "border-line bg-white text-body",
} as const;

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof TONE; children: React.ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tone === "success" ? "tick" : ""} ${TONE[tone]}`}>{children}</span>;
}
