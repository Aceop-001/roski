"use client";
import { useState } from "react";

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" aria-label={`${label}: ${value}`}
      onClick={async () => { try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1200); } catch { /* clipboard blocked: no-op */ } }}
      className="rounded-xs border border-line px-2 py-0.5 text-[11px] text-muted hover:border-muted hover:text-text">
      <span aria-live="polite">{done ? "Copied" : label}</span>
    </button>
  );
}
