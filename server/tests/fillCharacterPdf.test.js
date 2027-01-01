const assert = require('node:assert/strict');
const test = require('node:test');
const { PDFDocument } = require('pdf-lib');
const { Character } = require('../src/models/Character');
const { fillCharacterPdf, selectCustomClassSkillPoints } = require('../src/utils/fillCharacterPdf');

async function exportedBudget({ classes, race = 'Elf', intelligence = 10, temp = null, customClasses = [] }) {
  const score = { base: 10 };
  const character = new Character({
    name: 'Test character',
    race,
    gender: 'Male',
    alignment: 'True Neutral',
    classes: classes.map(({ name, level }) => ({ name, level, hitDieType: 8 })),
    abilityScores: {
      strength: score,
      dexterity: score,
      constitution: score,
      intelligence: { base: intelligence, temp },
      wisdom: score,
      charisma: score,
    },
    hitPoints: { max: 10, current: 10 },
  });
  const validationError = character.validateSync();
  if (validationError) throw validationError;

  const bytes = await fillCharacterPdf(character, [], [], new Map(customClasses));
  const pdf = await PDFDocument.load(bytes);
  return pdf.getForm().getTextField('skills.budget').getText();
}

test('exports custom first-level and later-level skill points', async () => {
  assert.equal(await exportedBudget({
    race: 'Human',
    intelligence: 14,
    classes: [{ name: 'Scholar', level: 2 }],
    customClasses: [['Scholar', { skillsAtFirst: 6, skillsPerLevel: 4 }]],
  }), '43');
});

test('uses later-level points for a custom class after a built-in class', async () => {
  assert.equal(await exportedBudget({
    classes: [{ name: 'Fighter', level: 1 }, { name: 'Scholar', level: 2 }],
    customClasses: [['Scholar', { skillsAtFirst: 8, skillsPerLevel: 3 }]],
  }), '14');
});

test('uses temporary Intelligence for the budget and keeps the minimum per level', async () => {
  assert.equal(await exportedBudget({
    intelligence: 18,
    temp: 4,
    classes: [{ name: 'Scholar', level: 2 }],
    customClasses: [['Scholar', { skillsAtFirst: 2, skillsPerLevel: 2 }]],
  }), '5');
});

test('prefers the character owner’s class over the viewer’s same-named class', async () => {
  const classes = [
    { name: 'Scholar', owner: 'other', skillsAtFirst: 2, skillsPerLevel: 2 },
    { name: 'Scholar', owner: 'character-owner', skillsAtFirst: 6, skillsPerLevel: 4 },
    { name: 'Scholar', owner: 'viewer', skillsAtFirst: 8, skillsPerLevel: 8 },
  ];
  const selected = selectCustomClassSkillPoints(classes, 'viewer', 'character-owner');
  assert.equal(await exportedBudget({
    classes: [{ name: 'Scholar', level: 2 }],
    customClasses: selected,
  }), '28');
  assert.equal(selectCustomClassSkillPoints(classes, 'viewer', 'unknown').get('Scholar').skillsAtFirst, 8);
});
