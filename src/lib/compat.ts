import { SIGN_INFO, type Element, type Sign, SIGNS } from "./zodiac";

/**
 * Deterministic compatibility score from two charts' Sun and Moon signs.
 * Based on classic element harmony and the angle between the signs.
 * The written interpretation comes from Claude; this only produces the number.
 */
const ELEMENT_HARMONY: Record<Element, Record<Element, number>> = {
  fire: { fire: 82, air: 86, earth: 62, water: 58 },
  air: { air: 80, fire: 86, water: 60, earth: 61 },
  earth: { earth: 83, water: 87, fire: 62, air: 61 },
  water: { water: 84, earth: 87, air: 60, fire: 58 },
};

/** Bonus by the number of signs apart (0 = same sign, 6 = opposite). */
const ANGLE_BONUS = [4, -3, 5, -6, 8, -4, 2];

function pairScore(a: Sign, b: Sign): number {
  const base = ELEMENT_HARMONY[SIGN_INFO[a].element][SIGN_INFO[b].element];
  const distance = Math.abs(SIGNS.indexOf(a) - SIGNS.indexOf(b));
  return base + ANGLE_BONUS[Math.min(distance, 12 - distance)];
}

export interface CompatInput {
  sun: Sign;
  moon: Sign;
}

export function compatibilityScore(a: CompatInput, b: CompatInput) {
  const sun = pairScore(a.sun, b.sun);
  const moon = pairScore(a.moon, b.moon);
  const cross = (pairScore(a.sun, b.moon) + pairScore(a.moon, b.sun)) / 2;
  // Sun-Sun for shared outlook, Moon-Moon for emotional ease, cross for chemistry.
  const total = Math.round(sun * 0.4 + moon * 0.35 + cross * 0.25);
  return {
    total: Math.max(45, Math.min(97, total)),
    parts: { outlook: Math.round(sun), emotion: Math.round(moon), chemistry: Math.round(cross) },
  };
}
