import { describe, expect, it } from 'vitest';
import { adjustmentPercent, averagePartyEcl, calculateXpAward, effectiveCr } from './experiencePoints';

describe('averagePartyEcl', () => {
  it('averages character levels and rounds', () => {
    expect(averagePartyEcl([4, 5, 6])).toBe(5);
    expect(averagePartyEcl([3, 4])).toBe(4);
    expect(averagePartyEcl([1, 1, 2])).toBe(1);
  });

  it('keeps the result within 1-30 and returns null without levels', () => {
    expect(averagePartyEcl([])).toBeNull();
    expect(averagePartyEcl([0])).toBe(1);
    expect(averagePartyEcl([45])).toBe(30);
  });
});

describe('effectiveCr', () => {
  it('adds and subtracts CR modifiers', () => {
    expect(effectiveCr(1, ['spellUse', 'specialAttacks'])).toBe(3);
    expect(effectiveCr(5, ['poorMorale', 'lackOfTactics'])).toBe(3);
    expect(effectiveCr(1, ['advancedTactics', 'poorMorale'])).toBe(1);
  });

  it('never drops below zero and rounds fractional CRs pushed past 1', () => {
    expect(effectiveCr(0.5, ['poorMorale', 'poorDiscipline'])).toBe(0);
    expect(effectiveCr(0.5, ['spellUse'])).toBe(2);
  });
});

describe('XP adjustments', () => {
  const goblins = [{ count: 1, cr: 4, modifiers: [] as [] }];

  it('sums the percentage points of the selected adjustments', () => {
    expect(adjustmentPercent([])).toBe(0);
    expect(adjustmentPercent(['allObjectives', 'creativeSolution', 'escalating'])).toBe(5);
    expect(adjustmentPercent(['poorRoleplaying', 'excessiveViolence'])).toBe(-10);
  });

  it('applies the adjustment to the encounter award before dividing among the party', () => {
    const base = calculateXpAward(goblins, 4, 4).totalXp;
    expect(calculateXpAward(goblins, 4, 4, ['allObjectives', 'nonViolentSolution']).totalXp)
      .toBeCloseTo(base * 1.1, -1);
    expect(calculateXpAward(goblins, 4, 4, ['escalating']).xpPerCharacter)
      .toBe(Math.round((base * 0.95) / 4));
  });

  it('never produces a negative award', () => {
    const everyPenalty = ['escalating', 'poorRoleplaying', 'excessiveViolence'] as const;
    expect(calculateXpAward(goblins, 4, 4, [...everyPenalty]).xpPerCharacter).toBeGreaterThan(0);
    expect(calculateXpAward([{ count: 1, cr: 1, modifiers: [] }], 1, 3, [...everyPenalty]).xpPerCharacter).toBe(255);
  });
});

describe('calculateXpAward', () => {
  it('divides the encounter XP among the whole party', () => {
    expect(calculateXpAward([{ count: 1, cr: 1, modifiers: [] }], 4, 1)).toEqual({
      xpPerCharacter: 75,
      totalXp: 300,
    });
  });

  it('sums every monster type using its modified CR', () => {
    expect(calculateXpAward(
      [
        { count: 2, cr: 1, modifiers: [] },
        { count: 1, cr: 1, modifiers: ['spellUse', 'specialAttacks'] },
      ],
      1,
      3,
    ).xpPerCharacter).toBe(1500);
  });

  it('awards no XP without a party or when monsters are far below the party level', () => {
    expect(calculateXpAward([{ count: 1, cr: 1, modifiers: [] }], 0, 3).xpPerCharacter).toBe(0);
    expect(calculateXpAward([{ count: 1, cr: 1, modifiers: [] }], 4, 10).xpPerCharacter).toBe(0);
  });

  it('handles fractional and high CR values', () => {
    expect(calculateXpAward([{ count: 2, cr: 0.5, modifiers: [] }], 1, 1).xpPerCharacter).toBe(300);
    expect(calculateXpAward([{ count: 1, cr: 22, modifiers: [] }], 1, 20).xpPerCharacter).toBe(12000);
  });
});
