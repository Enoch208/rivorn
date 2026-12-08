"use client";

import { useEffect, useRef } from "react";
import { fieldCell } from "@/lib/landing-glyph";

export function GlyphBand() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let timer: number | undefined;
    let phase = 0;
    let cells: (ReturnType<typeof fieldCell> & { x: number; y: number })[] = [];
    const draw = () => {
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      for (const cell of cells) {
        ctx.globalAlpha = cell.opacity * (.8 + .2 * Math.cos(cell.phase + phase));
        ctx.fillText(cell.glyph, cell.x, cell.y);
      }
    };
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.scale(dpr, dpr);
      ctx.font = '12px "Geist Mono Variable", monospace';
      ctx.fillStyle = "#d4cfc6";
      cells = [];
      for (let y = 0; y < canvas.clientHeight; y += 14) {
        for (let x = 0; x < canvas.clientWidth; x += 12) {
          cells.push({ ...fieldCell(x / 12, y / 14), x: x + 2, y: y + 11 });
        }
      }
      draw();
    };
    const schedule = () => {
      window.clearInterval(timer);
      if (visible && !motion.matches && !document.hidden) {
        timer = window.setInterval(() => { phase += .14; draw(); }, 240);
      }
    };
    const inView = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); });
    const size = new ResizeObserver(resize);
    inView.observe(canvas);
    size.observe(canvas);
    resize();
    motion.addEventListener("change", schedule);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      inView.disconnect();
      size.disconnect();
      window.clearInterval(timer);
      motion.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, []);
  return <canvas className="lp-glyphs" ref={ref} aria-hidden="true" />;
}
