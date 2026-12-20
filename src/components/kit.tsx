"use client";

import type { ReactNode } from "react";
import {
  Briefcase,
  Car,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  PartyPopper,
  PawPrint,
  Plane,
  Repeat,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Tag,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";
import { formatMonth, shiftMonth } from "@/lib/dates";

export const CATEGORY_ICONS: Record<string, { label: string; icon: LucideIcon }> = {
  courses: { label: "Courses", icon: ShoppingCart },
  maison: { label: "Maison", icon: House },
  voiture: { label: "Voiture", icon: Car },
  carburant: { label: "Carburant", icon: Fuel },
  sante: { label: "Santé", icon: HeartPulse },
  resto: { label: "Restaurant", icon: UtensilsCrossed },
  cafe: { label: "Café", icon: Coffee },
  sortie: { label: "Sortie", icon: PartyPopper },
  shopping: { label: "Shopping", icon: ShoppingBag },
  vetements: { label: "Vêtements", icon: Shirt },
  abonnement: { label: "Abonnement", icon: Repeat },
  telephone: { label: "Téléphone", icon: Smartphone },
  loisirs: { label: "Loisirs", icon: Gamepad2 },
  cadeau: { label: "Cadeau", icon: Gift },
  voyage: { label: "Voyage", icon: Plane },
  etudes: { label: "Études", icon: GraduationCap },
  animaux: { label: "Animaux", icon: PawPrint },
  travail: { label: "Travail", icon: Briefcase },
  autre: { label: "Autre", icon: Tag },
};

export const CATEGORY_COLORS = ["#22d3ee", "#a78bfa", "#34d399", "#f472b6", "#fbbf24", "#60a5fa", "#fb7185", "#2dd4bf", "#c084fc", "#facc15", "#94a3b8"];

export function colorAt(index: number): string {
  return CATEGORY_COLORS[index % CATEGORY_COLORS.length];
}

export function CategoryIcon({ icon, className, color }: { icon: string; className?: string; color?: string }) {
  const Icon = (CATEGORY_ICONS[icon] ?? CATEGORY_ICONS.autre).icon;
  return (
    <span className={cn("cat-icon", className)} style={color ? { color, background: `${color}22` } : undefined} aria-hidden="true">
      <Icon />
    </span>
  );
}

export function Glass({ title, kicker, action, className, children }: { title?: ReactNode; kicker?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn("glass", className)}>
      {title || kicker || action ? (
        <header className="mb-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            {kicker ? <p className="kicker">{kicker}</p> : null}
            {title ? <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[#f8fafc] sm:text-lg">{title}</h2> : null}
          </div>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="text-xs font-medium text-white/70">{label}</span>
      {children}
      {hint ? <span className="text-xs text-white/50">{hint}</span> : null}
    </label>
  );
}

export function Stat({ label, value, sub, tone, className }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "in" | "out" | "save"; className?: string }) {
  return (
    <div className={cn("py-2", className)}>
      <p className="text-xs text-[#8b95a7]">{label}</p>
      <p className={cn("mt-0.5 text-xl font-bold tracking-tight tabular-nums", tone === "in" && "text-emerald-300", tone === "out" && "text-rose-300", tone === "save" && "text-cyan-300")}>
        {value}
      </p>
      {sub ? <p className="mt-0.5 text-[11px] text-[#8b95a7]/80">{sub}</p> : null}
    </div>
  );
}

export function Bar({ value, max, color, label, over }: { value: number; max: number; color?: string; label: string; over?: boolean }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div
        className={cn("bar-fill", over && "bar-over")}
        style={{ width: `${pct}%`, ...(color && !over ? { background: `linear-gradient(90deg, ${color}99, ${color})`, boxShadow: `0 0 12px ${color}66` } : {}) }}
      />
    </div>
  );
}

export function MonthNav({ month, onChange, max }: { month: string; onChange: (month: string) => void; max?: string }) {
  const next = shiftMonth(month, 1);
  return (
    <div className="flex items-center gap-1">
      <button type="button" className="icon-btn" aria-label="Mois précédent" onClick={() => onChange(shiftMonth(month, -1))}>
        <ChevronLeft />
      </button>
      <span className="min-w-32 text-center text-sm font-medium">{formatMonth(month)}</span>
      <button
        type="button"
        className="icon-btn"
        aria-label="Mois suivant"
        disabled={Boolean(max && next > max)}
        onClick={() => onChange(next)}
      >
        <ChevronRight />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; label: string }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" role="radio" aria-checked={value === option.value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-3 text-sm text-white/55">{children}</p>;
}

export function parseEuro(input: string): number | null {
  const cleaned = input.trim().replace(/\s/g, "").replace("€", "").replace(",", ".");
  if (!cleaned) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100) / 100;
}

export function euro(value: number, digits = 2): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: digits, minimumFractionDigits: digits === 0 ? 0 : undefined }).format(value);
}
