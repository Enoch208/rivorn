import { Activity, CodeXml, FileCheck2, FlaskConical, Layers3, Scale, ScanLine } from "lucide-react";

const groups = [
  { title: "Engine", items: [
    { title: "Breaking point", body: "Find the adverse price move that breaches maintenance margin.", icon: Activity },
    { title: "Reduce-only solver", body: "Search position sizes against the selected buffer and locks.", icon: ScanLine },
    { title: "Pro-rata baseline", body: "Trim each eligible position by the same percentage.", icon: Scale },
    { title: "Manual baselines", body: "Compare holding the book with closing the largest position first.", icon: Layers3 },
  ] },
  { title: "Execution", items: [
    { title: "LiteSVM sandbox", body: "Run the reviewed orders on pinned Phoenix program binaries.", icon: FlaskConical },
    { title: "Mainnet simulation", body: "Read a program verdict and post-state for each unsigned order.", icon: CodeXml },
    { title: "Receipts and replay", body: "Rebuild a recorded lab run from its inputs and compare the fills.", icon: FileCheck2 },
  ] },
];

export function Inside() {
  return <section className="lp-inside lp-border"><div className="lp-shell lp-inset lp-section">
    <h2>What's inside</h2><div className="lp-inside-grid">
      {groups.map(group => <div key={group.title}><h3>{group.title}</h3>
        <ul>{group.items.map(({ title, body, icon: Icon }) => <li key={title}>
          <div className="lp-icon-box"><Icon size={20} strokeWidth={1.3} aria-hidden="true" /></div>
          <div><h4>{title}</h4><p>{body}</p></div>
        </li>)}</ul>
      </div>)}
    </div>
  </div></section>;
}
