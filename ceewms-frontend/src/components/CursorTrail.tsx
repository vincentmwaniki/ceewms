import { useEffect, useRef } from "react";

const glyphs = ["✦", "✧", "♻", "❖"];

export default function CursorTrail({ children }: { children: any }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let lx = 0, ly = 0;
    const move = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (Math.hypot(x - lx, y - ly) < 50) return;
      lx = x; ly = y;
      const s = document.createElement("span");
      s.className = "trail";
      s.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
      s.style.left = x + "px"; s.style.top = y + "px";
      el.appendChild(s);
      setTimeout(() => s.remove(), 900);
    };
    el.addEventListener("mousemove", move);
    return () => el.removeEventListener("mousemove", move);
  }, []);
  return <div ref={ref} className="trail-zone">{children}</div>;
}