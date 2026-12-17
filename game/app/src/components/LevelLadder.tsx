import { brand } from "@/brand/brand";
import { LEVELS, LEVEL_POINTS, type Level } from "@/lib/scoring";

/** The five levels, rarest on top; rows up to the reached level light up one after another. */
export function LevelLadder({ reached }: { reached: Level | null }) {
  const reachedIndex = reached ? LEVELS.indexOf(reached) : -1;
  const rows = [...LEVELS].map((level, i) => ({ level, i })).reverse();
  return (
    <ol className="ladder" aria-label={brand.t.levelLabel(reached ? brand.levelNames[reached] : brand.t.noAnswer)}>
      {rows.map(({ level, i }) => (
        <li
          key={level}
          className={`lvl lvl-${level}${i <= reachedIndex ? " reached" : ""}${i === reachedIndex ? " current" : ""}`}
          style={{ animationDelay: `${i * 140}ms` }}
          aria-current={i === reachedIndex ? "true" : undefined}
        >
          <span>{brand.levelEmoji[level]}</span> {brand.levelNames[level]} <span className="pts">{brand.t.points(LEVEL_POINTS[level])}</span>
        </li>
      ))}
    </ol>
  );
}
