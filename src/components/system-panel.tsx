import type { ReactNode } from "react";
import { cn } from "cn";
import { Progress } from "@/components/ui/progress";
import { iconForKicker } from "@/components/section-icons";

export function SystemPanel({
  kicker,
  title,
  action,
  tone = "default",
  className,
  children,
}: {
  kicker?: string;
  title?: string;
  action?: ReactNode;
  tone?: "default" | "danger" | "gold";
  className?: string;
  children: ReactNode;
}) {
  const icon = iconForKicker(kicker);
  return (
    <section
      className={cn(
        "sys-panel",
        tone === "danger" && "sys-panel-danger",
        tone === "gold" && "sys-panel-gold",
        className,
      )}
    >
      <span className="sys-corner tl" />
      <span className="sys-corner tr" />
      <span className="sys-corner bl" />
      <span className="sys-corner br" />
      {(kicker || title || action) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            {icon ? (
              <span className="sys-icon" aria-hidden="true">
                {icon}
              </span>
            ) : null}
            <div className="min-w-0">
              {kicker ? <p className="sys-kicker">{kicker}</p> : null}
              {title ? <h2 className="sys-title mt-0.5">{title}</h2> : null}
            </div>
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="sys-kicker">{label}</span>
      {children}
      {hint ? <span className="text-xs text-sys-dim">{hint}</span> : null}
    </label>
  );
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max <= 0 ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  return <Progress value={pct} aria-label={label} />;
}

export function EmptyLine({ children }: { children: ReactNode }) {
  return <p className="py-3 text-sm text-sys-dim">{children}</p>;
}
