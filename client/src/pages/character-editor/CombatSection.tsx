import type { CharacterDraft } from '../../types/character';
import { defaultAcSizeModifier } from '../../utils/characterHelpers';
import './CombatSection.css';

function signed(value: number) {
  return value >= 0 ? `+${value}` : `${value}`;
}

export type CombatDerivedStats = {
  dexMod: number;
  acDexMod: number;
  conMod: number;
  wisMod: number;
  strMod: number;
  sizeMod: number;
  acSizeMod: number;
  acArmor: number;
  acShield: number;
  acDodge: number;
  cmdOtherAc: number;
  acNatural: number;
  acDeflection: number;
  acMisc: number;
  initMisc: number;
  speedBase: number;
  speedArmorAdjust: number;
  speedFly: number;
  speedSwim: number;
  bab: number;
  fortitudeBase: number;
  reflexBase: number;
  willBase: number;
  totalAC: number;
  touchAC: number;
  flatFootedAC: number;
  initiativeTotal: number;
  fortitudeTotal: number;
  reflexTotal: number;
  willTotal: number;
  meleeAttack: number;
  rangedAttack: number;
  speedFeet: number;
  /** Sum of custom-feat weapon-damage modifiers for melee weapons. */
  featMeleeDamageMod: number;
  /** Sum of custom-feat weapon-damage modifiers for ranged weapons. */
  featRangedDamageMod: number;
};

export function CombatSection({
  combat,
  size,
  onCombatChange,
  derivedCombat,
}: {
  combat: CharacterDraft['combat'];
  size: CharacterDraft['size'];
  onCombatChange: (value: CharacterDraft['combat']) => void;
  derivedCombat: CombatDerivedStats;
}) {
  const {
    dexMod,
    acDexMod,
    conMod,
    wisMod,
    strMod,
    sizeMod,
    acSizeMod,
    acArmor,
    acShield,
    acDodge,
    cmdOtherAc,
    acNatural,
    acDeflection,
    acMisc,
    initMisc,
    speedBase,
    speedArmorAdjust,
    speedFly,
    speedSwim,
    bab,
    fortitudeBase,
    reflexBase,
    willBase,
    totalAC,
    touchAC,
    flatFootedAC,
    initiativeTotal,
    fortitudeTotal,
    reflexTotal,
    willTotal,
    meleeAttack,
    rangedAttack,
    speedFeet,
  } = derivedCombat;
  const maneuverSize = combat.maneuverSize ?? -defaultAcSizeModifier(size);
  const cmbUsesDex = size === 'Fine' || size === 'Diminutive' || size === 'Tiny';
  const cmbAbility = cmbUsesDex ? dexMod : strMod;
  const cmb = bab + cmbAbility + maneuverSize;
  const cmdOther = cmdOtherAc + acDodge - combat.armorClass.dodge;
  const cmd = 10 + bab + strMod + dexMod + maneuverSize + combat.armorClass.dodge + acDeflection + cmdOther;

  function updateNumeric(path: string, value: number) {
    const safe = Number.isFinite(value) ? Math.trunc(value) : 0;
    const parts = path.split('.');
    onCombatChange((() => {
      if (parts.length === 1) {
        const [k1] = parts as [keyof CharacterDraft['combat']];
        return {
          ...combat,
          [k1]: safe,
        } as CharacterDraft['combat'];
      }
      if (parts.length === 2) {
        const [k1, k2] = parts as [keyof CharacterDraft['combat'], string];
        return {
          ...combat,
          [k1]: {
            ...(combat[k1] as Record<string, unknown>),
            [k2]: safe,
          },
        } as CharacterDraft['combat'];
      }
      const [k1, k2, k3] = parts as [keyof CharacterDraft['combat'], string, string];
      return {
        ...combat,
        [k1]: {
          ...(combat[k1] as Record<string, unknown>),
          [k2]: {
            ...((combat[k1] as Record<string, Record<string, number>>)[k2]),
            [k3]: safe,
          },
        },
      } as CharacterDraft['combat'];
    })());
  }

  function statRow(
    label: string,
    total: string | number,
    parts: { label: string; value: React.ReactNode }[],
  ) {
    return (
      <div className="combat-table-wrapper">
        <table className="combat-table" aria-label={label}>
          <thead>
            <tr>
              <th scope="col">{label}</th>
              {parts.map((part) => <th key={part.label} scope="col">{part.label}</th>)}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="combat-stat-total">{total}</td>
              {parts.map((part) => <td key={part.label}>{part.value}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
    );
  }

  function modInput(row: string, label: string, value: number, onChange?: (v: number) => void, min = -20) {
    return {
      label,
      value: (
        <input
          type="number"
          aria-label={`${row} ${label}`}
          value={value}
          min={min}
          readOnly={!onChange}
          onChange={onChange ? (e) => onChange(Number(e.target.value)) : undefined}
          className={[
            'combat-mod-input',
            onChange ? 'combat-mod-input--editable' : 'combat-mod-input--readonly',
          ].join(' ')}
        />
      ),
    };
  }

  function subsection(title: string, content: React.ReactNode, withBorder = true) {
    return (
      <section
        className={[
          'flex flex-col gap-2 combat-subsection',
          withBorder ? '' : 'combat-subsection--no-border',
        ].join(' ')}
      >
        <p className="subsection-header">
          {title}
        </p>
        {content}
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {subsection(
        'Armor Class',
        statRow(
          'AC',
          totalAC,
          [
            modInput('AC', 'Armor', acArmor, (v) => updateNumeric('armorClass.armor', v)),
            modInput('AC', 'Shield', acShield, (v) => updateNumeric('armorClass.shield', v)),
            modInput('AC', 'Dex', acDexMod),
            modInput('AC', 'Size', acSizeMod, (v) => updateNumeric('armorClass.size', v)),
            modInput('AC', 'Dodge', combat.armorClass.dodge, (v) => updateNumeric('armorClass.dodge', v)),
            modInput('AC', 'Deflection', acDeflection),
            modInput('AC', 'Natural', acNatural),
            modInput('AC', 'Misc', acMisc, (v) => updateNumeric('armorClass.misc', v)),
            { label: 'Touch', value: touchAC },
            { label: 'Flat', value: flatFootedAC },
          ],
        ),
      )}

      {subsection(
        'Saving Throws',
        <>
          {statRow(
            'Fortitude',
            signed(fortitudeTotal),
            [
              modInput('Fortitude', 'Base', fortitudeBase),
              modInput('Fortitude', 'Con', conMod),
              modInput('Fortitude', 'Magic', combat.saves.fortitude.magic, (v) => updateNumeric('saves.fortitude.magic', v)),
              modInput('Fortitude', 'Misc', combat.saves.fortitude.misc, (v) => updateNumeric('saves.fortitude.misc', v)),
            ],
          )}

          {statRow(
            'Reflex',
            signed(reflexTotal),
            [
              modInput('Reflex', 'Base', reflexBase),
              modInput('Reflex', 'Dex', dexMod),
              modInput('Reflex', 'Magic', combat.saves.reflex.magic, (v) => updateNumeric('saves.reflex.magic', v)),
              modInput('Reflex', 'Misc', combat.saves.reflex.misc, (v) => updateNumeric('saves.reflex.misc', v)),
            ],
          )}

          {statRow(
            'Will',
            signed(willTotal),
            [
              modInput('Will', 'Base', willBase),
              modInput('Will', 'Wis', wisMod),
              modInput('Will', 'Magic', combat.saves.will.magic, (v) => updateNumeric('saves.will.magic', v)),
              modInput('Will', 'Misc', combat.saves.will.misc, (v) => updateNumeric('saves.will.misc', v)),
            ],
          )}
        </>,
      )}

      {subsection(
        'Attacks',
        <>
          {statRow(
            'Melee Atk',
            signed(meleeAttack),
            [
              modInput('Melee Atk', 'BAB', bab),
              modInput('Melee Atk', 'Str', strMod),
              modInput('Melee Atk', 'Size', sizeMod),
            ],
          )}

          {statRow(
            'Ranged Atk',
            signed(rangedAttack),
            [
              modInput('Ranged Atk', 'BAB', bab),
              modInput('Ranged Atk', 'Dex', dexMod),
              modInput('Ranged Atk', 'Size', sizeMod),
            ],
          )}
        </>,
      )}

      {subsection(
        'Combat Maneuvers',
        <>
          {statRow(
            'CMB',
            signed(cmb),
            [
              modInput('CMB', 'BAB', bab),
              modInput('CMB', cmbUsesDex ? 'Dex' : 'Str', cmbAbility),
              modInput('CMB', 'Size', maneuverSize, (v) => updateNumeric('maneuverSize', v)),
            ],
          )}
          {statRow(
            'CMD',
            cmd,
            [
              modInput('CMD', 'BAB', bab),
              modInput('CMD', 'Str', strMod),
              modInput('CMD', 'Dex', dexMod),
              modInput('CMD', 'Size', maneuverSize, (v) => updateNumeric('maneuverSize', v)),
              modInput('CMD', 'Dodge', combat.armorClass.dodge, (v) => updateNumeric('armorClass.dodge', v)),
              modInput('CMD', 'Deflection', acDeflection),
              modInput('CMD', 'Other AC', cmdOther),
            ],
          )}
          <p className="text-xs combat-muted-text">
            Size is shared by CMB and CMD; Dodge is shared with AC. Other AC includes eligible item bonuses and AC penalties, but not untyped positive AC bonuses.
          </p>
        </>,
      )}

      {subsection(
        'Movement',
        <>
          {statRow(
            'Speed',
            `${speedFeet} ft`,
            [
              modInput('Speed', 'Base', speedBase, (v) => updateNumeric('speed.base', v), 0),
              modInput('Speed', 'Armor Adj', speedArmorAdjust, (v) => updateNumeric('speed.armorAdjust', v), -60),
              modInput('Speed', 'Fly', speedFly, (v) => updateNumeric('speed.fly', v), 0),
              modInput('Speed', 'Swim', speedSwim, (v) => updateNumeric('speed.swim', v), 0),
            ],
          )}

          {statRow(
            'Initiative',
            signed(initiativeTotal),
            [
              modInput('Initiative', 'Dex', dexMod),
              modInput('Initiative', 'Misc', initMisc, (v) => updateNumeric('initiative.miscBonus', v)),
            ],
          )}
        </>,
        false,
      )}
    </div>
  );
}
