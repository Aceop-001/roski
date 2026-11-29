"use client";
import { useEffect, useState } from "react";

/** Light/dark switch. Default follows the system; a click stores the choice. The head script in layout.tsx applies it before paint. */
export function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => { setDark(document.documentElement.dataset.theme === "dark"); }, []);
  const flip = () => {
    const next = !(document.documentElement.dataset.theme === "dark");
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try { localStorage.setItem("roski-theme", next ? "dark" : "light"); } catch { /* private mode: session only */ }
    setDark(next);
  };
  return (
    <button type="button" onClick={flip} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"} aria-pressed={dark ?? undefined}
            className="relative grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-line bg-surface text-text hover:border-text">
      <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" className={`absolute transition-all duration-500 ${dark ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"}`}>
        <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => <line key={d} x1="12" y1="2.6" x2="12" y2="5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" transform={`rotate(${d} 12 12)`} />)}
      </svg>
      <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" className={`absolute transition-all duration-500 ${dark ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0"}`}>
        <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
