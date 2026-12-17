import { brand } from "@/brand/brand";
import type { Logbook as LogbookData } from "@/client/history";
import { Unlocks } from "@/components/Unlocks";

export function Logbook({ data }: { data: LogbookData }) {
  const rows: [string, number][] = [
    [brand.t.streak, data.streak],
    [brand.t.bestStreak, data.bestStreak],
    [brand.t.played, data.played],
    [brand.t.average, data.average],
    [brand.t.best, data.best],
  ];
  return (
    <section aria-labelledby="logbook-title" data-testid="logbook">
      <h2 id="logbook-title">{brand.t.logbookTitle}</h2>
      <dl className="logbook">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <Unlocks bestStreak={data.bestStreak} />
    </section>
  );
}
