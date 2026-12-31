import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CR_MODIFIERS,
  calculateXpAward,
  effectiveCr,
  type CrModifierId,
  type MonsterGroup,
} from './experiencePoints';
import './ExperiencePointCalculatorPage.css';

const COUNT_OPTIONS = Array.from({ length: 20 }, (_, index) => index + 1);
const ECL_OPTIONS = Array.from({ length: 30 }, (_, index) => index + 1);
const CR_OPTIONS = [
  { value: 0.1, label: '1/10' },
  { value: 0.125, label: '1/8' },
  { value: 1 / 6, label: '1/6' },
  { value: 0.25, label: '1/4' },
  { value: 1 / 3, label: '1/3' },
  { value: 0.5, label: '1/2' },
  ...Array.from({ length: 30 }, (_, index) => ({ value: index + 1, label: String(index + 1) })),
];

interface MonsterRow extends MonsterGroup {
  id: number;
}

function formatCr(cr: number): string {
  return CR_OPTIONS.find((option) => Math.abs(option.value - cr) < 1e-9)?.label ?? String(cr);
}

function ModifierSelect({
  selected,
  onChange,
  label,
}: {
  selected: CrModifierId[];
  onChange: (next: CrModifierId[]) => void;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleMouseDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [open]);

  function toggle(id: CrModifierId) {
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  }

  const selectedLabels = CR_MODIFIERS.filter((modifier) => selected.includes(modifier.id)).map((modifier) => modifier.label);

  return (
    <div className="xp-modifier-root" ref={rootRef}>
      <button
        type="button"
        className="xp-select xp-modifier-trigger"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="xp-modifier-summary">
          {selectedLabels.length === 0 ? 'None' : selectedLabels.join(', ')}
        </span>
        <svg width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true">
          <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="xp-modifier-menu" role="listbox" aria-multiselectable="true" aria-label={label}>
          {CR_MODIFIERS.map((modifier) => (
            <label key={modifier.id} className="xp-modifier-option">
              <input
                type="checkbox"
                checked={selected.includes(modifier.id)}
                onChange={() => toggle(modifier.id)}
              />
              <span>{modifier.label}</span>
              <span className={modifier.value > 0 ? 'xp-modifier-plus' : 'xp-modifier-minus'}>
                {modifier.value > 0 ? '+1' : '−1'}
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export function ExperiencePointCalculatorPage() {
  const nextId = useRef(2);
  const [monsters, setMonsters] = useState<MonsterRow[]>([{ id: 1, count: 1, cr: 1, modifiers: [] }]);
  const [partySize, setPartySize] = useState(4);
  const [ecl, setEcl] = useState(1);

  const award = useMemo(() => calculateXpAward(monsters, partySize, ecl), [monsters, partySize, ecl]);

  function updateMonster(id: number, changes: Partial<MonsterGroup>) {
    setMonsters((current) => current.map((monster) => (monster.id === id ? { ...monster, ...changes } : monster)));
  }

  function addMonster() {
    setMonsters((current) => [...current, { id: nextId.current++, count: 1, cr: 1, modifiers: [] }]);
  }

  function removeMonster(id: number) {
    setMonsters((current) => current.filter((monster) => monster.id !== id));
  }

  return (
    <div className="xp-page p-6">
      <header className="xp-page-header">
        <h1 className="xp-page-title">Experience Point Calculator</h1>
      </header>

      <div className="xp-calculator">
        <section className="xp-section">
          <h2 className="xp-section-title">Monsters</h2>
          <div className="xp-monster-list">
            {monsters.map((monster, index) => {
              const adjusted = effectiveCr(monster.cr, monster.modifiers);
              const rowLabel = `Monster ${index + 1}`;
              return (
                <div key={monster.id} className="xp-monster-row">
                  <div className="xp-field">
                    <label className="xp-label" htmlFor={`xp-count-${monster.id}`}>Number</label>
                    <select
                      id={`xp-count-${monster.id}`}
                      className="xp-select"
                      value={monster.count}
                      onChange={(event) => updateMonster(monster.id, { count: Number(event.target.value) })}
                    >
                      {COUNT_OPTIONS.map((count) => (
                        <option key={count} value={count}>{count}</option>
                      ))}
                    </select>
                  </div>
                  <div className="xp-field">
                    <label className="xp-label" htmlFor={`xp-cr-${monster.id}`}>CR</label>
                    <select
                      id={`xp-cr-${monster.id}`}
                      className="xp-select"
                      value={monster.cr}
                      onChange={(event) => updateMonster(monster.id, { cr: Number(event.target.value) })}
                    >
                      {CR_OPTIONS.map((option) => (
                        <option key={option.label} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="xp-field xp-field--modifiers">
                    <span className="xp-label">CR modifiers</span>
                    <ModifierSelect
                      label={`${rowLabel} CR modifiers`}
                      selected={monster.modifiers}
                      onChange={(modifiers) => updateMonster(monster.id, { modifiers })}
                    />
                  </div>
                  <div className="xp-field xp-field--effective">
                    <span className="xp-label">Effective CR</span>
                    <span className="xp-effective-cr">{formatCr(adjusted)}</span>
                  </div>
                  {monsters.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-default xp-remove-btn"
                      aria-label={`Remove ${rowLabel}`}
                      onClick={() => removeMonster(monster.id)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <button type="button" className="btn btn-default xp-add-btn" onClick={addMonster}>
            + Add monster type
          </button>
        </section>

        <section className="xp-results" aria-live="polite">
          <div className="xp-party">
            <div className="xp-field">
              <label className="xp-label" htmlFor="xp-party-size">Party size</label>
              <select
                id="xp-party-size"
                className="xp-select"
                value={partySize}
                onChange={(event) => setPartySize(Number(event.target.value))}
              >
                {COUNT_OPTIONS.map((count) => (
                  <option key={count} value={count}>{count}</option>
                ))}
              </select>
            </div>
            <div className="xp-field">
              <label className="xp-label" htmlFor="xp-party-ecl">Party ECL</label>
              <select
                id="xp-party-ecl"
                className="xp-select"
                value={ecl}
                onChange={(event) => setEcl(Number(event.target.value))}
              >
                {ECL_OPTIONS.map((level) => (
                  <option key={level} value={level}>{level}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="xp-award">
            <div className="xp-award-card">
              <div className="xp-label">XP per character</div>
              <div className="xp-award-value">{award.xpPerCharacter.toLocaleString()}</div>
            </div>
            <div className="xp-award-card">
              <div className="xp-label">Total party XP</div>
              <div className="xp-award-value">{award.totalXp.toLocaleString()}</div>
            </div>
          </div>

          <p className="xp-method-note">
            Based on the{' '}
            <a href="https://www.d20srd.org/extras/d20encountercalculator/" target="_blank" rel="noreferrer">
              d20 Encounter Calculator
            </a>.
          </p>
        </section>
      </div>
    </div>
  );
}
