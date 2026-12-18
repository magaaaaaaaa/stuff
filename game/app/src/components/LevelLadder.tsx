import { brand } from "@/brand/brand";
import { LEVELS, LEVEL_POINTS, type Level } from "@/lib/scoring";

/**
 * The five levels, rarest on top. Rows up to the reached level light up; `litCount` lets a parent
 * drive that rung by rung (default: all up to the reached level, staggered by CSS).
 */
export function LevelLadder({ reached, litCount }: { reached: Level | null; litCount?: number }) {
  const reachedIndex = reached ? LEVELS.indexOf(reached) : -1;
  const lit = litCount === undefined ? reachedIndex + 1 : Math.min(litCount, reachedIndex + 1);
  const rows = [...LEVELS].map((level, i) => ({ level, i })).reverse();
  return (
    <ol className="ladder" aria-label={brand.t.levelLabel(reached ? brand.levelNames[reached] : brand.t.noAnswer)}>
      {rows.map(({ level, i }) => (
        <li
          key={level}
          className={`lvl lvl-${level}${i < lit ? " reached" : ""}${i === reachedIndex && i < lit ? " current" : ""}`}
          style={litCount === undefined ? { animationDelay: `${i * 140}ms` } : undefined}
          aria-current={i === reachedIndex ? "true" : undefined}
        >
          <span>{brand.levelEmoji[level]}</span> {brand.levelNames[level]} <span className="pts">{brand.t.points(LEVEL_POINTS[level])}</span>
        </li>
      ))}
    </ol>
  );
}
