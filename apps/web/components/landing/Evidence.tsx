import { timestamp, usd } from "@/lib/client/format";
import type { RecordedResult } from "@/lib/recorded";
import type { summarizeSweep } from "@/lib/landing-sweep";

export function Evidence({ result, sweep }: { result: RecordedResult; sweep: ReturnType<typeof summarizeSweep> }) {
  const labTime = new Date(result.createdAtMs).toISOString();
  const stories = [
    { photo: "basalt", alt: "Warm sidelight on coastal columns of dark basalt", title: "Recorded lab run", time: labTime,
      text: `Rivorn kept ${usd(result.preservedAtoms)} more exposure than pro-rata under the same stress buffer.` },
    { photo: "dunes", alt: "Aerial view of a copper dune crest dividing light and shadow", title: "Policy sweep", time: sweep.recordedAt,
      text: `Close-largest-first met ${sweep.largestFeasible} of ${sweep.policies} policies. Rivorn cut less exposure in ${sweep.rivornCutLess} of those ${sweep.largestFeasible}.` },
    { photo: "tide", alt: "Glacial meltwater branching across black volcanic sand", title: "Recorded execution", time: labTime,
      text: `${result.filled} of ${result.orders} orders filled. ${result.sourceLabel}.` },
  ];
  return <section id="evidence" className="lp-evidence lp-border"><div className="lp-shell lp-inset lp-section">
    <h2>The numbers behind the claim</h2>
    <div className="lp-stories" role="region" aria-label="Recorded evidence" tabIndex={0}>
      {stories.map(story => <figure key={story.photo}>
        <img src={"/art/" + story.photo + ".webp"} width="1120" height="630" alt={story.alt} loading="lazy" />
        <figcaption><p>{story.text}</p><h3 className="lp-mono">{story.title}</h3>
          <time dateTime={story.time}>{timestamp(Date.parse(story.time))}</time></figcaption>
      </figure>)}
    </div>
  </div></section>;
}
