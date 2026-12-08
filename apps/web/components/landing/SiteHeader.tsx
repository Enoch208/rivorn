"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Brand, LiveLink } from "./Links";

const links = [["How it works", "#how"], ["Compare", "#compare"], ["Evidence", "#evidence"], ["Recovery lab", "/lab"]];

export function SiteHeader() {
  const [compact, setCompact] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [menu, setMenu] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let lastY = window.scrollY;
    setCompact(lastY > 64);
    const update = () => {
      const y = window.scrollY;
      setCompact(y > 64);
      if (Math.abs(y - lastY) < 4) return;
      setHidden(y > 64 && y > lastY);
      lastY = y;
    };
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return <header className="lp-header" data-compact={compact} data-hidden={hidden && !menu} data-open={menu}
    onKeyDown={event => {
      if (event.key === "Escape" && menu) { setMenu(false); button.current?.focus(); }
    }} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setMenu(false); }}>
    <div className="lp-header-inner">
      <Brand />
      <button className="lp-menu" type="button" ref={button} aria-label={menu ? "Close navigation" : "Open navigation"}
        aria-expanded={menu} aria-controls="landing-navigation" onClick={() => setMenu(!menu)}>
        {menu ? <X size={20} /> : <Menu size={20} />}
      </button>
      <nav id="landing-navigation" aria-label="Main navigation" onClick={() => setMenu(false)}>
        {links.map(([label, href]) => <a href={href} key={href}>{label}</a>)}
        <LiveLink />
      </nav>
    </div>
  </header>;
}
