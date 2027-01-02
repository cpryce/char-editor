import { test, expect } from '@playwright/test';
import { mockAuth, mockCharactersList } from './fixtures';

const campaign = {
  _id: 'campaign-delete',
  name: 'Test Campaign One',
  description: '',
  characterIds: [],
  encounterIds: [],
  playerCount: 1,
  players: [{ _id: 'player-1', name: 'Player', avatar: null }],
  inviteCount: 1,
  ownerName: 'Test User',
  ownerAvatar: null,
  accessLevel: 'owner',
  updatedAt: '2026-05-01T12:00:00.000Z',
};

async function openCampaigns(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Campaigns' }).click();
  await page.getByRole('menuitem', { name: 'Campaigns' }).click();
}

test.describe('Campaign deletion', () => {
  test('owner deletion persists after leaving and returning to the list', async ({ page }) => {
    await mockAuth(page);
    await mockCharactersList(page);
    let exists = true;
    await page.route('**/api/campaigns', (route) => route.fulfill({ json: exists ? [campaign] : [] }));
    await page.route('**/api/campaigns/campaign-delete', (route) => {
      if (route.request().method() === 'DELETE') {
        exists = false;
        return route.fulfill({ status: 204 });
      }
      return route.continue();
    });

    await page.goto('/');
    await openCampaigns(page);
    await page.getByRole('button', { name: 'Delete Test Campaign One' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByText('Test Campaign One')).toHaveCount(0);
    expect(exists).toBe(false);
    await page.getByRole('button', { name: 'Character Editor' }).click();
    await page.getByRole('menuitem', { name: 'Characters' }).click();
    await openCampaigns(page);
    await expect(page.getByText('Test Campaign One')).toHaveCount(0);
    await page.reload();
    await openCampaigns(page);
    await expect(page.getByText('Test Campaign One')).toHaveCount(0);
  });

  test('failed confirmed deletion keeps the campaign and displays an error', async ({ page }) => {
    await mockAuth(page);
    await mockCharactersList(page);
    let attempts = 0;
    await page.route('**/api/campaigns', (route) => route.fulfill({ json: [campaign] }));
    await page.route('**/api/campaigns/campaign-delete', (route) => {
      attempts++;
      return attempts === 1
        ? route.fulfill({ status: 500, json: { error: 'Database error' } })
        : route.fulfill({ status: 204 });
    });

    await page.goto('/');
    await openCampaigns(page);
    await page.getByRole('button', { name: 'Delete Test Campaign One' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('alert')).toContainText('Could not delete campaign');
    await expect(page.getByRole('button', { name: 'Delete Test Campaign One' })).toBeVisible();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('Test Campaign One')).toHaveCount(0);
    expect(attempts).toBe(2);
  });

  test('owner must confirm deletion of a campaign without players', async ({ page }) => {
    await mockAuth(page);
    await mockCharactersList(page);
    let deleteCalls = 0;
    await page.route('**/api/campaigns', (route) => route.fulfill({ json: [{ ...campaign, players: [], inviteCount: 0 }] }));
    await page.route('**/api/campaigns/campaign-delete', (route) => {
      deleteCalls++;
      return route.fulfill({ status: 204 });
    });

    await page.goto('/');
    await openCampaigns(page);
    await page.getByRole('button', { name: 'Delete Test Campaign One' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Test Campaign One');
    await expect(page.getByRole('button', { name: 'Delete Test Campaign One' })).toBeVisible();
    expect(deleteCalls).toBe(0);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Delete Test Campaign One' })).toBeVisible();
    expect(deleteCalls).toBe(0);

    await page.getByRole('button', { name: 'Delete Test Campaign One' }).click();
    await dialog.getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByText('Test Campaign One')).toHaveCount(0);
    await expect(dialog).toHaveCount(0);
    expect(deleteCalls).toBe(1);
  });

  test('network failure without players keeps the campaign visible', async ({ page }) => {
    await mockAuth(page);
    await mockCharactersList(page);
    await page.route('**/api/campaigns', (route) => route.fulfill({ json: [{ ...campaign, players: [], inviteCount: 0 }] }));
    await page.route('**/api/campaigns/campaign-delete', (route) => route.abort());

    await page.goto('/');
    await openCampaigns(page);
    await page.getByRole('button', { name: 'Delete Test Campaign One' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('alert')).toContainText('Could not delete campaign');
    await expect(page.getByRole('button', { name: 'Delete Test Campaign One' })).toBeVisible();
  });

  test('invited players cannot delete campaigns they do not own', async ({ page }) => {
    await mockAuth(page);
    await mockCharactersList(page);
    await page.route('**/api/campaigns', (route) => route.fulfill({ json: [{ ...campaign, accessLevel: 'delegate' }] }));

    await page.goto('/');
    await openCampaigns(page);
    await expect(page.getByText('Test Campaign One')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Delete Test Campaign One' })).toHaveCount(0);
  });
});

test.describe('Campaign membership actions', () => {
  const memberCampaign = { ...campaign, accessLevel: 'delegate' as const };

  test('owners see Delete but not Hide or Leave', async ({ page }) => {
    await mockAuth(page);
    await mockCharactersList(page);
    await page.route('**/api/campaigns', (route) => route.fulfill({ json: [campaign] }));

    await page.goto('/');
    await openCampaigns(page);
    await expect(page.getByRole('button', { name: 'Delete Test Campaign One' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hide Test Campaign One' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Leave Test Campaign One' })).toHaveCount(0);
  });

  test('members see Hide and Leave', async ({ page }) => {
    await mockAuth(page);
    await mockCharactersList(page);
    await page.route('**/api/campaigns', (route) => route.fulfill({ json: [memberCampaign] }));

    await page.goto('/');
    await openCampaigns(page);
    await expect(page.getByRole('button', { name: 'Hide Test Campaign One' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Leave Test Campaign One' })).toBeVisible();
  });

  test('Hide removes the card without confirmation and persists', async ({ page }) => {
    await mockAuth(page);
    await mockCharactersList(page);
    let hidden = false;
    await page.route('**/api/campaigns', (route) => route.fulfill({ json: hidden ? [] : [memberCampaign] }));
    await page.route('**/api/campaigns/campaign-delete/hide', (route) => {
      expect(route.request().method()).toBe('POST');
      hidden = true;
      return route.fulfill({ status: 204 });
    });

    await page.goto('/');
    await openCampaigns(page);
    await page.getByRole('button', { name: 'Hide Test Campaign One' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('Test Campaign One')).toHaveCount(0);
    expect(hidden).toBe(true);
    await page.reload();
    await openCampaigns(page);
    await expect(page.getByText('Test Campaign One')).toHaveCount(0);
  });

  test('hidden campaigns appear in a collapsible card and can be unhidden', async ({ page }) => {
    await mockAuth(page);
    await mockCharactersList(page);
    let hidden = true;
    await page.route('**/api/campaigns', (route) => route.fulfill({ json: hidden ? [] : [memberCampaign] }));
    await page.route('**/api/campaigns/hidden', (route) =>
      route.fulfill({ json: hidden ? [{ _id: 'campaign-delete', name: 'Test Campaign One', ownerName: 'Test User' }] : [] }));
    await page.route('**/api/campaigns/campaign-delete/unhide', (route) => {
      expect(route.request().method()).toBe('POST');
      hidden = false;
      return route.fulfill({ status: 204 });
    });

    await page.goto('/');
    await openCampaigns(page);
    const toggle = page.getByRole('button', { name: 'Hidden campaigns (1)' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByText('Test Campaign One')).toHaveCount(0);

    await toggle.click();
    await expect(page.getByText('Test Campaign One')).toBeVisible();
    await expect(page.getByText('Test User')).toBeVisible();

    await page.getByRole('button', { name: 'Unhide Test Campaign One' }).click();
    await expect(page.getByRole('button', { name: 'Hidden campaigns (1)' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Hide Test Campaign One' })).toBeVisible();
  });

  test('failed Hide keeps the card and displays an error', async ({ page }) => {
    await mockAuth(page);
    await mockCharactersList(page);
    await page.route('**/api/campaigns', (route) => route.fulfill({ json: [memberCampaign] }));
    await page.route('**/api/campaigns/campaign-delete/hide', (route) => route.fulfill({ status: 500, json: {} }));

    await page.goto('/');
    await openCampaigns(page);
    await page.getByRole('button', { name: 'Hide Test Campaign One' }).click();
    await expect(page.getByRole('alert')).toContainText('Could not hide campaign');
    await expect(page.getByText('Test Campaign One')).toBeVisible();
  });

  test('Leave requires confirmation and Cancel keeps the campaign', async ({ page }) => {
    await mockAuth(page);
    await mockCharactersList(page);
    let leaveCalls = 0;
    await page.route('**/api/campaigns', (route) => route.fulfill({ json: [memberCampaign] }));
    await page.route('**/api/campaigns/campaign-delete/leave', (route) => {
      leaveCalls++;
      return route.fulfill({ status: 204 });
    });

    await page.goto('/');
    await openCampaigns(page);
    await page.getByRole('button', { name: 'Leave Test Campaign One' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Leave campaign?');
    await expect(dialog).toContainText('Test Campaign One');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText('Test Campaign One')).toBeVisible();
    expect(leaveCalls).toBe(0);
  });

  test('confirmed Leave removes the card and persists', async ({ page }) => {
    await mockAuth(page);
    await mockCharactersList(page);
    let left = false;
    await page.route('**/api/campaigns', (route) => route.fulfill({ json: left ? [] : [memberCampaign] }));
    await page.route('**/api/campaigns/campaign-delete/leave', (route) => {
      expect(route.request().method()).toBe('POST');
      left = true;
      return route.fulfill({ status: 204 });
    });

    await page.goto('/');
    await openCampaigns(page);
    await page.getByRole('button', { name: 'Leave Test Campaign One' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('Test Campaign One')).toHaveCount(0);
    expect(left).toBe(true);
    await page.reload();
    await openCampaigns(page);
    await expect(page.getByText('Test Campaign One')).toHaveCount(0);
  });

  test('failed Leave keeps the campaign, shows an error, and can be retried', async ({ page }) => {
    await mockAuth(page);
    await mockCharactersList(page);
    let attempts = 0;
    await page.route('**/api/campaigns', (route) => route.fulfill({ json: [memberCampaign] }));
    await page.route('**/api/campaigns/campaign-delete/leave', (route) => {
      attempts++;
      return attempts === 1 ? route.fulfill({ status: 500, json: {} }) : route.fulfill({ status: 204 });
    });

    await page.goto('/');
    await openCampaigns(page);
    await page.getByRole('button', { name: 'Leave Test Campaign One' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();
    await expect(page.getByRole('alert')).toContainText('Could not leave campaign');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('Test Campaign One')).toHaveCount(0);
  });
});

test.describe('Campaign Editor', () => {
  test('shows Player and Owner in the campaign characters table and hides Player first', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await mockAuth(page);

    await page.route('**/api/characters', (route) => {
      if (route.request().method() === 'GET') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      }

      return route.continue();
    });

    await page.route('**/api/campaigns', (route) => {
      if (route.request().method() === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            {
              _id: 'campaign-1',
              name: 'Stonebridge',
              description: 'Test campaign',
              characterIds: ['char-1'],
              encounterIds: [],
              playerCount: 1,
              updatedAt: '2026-05-01T12:00:00.000Z',
            },
          ]),
        });
      }

      return route.continue();
    });

    await page.route('**/api/campaigns/campaign-1', (route) => {
      if (route.request().method() === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            _id: 'campaign-1',
            name: 'Stonebridge',
            description: 'Test campaign',
            createdAt: '2026-05-01T12:00:00.000Z',
            owner: { _id: 'u-1', name: 'GM', email: 'gm@example.com' },
            characters: [
              {
                _id: 'char-1',
                name: 'Aldric Stonehammer',
                player: 'Custom Player',
                owner: 'u-1',
                ownerName: 'GM',
                delegatedTo: 'u-2',
                delegateName: 'Delegate',
                race: 'Dwarf',
                classes: [{ name: 'Fighter', level: 3 }],
              },
            ],
            players: [],
            pointBuySystem: 'adnd28',
          }),
        });
      }

      return route.continue();
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'Campaigns' }).click();
    await page.getByRole('menuitem', { name: 'Campaigns' }).click();
    await page.getByRole('button', { name: /Stonebridge/ }).first().click();

    const headers = page.getByRole('columnheader');
    await expect(headers).toHaveText(['Name', 'Player', 'Owner', 'Race', 'Class', 'Level', '']);
    await expect(page.getByRole('cell', { name: 'Custom Player' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Delegate', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'u-1' })).toHaveCount(0);
    await page.setViewportSize({ width: 1150, height: 800 });
    await expect(page.locator('th.char-col-player')).toBeHidden();
    await expect(page.locator('td.char-col-player')).toBeHidden();
    await expect(page.getByRole('columnheader', { name: 'Owner' })).toBeVisible();
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.locator('th.char-col-player')).toBeHidden();
    await expect(page.getByRole('cell', { name: /Aldric Stonehammer/ })).toBeVisible();
  });
});
