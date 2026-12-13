import { HAND_CONNECTIONS, type Point } from "@/lib/hand-detector";

/** Base joints drawn in gold, like the reference landmark view. */
const BASE_JOINTS = new Set([0, 1, 5, 9, 13, 17]);

/**
 * The 21 hand landmarks and their bones, over a box whose width / height is
 * `aspect` (points are normalised 0..1 to that box).
 */
export function HandSkeleton({ points, aspect, color = "#a78bfa" }: { points: Point[]; aspect: number; color?: string }) {
  const W = 100 * aspect;
  const X = (p: Point) => p.x * W;
  const Y = (p: Point) => p.y * 100;
  // Keep strokes the same visual size whatever the box's shape.
  const unit = Math.min(W, 100) / 100;
  return (
    <svg viewBox={`0 0 ${W} 100`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      <g stroke={color} strokeWidth={0.6 * unit} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 1.2px ${color})` }}>
        {HAND_CONNECTIONS.map(([a, b]) => (
          <line key={`${a}-${b}`} x1={X(points[a])} y1={Y(points[a])} x2={X(points[b])} y2={Y(points[b])} />
        ))}
      </g>
      {points.map((p, i) => (
        <circle
          key={i}
          cx={X(p)}
          cy={Y(p)}
          r={(i === 0 ? 1.4 : 0.95) * unit}
          fill={BASE_JOINTS.has(i) ? "#d8b56d" : "#f8fafc"}
          stroke={color}
          strokeWidth={0.4 * unit}
        />
      ))}
    </svg>
  );
}
