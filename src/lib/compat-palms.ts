import type { PalmAnalysis } from "./ai-schemas";
import { weightedTotal, type Relation } from "./compat";

/**
 * Compatibility score from two palm analyses. Hand shapes map to the four
 * elements (earth/air/fire/water hands), then heart-line similarity adjusts it.
 */
const HARMONY: Record<string, Record<string, number>> = {
  fire: { fire: 80, air: 86, earth: 63, water: 60 },
  air: { air: 79, fire: 86, water: 62, earth: 64 },
  earth: { earth: 82, water: 87, fire: 63, air: 64 },
  water: { water: 83, earth: 87, air: 62, fire: 60 },
};

export function palmCompatibility(a: PalmAnalysis, b: PalmAnalysis, relation: Relation = "love") {
  const outlook = HARMONY[a.handShape.type][b.handShape.type];
  const sameDepth = a.lines.heart.depth === b.lines.heart.depth ? 8 : 0;
  const sameLength = a.lines.heart.length === b.lines.heart.length ? 6 : 0;
  const emotion = 70 + sameDepth + sameLength;
  const chemistry = a.lines.head.length === b.lines.head.length ? 74 : 82; // differences spark curiosity
  const parts = { outlook, emotion, chemistry };
  return { total: weightedTotal(parts, relation), parts };
}
