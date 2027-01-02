import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { ALIGNMENTS, FEAT_TYPES, FEAT_SOURCES, RACES, SIZE_CATEGORIES } from '../rules/coreMechanics';

// ── Sub-schemas ──────────────────────────────────────────────────────────────

/** Stores raw score components; modifier is always derived at runtime via abilityModifier() */
const abilityScoreSchema = new Schema(
  {
    base:        { type: Number, required: true, min: 1 },
    racial:      { type: Number, default: 0 },
    enhancement: { type: Number, default: 0 },
    misc:        { type: Number, default: 0 },
    tempMod:     { type: Number, default: null },
    levelUp:     { type: Number, default: 0 },
    temp:        { type: Number, default: null },
  },
  { _id: false },
);

const savingThrowSchema = new Schema(
  {
    base:  { type: Number, default: 0 },
    magic: { type: Number, default: 0 },
    misc:  { type: Number, default: 0 },
    temp:  { type: Number, default: 0 },
  },
  { _id: false },
);

const armorLoadoutSchema = new Schema(
  {
    name: { type: String, required: true },
    category: { type: String, required: true },
    armorBonus: { type: Number, default: 0 },
    enhancementBonus: { type: Number, default: 0 },
    maxDexBonus: { type: String, default: null },
    armorCheckPenalty: { type: Number, default: 0 },
    arcaneSpellFailure: { type: String, default: '' },
    speed: { type: String, default: '' },
    weight: { type: String, default: '' },
    armorAdjust: { type: Number, default: 0 },
    material: { type: String },
  },
  { _id: false },
);

const weaponLoadoutSchema = new Schema(
  {
    name:             { type: String, required: true },
    proficiency:      { type: String, required: true }, // 'Simple' | 'Martial' | 'Exotic'
    handedness:       { type: String, required: true }, // 'Light' | 'One-Handed' | 'Two-Handed'
    damage:           { type: String, default: '—' },
    critical:         { type: String, default: '×2' },
    rangeIncrement:   { type: String, default: '—' },
    weight:           { type: String, default: '' },
    damageType:       { type: String, default: '' },
    enhancementBonus: { type: Number, default: 0 },
    combatMod:        { type: Number, default: 0 },
    attackOverride:   { type: String, default: '' },
    computedAttack:   { type: String, default: '' },
    special:          { type: String, default: '' },
    material:         { type: String },
    appliedFeats:     [{ type: String }],
  },
  { _id: false },
);

const classLevelSchema = new Schema(
  {
    name:       { type: String, required: true },
    level:      { type: Number, required: true, min: 1 },
    hitDieType: { type: Number, required: true }, // e.g. 10 for d10
    /** HP rolled per level (index 0 = level 1). Max die value taken at level 1 by convention. */
    hpRolled:   [{ type: Number }],
  },
  { _id: false },
);

const skillSchema = new Schema(
  {
    name:              { type: String, required: true },
    /** Governing ability score key; omitted for Speak Language (no ability mod). */
    keyAbility:        { type: String },
    /** True if the skill requires at least 1 rank to use untrained. */
    trainedOnly:       { type: Boolean, default: false },
    /** True if armor check penalty applies to this skill. */
    armorCheckPenalty: { type: Boolean, default: false },
    ranks:             { type: Number, default: 0, min: 0 },
    classSkill:        { type: Boolean, default: false },
    /** Explicit user override for classSkill. Absent/null = defer to class-derived value. */
    classSkillOverride: { type: Boolean, default: null },
    miscBonus:         { type: Number, default: 0 },
    /**
     * Pre-computed total modifier for the skill check:
     *   ranks + abilityModifier(keyAbility score) + miscBonus
     * Recompute whenever ranks, ability scores, or miscBonus change.
     */
    bonus:             { type: Number, default: 0 },
  },
  { _id: false },
);

const spellcastingSchema = new Schema(
  {
    casterAbility:       { type: String, default: '' },
    casterLevel:         { type: Number, default: 0 },
    effectiveCasterLevel:{ type: Number, default: 0 },
    spellFocus:              { type: Boolean, default: false },
    greaterSpellFocus:       { type: Boolean, default: false },
    spellPenetration:        { type: Boolean, default: false },
    greaterSpellPenetration: { type: Boolean, default: false },
    domainSlots:             { type: Boolean, default: false },
  },
  { _id: false },
);

const turnUndeadSchema = new Schema(
  {
    clericLevel: { type: Number, default: null },
    turnsPerDay: { type: Number, default: null },
    turnCheck:   { type: Number, default: null },
    turnDamage:  { type: Number, default: null },
  },
  { _id: false },
);

const featSchema = new Schema(
  {
    name:   { type: String, required: true },
    /**
     * type — the SRD feat type bracket (Types of Feats, d20srd.org/srd/feats.htm):
     *   General          : most feats; no special group rules
     *   Fighter Bonus Feat : can be selected as a fighter's bonus feat
     *   Item Creation    : lets spellcasters create magic items
     *   Metamagic        : lets spellcasters modify spells
     *   Special          : unique acquisition rules (e.g. Spell Mastery)
     */
    type:   { type: String, enum: FEAT_TYPES, required: true, default: 'General' },
    /**
     * source — how this feat was obtained by the character:
     *   Class Feat     : granted automatically by class (proficiencies, bonus feats)
     *   Character Feat : freely chosen (level feats, racial bonus feats)
     *   Special        : DM prerogative or exceptional circumstance
     */
    source:           { type: String, enum: FEAT_SOURCES, required: true, default: 'Character Feat' },
    sourceLabel:      { type: String },
    shortDescription: { type: String },
    notes:            { type: String },
  },
  { _id: false },
);

const equipmentSchema = new Schema(
  {
    name:     { type: String, required: true },
    type:     { type: String },  // e.g. "armor", "weapon", "gear"
    weight:   { type: Number, default: 0 },
    equipped: { type: Boolean, default: false },
    notes:    { type: String },
  },
  { _id: false },
);

// ── Main Character Interface ─────────────────────────────────────────────────

export interface ICharacter extends Document {
  // Identity
  name: string;
  player?: string;
  owner?: Types.ObjectId;
  gender: 'Male' | 'Female' | 'Gender Neutral';
  race: string;
  racialAbilityChoice?: string | null;
  alignment: string;
  deity?: string;
  age?: number;
  height?: string;
  weight?: string;
  eyes?: string;
  hair?: string;
  skin?: string;
  languages: string[];
  size: string;
  baseSpeed?: string;
  speed?: number;
  description?: string;
  backstory?: string;

  // Progression
  classes: {
    name: string;
    level: number;
    hitDieType: number;
    hpRolled: number[];
  }[];
  experience: {
    current: number;
    nextLevel: number;
  };

  // Ability Scores
  abilityScores: {
    strength:     { base: number; racial: number; enhancement: number; misc: number; temp: number | null; tempMod: number | null; levelUp: number };
    dexterity:    { base: number; racial: number; enhancement: number; misc: number; temp: number | null; tempMod: number | null; levelUp: number };
    constitution: { base: number; racial: number; enhancement: number; misc: number; temp: number | null; tempMod: number | null; levelUp: number };
    intelligence: { base: number; racial: number; enhancement: number; misc: number; temp: number | null; tempMod: number | null; levelUp: number };
    wisdom:       { base: number; racial: number; enhancement: number; misc: number; temp: number | null; tempMod: number | null; levelUp: number };
    charisma:     { base: number; racial: number; enhancement: number; misc: number; temp: number | null; tempMod: number | null; levelUp: number };
  };

  // Hit Points
  hitPoints: {
    max: number;
    current: number;
    nonlethal: number;
  };

  // Combat
  combat: {
    initiative:  { miscBonus: number };
    speed:       { base: number; armorAdjust: number; fly: number; swim: number };
    armorClass:  { armor: number; shield: number; size: number; dodge: number; natural: number; deflection: number; misc: number };
    maneuverSize?: number | null;
    saves: {
      fortitude: { base: number; magic: number; misc: number; temp: number };
      reflex:    { base: number; magic: number; misc: number; temp: number };
      will:      { base: number; magic: number; misc: number; temp: number };
    };
    baseAttackBonus: number;
    grappleBonus:    number;
  };

  // Inventory
  inventory: {
    wornSlots: Record<string, { item: string; weight: string; acType: string; acBonus: number }>;
    body: {
      name: string; category: string; armorBonus: number; enhancementBonus: number;
      maxDexBonus: string | null; armorCheckPenalty: number; arcaneSpellFailure: string;
      speed: string; weight: string; armorAdjust: number; material?: string;
    } | null;
    mainHand: {
      name: string; proficiency: string; handedness: string;
      damage: string; critical: string;
      rangeIncrement: string; weight: string; damageType: string;
      enhancementBonus: number; special: string; combatMod?: number; attackOverride?: string; computedAttack?: string;
      material?: string; appliedFeats?: string[];
    } | null;
    offHandWeapon: {
      name: string; proficiency: string; handedness: string;
      damage: string; critical: string;
      rangeIncrement: string; weight: string; damageType: string;
      enhancementBonus: number; special: string; combatMod?: number; attackOverride?: string; computedAttack?: string;
      material?: string; appliedFeats?: string[];
    } | null;
    offHandShield: {
      name: string; category: string; armorBonus: number; enhancementBonus: number;
      maxDexBonus: string | null; armorCheckPenalty: number; arcaneSpellFailure: string;
      speed: string; weight: string; armorAdjust: number; material?: string;
    } | null;
    backupWeapons?: {
      label: string;
      weapon: {
        name: string; proficiency: string; handedness: string;
        damage: string; critical: string;
        rangeIncrement: string; weight: string; damageType: string;
        enhancementBonus: number; special: string; combatMod?: number; attackOverride?: string; computedAttack?: string;
        material?: string; appliedFeats?: string[];
      } | null;
    }[];
    twfAppliedFeats?: string[];
  };

  // Turn / Rebuke Undead
  turnUndead?: {
    clericLevel: number | null;
    turnsPerDay: number | null;
    turnCheck:   number | null;
    turnDamage:  number | null;
  };

  // Spellcasting
  spellcasting?: {
    casterAbility: string;
    casterLevel: number;
    effectiveCasterLevel: number;
    spellFocus: boolean;
    spellPenetration: boolean;
    combatCasting: boolean;
  };

  // Skills, Feats, Equipment, Currency
  skills: { name: string; keyAbility: string; ranks: number; classSkill: boolean; classSkillOverride?: boolean | null; miscBonus: number }[];
  feats:  { name: string; category: string; source?: string; sourceLabel?: string; shortDescription?: string; notes?: string }[];
  equipment: { name: string; type?: string; weight: number; equipped: boolean; notes?: string }[];
  currency: { pp: number; gp: number; sp: number; cp: number };

  // Delegation
  delegatedTo?: Types.ObjectId | null;
  pendingInviteToken?: string | null;
  pendingInviteEmail?: string | null;
  ownerEditingAt?: Date | null;
}

// ── Schema ───────────────────────────────────────────────────────────────────

const characterSchema = new Schema<ICharacter>(
  {
    // Identity
    name:        { type: String, required: true },
    player:      { type: String },
    owner:       { type: Schema.Types.ObjectId, ref: 'User', default: null },
    gender:      { type: String, enum: ['Male', 'Female', 'Gender Neutral'], required: true },
    race:        { type: String, enum: RACES, required: true },
    racialAbilityChoice: { type: String, default: null },
    alignment:   { type: String, enum: ALIGNMENTS, required: true },
    deity:       { type: String },
    age:         { type: Number },
    height:      { type: String },
    weight:      { type: String },
    eyes:        { type: String },
    hair:        { type: String },
    skin:        { type: String },
    languages:   [{ type: String }],
    size:        { type: String, enum: Object.keys(SIZE_CATEGORIES), default: 'Medium' },
    baseSpeed:   { type: String },
    speed:       { type: Number },
    description: { type: String },
    backstory:   { type: String },

    // Progression
    classes: [classLevelSchema],
    experience: {
      current:   { type: Number, default: 0 },
      nextLevel: { type: Number, default: 1000 },
    },

    // Ability Scores
    abilityScores: {
      strength:     { type: abilityScoreSchema, required: true },
      dexterity:    { type: abilityScoreSchema, required: true },
      constitution: { type: abilityScoreSchema, required: true },
      intelligence: { type: abilityScoreSchema, required: true },
      wisdom:       { type: abilityScoreSchema, required: true },
      charisma:     { type: abilityScoreSchema, required: true },
    },

    // Hit Points
    hitPoints: {
      max:       { type: Number, required: true },
      current:   { type: Number, required: true },
      nonlethal: { type: Number, default: 0 },
    },

    // Combat
    combat: {
      initiative:      { miscBonus: { type: Number, default: 0 } },
      speed:           {
        base: { type: Number, default: 30 },
        armorAdjust: { type: Number, default: 0 },
        fly: { type: Number, default: 0 },
        swim: { type: Number, default: 0 },
      },
      armorClass: {
        armor:       { type: Number, default: 0 },
        shield:      { type: Number, default: 0 },
        size:        { type: Number, default: 0 },
        dodge:       { type: Number, default: 0 },
        natural:     { type: Number, default: 0 },
        deflection:  { type: Number, default: 0 },
        misc:        { type: Number, default: 0 },
      },
      maneuverSize: { type: Number, default: null },
      saves: {
        fortitude: { type: savingThrowSchema, default: {} },
        reflex:    { type: savingThrowSchema, default: {} },
        will:      { type: savingThrowSchema, default: {} },
      },
      baseAttackBonus: { type: Number, default: 0 },
      grappleBonus:    { type: Number, default: 0 },
    },

    // Inventory
    inventory: {
      wornSlots:     { type: Schema.Types.Mixed, default: {} },
      body:          { type: armorLoadoutSchema,  default: null },
      mainHand:      { type: weaponLoadoutSchema, default: null },
      offHandWeapon: { type: weaponLoadoutSchema, default: null },
      offHandShield: { type: armorLoadoutSchema,  default: null },
      backupWeapons: [{
        _id: false,
        label: { type: String, default: 'Weapon' },
        weapon: { type: weaponLoadoutSchema, default: null },
      }],
      twfAppliedFeats: [{ type: String }],
    },

    // Turn / Rebuke Undead
    turnUndead: { type: turnUndeadSchema, default: () => ({}) },

    // Spellcasting
    spellcasting: { type: spellcastingSchema, default: () => ({}) },

    // Skills, Feats, Equipment, Currency
    skills:    [skillSchema],
    feats:     [featSchema],
    equipment: [equipmentSchema],
    currency: {
      pp: { type: Number, default: 0 },
      gp: { type: Number, default: 0 },
      sp: { type: Number, default: 0 },
      cp: { type: Number, default: 0 },
    },
  },
  { timestamps: true },
);

characterSchema.add({
  delegatedTo:        { type: Schema.Types.ObjectId, ref: 'User', default: null },
  pendingInviteToken: { type: String, default: null },
  pendingInviteEmail: { type: String, default: null },
  ownerEditingAt:     { type: Date, default: null },
});

export const Character = mongoose.model<ICharacter>('Character', characterSchema);
