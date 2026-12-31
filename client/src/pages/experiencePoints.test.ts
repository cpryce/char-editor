import { describe, expect, it } from 'vitest';
import { calculateXpAward, effectiveCr } from './experiencePoints';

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
