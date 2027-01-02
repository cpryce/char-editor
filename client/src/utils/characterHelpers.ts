import type { CharacterDraft, AbilityScore, Skill, Race, Size, ClassName, FeatSlot } from '../types/character';
import { getClassFeatures } from '../data/classFeatures';
export type { DerivedClassFeature } from '../data/classFeatures';

// ── Racial ability adjustments (mirrors server coreMechanics) ────────────────

type AbilityAdj = Record<string, number>;
const ZERO: AbilityAdj = { strength: 0, dexterity: 0, constitution: 0, intelligence: 0, wisdom: 0, charisma: 0 };

export const RACIAL_ABILITY_ADJUSTMENTS: Readonly<Record<string, AbilityAdj>> = {
  Human:      { ...ZERO },
  Elf:        { ...ZERO, dexterity: +2, constitution: -2 },
  Dwarf:      { ...ZERO, constitution: +2, charisma: -2 },
  Gnome:      { ...ZERO, constitution: +2, strength: -2 },
  Halfling:   { ...ZERO, dexterity: +2, strength: -2 },
  'Half-Elf': { ...ZERO },
  'Half-Orc': { ...ZERO, strength: +2, intelligence: -2, charisma: -2 },
};

/** Pathfinder-specific fixed racial adjustments.
 *  Flexible races (Human, Half-Elf, Half-Orc) get +2 to a player-chosen ability,
 *  tracked separately via racialAbilityChoice — so their entry here is all zeros. */
export const PATHFINDER_RACIAL_ADJUSTMENTS: Readonly<Record<string, AbilityAdj>> = {
  Human:      { ...ZERO },
  Elf:        { ...ZERO, dexterity: +2, intelligence: +2, constitution: -2 },
  Dwarf:      { ...ZERO, constitution: +2, wisdom: +2, charisma: -2 },
  Gnome:      { ...ZERO, constitution: +2, charisma: +2, strength: -2 },
  Halfling:   { ...ZERO, dexterity: +2, charisma: +2, strength: -2 },
  'Half-Elf': { ...ZERO },
  'Half-Orc': { ...ZERO },
};

/** Races that get a free +2 to any one ability score in Pathfinder. */
export const PATHFINDER_FLEXIBLE_RACES = new Set<string>(['Human', 'Half-Elf', 'Half-Orc']);

export function isPathfinderSystem(system: PointBuySystem): boolean {
  return system.startsWith('pathfinder');
}

/** Returns the racial ability adjustments for a race in the given system.
 *  For Pathfinder flexible races, `choice` is the ability key receiving the +2. */
export function getRacialAdjFor(
  race: string,
  system: PointBuySystem,
  choice?: string | null,
): AbilityAdj {
  if (isPathfinderSystem(system)) {
    const base = { ...(PATHFINDER_RACIAL_ADJUSTMENTS[race] ?? ZERO) };
    if (PATHFINDER_FLEXIBLE_RACES.has(race) && choice) {
      base[choice] = Math.min(2, (base[choice] ?? 0) + 2);
    }
    return base;
  }
  return { ...(RACIAL_ABILITY_ADJUSTMENTS[race] ?? ZERO) };
}

export const RACIAL_SIZES: Readonly<Record<Race, Size>> = {
  Human: 'Medium',
  Elf: 'Medium',
  Dwarf: 'Medium',
  Gnome: 'Small',
  Halfling: 'Small',
  'Half-Elf': 'Medium',
  'Half-Orc': 'Medium',
};

/**
 * Race-specific base land speed overrides (ft). Races listed here have a base
 * speed that differs from the default for their size (e.g. Dwarves are Medium
 * but move at 20 ft. instead of 30 ft.).
 */
export const BASE_SPEED_BY_RACE: Readonly<Partial<Record<Race, number>>> = {
  Dwarf: 20,
};

/** Default base land speed (ft) by size. Biped humanoid defaults per SRD. */
export const BASE_SPEED_BY_SIZE: Readonly<Partial<Record<Size, number>>> = {
  Fine: 5,
  Diminutive: 10,
  Tiny: 20,
  Small: 20,
  Medium: 30,
  Large: 30,
  Huge: 40,
  Gargantuan: 50,
  Colossal: 60,
};

export const AC_SIZE_MODIFIERS: Readonly<Record<Size, number>> = {
  Fine: 8,
  Diminutive: 4,
  Tiny: 2,
  Small: 1,
  Medium: 0,
  Large: -1,
  Huge: -2,
  Gargantuan: -4,
  Colossal: -8,
};

export function defaultAcSizeModifier(size: Size): number {
  return AC_SIZE_MODIFIERS[size] ?? 0;
}

export const CLASS_SKILL_POINTS_PER_LEVEL: Readonly<Record<ClassName, number>> = {
  Barbarian: 4,
  Bard: 6,
  Cleric: 2,
  Druid: 4,
  Fighter: 2,
  Monk: 4,
  Paladin: 2,
  Ranger: 6,
  Rogue: 8,
  Sorcerer: 2,
  Wizard: 2,
};

type ProgressionRate = 'good' | 'average' | 'poor';
type SaveType = 'fortitude' | 'reflex' | 'will';

const CLASS_BAB_PROGRESSION: Readonly<Record<ClassName, ProgressionRate>> = {
  Barbarian: 'good',
  Bard: 'average',
  Cleric: 'average',
  Druid: 'average',
  Fighter: 'good',
  Monk: 'average',
  Paladin: 'good',
  Ranger: 'good',
  Rogue: 'average',
  Sorcerer: 'poor',
  Wizard: 'poor',
};

const CLASS_SAVE_PROGRESSION: Readonly<Record<ClassName, Readonly<Record<SaveType, 'good' | 'poor'>>>> = {
  Barbarian: { fortitude: 'good', reflex: 'poor', will: 'poor' },
  Bard: { fortitude: 'poor', reflex: 'good', will: 'good' },
  Cleric: { fortitude: 'good', reflex: 'poor', will: 'good' },
  Druid: { fortitude: 'good', reflex: 'poor', will: 'good' },
  Fighter: { fortitude: 'good', reflex: 'poor', will: 'poor' },
  Monk: { fortitude: 'good', reflex: 'good', will: 'good' },
  Paladin: { fortitude: 'good', reflex: 'poor', will: 'poor' },
  Ranger: { fortitude: 'good', reflex: 'good', will: 'poor' },
  Rogue: { fortitude: 'poor', reflex: 'good', will: 'poor' },
  Sorcerer: { fortitude: 'poor', reflex: 'poor', will: 'good' },
  Wizard: { fortitude: 'poor', reflex: 'poor', will: 'good' },
};

function babByProgression(level: number, progression: ProgressionRate) {
  if (progression === 'good') return level;
  if (progression === 'average') return Math.floor((3 * level) / 4);
  return Math.floor(level / 2);
}

function saveByProgression(level: number, progression: 'good' | 'poor') {
  if (progression === 'good') return 2 + Math.floor(level / 2);
  return Math.floor(level / 3);
}

export interface CustomClassLookup {
  babProgression: number;      // 1.0 | 0.75 | 0.5
  fortitudeSave: 'good' | 'poor';
  reflexSave: 'good' | 'poor';
  willSave: 'good' | 'poor';
  classSkills?: string;        // comma/newline-separated skill names
  features?: Array<{ name: string; level: number; description: string }>;
  skillsAtFirst?: number;      // base skill points at 1st level (before ×4)
  skillsPerLevel?: number;     // base skill points per level after 1st
}

function babProgressionFromRate(rate: number): ProgressionRate {
  if (rate >= 1) return 'good';
  if (rate >= 0.75) return 'average';
  return 'poor';
}

export function baseAttackBonusFromClasses(
  classes: CharacterDraft['classes'],
  customClassMap: Map<string, CustomClassLookup> = new Map(),
) {
  return classes.reduce((sum, entry) => {
    const level = Math.max(0, Math.trunc(entry.level || 0));
    const builtIn = CLASS_BAB_PROGRESSION[entry.name as ClassName];
    if (builtIn) return sum + babByProgression(level, builtIn);
    const custom = customClassMap.get(entry.name);
    if (custom) return sum + babByProgression(level, babProgressionFromRate(custom.babProgression));
    return sum;
  }, 0);
}

export function baseSaveBonusFromClasses(
  classes: CharacterDraft['classes'],
  saveType: SaveType,
  customClassMap: Map<string, CustomClassLookup> = new Map(),
) {
  return classes.reduce((sum, entry) => {
    const level = Math.max(0, Math.trunc(entry.level || 0));
    const builtIn = CLASS_SAVE_PROGRESSION[entry.name as ClassName]?.[saveType];
    if (builtIn) return sum + saveByProgression(level, builtIn);
    const custom = customClassMap.get(entry.name);
    if (custom) {
      const saveKey = saveType === 'fortitude' ? 'fortitudeSave' : saveType === 'reflex' ? 'reflexSave' : 'willSave';
      return sum + saveByProgression(level, custom[saveKey]);
    }
    return sum;
  }, 0);
}

export type ClassFeatEntry = {
  name: string;
  type: 'General' | 'Fighter Bonus Feat';
  source: 'Class Feat' | 'Fighter Bonus Feat';
  sourceLabel: string;
  shortDescription: string;
};

const CLASS_PROFICIENCY_FEATS: Readonly<Record<ClassName, ReadonlyArray<ClassFeatEntry>>> = {
  Barbarian: [
    { name: 'Simple Weapon Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with all simple weapons.' },
    { name: 'Martial Weapon Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with all martial weapons.' },
    { name: 'Armor Proficiency (Light)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with light armor.' },
    { name: 'Armor Proficiency (Medium)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with medium armor.' },
    { name: 'Shield Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with shields (except tower shields).' },
  ],
  Bard: [
    { name: 'Weapon Proficiency (Bard)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with simple weapons plus hand crossbow, longsword, rapier, sap, short sword, shortbow, and whip.' },
    { name: 'Armor Proficiency (Light)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with light armor.' },
    { name: 'Shield Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with shields (except tower shields).' },
  ],
  Cleric: [
    { name: 'Simple Weapon Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with all simple weapons.' },
    { name: 'Armor Proficiency (Light)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with light armor.' },
    { name: 'Armor Proficiency (Medium)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with medium armor.' },
    { name: 'Armor Proficiency (Heavy)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with heavy armor.' },
    { name: 'Shield Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with shields (except tower shields).' },
  ],
  Druid: [
    { name: 'Weapon Proficiency (Druid)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with club, dagger, dart, quarterstaff, scimitar, sickle, sling, and spear.' },
    { name: 'Armor Proficiency (Light)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with light armor (nonmetal only).' },
    { name: 'Armor Proficiency (Medium)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with medium armor (nonmetal only).' },
    { name: 'Shield Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with shields (except tower shields, nonmetal only).' },
  ],
  Fighter: [
    { name: 'Simple Weapon Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with all simple weapons.' },
    { name: 'Martial Weapon Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with all martial weapons.' },
    { name: 'Armor Proficiency (Light)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with light armor.' },
    { name: 'Armor Proficiency (Medium)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with medium armor.' },
    { name: 'Armor Proficiency (Heavy)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with heavy armor.' },
    { name: 'Shield Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with shields.' },
    { name: 'Tower Shield Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with tower shields.' },
  ],
  Monk: [
    { name: 'Weapon Proficiency (Monk)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with club, crossbow (light/heavy), dagger, handaxe, javelin, kama, nunchaku, quarterstaff, sai, shuriken, siangham, and sling.' },
  ],
  Paladin: [
    { name: 'Simple Weapon Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with all simple weapons.' },
    { name: 'Martial Weapon Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with all martial weapons.' },
    { name: 'Armor Proficiency (Light)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with light armor.' },
    { name: 'Armor Proficiency (Medium)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with medium armor.' },
    { name: 'Armor Proficiency (Heavy)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with heavy armor.' },
    { name: 'Shield Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with shields (except tower shields).' },
  ],
  Ranger: [
    { name: 'Simple Weapon Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with all simple weapons.' },
    { name: 'Martial Weapon Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with all martial weapons.' },
    { name: 'Armor Proficiency (Light)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with light armor.' },
    { name: 'Shield Proficiency', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with shields (except tower shields).' },
  ],
  Rogue: [
    { name: 'Weapon Proficiency (Rogue)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with simple weapons plus hand crossbow, rapier, sap, shortbow, and short sword.' },
    { name: 'Armor Proficiency (Light)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with light armor.' },
  ],
  Sorcerer: [
    { name: 'Weapon Proficiency (Sorcerer)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with club, dagger, heavy crossbow, light crossbow, and quarterstaff.' },
  ],
  Wizard: [
    { name: 'Weapon Proficiency (Wizard)', type: 'General', source: 'Class Feat', sourceLabel: 'Class Feature', shortDescription: 'Proficient with club, dagger, heavy crossbow, light crossbow, and quarterstaff.' },
  ],
};

const FIGHTER_BONUS_FEAT_LEVELS_LIST = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20] as const;
const WIZARD_BONUS_FEAT_LEVELS_LIST = [5, 10, 15, 20] as const;

const STANDARD_FEAT_LEVELS: readonly number[] = [1, 3, 6, 9, 12, 15, 18];

/** Returns only auto-granted proficiency feats (read-only, not user-selectable). */
export function deriveAutoFeats(classes: CharacterDraft['classes']): ClassFeatEntry[] {
  const classFeatMap = new Map<string, ClassFeatEntry>();

  classes.forEach((entry) => {
    const className = entry.name as ClassName;
    const level = Math.max(0, Math.trunc(entry.level || 0));
    if (!className || level <= 0) return;

    const proficiencies = CLASS_PROFICIENCY_FEATS[className] ?? [];
    proficiencies.forEach((feat) => {
      if (!classFeatMap.has(feat.name)) classFeatMap.set(feat.name, feat);
    });
  });

  return Array.from(classFeatMap.values()).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Returns all class features for the character's current classes and levels,
 * sorted by class name then minLevel.
 */
export function deriveClassFeatures(
  classes: CharacterDraft['classes'],
  customClassMap: Map<string, CustomClassLookup> = new Map(),
) {
  return classes
    .flatMap((entry) => {
      const level = Math.max(0, Math.trunc(entry.level || 0));
      if (!entry.name || level === 0) return [];

      // Custom class — synthesize DerivedClassFeature objects from stored features
      const custom = customClassMap.get(entry.name);
      if (custom) {
        return (custom.features ?? [])
          .filter((f) => f.level <= level && f.name.trim())
          .map((f) => ({
            id: f.name.toLowerCase().replace(/\s+/g, '-'),
            name: f.name,
            minLevel: f.level,
            shortDescription: f.description || '',
            fullDescription: f.description || '',
            className: entry.name as ClassName,
          }));
      }

      // Built-in class
      const className = entry.name as ClassName;
      return getClassFeatures(className, level);
    })
    .sort((a, b) => {
      const cmp = a.className.localeCompare(b.className);
      return cmp !== 0 ? cmp : a.minLevel - b.minLevel;
    });
}

/**
 * Returns user-selectable feat slots derived from class levels and race:
 *   1. Standard character level feats (every character at 1, 3, 6, 9 …)
 *   2. Racial bonus feat (Human only, at level 1)
 *   3. Fighter bonus feat slots (Fighter at 1, 2, 4, 6, 8 …)
 */
export function deriveSelectableFeats(
  classes: CharacterDraft['classes'],
  race: CharacterDraft['race'],
): FeatSlot[] {
  const charLevel = totalCharacterLevel(classes);
  if (charLevel === 0 && classes.length === 0) return [];

  const slots: FeatSlot[] = [];

  // 1. Standard character feats
  STANDARD_FEAT_LEVELS.filter((l) => l <= Math.max(1, charLevel)).forEach((l) => {
    slots.push({ name: '', type: 'General', source: 'Character Feat', sourceLabel: `Character Level ${l}` });
  });

  // 2. Human racial bonus feat (level 1)
  if (race === 'Human') {
    slots.push({ name: '', type: 'General', source: 'Bonus Feat', sourceLabel: 'Racial Bonus Feat (Human)' });
  }

  // 3. Fighter class bonus feats
  classes.forEach((entry) => {
    if (entry.name !== 'Fighter') return;
    const level = Math.max(0, Math.trunc(entry.level || 0));
    FIGHTER_BONUS_FEAT_LEVELS_LIST.filter((l) => l <= Math.max(1, level)).forEach((slotLevel) => {
      slots.push({
        name: '',
        type: 'Fighter Bonus Feat',
        source: 'Fighter Bonus Feat',
        sourceLabel: `Fighter Level ${slotLevel}`,
      });
    });
  });

  // 4. Wizard bonus feats (metamagic, item creation, or Spell Mastery at 5, 10, 15, 20)
  classes.forEach((entry) => {
    if (entry.name !== 'Wizard') return;
    const level = Math.max(0, Math.trunc(entry.level || 0));
    WIZARD_BONUS_FEAT_LEVELS_LIST.filter((l) => l <= level).forEach((slotLevel) => {
      slots.push({
        name: '',
        type: 'General',
        source: 'Bonus Feat',
        sourceLabel: `Wizard Level ${slotLevel}`,
      });
    });
  });

  return slots;
}

/**
 * When classes or race change, re-derive slots while preserving the user's
 * existing feat name selections where the sourceLabel still matches.
 * User-added extras (source === 'Special') are always kept at the end.
 */
export function mergeSelectableFeats(
  existing: FeatSlot[],
  derived: FeatSlot[],
): FeatSlot[] {
  const derivedLabels = new Set(derived.map((f) => f.sourceLabel));

  // Preserve existing slot selections for each sourceLabel.
  const existingByLabel = new Map<string, Pick<FeatSlot, 'name' | 'shortDescription'>>();
  existing.forEach((f) => {
    if (derivedLabels.has(f.sourceLabel) && !existingByLabel.has(f.sourceLabel)) {
      existingByLabel.set(f.sourceLabel, {
        name: f.name,
        shortDescription: f.shortDescription,
      });
    }
  });

  const merged = derived.map((slot) => {
    const existingSlot = existingByLabel.get(slot.sourceLabel);
    return {
      ...slot,
      name: existingSlot?.name ?? '',
      shortDescription: existingSlot?.shortDescription ?? slot.shortDescription,
    };
  });

  // Keep user-added extras
  const extras = existing.filter((f) => f.source === 'Special');
  return [...merged, ...extras];
}

export const CLASS_SKILLS: Readonly<Record<ClassName, ReadonlySet<string>>> = {
  Barbarian: new Set(['Climb', 'Craft', 'Handle Animal', 'Intimidate', 'Jump', 'Listen', 'Ride', 'Survival', 'Swim']),
  Bard: new Set([
    'Appraise', 'Balance', 'Bluff', 'Climb', 'Concentration', 'Craft', 'Decipher Script', 'Diplomacy',
    'Disguise', 'Escape Artist', 'Gather Information', 'Hide', 'Jump', 'Knowledge (arcana)',
    'Knowledge (architecture & engineering)', 'Knowledge (dungeoneering)', 'Knowledge (geography)',
    'Knowledge (history)', 'Knowledge (local)', 'Knowledge (nature)', 'Knowledge (nobility & royalty)',
    'Knowledge (religion)', 'Knowledge (the planes)',
    'Listen', 'Move Silently', 'Perform', 'Profession', 'Sense Motive', 'Sleight of Hand',
    'Speak Language', 'Spellcraft', 'Swim', 'Tumble', 'Use Magic Device', 'Use Rope',
  ]),
  Cleric: new Set(['Concentration', 'Craft', 'Diplomacy', 'Heal', 'Knowledge (arcana)', 'Knowledge (history)', 'Knowledge (religion)', 'Knowledge (the planes)', 'Profession', 'Spellcraft']),
  Druid: new Set(['Concentration', 'Craft', 'Diplomacy', 'Handle Animal', 'Heal', 'Knowledge (nature)', 'Listen', 'Profession', 'Ride', 'Spellcraft', 'Spot', 'Survival', 'Swim']),
  Fighter: new Set(['Climb', 'Craft', 'Handle Animal', 'Intimidate', 'Jump', 'Ride', 'Swim']),
  Monk: new Set(['Balance', 'Climb', 'Concentration', 'Craft', 'Diplomacy', 'Escape Artist', 'Hide', 'Jump', 'Knowledge (arcana)', 'Knowledge (religion)', 'Listen', 'Move Silently', 'Perform', 'Profession', 'Sense Motive', 'Spot', 'Swim', 'Tumble']),
  Paladin: new Set(['Concentration', 'Craft', 'Diplomacy', 'Handle Animal', 'Heal', 'Knowledge (nobility & royalty)', 'Knowledge (religion)', 'Profession', 'Ride', 'Sense Motive']),
  Ranger: new Set(['Climb', 'Concentration', 'Craft', 'Handle Animal', 'Heal', 'Hide', 'Jump', 'Knowledge (dungeoneering)', 'Knowledge (geography)', 'Knowledge (nature)', 'Listen', 'Move Silently', 'Profession', 'Ride', 'Search', 'Spot', 'Survival', 'Swim', 'Use Rope']),
  Rogue: new Set(['Appraise', 'Balance', 'Bluff', 'Climb', 'Craft', 'Decipher Script', 'Diplomacy', 'Disable Device', 'Disguise', 'Escape Artist', 'Forgery', 'Gather Information', 'Hide', 'Intimidate', 'Jump', 'Knowledge (local)', 'Listen', 'Move Silently', 'Open Lock', 'Perform', 'Profession', 'Search', 'Sense Motive', 'Sleight of Hand', 'Spot', 'Swim', 'Tumble', 'Use Magic Device', 'Use Rope']),
  Sorcerer: new Set(['Bluff', 'Concentration', 'Craft', 'Knowledge (arcana)', 'Profession', 'Spellcraft']),
  Wizard: new Set(['Concentration', 'Craft', 'Decipher Script', 'Knowledge (arcana)', 'Knowledge (architecture & engineering)', 'Knowledge (dungeoneering)', 'Knowledge (geography)', 'Knowledge (history)', 'Knowledge (local)', 'Knowledge (nature)', 'Knowledge (nobility & royalty)', 'Knowledge (religion)', 'Knowledge (the planes)', 'Profession', 'Spellcraft']),
};

export const RACIAL_SKILL_BONUSES: Readonly<Record<Race, Readonly<Record<string, number>>>> = {
  Human: {},
  Elf: { Listen: 2, Search: 2, Spot: 2 },
  Dwarf: {},
  Gnome: { Listen: 2 },
  Halfling: { Climb: 2, Jump: 2, Listen: 2, 'Move Silently': 2 },
  'Half-Elf': { Listen: 1, Search: 1, Spot: 1 },
  'Half-Orc': {},
};

export const ABILITY_POINT_BUY_BUDGET = 28;

export const ABILITY_POINT_BUY_COSTS: Readonly<Record<number, number>> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 6,
  15: 8,
  16: 10,
  17: 13,
  18: 16,
};

// ── Point-buy system definitions ──────────────────────────────────────────────

export type PointBuySystem = 'adnd28' | 'adnd32' | 'pathfinder10' | 'pathfinder15' | 'pathfinder20' | 'pathfinder25';

export interface PointBuyConfig {
  label: string;
  budget: number;
  minBase: number;
  maxBase: number;
  defaultBase: number;
  costs: Readonly<Record<number, number>>;
}

const ADND_COSTS: Readonly<Record<number, number>> = {
  8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 6, 15: 8, 16: 10, 17: 13, 18: 16,
};

const PATHFINDER_COSTS: Readonly<Record<number, number>> = {
  7: -4, 8: -2, 9: -1, 10: 0, 11: 1, 12: 2, 13: 3, 14: 5, 15: 7, 16: 10, 17: 13, 18: 17,
};

export const POINT_BUY_CONFIGS: Readonly<Record<PointBuySystem, PointBuyConfig>> = {
  adnd28:       { label: 'AD&D 28-point',                     budget: 28, minBase: 8, maxBase: 18, defaultBase: 8,  costs: ADND_COSTS        },
  adnd32:       { label: 'AD&D 32-point',                     budget: 32, minBase: 8, maxBase: 18, defaultBase: 8,  costs: ADND_COSTS        },
  pathfinder10: { label: 'Pathfinder Low Fantasy (10-point)',  budget: 10, minBase: 7, maxBase: 18, defaultBase: 10, costs: PATHFINDER_COSTS  },
  pathfinder15: { label: 'Pathfinder Standard (15-point)',     budget: 15, minBase: 7, maxBase: 18, defaultBase: 10, costs: PATHFINDER_COSTS  },
  pathfinder20: { label: 'Pathfinder High Fantasy (20-point)', budget: 20, minBase: 7, maxBase: 18, defaultBase: 10, costs: PATHFINDER_COSTS  },
  pathfinder25: { label: 'Pathfinder Epic Fantasy (25-point)', budget: 25, minBase: 7, maxBase: 18, defaultBase: 10, costs: PATHFINDER_COSTS  },
};

// Mirrors server SKILL_LIST — keyAbility null = Speak Language
const SKILL_DEFS: { name: string; keyAbility: string | null; trainedOnly: boolean; armorCheckPenalty: boolean; doubleAcp?: boolean }[] = [
  { name: 'Appraise',                              keyAbility: 'intelligence', trainedOnly: false, armorCheckPenalty: false },
  { name: 'Balance',                               keyAbility: 'dexterity',   trainedOnly: false, armorCheckPenalty: true  },
  { name: 'Bluff',                                 keyAbility: 'charisma',    trainedOnly: false, armorCheckPenalty: false },
  { name: 'Climb',                                 keyAbility: 'strength',    trainedOnly: false, armorCheckPenalty: true  },
  { name: 'Concentration',                         keyAbility: 'constitution',trainedOnly: false, armorCheckPenalty: false },
  { name: 'Craft',                                 keyAbility: 'intelligence',trainedOnly: false, armorCheckPenalty: false },
  { name: 'Decipher Script',                       keyAbility: 'intelligence',trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Diplomacy',                             keyAbility: 'charisma',    trainedOnly: false, armorCheckPenalty: false },
  { name: 'Disable Device',                        keyAbility: 'intelligence',trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Disguise',                              keyAbility: 'charisma',    trainedOnly: false, armorCheckPenalty: false },
  { name: 'Escape Artist',                         keyAbility: 'dexterity',   trainedOnly: false, armorCheckPenalty: true  },
  { name: 'Forgery',                               keyAbility: 'intelligence',trainedOnly: false, armorCheckPenalty: false },
  { name: 'Gather Information',                    keyAbility: 'charisma',    trainedOnly: false, armorCheckPenalty: false },
  { name: 'Handle Animal',                         keyAbility: 'charisma',    trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Heal',                                  keyAbility: 'wisdom',      trainedOnly: false, armorCheckPenalty: false },
  { name: 'Hide',                                  keyAbility: 'dexterity',   trainedOnly: false, armorCheckPenalty: true  },
  { name: 'Intimidate',                            keyAbility: 'charisma',    trainedOnly: false, armorCheckPenalty: false },
  { name: 'Jump',                                  keyAbility: 'strength',    trainedOnly: false, armorCheckPenalty: true  },
  { name: 'Knowledge (arcana)',                    keyAbility: 'intelligence',trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Knowledge (architecture & engineering)',keyAbility: 'intelligence',trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Knowledge (dungeoneering)',             keyAbility: 'intelligence',trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Knowledge (geography)',                 keyAbility: 'intelligence',trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Knowledge (history)',                   keyAbility: 'intelligence',trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Knowledge (local)',                     keyAbility: 'intelligence',trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Knowledge (nature)',                    keyAbility: 'intelligence',trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Knowledge (nobility & royalty)',        keyAbility: 'intelligence',trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Knowledge (religion)',                  keyAbility: 'intelligence',trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Knowledge (the planes)',                keyAbility: 'intelligence',trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Listen',                                keyAbility: 'wisdom',      trainedOnly: false, armorCheckPenalty: false },
  { name: 'Move Silently',                         keyAbility: 'dexterity',   trainedOnly: false, armorCheckPenalty: true  },
  { name: 'Open Lock',                             keyAbility: 'dexterity',   trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Perform',                               keyAbility: 'charisma',    trainedOnly: false, armorCheckPenalty: false },
  { name: 'Profession',                            keyAbility: 'wisdom',      trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Ride',                                  keyAbility: 'dexterity',   trainedOnly: false, armorCheckPenalty: false },
  { name: 'Search',                                keyAbility: 'intelligence',trainedOnly: false, armorCheckPenalty: false },
  { name: 'Sense Motive',                          keyAbility: 'wisdom',      trainedOnly: false, armorCheckPenalty: false },
  { name: 'Sleight of Hand',                       keyAbility: 'dexterity',   trainedOnly: true,  armorCheckPenalty: true  },
  { name: 'Speak Language',                        keyAbility: null,          trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Spellcraft',                            keyAbility: 'intelligence',trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Spot',                                  keyAbility: 'wisdom',      trainedOnly: false, armorCheckPenalty: false },
  { name: 'Survival',                              keyAbility: 'wisdom',      trainedOnly: false, armorCheckPenalty: false },
  { name: 'Swim',                                  keyAbility: 'strength',    trainedOnly: false, armorCheckPenalty: true,  doubleAcp: true },
  { name: 'Tumble',                                keyAbility: 'dexterity',   trainedOnly: true,  armorCheckPenalty: true  },
  { name: 'Use Magic Device',                      keyAbility: 'charisma',    trainedOnly: true,  armorCheckPenalty: false },
  { name: 'Use Rope',                              keyAbility: 'dexterity',   trainedOnly: false, armorCheckPenalty: false },
];

const BLANK_SCORE: AbilityScore = { base: 8, racial: 0, enhancement: 0, misc: 0, tempMod: null, levelUp: 0, temp: null };

export function clampAbilityBaseScore(score: number) {
  if (Number.isNaN(score)) return 8;
  return Math.min(18, Math.max(8, Math.trunc(score)));
}

export function abilityPointBuyCost(score: number) {
  return ABILITY_POINT_BUY_COSTS[clampAbilityBaseScore(score)] ?? 0;
}

export function abilityPointBuyTotal(scores: CharacterDraft['abilityScores']) {
  return Object.values(scores).reduce((sum, abilityScore) => sum + abilityPointBuyCost(abilityScore.base), 0);
}

export function affordableAbilityBaseScore(
  scores: CharacterDraft['abilityScores'],
  key: keyof CharacterDraft['abilityScores'],
  requestedScore: number,
) {
  const clampedRequestedScore = clampAbilityBaseScore(requestedScore);
  const availablePoints = ABILITY_POINT_BUY_BUDGET - abilityPointBuyTotal(scores) + abilityPointBuyCost(scores[key].base);

  for (let score = clampedRequestedScore; score >= 8; score -= 1) {
    if (abilityPointBuyCost(score) <= availablePoints) {
      return score;
    }
  }

  return 8;
}

// ── System-aware point-buy helpers ────────────────────────────────────────────

export function clampAbilityBaseScoreFor(score: number, system: PointBuySystem): number {
  const { minBase, maxBase, defaultBase } = POINT_BUY_CONFIGS[system];
  if (Number.isNaN(score)) return defaultBase;
  return Math.min(maxBase, Math.max(minBase, Math.trunc(score)));
}

export function abilityPointBuyCostFor(score: number, system: PointBuySystem): number {
  const { minBase, maxBase, costs } = POINT_BUY_CONFIGS[system];
  const clamped = Math.min(maxBase, Math.max(minBase, Math.trunc(score)));
  return costs[clamped] ?? 0;
}

export function abilityPointBuyTotalFor(scores: CharacterDraft['abilityScores'], system: PointBuySystem): number {
  return Object.values(scores).reduce((sum, s) => sum + abilityPointBuyCostFor(s.base, system), 0);
}

export function affordableAbilityBaseScoreFor(
  scores: CharacterDraft['abilityScores'],
  key: keyof CharacterDraft['abilityScores'],
  requestedScore: number,
  system: PointBuySystem,
): number {
  const cfg = POINT_BUY_CONFIGS[system];
  const clamped = clampAbilityBaseScoreFor(requestedScore, system);
  const availablePoints = cfg.budget - abilityPointBuyTotalFor(scores, system) + abilityPointBuyCostFor(scores[key].base, system);

  for (let score = clamped; score >= cfg.minBase; score -= 1) {
    if (abilityPointBuyCostFor(score, system) <= availablePoints) {
      return score;
    }
  }

  return cfg.defaultBase;
}

export function abilityModifier(score: number) {
  return Math.floor((score - 10) / 2);
}

export function totalScore(s: AbilityScore) {
  return s.base + s.racial + s.enhancement + s.misc + (s.tempMod ?? 0) + s.levelUp;
}

export function computeSkillBonus(
  skill: Skill,
  scores: CharacterDraft['abilityScores'],
  totalAcp = 0,
): number {
  const acpMultiplier = skill.doubleAcp ? 2 : 1;
  const acp = skill.armorCheckPenalty ? totalAcp * acpMultiplier : 0;
  const miscTotal = skill.miscBonus + (skill.racialBonus ?? 0);
  if (!skill.keyAbility) return Math.floor(skill.ranks + miscTotal + acp);
  const s = scores[skill.keyAbility as keyof CharacterDraft['abilityScores']];
  const effectiveScore = s.temp ?? totalScore(s);
  return Math.floor(skill.ranks + abilityModifier(effectiveScore) + miscTotal + acp);
}

export function totalCharacterLevel(classes: CharacterDraft['classes']) {
  return classes.reduce((sum, entry) => sum + Math.max(0, Math.trunc(entry.level || 0)), 0);
}

export function maxClassSkillRanks(totalLevel: number) {
  return Math.max(0, totalLevel + 3);
}

export function maxCrossClassSkillRanks(totalLevel: number) {
  return Math.max(0, (totalLevel + 3) / 2);
}

export function skillRankCost(ranks: number, classSkill: boolean) {
  return classSkill ? ranks : ranks * 2;
}

export function spentSkillPoints(skills: CharacterDraft['skills']) {
  return skills.reduce((sum, skill) => sum + skillRankCost(skill.ranks, skill.classSkill), 0);
}

export function totalSkillPointsAvailable(
  classes: CharacterDraft['classes'],
  intelligenceModifier: number,
  race: Race,
  customClassMap: Map<string, CustomClassLookup> = new Map(),
) {
  const classSequence: ClassName[] = [];
  classes.forEach((entry) => {
    const className = entry.name as ClassName;
    const levels = Math.max(0, Math.trunc(entry.level || 0));
    for (let i = 0; i < levels; i += 1) {
      classSequence.push(className);
    }
  });

  if (classSequence.length === 0) return 0;

  const racialPerLevel = race === 'Human' ? 1 : 0;

  return classSequence.reduce((total, className, index) => {
    const builtIn = CLASS_SKILL_POINTS_PER_LEVEL[className];
    let classBase: number;
    if (builtIn !== undefined) {
      classBase = builtIn;
    } else {
      const custom = customClassMap.get(className);
      // Use skillsAtFirst for the first character level, skillsPerLevel for all others
      classBase = index === 0
        ? (custom?.skillsAtFirst ?? custom?.skillsPerLevel ?? 0)
        : (custom?.skillsPerLevel ?? custom?.skillsAtFirst ?? 0);
    }
    const perLevel = Math.max(1, classBase + intelligenceModifier + racialPerLevel);
    return total + (index === 0 ? perLevel * 4 : perLevel);
  }, 0);
}

function parseCustomClassSkills(raw: string): string[] {
  return raw.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
}

export function applyClassAndRacialSkillRules(
  skills: CharacterDraft['skills'],
  classes: CharacterDraft['classes'],
  race: Race,
  customClassMap: Map<string, CustomClassLookup> = new Map(),
) {
  const classSkillNames = new Set(
    classes.flatMap((entry) => {
      const builtIn = Array.from(CLASS_SKILLS[entry.name as ClassName] ?? []);
      const custom = parseCustomClassSkills(customClassMap.get(entry.name)?.classSkills ?? '');
      return [...builtIn, ...custom];
    }),
  );
  const racialBonuses = RACIAL_SKILL_BONUSES[race] ?? {};

  return skills.map((skill) => {
    const computedClassSkill = classSkillNames.has(skill.name);
    const classSkill = skill.classSkillOverride != null ? skill.classSkillOverride : computedClassSkill;
    return {
      ...skill,
      classSkill,
      racialBonus: racialBonuses[skill.name] ?? 0,
    };
  });
}

export function buildIterativeAttackString(
  primaryAttackBonus: number,
  baseAttackBonus: number,
  enhancementBonus: number,
  combatMod: number,
  maxAttacks?: number,
  twoWeaponPenalty: number = 0,
  featBonus: number = 0,
  rapidShot: boolean = false,
): string {
  const primary = Number.isFinite(primaryAttackBonus) ? primaryAttackBonus : 0;
  const bab = Number.isFinite(baseAttackBonus) ? baseAttackBonus : 0;
  const enh = Number.isFinite(enhancementBonus) ? enhancementBonus : 0;
  const mod = Number.isFinite(combatMod) ? combatMod : 0;
  const twf = Number.isFinite(twoWeaponPenalty) ? twoWeaponPenalty : 0;
  const fb  = Number.isFinite(featBonus) ? featBonus : 0;
  const naturalCount = bab >= 16 ? 4 : bab >= 11 ? 3 : bab >= 6 ? 2 : 1;
  const baseCount    = maxAttacks !== undefined ? Math.min(naturalCount, maxAttacks) : naturalCount;
  const attackCount  = rapidShot ? baseCount + 1 : baseCount;
  const rsOffset     = rapidShot ? -2 : 0;
  return Array.from({ length: attackCount }, (_, i) => {
    const iterPenalty = rapidShot ? (i > 0 ? (i - 1) * 5 : 0) : i * 5;
    const total = primary - iterPenalty + enh + mod + twf + fb + rsOffset;
    return total >= 0 ? `+${total}` : `${total}`;
  }).join('/');
}

export function newCharacterDraft(): CharacterDraft {
  return {
    name: '',
    player: '',
    gender: 'Male',
    race: 'Human',
    racialAbilityChoice: null,
    alignment: 'True Neutral',
    size: RACIAL_SIZES.Human,
    baseSpeed: '30',
    deity: '',
    age: '',
    height: '',
    weight: '',
    eyes: '',
    hair: '',
    skin: '',
    languages: '',
    description: '',
    backstory: '',
    classes: [],
    abilityScores: {
      strength:     { ...BLANK_SCORE },
      dexterity:    { ...BLANK_SCORE },
      constitution: { ...BLANK_SCORE },
      intelligence: { ...BLANK_SCORE },
      wisdom:       { ...BLANK_SCORE },
      charisma:     { ...BLANK_SCORE },
    },
    hitPoints: { max: 0, current: 0, nonlethal: 0 },
    combat: {
      initiative: { miscBonus: 0 },
      speed: { base: 30, armorAdjust: 0, fly: 0, swim: 0 },
      armorClass: {
        armor: 0,
        shield: 0,
        size: defaultAcSizeModifier(RACIAL_SIZES.Human),
        dodge: 0,
        natural: 0,
        deflection: 0,
        misc: 0,
      },
      maneuverSize: null,
      saves: {
        fortitude: { base: 0, magic: 0, misc: 0, temp: 0 },
        reflex: { base: 0, magic: 0, misc: 0, temp: 0 },
        will: { base: 0, magic: 0, misc: 0, temp: 0 },
      },
      baseAttackBonus: 0,
      grappleBonus: 0,
    },
    inventory: {
      wornSlots: {
        head:      { item: '', weight: '', acType: '', acBonus: 0 },
        face:      { item: '', weight: '', acType: '', acBonus: 0 },
        neck:      { item: '', weight: '', acType: '', acBonus: 0 },
        shoulders: { item: '', weight: '', acType: '', acBonus: 0 },
        bodySlot:  { item: '', weight: '', acType: '', acBonus: 0 },
        chest:     { item: '', weight: '', acType: '', acBonus: 0 },
        wrists:    { item: '', weight: '', acType: '', acBonus: 0 },
        hands:     { item: '', weight: '', acType: '', acBonus: 0 },
        ringLeft:  { item: '', weight: '', acType: '', acBonus: 0 },
        ringRight: { item: '', weight: '', acType: '', acBonus: 0 },
        waist:     { item: '', weight: '', acType: '', acBonus: 0 },
        feet:      { item: '', weight: '', acType: '', acBonus: 0 },
      },
      body: null,
      mainHand: null,
      offHandWeapon: null,
      offHandShield: null,
      backupWeapons: [],
    },
    skills: SKILL_DEFS.map((def) => ({
      name: def.name,
      keyAbility: def.keyAbility,
      trainedOnly: def.trainedOnly,
      armorCheckPenalty: def.armorCheckPenalty,
      ...(def.doubleAcp ? { doubleAcp: true } : {}),
      ranks: 0,
      classSkill: false,
      racialBonus: 0,
      miscBonus: 0,
      bonus: 0,
    })),
    feats: [],
    spellcasting: {
      casterAbility: '',
      casterLevel: 0,
      effectiveCasterLevel: 0,
      spellFocus: false,
      greaterSpellFocus: false,
      spellPenetration: false,
      greaterSpellPenetration: false,
      domainSlots: false,
    },
    turnUndead: {
      clericLevel: null,
      turnsPerDay: null,
      turnCheck: null,
      turnDamage: null,
    },
  };
}

// ── Armor Class Helpers ──────────────────────────────────────────────────────

/**
 * Apply the tightest max-dex cap from armor and/or shield to the dexterity
 * modifier.  Negative dex modifiers are always applied in full — the cap only
 * limits upside.  Pass `null` for maxDexCap when neither piece has a limit.
 *
 * Mirrors server/src/rules/coreMechanics.ts — keep the two in sync.
 */
export function applyMaxDexCap(dexMod: number, maxDexCap: number | null): number {
  return dexMod <= 0 ? dexMod : (maxDexCap === null ? dexMod : Math.min(dexMod, maxDexCap));
}

/**
 * Derive the three AC totals (total, touch, flat-footed) from the individual
 * components.  `acDexMod` must already have the max-dex cap applied before
 * being passed here.
 *
 * Mirrors server/src/rules/coreMechanics.ts — keep the two in sync.
 */
export function computeAcTotals(c: {
  armor: number; shield: number; acDexMod: number;
  sizeMod: number; dodge: number; natural: number;
  deflection: number; misc: number;
}): { total: number; touch: number; flatFooted: number } {
  return {
    total:      10 + c.armor + c.shield + c.acDexMod + c.sizeMod + c.dodge + c.natural + c.deflection + c.misc,
    touch:      10 + c.acDexMod + c.sizeMod + c.dodge + c.deflection + c.misc,
    flatFooted: 10 + c.armor + c.shield + c.sizeMod + c.natural + c.deflection + c.misc,
  };
}
