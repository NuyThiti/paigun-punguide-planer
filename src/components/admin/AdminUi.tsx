"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";

// Small building blocks shared by the /admin pages.

export function Pill({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span
      className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
      style={{ backgroundColor: color }}
    >
      {children}
    </span>
  );
}

export function Panel({ title, action, children }: { title?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-[var(--color-border)] bg-white p-4 sm:p-5">
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="text-sm font-bold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm"
      style={{
        borderColor: "var(--color-danger-border)",
        background: "var(--color-danger-bg)",
        color: "var(--color-danger)",
      }}
    >
      <TriangleAlert size={16} className="mt-0.5 shrink-0" />
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="font-semibold underline">
          ลองใหม่
        </button>
      )}
    </div>
  );
}

export function FilterChips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-full border px-3 py-1 text-sm font-semibold transition ${
            value === option.value
              ? "border-[var(--color-sel-border)] bg-[var(--color-sel-bg)] text-[var(--color-brand-green)]"
              : "border-[var(--color-border)] bg-white text-[var(--color-muted)] hover:text-[var(--foreground)]"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Pager({
  offset,
  limit,
  total,
  onChange,
}: {
  offset: number;
  limit: number;
  total: number;
  onChange: (offset: number) => void;
}) {
  if (total <= limit) return null;
  const from = offset + 1;
  const to = Math.min(offset + limit, total);
  return (
    <div className="flex items-center justify-end gap-2 text-sm text-[var(--color-muted)]">
      <span>
        {from}–{to} จาก {total}
      </span>
      <button
        type="button"
        aria-label="หน้าก่อนหน้า"
        disabled={offset === 0}
        onClick={() => onChange(Math.max(0, offset - limit))}
        className="rounded-full border border-[var(--color-border)] bg-white p-1.5 disabled:opacity-40"
      >
        <ChevronLeft size={16} />
      </button>
      <button
        type="button"
        aria-label="หน้าถัดไป"
        disabled={to >= total}
        onClick={() => onChange(offset + limit)}
        className="rounded-full border border-[var(--color-border)] bg-white p-1.5 disabled:opacity-40"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[var(--color-muted)]">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium">{children}</dd>
    </div>
  );
}
