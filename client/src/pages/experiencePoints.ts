export const CR_MODIFIERS = [
  { id: 'advancedTactics', label: 'Advanced Tactics', value: 1 },
  { id: 'spellUse', label: 'Spell Use', value: 1 },
  { id: 'specialAttacks', label: 'Special Attacks', value: 1 },
  { id: 'specialDefense', label: 'Special Defense', value: 1 },
  { id: 'poorMorale', label: 'Poor Morale', value: -1 },
  { id: 'lackOfTactics', label: 'Lack of Tactics', value: -1 },
  { id: 'poorDiscipline', label: 'Poor Discipline', value: -1 },
] as const;

export type CrModifierId = (typeof CR_MODIFIERS)[number]['id'];

// Percentage points added to (or removed from) the whole encounter award.
export const XP_ADJUSTMENTS = [
  { id: 'allObjectives', label: 'All Objectives', value: 5 },
  { id: 'creativeSolution', label: 'Creative Solution', value: 5 },
  { id: 'nonViolentSolution', label: 'Non-violent Solution', value: 5 },
  { id: 'effectiveRoleplaying', label: 'Effective Role-playing', value: 5 },
  { id: 'escalating', label: 'Escalating', value: -5 },
  { id: 'poorRoleplaying', label: 'Poor Role-playing', value: -5 },
  { id: 'excessiveViolence', label: 'Excessive Violence', value: -5 },
] as const;

export type XpAdjustmentId = (typeof XP_ADJUSTMENTS)[number]['id'];

export interface MonsterGroup {
  count: number;
  cr: number;
  modifiers: CrModifierId[];
}

export interface XpAward {
  xpPerCharacter: number;
  totalXp: number;
}

export function effectiveCr(cr: number, modifiers: CrModifierId[]): number {
  const adjustment = CR_MODIFIERS
    .filter((modifier) => modifiers.includes(modifier.id))
    .reduce((total, modifier) => total + modifier.value, 0);
  const adjusted = Math.max(0, cr + adjustment);
  // The XP table only covers whole CRs at 1 and above, so a fractional CR pushed past 1 rounds.
  return adjusted >= 1 ? Math.round(adjusted) : adjusted;
}

function nearestEven(value: number): number {
  const even = Math.trunc(value / 2) * 2;
  if (value < even) return even - 2;
  if (value > even) return even + 2;
  return even;
}

function xpForMonster(characterLevel: number, monsterCr: number): number {
  const level = Math.max(characterLevel, 3);
  let xp = 0;

  if (level <= 6 && monsterCr <= 1) {
    xp = 300 * monsterCr;
  } else if (monsterCr >= 1) {
    const difference = level - monsterCr;
    const evenDifference = nearestEven(7 - difference);
    xp = 6.25 * level * (2 ** (evenDifference / 2)) * (11 - difference - evenDifference);
  }

  if ([4, 6, 8, 10, 12, 14, 16, 18, 20].includes(monsterCr)) {
    if (level <= 3) xp = 1350 * (2 ** ((monsterCr - 4) / 2));
    else if (level === 5 && monsterCr >= 6) xp = 2250 * (2 ** ((monsterCr - 6) / 2));
    else if (level === 7 && monsterCr >= 8) xp = 3150 * (2 ** ((monsterCr - 8) / 2));
    else if (level === 9 && monsterCr >= 10) xp = 4050 * (2 ** ((monsterCr - 10) / 2));
    else if (level === 11 && monsterCr >= 12) xp = 4950 * (2 ** ((monsterCr - 12) / 2));
    else if (level === 13 && monsterCr >= 14) xp = 5850 * (2 ** ((monsterCr - 14) / 2));
    else if (level === 15 && monsterCr >= 16) xp = 6750 * (2 ** ((monsterCr - 16) / 2));
    else if (level === 17 && monsterCr >= 18) xp = 7650 * (2 ** ((monsterCr - 18) / 2));
    else if (level === 19 && monsterCr >= 20) xp = 8550 * (2 ** ((monsterCr - 20) / 2));
  }

  if ([7, 9, 11, 13, 15, 17, 19].includes(monsterCr)) {
    if (level === 6) xp = 2700 * (2 ** ((monsterCr - 7) / 2));
    else if (level === 8 && monsterCr >= 9) xp = 3600 * (2 ** ((monsterCr - 9) / 2));
    else if (level === 10 && monsterCr >= 11) xp = 4500 * (2 ** ((monsterCr - 11) / 2));
    else if (level === 12 && monsterCr >= 13) xp = 5400 * (2 ** ((monsterCr - 13) / 2));
    else if (level === 14 && monsterCr >= 15) xp = 6300 * (2 ** ((monsterCr - 15) / 2));
    else if (level === 16 && monsterCr >= 17) xp = 7200 * (2 ** ((monsterCr - 17) / 2));
    else if (level === 18 && monsterCr >= 19) xp = 8100 * (2 ** ((monsterCr - 19) / 2));
  }

  if (monsterCr > 20) xp = 2 * xpForMonster(level, monsterCr - 2);
  if (level - monsterCr > 7 || monsterCr - level > 7) return 0;
  return xp;
}

/** Party ECL is the average character level, rounded; null when there are no levels to average. */
export function averagePartyEcl(levels: number[]): number | null {
  if (levels.length === 0) return null;
  const average = levels.reduce((total, level) => total + level, 0) / levels.length;
  return Math.min(30, Math.max(1, Math.round(average)));
}

export function adjustmentPercent(adjustments: XpAdjustmentId[]): number {
  return XP_ADJUSTMENTS
    .filter((adjustment) => adjustments.includes(adjustment.id))
    .reduce((total, adjustment) => total + adjustment.value, 0);
}

export function calculateXpAward(
  monsters: MonsterGroup[],
  partySize: number,
  ecl: number,
  adjustments: XpAdjustmentId[] = [],
): XpAward {
  if (partySize < 1) return { xpPerCharacter: 0, totalXp: 0 };

  const earnedXp = monsters.reduce(
    (total, monster) => total + monster.count * xpForMonster(ecl, effectiveCr(monster.cr, monster.modifiers)),
    0,
  );
  const multiplier = Math.max(0, 1 + adjustmentPercent(adjustments) / 100);
  const xpPerCharacter = Math.round((earnedXp * multiplier) / partySize);
  return { xpPerCharacter, totalXp: xpPerCharacter * partySize };
}
