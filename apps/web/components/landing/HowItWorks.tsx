"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { LabLink } from "./Links";
import { Plates } from "./Plates";
import { steps } from "./steps";

function Intro() {
  return <div className="lp-how-intro">
    <h2>Portfolio risk, cut to <em>fit</em></h2>
    <p className="lp-lead">Rivorn reads the whole account, finds where it breaks, plans the smallest reduce-only cut that meets your buffer, and checks the orders before anything is signed.</p>
  </div>;
}

function StepText({ index }: { index: number }) {
  const step = steps[index];
  return <div className="lp-step-text">
    <h3>{step.title}</h3><p className="lp-lead">{step.body}</p>
    {index === steps.length - 1 && <LabLink />}
  </div>;
}

export function HowItWorks() {
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState(-1);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!motion.matches || !section.current) return;
      const bounds = section.current.getBoundingClientRect();
      const total = bounds.height - window.innerHeight;
      setActive(Math.max(-1, Math.min(3, Math.floor(-bounds.top / total * 5) - 1)));
    };
    const onScroll = () => { if (motion.matches && !frame) frame = window.requestAnimationFrame(update); };
    update();
    motion.addEventListener("change", update);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.cancelAnimationFrame(frame);
      motion.removeEventListener("change", update);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);
  const goTo = (index: number) => {
    if (!section.current) return;
    const bounds = section.current.getBoundingClientRect();
    const top = window.scrollY + bounds.top + (bounds.height - window.innerHeight) * (index + 1.45) / 5;
    window.scrollTo({ top, behavior: "instant" });
  };
  return <section className="lp-how lp-border" id="how" ref={section} aria-label="How it works">
    <div className="lp-how-stage lp-shell" data-intro={active < 0}>
      <div className="lp-how-copy" style={{ "--signal": active >= 0 ? steps[active].color : "var(--color-border)" } as CSSProperties}>
        {active < 0 && <Intro />}
        {steps.map((step, i) => {
          const selected = i === active;
          const top = selected ? "45%" : i < active ? (80 + i * 31) + "px" : `calc(100% - ${48 + (3 - i) * 31}px)`;
          return <div className="lp-rail-item" key={step.label} data-current={selected} style={{ top }}>
            <button type="button" className="lp-mono" onClick={() => goTo(i)} aria-current={selected ? "step" : undefined}>
              <i /><span>0{i + 1}</span> {step.label}
            </button>
            {selected && <StepText index={i} />}
          </div>;
        })}
        {active >= 0 && <div className="lp-rail-line" />}
      </div>
      <div className="lp-plate-field"><Plates active={active} /></div>
    </div>
    <div className="lp-how-static lp-shell">
      <Intro />
      {steps.map((step, i) => <div className="lp-static-step" key={step.label} style={{ "--signal": step.color } as CSSProperties}>
        <div className="lp-plate-field"><Plates active={i} single /></div>
        <div className="lp-static-copy"><p className="lp-mono"><i />0{i + 1} {step.label}</p><StepText index={i} /></div>
      </div>)}
    </div>
  </section>;
}
