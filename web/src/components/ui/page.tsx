import { LogoMark } from "./logo";

export function PageHeader({ title, subtitle, eyebrow, actions }: { title: string; subtitle?: string; eyebrow?: string; actions?: React.ReactNode }) {
  return (
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {eyebrow && <p className="text-base font-light text-body">{eyebrow}</p>}
          <h1 className="text-3xl font-semibold tracking-tight text-dark md:text-4xl">{title}</h1>
          {subtitle && <p className="mt-1.5 max-w-xl text-base leading-relaxed text-body">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <LogoMark className="tick mb-2 h-9 w-9" />
      <p className="font-bold text-ink">{title}</p>
      <p className="max-w-sm text-sm text-body">{body}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
