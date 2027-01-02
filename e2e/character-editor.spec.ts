import { test, expect, type Page } from '@playwright/test';
import { mockAuth, gotoApp } from './fixtures';

/** Navigates to the app and opens the New Character editor. */
async function openEditor(page: Page) {
  await gotoApp(page, []);
  await page.getByRole('button', { name: '+ New' }).click();
  await expect(page.getByRole('heading', { name: 'New Character', level: 2 })).toBeVisible();
}

/** Selects a class in the class dropdown. */
async function selectClass(page: Page, className: string) {
  await page.locator('select').filter({ hasText: '— Select class —' }).selectOption(className);
}

function abilityRow(page: Page, label: string) {
  return page.locator('div.flex.items-center.gap-3').filter({
    has: page.locator('span.w-8', { hasText: label }),
  });
}

test.describe('Character Editor', () => {
  test.describe('Layout', () => {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 375, height: 812 }]) {
      test(`combat tables preserve editing at ${viewport.width}px`, async ({ page }) => {
        await openEditor(page);
        await page.setViewportSize(viewport);
        await page.getByRole('button', { name: /^Combat/ }).click();

        const totalWidths = await page.locator('.combat-table tbody td:first-child').evaluateAll(
          (cells) => cells.map((cell) => cell.getBoundingClientRect().width),
        );
        expect(totalWidths).toHaveLength(10);
        expect(new Set(totalWidths).size).toBe(1);

        const ac = page.getByRole('table', { name: 'AC', exact: true });
        await expect(ac.getByRole('columnheader', { name: 'Armor', exact: true })).toBeVisible();
        await expect(ac.getByRole('columnheader', { name: 'Touch', exact: true })).toBeAttached();
        const total = ac.locator('tbody td').first();
        const original = Number(await total.innerText());
        await ac.getByRole('spinbutton', { name: 'AC Misc' }).fill('2');
        await expect(total).toHaveText(String(original + 2));
        await expect(ac.getByRole('spinbutton', { name: 'AC Dex' })).toHaveAttribute('readonly', '');

        const fortitude = page.getByRole('table', { name: 'Fortitude' });
        await fortitude.getByRole('spinbutton', { name: 'Fortitude Magic' }).fill('3');
        await expect(fortitude.getByRole('spinbutton', { name: 'Fortitude Magic' })).toHaveValue('3');
        await expect(page.getByText('Save inputs are ordered:', { exact: false })).toHaveCount(0);
        await expect(page.getByRole('table', { name: 'Initiative' }).getByRole('columnheader', { name: 'Misc' })).toBeVisible();
      });
    }

    test('shows the New Character heading', async ({ page }) => {
      await openEditor(page);

      await expect(page.getByRole('heading', { name: 'New Character', level: 2 })).toBeVisible();
    });

    test('shows the Identity section with a Name field', async ({ page }) => {
      await openEditor(page);

      await expect(page.getByRole('heading', { name: /identity/i, level: 3 })).toBeVisible();
      await expect(page.getByPlaceholder('Character name')).toBeVisible();
    });

    test('shows the Class & Level section', async ({ page }) => {
      await openEditor(page);

      await expect(page.getByRole('heading', { name: /class/i, level: 3 })).toBeVisible();
    });

    test('shows a derived hit points field under the class selector instead of a hit points section', async ({ page }) => {
      await openEditor(page);

      await expect(page.getByRole('heading', { name: /^Hit Points$/i, level: 3 })).toHaveCount(0);
      await expect(page.getByRole('textbox', { name: 'Hit Points' })).toBeVisible();
      await expect(page.getByRole('textbox', { name: 'Hit Points' })).toHaveValue('0');
    });

    test('shows Ability Score rows (STR, DEX, CON, INT, WIS, CHA)', async ({ page }) => {
      await openEditor(page);

      const heading = page.getByRole('heading', { name: /ability scores/i, level: 3 });
      await expect(heading).toBeVisible();

      // Scope to the ability scores section — the labels are <span class="w-8 ...">
      // Avoid collision with the Skills table which also shows "STR", "DEX", etc. in key ability cells
      for (const label of ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA']) {
        await expect(page.locator('span.w-8', { hasText: label })).toBeVisible();
      }
    });

    test('starts all base ability scores at 8 and shows full 28-point budget remaining', async ({ page }) => {
      await openEditor(page);

      for (const label of ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA']) {
        await expect(abilityRow(page, label).locator('input[type="number"]').first()).toHaveValue('8');
      }

      await expect(page.getByText('0 / 28 points spent · 28 remaining')).toBeVisible();
    });

    test('shows the Skills section with a table', async ({ page }) => {
      await openEditor(page);

      await expect(page.getByRole('heading', { name: /skills/i, level: 3 })).toBeVisible();
      await expect(page.getByRole('columnheader', { name: 'Skill' })).toBeVisible();
      await expect(page.getByRole('columnheader', { name: 'Ranks' })).toBeVisible();
      await expect(page.getByRole('columnheader', { name: 'Bonus', exact: true })).toBeVisible();
    });

    test('shows both Cancel buttons (top and bottom of form)', async ({ page }) => {
      await openEditor(page);

      await expect(page.getByRole('button', { name: 'Back to characters' })).toBeVisible();
    });
  });

  test.describe('Combat Maneuvers', () => {
    test('calculates maneuvers and shares size and dodge edits', async ({ page }) => {
      await openEditor(page);
      await selectClass(page, 'Fighter');
      await page.getByRole('button', { name: /^Combat/ }).click();

      const cmb = page.getByRole('table', { name: 'CMB', exact: true });
      const cmd = page.getByRole('table', { name: 'CMD', exact: true });
      await expect(cmb.locator('tbody td').first()).toHaveText('+0');
      await expect(cmd.locator('tbody td').first()).toHaveText('9');
      await expect(cmb.getByRole('spinbutton', { name: 'CMB BAB' })).toHaveAttribute('readonly', '');
      await expect(cmd.getByRole('spinbutton', { name: 'CMD Deflection' })).toHaveAttribute('readonly', '');

      await cmb.getByRole('spinbutton', { name: 'CMB Size' }).fill('2');
      await expect(cmd.getByRole('spinbutton', { name: 'CMD Size' })).toHaveValue('2');
      await expect(cmb.locator('tbody td').first()).toHaveText('+2');
      await expect(cmd.locator('tbody td').first()).toHaveText('11');
      await cmd.getByRole('spinbutton', { name: 'CMD Dodge' }).fill('3');
      await expect(cmd.locator('tbody td').first()).toHaveText('14');
      await expect(page.getByRole('spinbutton', { name: 'AC Dodge' })).toHaveValue('3');
      await page.getByRole('spinbutton', { name: 'AC Dodge' }).fill('1');
      await expect(cmd.getByRole('spinbutton', { name: 'CMD Dodge' })).toHaveValue('1');
      await page.getByRole('spinbutton', { name: 'AC Misc' }).fill('4');
      await expect(cmd.locator('tbody td').first()).toHaveText('12');
      await page.getByRole('spinbutton', { name: 'AC Misc' }).fill('-2');
      await expect(cmd.locator('tbody td').first()).toHaveText('10');
      await expect(page.getByRole('spinbutton', { name: 'AC Size' })).toHaveValue('0');

      await page.locator('select').filter({ hasText: 'Human' }).first().selectOption('Halfling');
      await expect(cmb.getByRole('spinbutton', { name: 'CMB Size' })).toHaveValue('-1');
      await expect(cmd.getByRole('spinbutton', { name: 'CMD Size' })).toHaveValue('-1');
    });

    test('uses Tiny Dexterity and eligible AC adjustments, and persists the shared size override', async ({ page }) => {
      const characterId = 'maneuver-hero';
      const summary = { _id: characterId, name: 'Maneuver Hero', classes: [{ name: 'Fighter', level: 3 }], updatedAt: new Date().toISOString() };
      let stored: Record<string, unknown> = {
        ...summary,
        size: 'Tiny',
        abilityScores: { strength: { base: 14 }, dexterity: { base: 12, temp: 18 } },
        combat: { armorClass: { armor: -1, dodge: 1, deflection: 2, misc: -2 } },
        inventory: { wornSlots: {
          head: { item: 'Dodge', weight: '', acType: 'dodge', acBonus: 2 },
          feet: { item: 'Luck', weight: '', acType: 'luck', acBonus: 3 },
        } },
      };

      await mockAuth(page);
      await page.route('**/api/characters', (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([summary]) }));
      await page.route(`**/api/characters/${characterId}`, async (route) => {
        if (route.request().method() === 'PUT') {
          stored = { ...stored, ...route.request().postDataJSON() as Record<string, unknown> };
        }
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(stored) });
      });
      await page.goto('/');
      await page.getByRole('cell', { name: 'Maneuver Hero', exact: true }).click();
      await page.getByRole('button', { name: /^Combat/ }).click();

      const cmb = page.getByRole('table', { name: 'CMB', exact: true });
      const cmd = page.getByRole('table', { name: 'CMD', exact: true });
      await expect(cmb.getByRole('spinbutton', { name: 'CMB Dex' })).toHaveValue('4');
      await expect(cmb.getByRole('spinbutton', { name: 'CMB Size' })).toHaveValue('-2');
      await expect(cmb.locator('tbody td').first()).toHaveText('+5');
      await expect(cmd.getByRole('spinbutton', { name: 'CMD Other AC' })).toHaveValue('2');
      await expect(cmd.locator('tbody td').first()).toHaveText('22');

      await cmd.getByRole('spinbutton', { name: 'CMD Size' }).fill('1');
      await expect(cmd.locator('tbody td').first()).toHaveText('25');
      await expect.poll(() => (stored.combat as { maneuverSize?: number })?.maneuverSize).toBe(1);
      await page.getByRole('button', { name: 'Back to characters' }).click();
      await page.getByRole('cell', { name: 'Maneuver Hero', exact: true }).click();
      await page.getByRole('button', { name: /^Combat/ }).click();
      await expect(page.getByRole('spinbutton', { name: 'CMB Size' })).toHaveValue('1');
      await expect(page.getByRole('table', { name: 'CMD', exact: true }).locator('tbody td').first()).toHaveText('25');
    });
  });

  test.describe('Navigation', () => {
    test('back button returns to the character list', async ({ page }) => {
      await openEditor(page);

      await page.getByRole('button', { name: 'Back to characters' }).click();
      await expect(page.getByRole('heading', { name: 'Characters', level: 2 })).toBeVisible();
    });

    test('Character Editor nav menu → Characters returns to the character list', async ({ page }) => {
      await openEditor(page);

      await page.getByRole('button', { name: 'Character Editor' }).click();
      await page.getByRole('menuitem', { name: 'Characters' }).click();
      await expect(page.getByRole('heading', { name: 'Characters', level: 2 })).toBeVisible();
    });
  });

  test.describe('Form Validation', () => {
    test('autosave does not fire when name and class are empty', async ({ page }) => {
      let postCount = 0;
      await mockAuth(page);
      await page.route('**/api/characters', async (route) => {
        if (route.request().method() === 'POST') { postCount++; }
        await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      });
      await page.goto('/');
      await page.getByRole('button', { name: '+ New' }).click();
      await expect(page.getByRole('heading', { name: 'New Character', level: 2 })).toBeVisible();
      await page.waitForTimeout(800);
      expect(postCount).toBe(0);
    });

    test('autosave does not fire when name is filled but no class selected', async ({ page }) => {
      let postCount = 0;
      await mockAuth(page);
      await page.route('**/api/characters', async (route) => {
        if (route.request().method() === 'POST') { postCount++; }
        await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      });
      await page.goto('/');
      await page.getByRole('button', { name: '+ New' }).click();
      await page.getByPlaceholder('Character name').fill('Thorin');
      await page.waitForTimeout(800);
      expect(postCount).toBe(0);
    });

    test('autosave does not fire when class is selected but name is empty', async ({ page }) => {
      let postCount = 0;
      await mockAuth(page);
      await page.route('**/api/characters', async (route) => {
        if (route.request().method() === 'POST') { postCount++; }
        await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      });
      await page.goto('/');
      await page.getByRole('button', { name: '+ New' }).click();
      await selectClass(page, 'Rogue');
      await page.waitForTimeout(800);
      expect(postCount).toBe(0);
    });

    test('autosave fires when both name and class are filled', async ({ page }) => {
      await mockAuth(page);
      await page.route('**/api/characters', async (route) => {
        if (route.request().method() === 'POST') {
          await route.fulfill({
            status: 201,
            contentType: 'application/json',
            body: JSON.stringify({ _id: 'new-id', name: 'Thorin', classes: [{ name: 'Fighter', level: 1 }], updatedAt: new Date().toISOString() }),
          });
        } else {
          await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
        }
      });
      await page.goto('/');
      await page.getByRole('button', { name: '+ New' }).click();
      await page.getByPlaceholder('Character name').fill('Thorin');
      await selectClass(page, 'Fighter');
      // Export PDF button appears once the first autosave completes
      await expect(page.getByRole('button', { name: 'Export PDF' })).toBeVisible();
    });
  });

  test.describe('Form Submission', () => {
    test('filling name and class autosaves to /api/characters', async ({ page }) => {
      let postedBody: Record<string, unknown> | null = null;

      await mockAuth(page);
      await page.route('**/api/characters', async (route) => {
        if (route.request().method() === 'POST') {
          postedBody = await route.request().postDataJSON() as Record<string, unknown>;
          await route.fulfill({
            status: 201,
            contentType: 'application/json',
            body: JSON.stringify({ _id: 'new-id', name: 'Thorin', classes: [{ name: 'Fighter', level: 1 }], updatedAt: new Date().toISOString() }),
          });
        } else {
          await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
        }
      });

      await page.goto('/');
      await page.getByRole('button', { name: '+ New' }).click();
      await page.getByPlaceholder('Character name').fill('Thorin');
      await selectClass(page, 'Fighter');

      // Wait for autosave (debounce + request) — Export PDF appears once the first save completes
      await expect(page.getByRole('button', { name: 'Export PDF' })).toBeVisible();
      // Navigate back
      await page.getByRole('button', { name: 'Back to characters' }).click();
      await expect(page.getByRole('heading', { name: 'Characters', level: 2 })).toBeVisible();
      expect(postedBody).toMatchObject({ name: 'Thorin' });
    });

    test('autosave body contains the selected class', async ({ page }) => {
      let postedBody: Record<string, unknown> | null = null;

      await mockAuth(page);
      await page.route('**/api/characters', async (route) => {
        if (route.request().method() === 'POST') {
          postedBody = await route.request().postDataJSON() as Record<string, unknown>;
          await route.fulfill({
            status: 201,
            contentType: 'application/json',
            body: JSON.stringify({ _id: 'new-id', name: 'Lyra', classes: [{ name: 'Wizard', level: 1 }], updatedAt: new Date().toISOString() }),
          });
        } else {
          await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
        }
      });

      await page.goto('/');
      await page.getByRole('button', { name: '+ New' }).click();
      await page.getByPlaceholder('Character name').fill('Lyra');
      await selectClass(page, 'Wizard');

      await expect(page.getByRole('button', { name: 'Export PDF' })).toBeVisible();
      expect(postedBody).toMatchObject({
        classes: [{ name: 'Wizard', level: 1 }],
      });
    });

    test('autosave body contains calculated first-level hit points', async ({ page }) => {
      let postedBody: Record<string, unknown> | null = null;

      await mockAuth(page);
      await page.route('**/api/characters', async (route) => {
        if (route.request().method() === 'POST') {
          postedBody = await route.request().postDataJSON() as Record<string, unknown>;
          await route.fulfill({
            status: 201,
            contentType: 'application/json',
            body: JSON.stringify({ _id: 'new-id', name: 'Borin', classes: [{ name: 'Fighter', level: 1 }], updatedAt: new Date().toISOString() }),
          });
        } else {
          await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
        }
      });

      await page.goto('/');
      await page.getByRole('button', { name: '+ New' }).click();
      await page.getByPlaceholder('Character name').fill('Borin');
      await selectClass(page, 'Fighter');
      await abilityRow(page, 'CON').locator('input[type="number"]').first().fill('14');

      await expect(page.getByRole('button', { name: 'Export PDF' })).toBeVisible();
      expect(postedBody).toMatchObject({
        hitPoints: { max: 12, current: 12, nonlethal: 0 },
      });
    });

    test('shows saving indicator while autosave is in flight', async ({ page }) => {
      await mockAuth(page);

      let resolveSave!: () => void;
      await page.route('**/api/characters', async (route) => {
        if (route.request().method() === 'POST') {
          await new Promise<void>((res) => { resolveSave = res; });
          await route.fulfill({
            status: 201,
            contentType: 'application/json',
            body: JSON.stringify({ _id: 'new-id', name: 'Zara', classes: [{ name: 'Rogue', level: 1 }], updatedAt: new Date().toISOString() }),
          });
        } else {
          await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
        }
      });

      await page.goto('/');
      await page.getByRole('button', { name: '+ New' }).click();
      await page.getByPlaceholder('Character name').fill('Zara');
      await selectClass(page, 'Rogue');

      // While autosave is in flight, saving indicator text appears
      await expect(page.getByText('Saving...')).toBeVisible();
      resolveSave();
      await expect(page.getByText('Saving...')).not.toBeVisible();
    });

    test('displays an error message when the autosave API returns an error', async ({ page }) => {
      await mockAuth(page);
      await page.route('**/api/characters', async (route) => {
        if (route.request().method() === 'POST') {
          await route.fulfill({
            status: 400,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Name is required' }),
          });
        } else {
          await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
        }
      });

      await page.goto('/');
      await page.getByRole('button', { name: '+ New' }).click();
      await page.getByPlaceholder('Character name').fill('Oops');
      await selectClass(page, 'Cleric');

      await expect(page.getByText('Name is required')).toBeVisible();
      // Should remain on the editor page
      await expect(page.getByRole('heading', { name: 'New Character', level: 2 })).toBeVisible();
    });
  });

  test.describe('Identity Fields', () => {
    test('places player above the grid and shares the age row with height, weight, and languages', async ({ page }) => {
      await openEditor(page);
      const box = async (name: string) => {
        const bounds = await page.getByRole('textbox', { name, exact: true }).boundingBox();
        expect(bounds).not.toBeNull();
        return bounds!;
      };
      const player = await box('Player Name');
      const name = await box('Name*');
      const age = await box('Age');
      const height = await box('Height');
      const weight = await box('Weight');
      const languages = await box('Languages (comma-separated)');
      expect(player.y).toBeLessThan(name.y);
      expect(player.width).toBeGreaterThan(name.width * 2);
      expect(age.y).toBe(height.y);
      expect(height.y).toBe(weight.y);
      expect(weight.y).toBe(languages.y);
      expect(age.x).toBeLessThan(height.x);
      expect(height.x).toBeLessThan(weight.x);
      expect(weight.x).toBeLessThan(languages.x);
      expect(height.width).toBeCloseTo(weight.width, 0);

      await page.setViewportSize({ width: 375, height: 812 });
      const mobileHeight = await box('Height');
      const mobileWeight = await box('Weight');
      const mobileLanguages = await box('Languages (comma-separated)');
      expect(mobileHeight.y).toBe(mobileWeight.y);
      expect(mobileWeight.x).toBeGreaterThan(mobileHeight.x);
      expect(mobileLanguages.y).toBeGreaterThan(mobileWeight.y);
      await page.getByRole('textbox', { name: 'Height', exact: true }).fill("5'10");
      await page.getByRole('textbox', { name: 'Weight', exact: true }).fill('180');
      await page.getByRole('textbox', { name: 'Languages (comma-separated)' }).fill('Common');
      await expect(page.getByRole('textbox', { name: 'Languages (comma-separated)' })).toHaveValue('Common');
    });

    test('defaults player to the owner and saves edits including an empty player name', async ({ page }) => {
      const characterId = 'player-name-hero';
      let stored: Record<string, unknown> | null = null;
      await mockAuth(page);
      await page.route('**/api/characters', async (route) => {
        if (route.request().method() === 'POST') {
          stored = { ...route.request().postDataJSON() as Record<string, unknown>, _id: characterId, updatedAt: new Date().toISOString() };
          await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(stored) });
        } else {
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(stored ? [stored] : []) });
        }
      });
      await page.route(`**/api/characters/${characterId}`, async (route) => {
        if (route.request().method() === 'PUT') {
          stored = { ...stored, ...route.request().postDataJSON() as Record<string, unknown>, _id: characterId };
        }
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(stored) });
      });
      await page.goto('/');
      await page.getByRole('button', { name: '+ New' }).click();
      const player = page.getByRole('textbox', { name: 'Player Name' });
      await expect(player).toHaveValue('Test User');
      await player.fill('Another Player');
      await page.getByPlaceholder('Character name').fill('Player Hero');
      await selectClass(page, 'Fighter');
      await expect.poll(() => stored?.player).toBe('Another Player');
      await page.getByRole('button', { name: 'Back to characters' }).click();
      await expect(page.getByRole('cell', { name: 'Another Player' })).toBeVisible();
      await page.getByRole('cell', { name: 'Player Hero', exact: true }).click();
      await expect(player).toHaveValue('Another Player');
      await player.fill('');
      await expect.poll(() => stored?.player).toBe('');
      await page.getByRole('button', { name: 'Back to characters' }).click();
      await page.getByRole('cell', { name: 'Player Hero', exact: true }).click();
      await expect(player).toHaveValue('');
    });

    test('uses the saved player for delegated characters, not the current user', async ({ page }) => {
      const character = {
        _id: 'delegated-player', name: 'Delegated Hero', player: 'Original Owner',
        classes: [{ name: 'Fighter', level: 1 }], updatedAt: new Date().toISOString(), isDelegated: true,
      };
      await mockAuth(page);
      await page.route('**/api/characters', (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([character]) }));
      await page.route('**/api/characters/delegated-player', (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(character) }));
      await page.goto('/');
      await page.getByRole('cell', { name: 'Original Owner', exact: true }).click();
      await expect(page.getByRole('textbox', { name: 'Player Name' })).toHaveValue('Original Owner');
    });

    test('Race dropdown changes racial ability bonuses', async ({ page }) => {
      await openEditor(page);

      // Default race is Human — select Elf which has +2 DEX / -2 CON
      const raceSelect = page.locator('select').filter({ hasText: 'Human' }).first();
      await raceSelect.selectOption('Elf');

      // The racial column for DEX should show +2
      const dexRow = page.locator('div.flex.items-center.gap-3').filter({ hasText: 'DEX' });
      await expect(dexRow.getByText('+2')).toBeVisible();
    });

    test('can fill optional identity fields without errors', async ({ page }) => {
      await openEditor(page);

      await page.getByPlaceholder('e.g. 25').fill('30');
      await page.getByPlaceholder("e.g. 5'10\"").fill("6'2\"");
      await page.getByPlaceholder('e.g. 180 lbs').fill('190 lbs');
      await page.getByPlaceholder('Common, Elvish...').fill('Common, Elvish');

      // No errors should be visible
      await expect(page.getByText(/failed|error/i)).not.toBeVisible();
    });

    test('ability scores cannot go below 8 or exceed the remaining point-buy budget', async ({ page }) => {
      await openEditor(page);

      const strengthInput = abilityRow(page, 'STR').locator('input[type="number"]').first();
      await strengthInput.fill('18');
      await expect(strengthInput).toHaveValue('18');
      await expect(page.getByText('16 / 28 points spent · 12 remaining')).toBeVisible();

      const dexterityInput = abilityRow(page, 'DEX').locator('input[type="number"]').first();
      await dexterityInput.fill('18');
      await expect(dexterityInput).toHaveValue('16');
      await expect(page.getByText('26 / 28 points spent · 2 remaining')).toBeVisible();

      await strengthInput.fill('6');
      await expect(strengthInput).toHaveValue('8');
    });

    test('hit points update when class or constitution changes', async ({ page }) => {
      await openEditor(page);

      const hitPointsInput = page.getByRole('textbox', { name: 'Hit Points' });
      await selectClass(page, 'Fighter');
      await expect(hitPointsInput).toHaveValue('9');

      await abilityRow(page, 'CON').locator('input[type="number"]').first().fill('14');
      await expect(hitPointsInput).toHaveValue('12');

      await selectClass(page, 'Wizard');
      await expect(hitPointsInput).toHaveValue('6');
    });
  });

  test.describe('Backup Weapons', () => {
    async function openInventory(page: Page) {
      await page.getByRole('button', { name: /Inventory/i }).click();
      await expect(page.getByRole('button', { name: 'Add Weapon' })).toBeVisible();
    }

    test('can add up to three backup weapon selectors', async ({ page }) => {
      await openEditor(page);
      await openInventory(page);

      const addWeaponButton = page.getByRole('button', { name: 'Add Weapon' });
      await expect(page.getByText('0/3 backup weapons')).toBeVisible();

      await addWeaponButton.click();
      await expect(page.getByText('1/3 backup weapons')).toBeVisible();

      await addWeaponButton.click();
      await expect(page.getByText('2/3 backup weapons')).toBeVisible();

      await addWeaponButton.click();
      await expect(page.getByText('3/3 backup weapons')).toBeVisible();

      await expect(page.getByRole('textbox', { name: 'Weapon selector name' })).toHaveCount(3);
      await expect(addWeaponButton).toBeDisabled();
    });

    test('inline backup weapon label is included in autosave payload', async ({ page }) => {
      let latestSavedBody: Record<string, unknown> | null = null;

      await mockAuth(page);
      await page.route('**/api/characters', async (route) => {
        const method = route.request().method();
        if (method === 'GET') {
          await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
          return;
        }

        if (method === 'POST' || method === 'PUT') {
          latestSavedBody = await route.request().postDataJSON() as Record<string, unknown>;
          await route.fulfill({
            status: method === 'POST' ? 201 : 200,
            contentType: 'application/json',
            body: JSON.stringify({ _id: 'backup-test-id', name: 'Backup Tester', classes: [{ name: 'Fighter', level: 1 }], updatedAt: new Date().toISOString() }),
          });
          return;
        }

        await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      });

      await page.goto('/');
      await page.getByRole('button', { name: '+ New' }).click();
      await page.getByPlaceholder('Character name').fill('Backup Tester');
      await selectClass(page, 'Fighter');
      await openInventory(page);

      await page.getByRole('button', { name: 'Add Weapon' }).click();
      const firstLabelInput = page.getByRole('textbox', { name: 'Weapon selector name' }).first();
      await firstLabelInput.fill('Main Backup');

      await expect.poll(() => {
        const inv = latestSavedBody?.inventory as { backupWeapons?: Array<{ label?: string }> } | undefined;
        return inv?.backupWeapons?.[0]?.label ?? null;
      }).toBe('Main Backup');
    });

    test('backup weapon label persists after reopening editor', async ({ page }) => {
      const characterId = 'char-backup-1';
      const characters = [
        {
          _id: characterId,
          name: 'Backup Hero',
          classes: [{ name: 'Fighter', level: 1 }],
          updatedAt: new Date().toISOString(),
        },
      ];

      let storedCharacter: Record<string, unknown> = {
        _id: characterId,
        name: 'Backup Hero',
        classes: [{ name: 'Fighter', level: 1 }],
        inventory: { backupWeapons: [] },
        updatedAt: new Date().toISOString(),
      };

      await mockAuth(page);
      await page.route('**/api/characters', async (route) => {
        const method = route.request().method();
        if (method === 'GET') {
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(characters) });
          return;
        }

        if (method === 'POST' || method === 'PUT') {
          const body = await route.request().postDataJSON() as Record<string, unknown>;
          storedCharacter = {
            ...storedCharacter,
            ...body,
            _id: characterId,
            updatedAt: new Date().toISOString(),
          };
          characters[0] = {
            ...characters[0],
            name: typeof body.name === 'string' ? body.name : characters[0].name,
            classes: Array.isArray(body.classes) ? body.classes as Array<{ name: string; level: number }> : characters[0].classes,
            updatedAt: new Date().toISOString(),
          };
          await route.fulfill({ status: method === 'POST' ? 201 : 200, contentType: 'application/json', body: JSON.stringify(storedCharacter) });
          return;
        }

        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(characters) });
      });

      await page.route(`**/api/characters/${characterId}`, async (route) => {
        if (route.request().method() === 'GET') {
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(storedCharacter) });
          return;
        }
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(storedCharacter) });
      });

      await page.goto('/');
      await page.getByRole('button', { name: '+ New' }).click();
      await page.getByPlaceholder('Character name').fill('Backup Hero');
      await selectClass(page, 'Fighter');

      await openInventory(page);
      await page.getByRole('button', { name: 'Add Weapon' }).click();
      await page.getByRole('textbox', { name: 'Weapon selector name' }).first().fill('Pack Spear');

      await expect.poll(() => {
        const inv = storedCharacter.inventory as { backupWeapons?: Array<{ label?: string }> } | undefined;
        return inv?.backupWeapons?.[0]?.label ?? null;
      }).toBe('Pack Spear');

      await page.getByRole('button', { name: 'Back to characters' }).click();
      await expect(page.getByRole('heading', { name: 'Characters', level: 2 })).toBeVisible();

      await page.getByRole('cell', { name: 'Backup Hero', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Backup Hero', level: 2 })).toBeVisible();

      await openInventory(page);
      await expect(page.getByRole('textbox', { name: 'Weapon selector name' }).first()).toHaveValue('Pack Spear');
      await expect(page.getByText('1/3 backup weapons')).toBeVisible();
    });
  });
});
