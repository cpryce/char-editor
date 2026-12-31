import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CR_MODIFIERS,
  XP_ADJUSTMENTS,
  adjustmentPercent,
  averagePartyEcl,
  calculateXpAward,
  effectiveCr,
  type MonsterGroup,
  type XpAdjustmentId,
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
  name?: string;
}

interface EncounterSummary {
  id: string;
  name: string;
  campaignName: string | null;
  players: { id: string; name: string; type: 'player' | 'npc'; characterId?: string }[];
}

interface CharacterSummary {
  _id: string;
  name: string;
  classes: { level: number }[];
}

const MAX_PARTY_SIZE = COUNT_OPTIONS[COUNT_OPTIONS.length - 1];
const DEFAULT_PARTY_SIZE = 4;
const DEFAULT_ECL = 1;

function formatCr(cr: number): string {
  return CR_OPTIONS.find((option) => Math.abs(option.value - cr) < 1e-9)?.label ?? String(cr);
}

function EncounterSearch({
  encounters,
  loading,
  error,
  onSelect,
}: {
  encounters: EncounterSummary[];
  loading: boolean;
  error: string | null;
  onSelect: (encounter: EncounterSummary) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleMouseDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [open]);

  const needle = query.trim().toLowerCase();
  const matches = encounters.filter((encounter) => (
    encounter.name.toLowerCase().includes(needle)
    || (encounter.campaignName ?? '').toLowerCase().includes(needle)
  ));

  function choose(encounter: EncounterSummary) {
    setQuery(encounter.name);
    setOpen(false);
    onSelect(encounter);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setHighlight((value) => Math.min(value + 1, matches.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlight((value) => Math.max(value - 1, 0));
    } else if (event.key === 'Enter' && open && matches[highlight]) {
      event.preventDefault();
      choose(matches[highlight]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className="xp-typeahead" ref={rootRef}>
      <label className="xp-label" htmlFor="xp-encounter-search">Find an encounter</label>
      <input
        id="xp-encounter-search"
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls="xp-encounter-list"
        aria-autocomplete="list"
        autoComplete="off"
        className="xp-select xp-typeahead-input"
        placeholder={loading ? 'Loading encounters…' : 'Search encounters…'}
        value={query}
        disabled={loading}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); setHighlight(0); }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
      />
      {open && (
        <ul className="xp-typeahead-menu" id="xp-encounter-list" role="listbox">
          {matches.length === 0 ? (
            <li className="xp-typeahead-empty">
              {encounters.length === 0 ? 'No encounters yet.' : 'No matching encounters.'}
            </li>
          ) : matches.map((encounter, index) => (
            <li
              key={encounter.id}
              role="option"
              aria-selected={index === highlight}
              className={['xp-typeahead-option', index === highlight ? 'xp-typeahead-option--active' : ''].join(' ')}
              onMouseEnter={() => setHighlight(index)}
              onMouseDown={(event) => { event.preventDefault(); choose(encounter); }}
            >
              <span>{encounter.name}</span>
              {encounter.campaignName && <span className="xp-typeahead-sub">{encounter.campaignName}</span>}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="xp-rail-error">{error}</p>}
    </div>
  );
}

function MultiSelect<Id extends string>({
  options,
  selected,
  onChange,
  label,
  unit = '',
}: {
  options: readonly { id: Id; label: string; value: number }[];
  selected: Id[];
  onChange: (next: Id[]) => void;
  label: string;
  unit?: string;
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

  function toggle(id: Id) {
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  }

  const selectedLabels = options.filter((option) => selected.includes(option.id)).map((option) => option.label);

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
          {options.map((option) => (
            <label key={option.id} className="xp-modifier-option">
              <input
                type="checkbox"
                checked={selected.includes(option.id)}
                onChange={() => toggle(option.id)}
              />
              <span>{option.label}</span>
              <span className={option.value > 0 ? 'xp-modifier-plus' : 'xp-modifier-minus'}>
                {option.value > 0 ? '+' : '−'}{Math.abs(option.value)}{unit}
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
  const [partySize, setPartySize] = useState(DEFAULT_PARTY_SIZE);
  const [ecl, setEcl] = useState(DEFAULT_ECL);
  const [searchKey, setSearchKey] = useState(0);
  const [adjustments, setAdjustments] = useState<XpAdjustmentId[]>([]);
  const [encounters, setEncounters] = useState<EncounterSummary[]>([]);
  const [encountersLoading, setEncountersLoading] = useState(true);
  const [encountersError, setEncountersError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<{
    name: string;
    characters: number;
    monsterTypes: number;
    ecl: number | null;
    levelsFound: number;
  } | null>(null);
  const [characters, setCharacters] = useState<CharacterSummary[]>([]);

  const award = useMemo(
    () => calculateXpAward(monsters, partySize, ecl, adjustments),
    [monsters, partySize, ecl, adjustments],
  );
  const adjustment = adjustmentPercent(adjustments);

  useEffect(() => {
    const encountersRequest = fetch('/api/encounters', { credentials: 'include' })
      .then((response) => {
        if (!response.ok) throw new Error('Failed to load encounters');
        return response.json() as Promise<EncounterSummary[]>;
      })
      .then(setEncounters)
      .catch(() => setEncountersError('Could not load your encounters.'));
    // Without characters the ECL just isn't calculated, so a failure here is not fatal.
    const charactersRequest = fetch('/api/characters', { credentials: 'include' })
      .then((response) => (response.ok ? response.json() as Promise<CharacterSummary[]> : []))
      .then(setCharacters)
      .catch(() => undefined);
    Promise.all([encountersRequest, charactersRequest]).finally(() => setEncountersLoading(false));
  }, []);

  function loadEncounter(encounter: EncounterSummary) {
    const players = encounter.players.filter((combatant) => combatant.type === 'player');
    const npcs = encounter.players.filter((combatant) => combatant.type === 'npc');

    // Players saved before characters were linked are matched to a character by name.
    const levels = players.flatMap((player) => {
      const character = characters.find((candidate) => (
        player.characterId ? candidate._id === player.characterId : candidate.name.toLowerCase() === player.name.trim().toLowerCase()
      ));
      return character ? [character.classes.reduce((total, entry) => total + entry.level, 0)] : [];
    });
    const partyEcl = averagePartyEcl(levels);

    if (players.length > 0) setPartySize(Math.min(players.length, MAX_PARTY_SIZE));
    if (partyEcl !== null) setEcl(partyEcl);
    if (npcs.length > 0) {
      setMonsters(npcs.map((npc) => ({ id: nextId.current++, name: npc.name, count: 1, cr: 1, modifiers: [] })));
    }
    setLoaded({
      name: encounter.name,
      characters: players.length,
      monsterTypes: npcs.length,
      ecl: partyEcl,
      levelsFound: levels.length,
    });
  }

  function updateMonster(id: number, changes: Partial<MonsterRow>) {
    setMonsters((current) => current.map((monster) => (monster.id === id ? { ...monster, ...changes } : monster)));
  }

  function addMonster() {
    setMonsters((current) => [...current, { id: nextId.current++, count: 1, cr: 1, modifiers: [] }]);
  }

  function removeMonster(id: number) {
    setMonsters((current) => current.filter((monster) => monster.id !== id));
  }

  function reset() {
    setMonsters([{ id: nextId.current++, count: 1, cr: 1, modifiers: [] }]);
    setPartySize(DEFAULT_PARTY_SIZE);
    setEcl(DEFAULT_ECL);
    setAdjustments([]);
    setLoaded(null);
    // Remounting the search clears its text, which it keeps internally.
    setSearchKey((key) => key + 1);
  }

  return (
    <div className="xp-page p-6">
      <header className="xp-page-header">
        <h1 className="xp-page-title">Experience Point Calculator</h1>
      </header>

      <div className="xp-body">
      <div className="xp-calculator">
        <section className="xp-section">
          <h2 className="xp-section-title">Monsters</h2>
          <div className="xp-monster-list">
            {monsters.map((monster, index) => {
              const adjusted = effectiveCr(monster.cr, monster.modifiers);
              const rowLabel = monster.name?.trim() || `Monster ${index + 1}`;
              return (
                <div key={monster.id} className="xp-monster-row">
                  <div className="xp-field xp-field--name">
                    <label className="xp-label" htmlFor={`xp-name-${monster.id}`}>Name</label>
                    <input
                      id={`xp-name-${monster.id}`}
                      type="text"
                      className="xp-select"
                      placeholder="Name"
                      value={monster.name ?? ''}
                      onChange={(event) => updateMonster(monster.id, { name: event.target.value })}
                    />
                  </div>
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
                    <MultiSelect
                      options={CR_MODIFIERS}
                      label={`${rowLabel} CR modifiers`}
                      selected={monster.modifiers}
                      onChange={(modifiers) => updateMonster(monster.id, { modifiers })}
                    />
                  </div>
                  <div className="xp-field xp-field--effective">
                    <span className="xp-label">Effective CR</span>
                    <span className="xp-effective-cr">{formatCr(adjusted)}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-default xp-remove-btn"
                    aria-label={`Remove ${rowLabel}`}
                    title={monsters.length > 1 ? `Remove ${rowLabel}` : 'At least one monster type is required'}
                    disabled={monsters.length <= 1}
                    onClick={() => removeMonster(monster.id)}
                  >
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                      <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </button>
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
            <div className="xp-field xp-field--adjustments">
              <span className="xp-label">XP adjustments</span>
              <MultiSelect
                options={XP_ADJUSTMENTS}
                label="XP adjustments"
                unit="%"
                selected={adjustments}
                onChange={setAdjustments}
              />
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

          {adjustment !== 0 && (
            <p className="xp-method-note">
              Includes a {adjustment > 0 ? '+' : '−'}{Math.abs(adjustment)}% adjustment to the encounter award.
            </p>
          )}

          <p className="xp-method-note">
            Based on the{' '}
            <a href="https://www.d20srd.org/extras/d20encountercalculator/" target="_blank" rel="noreferrer">
              d20 Encounter Calculator
            </a>.
          </p>
        </section>
      </div>

      <aside className="xp-rail">
        <section className="xp-rail-section">
          <h2 className="xp-rail-heading">Load from encounter</h2>
          <EncounterSearch
            key={searchKey}
            encounters={encounters}
            loading={encountersLoading}
            error={encountersError}
            onSelect={loadEncounter}
          />
          {loaded && (
            <p className="xp-rail-text">
              <strong>{loaded.name}</strong>: {loaded.characters} {loaded.characters === 1 ? 'character' : 'characters'},{' '}
              {loaded.monsterTypes} monster {loaded.monsterTypes === 1 ? 'type' : 'types'}.
              {loaded.ecl !== null && (
                ` Party ECL ${loaded.ecl}, averaged from ${loaded.levelsFound} of ${loaded.characters} ${loaded.characters === 1 ? 'character' : 'characters'}.`
              )}
              {loaded.characters === 0 && ' No characters found, so party size was not changed.'}
              {loaded.characters > 0 && loaded.ecl === null && ' No matching saved characters found, so party ECL was not changed.'}
              {loaded.monsterTypes === 0 && ' No NPCs found, so monsters were not changed.'}
            </p>
          )}
        </section>

        <section className="xp-rail-section">
          <h2 className="xp-rail-heading">How it works</h2>
          <p className="xp-rail-text">
            Characters in the encounter set the party size, and their average level (rounded) sets the
            party ECL. Each NPC becomes its own monster type (1 creature, CR 1) &mdash; set the CR,
            modifiers and number for each.
          </p>
        </section>

        <section className="xp-rail-section">
          <button type="button" className="btn btn-default xp-reset-btn" onClick={reset}>
            Reset
          </button>
        </section>
      </aside>
      </div>
    </div>
  );
}
