import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import App from './App';
import { STORAGE_KEY } from './sessionStorage';
import { STORAGE_KEY as EXPANSION_STORAGE_KEY } from './expansionPreferences';
import { THEME_STORAGE_KEY } from './theme';
import { FEEDBACK_URL, REACH_LAW_URL, IS_BANNED, IS_PICKED } from './constants';

async function longPressFaction(fab) {
  fireEvent.pointerDown(fab, { pointerType: 'touch', button: 0 });
  await act(async () => {
    jest.advanceTimersByTime(500);
  });
  fireEvent.pointerUp(fab);
}

function mockMatchMedia(matchesDark) {
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: query === '(prefers-color-scheme: dark)' ? matchesDark : false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }));
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.removeItem(EXPANSION_STORAGE_KEY);
  mockMatchMedia(false);
});

test('reach indicator renders with initial value', () => {
  const { container } = render(<App />);
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator).toBeInTheDocument();
  expect(indicator).toHaveTextContent('Reach: 0 / 21+');
  expect(indicator.querySelector('.reach-status')).not.toBeInTheDocument();
  expect(indicator).not.toHaveTextContent('Below target');
  expect(indicator).not.toHaveTextContent('Viable');
});

test('header has no Pick/Ban mode toggle', () => {
  render(<App />);
  expect(screen.queryByRole('button', { name: /^pick$/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^ban$/i })).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/selection mode/i)).not.toBeInTheDocument();
});

test('reach indicator is red when reach is below required', () => {
  const { container } = render(<App />);
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator.querySelector('.reach-values')).toHaveStyle({ color: '#b66969' });
});

test('reach indicator turns green when reach meets required', () => {
  const { container } = render(<App />);
  // Pick enough factions to meet the 4-player threshold of 21
  // marquise(10) + duchy(8) + hundreds(9) = 27 >= 21
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="duchy"]'));
  fireEvent.click(container.querySelector('[data-cy="hundreds"]'));
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator.querySelector('.reach-values')).toHaveStyle({ color: '#4da251' });
});

test('reach help opens explainer dialog with law link', async () => {
  const { container } = render(<App />);
  const help = container.querySelector('[data-cy="reach-help"]');
  expect(help).toBeInTheDocument();
  expect(container.querySelector('.app-header [data-cy="reach-help"]')).toBe(help);
  expect(container.querySelector('.app-footer [data-cy="reach-help"]')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /what is reach\?/i })).toBe(help);

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(help);

  const dialog = await screen.findByRole('dialog');
  expect(dialog).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /^reach$/i })).toBeInTheDocument();
  expect(dialog).toHaveTextContent(/how much presence a faction has on the board/i);
  expect(dialog).toHaveTextContent(/enough Reach across everyone at the table for a balanced game/i);
  expect(dialog).not.toHaveTextContent('Using this calculator');
  expect(dialog).not.toHaveTextContent(/Viable Reach Sum/i);

  const lawLink = screen.getByRole('link', { name: /reach targets in law of root/i });
  expect(lawLink).toHaveAttribute('href', REACH_LAW_URL);
  expect(lawLink).toHaveAttribute('target', '_blank');
  expect(lawLink).toHaveAttribute('rel', expect.stringMatching(/noopener/));
  expect(lawLink).toHaveAttribute('rel', expect.stringMatching(/noreferrer/));

  fireEvent.click(screen.getByRole('button', { name: /^close$/i }));
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

test('tap picks a faction and adds its reach to the total', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator).toHaveTextContent('Reach: 10 / 21+');
  expect(indicator.querySelector('.reach-values')).toHaveStyle({ color: '#b66969' });
});

test('tap cycles available → picked → banned → available', () => {
  const { container } = render(<App />);
  const marquise = container.querySelector('[data-cy="marquise"]');

  fireEvent.click(marquise);
  expect(marquise.querySelector('[data-cy="pick-locked"]')).toBeInTheDocument();
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 10 / 21+');

  fireEvent.click(marquise);
  expect(marquise.querySelector('[data-testid="NotInterestedOutlinedIcon"]')).toBeInTheDocument();
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 0 / 21+');

  fireEvent.click(marquise);
  expect(marquise.querySelector('[data-testid="NotInterestedOutlinedIcon"]')).not.toBeInTheDocument();
  expect(marquise.querySelector('[data-cy="pick-locked"]')).not.toBeInTheDocument();
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 0 / 21+');
});

test('long-press bans available; long-press again clears ban', async () => {
  jest.useFakeTimers();
  const { container } = render(<App />);
  const marquise = container.querySelector('[data-cy="marquise"]');

  await longPressFaction(marquise);

  expect(marquise.querySelector('[data-testid="NotInterestedOutlinedIcon"]')).toBeInTheDocument();
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 0 / 21+');

  await longPressFaction(marquise);

  expect(marquise.querySelector('[data-testid="NotInterestedOutlinedIcon"]')).not.toBeInTheDocument();
  jest.useRealTimers();
});

test('long-press can ban a grayed-out unavailable faction', async () => {
  jest.useFakeTimers();
  const { container } = render(<App />);
  // Fill all 4 player slots so remaining factions are IS_NOT_AVAILABLE
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="duchy"]'));
  fireEvent.click(container.querySelector('[data-cy="hundreds"]'));
  fireEvent.click(container.querySelector('[data-cy="eyrie"]'));

  const alliance = container.querySelector('[data-cy="alliance"]');
  expect(alliance).toHaveAttribute('aria-disabled', 'true');
  expect(alliance).toHaveStyle({
    width: 'var(--faction-fab-size-disabled)',
    opacity: '50%',
  });
  // Slot still reserves full fab geometry so disabled shrink does not collapse rows.
  expect(alliance.closest('.faction-fab-slot')).toBeTruthy();

  // Tap does not pick unavailable
  fireEvent.click(alliance);
  expect(alliance.querySelector('[data-cy="pick-locked"]')).not.toBeInTheDocument();
  expect(alliance.querySelector('[data-testid="NotInterestedOutlinedIcon"]')).not.toBeInTheDocument();

  await longPressFaction(alliance);

  expect(alliance.querySelector('[data-testid="NotInterestedOutlinedIcon"]')).toBeInTheDocument();
  expect(alliance).not.toHaveAttribute('aria-disabled');
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 34 / 21+');
  jest.useRealTimers();
});

test('defaults to 4 players selected', () => {
  const { container } = render(<App />);
  expect(screen.getByRole('button', { name: /^4 players$/i })).toHaveAttribute('aria-pressed', 'true');
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 0 / 21+');
});

test('player count options are 2–6 only', () => {
  render(<App />);
  expect(screen.queryByRole('button', { name: /^1 player$/i })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^2 players$/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^6 players$/i })).toBeInTheDocument();
  expect(screen.queryByLabelText('Bots')).not.toBeInTheDocument();
});

test('switching player count updates Law of Root reach target', () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /^2 players$/i }));
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 0 / 17+');
  fireEvent.click(screen.getByRole('button', { name: /^5 players$/i }));
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 0 / 25+');
  fireEvent.click(screen.getByRole('button', { name: /^6 players$/i }));
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 0 / 28+');
});

test('legacy clockwork session keys fall back to default player4', () => {
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
    selectedValue: '1clockwork4',
    factionStatuses: {},
  }));
  const { container } = render(<App />);
  expect(screen.getByRole('button', { name: /^4 players$/i })).toHaveAttribute('aria-pressed', 'true');
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 0 / 21+');
});

test('migrates legacy selectedValue session key to playerCountKey on write', () => {
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
    selectedValue: 'player3',
    factionStatuses: {},
  }));
  const { container } = render(<App />);
  expect(screen.getByRole('button', { name: /^3 players$/i })).toHaveAttribute('aria-pressed', 'true');
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 0 / 18+');

  fireEvent.click(screen.getByRole('button', { name: /^5 players$/i }));
  const stored = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY));
  expect(stored.playerCountKey).toBe('player5');
  expect(stored.selectedValue).toBeUndefined();
  expect(stored.isBanMode).toBeUndefined();
});

test('reset button clears picked factions and returns reach to 0', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 10 / 21+');
  fireEvent.click(screen.getByRole('button', { name: /reset/i }));
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator).toHaveTextContent('Reach: 0 / 21+');
  expect(indicator.querySelector('.reach-values')).toHaveStyle({ color: '#b66969' });
});

test('faction buttons expose accessible names', () => {
  render(<App />);
  expect(screen.getByRole('button', { name: 'Marquise' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Eyrie' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Duchy' })).toBeInTheDocument();
});

test('faction cells show always-on short catalog labels', () => {
  const { container } = render(<App />);
  const labels = Array.from(container.querySelectorAll('.faction-label')).map(
    (el) => el.textContent
  );
  expect(labels).toEqual([
    'Marquise', 'Eyrie', 'Alliance', 'Vagabond',
    'Riverfolk', 'Cult', 'Vagabond 2',
    'Corvid', 'Duchy',
    'Hundreds', 'Keepers',
    'Lilypad', 'Twilight', 'Knaves',
  ]);
  expect(labels).toHaveLength(14);
  // Visible labels are decorative; a11y name stays on the fab
  expect(container.querySelector('.faction-label')).toHaveAttribute('aria-hidden', 'true');
});

test('reach indicator has aria-live for status changes', () => {
  const { container } = render(<App />);
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator).toHaveAttribute('aria-live', 'polite');
});

test('footer is players only (no bots, no disclaimer line)', () => {
  const { container, queryByLabelText, queryByText } = render(<App />);
  expect(container.querySelector('[data-cy="disclaimer"]')).not.toBeInTheDocument();
  expect(queryByText(/Unofficial fan tool/)).not.toBeInTheDocument();
  expect(queryByLabelText('Players')).toBeInTheDocument();
  expect(queryByLabelText('Bots')).not.toBeInTheDocument();
});

test('header feedback link opens Discussions Ideas in a new tab', () => {
  const { container } = render(<App />);
  const link = container.querySelector('[data-cy="feedback-link"]');
  expect(link).toBeInTheDocument();
  expect(container.querySelector('.app-header [data-cy="feedback-link"]')).toBe(link);
  expect(link).toHaveAttribute('href', FEEDBACK_URL);
  expect(link).toHaveAttribute('aria-label', 'Leave feedback on GitHub');
  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', expect.stringMatching(/noopener/));
  expect(link).toHaveAttribute('rel', expect.stringMatching(/noreferrer/));
  expect(screen.getByRole('link', { name: /leave feedback on github/i })).toBe(link);
});

test('header splits Ideas left and theme right around Reach', () => {
  const { container } = render(<App />);
  const start = container.querySelector('.app-header-config--start');
  const end = container.querySelector('.app-header-config--end');
  const themeToggle = container.querySelector('[data-cy="theme-toggle"]');
  const feedback = container.querySelector('[data-cy="feedback-link"]');
  expect(start).toContainElement(feedback);
  expect(end).toContainElement(themeToggle);
  expect(start).not.toContainElement(themeToggle);
  expect(end).not.toContainElement(feedback);
  expect(container.querySelector('.app-footer [data-cy="theme-toggle"]')).not.toBeInTheDocument();
  expect(container.querySelector('.app-footer [data-cy="feedback-link"]')).not.toBeInTheDocument();
});

test('fill and reset live in the footer bottom-right actions', () => {
  const { container } = render(<App />);
  const actions = container.querySelector('.app-footer-actions');
  const fill = container.querySelector('[data-cy="random-fill"]');
  const reset = screen.getByRole('button', { name: /^reset$/i });
  expect(actions).toBeInTheDocument();
  expect(actions).toContainElement(fill);
  expect(actions).toContainElement(reset);
  expect(container.querySelector('.app-header [data-cy="random-fill"]')).not.toBeInTheDocument();
  expect(container.querySelector('.app-footer .player-count-bar')).toBeInTheDocument();
  expect(container.querySelector('.app-footer .player-count-label')).toBeInTheDocument();
});

test('vagabond2 stays unavailable until vagabond1 is picked', () => {
  const { container } = render(<App />);
  const vagabond2 = container.querySelector('[data-cy="vagabond2"]');
  // Unavailable keeps pointer events for long-press ban; blocked via aria + gray-out.
  expect(vagabond2).toHaveAttribute('aria-disabled', 'true');

  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="vagabond1"]'));
  expect(container.querySelector('[data-cy="vagabond1"]')).not.toHaveAttribute('aria-disabled');
  expect(container.querySelector('[data-cy="vagabond2"]')).not.toHaveAttribute('aria-disabled');

  fireEvent.click(container.querySelector('[data-cy="vagabond2"]'));
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 17 / 21+');
});

test('picking a vagabond makes knaves unavailable', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="vagabond1"]'));

  const knaves = container.querySelector('[data-cy="knaves"]');
  expect(knaves).toHaveAttribute('aria-disabled', 'true');
});

test('picking knaves makes both vagabonds unavailable', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="knaves"]'));

  expect(container.querySelector('[data-cy="vagabond1"]')).toHaveAttribute('aria-disabled', 'true');
  expect(container.querySelector('[data-cy="vagabond2"]')).toHaveAttribute('aria-disabled', 'true');
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 4 / 21+');
});

test('Homeland factions contribute their catalog reach', () => {
  const { container } = render(<App />);
  // lilypad(7) + twilight(4) + knaves(4) = 15
  fireEvent.click(container.querySelector('[data-cy="lilypad"]'));
  fireEvent.click(container.querySelector('[data-cy="twilight"]'));
  fireEvent.click(container.querySelector('[data-cy="knaves"]'));
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 15 / 21+');
});

test('sessionStorage restores picks, bans, and player selection', () => {
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
    playerCountKey: 'player3',
    isBanMode: true,
    factionStatuses: {
      marquise: IS_PICKED,
      alliance: IS_BANNED,
    },
    seatByFaction: { marquise: 1 },
  }));

  const { container } = render(<App />);
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 10 / 18+');
  expect(screen.queryByRole('button', { name: /^ban$/i })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^3 players$/i })).toHaveAttribute('aria-pressed', 'true');
  expect(container.querySelector('[data-cy="alliance"]')
    .querySelector('[data-testid="NotInterestedOutlinedIcon"]')).toBeInTheDocument();
  expect(container.querySelector('[data-cy="faction-cell-marquise"] [data-cy="player-seat"]'))
    .toHaveTextContent('P1');

  // Legacy isBanMode is dropped on the next session write
  fireEvent.click(screen.getByRole('button', { name: /^4 players$/i }));
  const stored = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY));
  expect(stored.isBanMode).toBeUndefined();
  expect(stored.factionStatuses.marquise).toBe(IS_PICKED);
  expect(stored.seatByFaction).toEqual({ marquise: 1 });
  expect(stored.pickOrder).toBeUndefined();
});

test('reset clears persisted faction picks and bans', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  // Second tap bans
  fireEvent.click(container.querySelector('[data-cy="alliance"]'));
  fireEvent.click(container.querySelector('[data-cy="alliance"]'));

  const before = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY));
  expect(before.factionStatuses.marquise).toBe(IS_PICKED);
  expect(before.factionStatuses.alliance).toBe(IS_BANNED);
  expect(before.seatByFaction).toEqual({ marquise: 1 });

  fireEvent.click(screen.getByRole('button', { name: /reset/i }));
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 0 / 21+');

  const after = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY));
  expect(after.factionStatuses).toEqual({});
  expect(after.seatByFaction).toEqual({});
  expect(after.fillGeneratedNames).toEqual([]);
  expect(after.isBanMode).toBeUndefined();
});

test('default theme preference is system; OS dark opens dark', () => {
  mockMatchMedia(true);
  const { container } = render(<App />);
  expect(container.querySelector('[data-theme="dark"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: system/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: system/i }))
    .toHaveAttribute('data-theme-preference', 'system');
  expect(window.sessionStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
});

test('default theme preference is system; OS light opens light', () => {
  mockMatchMedia(false);
  const { container } = render(<App />);
  expect(container.querySelector('[data-theme="light"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: system/i })).toBeInTheDocument();
});

test('theme toggle cycles system → light → dark → system and persists', () => {
  mockMatchMedia(false);
  const { container } = render(<App />);
  expect(container.querySelector('[data-theme="light"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: system/i }))
    .toHaveAttribute('data-theme-preference', 'system');

  fireEvent.click(screen.getByRole('button', { name: /theme: system/i }));
  expect(container.querySelector('[data-theme="light"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: light/i }))
    .toHaveAttribute('data-theme-preference', 'light');
  expect(window.sessionStorage.getItem(THEME_STORAGE_KEY)).toBe('light');

  fireEvent.click(screen.getByRole('button', { name: /theme: light/i }));
  expect(container.querySelector('[data-theme="dark"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: dark/i }))
    .toHaveAttribute('data-theme-preference', 'dark');
  expect(window.sessionStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

  fireEvent.click(screen.getByRole('button', { name: /theme: dark/i }));
  expect(container.querySelector('[data-theme="light"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: system/i }))
    .toHaveAttribute('data-theme-preference', 'system');
  expect(window.sessionStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
});

test('stored theme preference survives remount within the session', () => {
  mockMatchMedia(false);
  window.sessionStorage.setItem(THEME_STORAGE_KEY, 'dark');
  const { container, unmount } = render(<App />);
  expect(container.querySelector('[data-theme="dark"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: dark/i })).toBeInTheDocument();

  unmount();
  const again = render(<App />);
  expect(again.container.querySelector('[data-theme="dark"]')).toBeInTheDocument();
  expect(window.sessionStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
});

function isPickedFab(el) {
  return Boolean(
    el.querySelector('[data-testid="CheckCircleOutlineIcon"]')
    || el.querySelector('[data-testid="CheckCircleIcon"]')
    || el.querySelector('[data-cy="pick-fill"]')
    || el.querySelector('[data-cy="pick-locked"]')
  );
}

function isFactionFabCy(cy) {
  if (!cy) return false;
  if (
    cy === 'reach-indicator'
    || cy === 'reach-help'
    || cy === 'theme-toggle'
    || cy === 'random-fill'
    || cy === 'feedback-link'
    || cy === 'pick-fill'
    || cy === 'pick-locked'
    || cy === 'player-seat'
  ) {
    return false;
  }
  // Cell wrapper / expansion chrome — only count the Fab data-cy={faction.name}.
  if (cy.startsWith('faction-cell-')) return false;
  if (cy.startsWith('expansion-') || cy.startsWith('exclude-')) return false;
  return true;
}

function countPicked(container) {
  return Array.from(container.querySelectorAll('[data-cy]')).filter((el) => {
    const cy = el.getAttribute('data-cy');
    if (!isFactionFabCy(cy)) return false;
    return isPickedFab(el);
  }).length;
}

function pickedFactionNames(container) {
  return Array.from(container.querySelectorAll('[data-cy]'))
    .filter((el) => {
      const cy = el.getAttribute('data-cy');
      if (!isFactionFabCy(cy)) return false;
      return isPickedFab(el);
    })
    .map((el) => el.getAttribute('data-cy'));
}

test('random fill: empty board fills exactly Players with reach met', () => {
  const { container } = render(<App />);
  const fillBtn = screen.getByRole('button', { name: /fill random factions/i });
  expect(fillBtn).not.toBeDisabled();

  fireEvent.click(fillBtn);

  expect(countPicked(container)).toBe(4);
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator.querySelector('.reach-values')).toHaveStyle({ color: '#4da251' });
  const reachMatch = indicator.textContent.match(/Reach:\s*(\d+)/);
  expect(Number(reachMatch[1])).toBeGreaterThanOrEqual(21);
});

test('random fill: keeps locked picks and only fills remaining seats', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="duchy"]'));

  fireEvent.click(screen.getByRole('button', { name: /fill random factions/i }));

  const picked = pickedFactionNames(container);
  expect(picked).toHaveLength(4);
  expect(picked).toContain('marquise');
  expect(picked).toContain('duchy');
  expect(container.querySelector('[data-cy="reach-indicator"] .reach-values'))
    .toHaveStyle({ color: '#4da251' });
});

test('random fill: respects bans', async () => {
  jest.useFakeTimers();
  const { container } = render(<App />);
  for (const name of ['marquise', 'hundreds']) {
    await longPressFaction(container.querySelector(`[data-cy="${name}"]`));
  }
  jest.useRealTimers();

  fireEvent.click(screen.getByRole('button', { name: /fill random factions/i }));

  const picked = pickedFactionNames(container);
  expect(picked).toHaveLength(4);
  expect(picked).not.toContain('marquise');
  expect(picked).not.toContain('hundreds');
  expect(container.querySelector('[data-cy="marquise"]')
    .querySelector('[data-testid="NotInterestedOutlinedIcon"]')).toBeInTheDocument();
});

test('random fill: disabled with reason when no valid spread', async () => {
  jest.useFakeTimers();
  const { container } = render(<App />);
  // Ban enough high-reach factions that 4p / 21+ is impossible
  for (const name of [
    'marquise', 'hundreds', 'duchy', 'keepers', 'eyrie', 'lilypad',
    'riverfolk', 'vagabond1', 'twilight', 'knaves',
  ]) {
    await longPressFaction(container.querySelector(`[data-cy="${name}"]`));
  }
  jest.useRealTimers();

  const fillBtn = screen.getByRole('button', { name: /fill random factions/i });
  expect(fillBtn).toBeDisabled();
  expect(fillBtn).toHaveAttribute('title', expect.stringMatching(/no valid faction spread/i));
});

test('reset after random fill clears to empty starting board', () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /fill random factions/i }));
  expect(countPicked(container)).toBe(4);
  expect(container.querySelector('[data-cy="reach-indicator"] .reach-values'))
    .toHaveStyle({ color: '#4da251' });

  fireEvent.click(screen.getByRole('button', { name: /reset/i }));

  expect(countPicked(container)).toBe(0);
  expect(container.querySelectorAll('[data-testid="NotInterestedOutlinedIcon"]')).toHaveLength(0);
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator).toHaveTextContent('Reach: 0 / 21+');
  expect(indicator.querySelector('.reach-values')).toHaveStyle({ color: '#b66969' });
  // Reset must not re-fire a prior fill (no remount/id protocol).
  expect(container.querySelectorAll('[data-cy="pick-fill"]')).toHaveLength(0);
  expect(container.querySelectorAll('[data-cy="pick-locked"]')).toHaveLength(0);
});

test('reset then fill works again without leftover picks', () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /fill random factions/i }));
  expect(countPicked(container)).toBe(4);

  fireEvent.click(screen.getByRole('button', { name: /reset/i }));
  expect(countPicked(container)).toBe(0);

  const fillBtn = screen.getByRole('button', { name: /fill random factions/i });
  expect(fillBtn).not.toBeDisabled();
  fireEvent.click(fillBtn);
  expect(countPicked(container)).toBe(4);
  expect(container.querySelector('[data-cy="reach-indicator"] .reach-values'))
    .toHaveStyle({ color: '#4da251' });
});

test('human picks use solid check; fill picks use outline check', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  expect(container.querySelector('[data-cy="marquise"] [data-cy="pick-locked"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Marquise, Player 1 (locked)' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /fill random factions/i }));

  expect(container.querySelector('[data-cy="marquise"] [data-cy="pick-locked"]')).toBeInTheDocument();
  expect(container.querySelectorAll('[data-cy="pick-fill"]').length).toBe(3);
  expect(container.querySelectorAll('[data-cy="pick-locked"]').length).toBe(1);
  expect(countPicked(container)).toBe(4);
});

test('picked factions show live player seats; unpick does not renumber others', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="eyrie"]'));

  const marquiseSeat = container.querySelector('[data-cy="faction-cell-marquise"] [data-cy="player-seat"]');
  const eyrieSeat = container.querySelector('[data-cy="faction-cell-eyrie"] [data-cy="player-seat"]');
  expect(marquiseSeat).toHaveTextContent('P1');
  expect(eyrieSeat).toHaveTextContent('P2');
  expect(screen.getByRole('button', { name: 'Marquise, Player 1 (locked)' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Eyrie, Player 2 (locked)' })).toBeInTheDocument();

  // Unpick P1 (tap → ban): P2 stays P2; hole can be reclaimed later
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  expect(container.querySelector('[data-cy="faction-cell-marquise"] [data-cy="player-seat"]'))
    .not.toBeInTheDocument();
  expect(container.querySelector('[data-cy="faction-cell-eyrie"] [data-cy="player-seat"]'))
    .toHaveTextContent('P2');
  expect(screen.getByRole('button', { name: 'Eyrie, Player 2 (locked)' })).toBeInTheDocument();

  const stored = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY));
  expect(stored.seatByFaction).toEqual({ eyrie: 2 });

  // New pick reclaims the lowest free seat (P1)
  fireEvent.click(container.querySelector('[data-cy="duchy"]'));
  expect(container.querySelector('[data-cy="faction-cell-duchy"] [data-cy="player-seat"]'))
    .toHaveTextContent('P1');
  expect(container.querySelector('[data-cy="faction-cell-eyrie"] [data-cy="player-seat"]'))
    .toHaveTextContent('P2');
});

test('sessionStorage restores stable seats', () => {
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
    playerCountKey: 'player4',
    factionStatuses: {
      eyrie: IS_PICKED,
      marquise: IS_PICKED,
    },
    seatByFaction: { eyrie: 1, marquise: 2 },
  }));

  const { container } = render(<App />);
  expect(container.querySelector('[data-cy="faction-cell-eyrie"] [data-cy="player-seat"]'))
    .toHaveTextContent('P1');
  expect(container.querySelector('[data-cy="faction-cell-marquise"] [data-cy="player-seat"]'))
    .toHaveTextContent('P2');
});

test('legacy pickOrder array migrates to seats', () => {
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
    playerCountKey: 'player4',
    factionStatuses: {
      eyrie: IS_PICKED,
      marquise: IS_PICKED,
    },
    pickOrder: ['eyrie', 'marquise'],
  }));

  const { container } = render(<App />);
  expect(container.querySelector('[data-cy="faction-cell-eyrie"] [data-cy="player-seat"]'))
    .toHaveTextContent('P1');
  expect(container.querySelector('[data-cy="faction-cell-marquise"] [data-cy="player-seat"]'))
    .toHaveTextContent('P2');
});

test('legacy session without seats derives from catalog order of picks', () => {
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
    playerCountKey: 'player4',
    factionStatuses: {
      eyrie: IS_PICKED,
      marquise: IS_PICKED,
    },
  }));

  const { container } = render(<App />);
  // Catalog order: marquise before eyrie
  expect(container.querySelector('[data-cy="faction-cell-marquise"] [data-cy="player-seat"]'))
    .toHaveTextContent('P1');
  expect(container.querySelector('[data-cy="faction-cell-eyrie"] [data-cy="player-seat"]'))
    .toHaveTextContent('P2');
});

test('reset clears persisted seats', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="eyrie"]'));
  expect(JSON.parse(window.sessionStorage.getItem(STORAGE_KEY)).seatByFaction).toEqual({
    marquise: 1,
    eyrie: 2,
  });

  fireEvent.click(screen.getByRole('button', { name: /reset/i }));
  expect(JSON.parse(window.sessionStorage.getItem(STORAGE_KEY)).seatByFaction).toEqual({});
  expect(container.querySelectorAll('[data-cy="player-seat"]')).toHaveLength(0);
});

test('sessionStorage restores fill-generated picks as unlocked (outline)', () => {
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
    playerCountKey: 'player4',
    factionStatuses: {
      marquise: IS_PICKED,
      eyrie: IS_PICKED,
      duchy: IS_PICKED,
      hundreds: IS_PICKED,
    },
    seatByFaction: { marquise: 1, eyrie: 2, duchy: 3, hundreds: 4 },
    fillGeneratedNames: ['eyrie', 'duchy', 'hundreds'],
  }));

  const { container } = render(<App />);
  expect(container.querySelector('[data-cy="marquise"] [data-cy="pick-locked"]')).toBeInTheDocument();
  expect(container.querySelector('[data-cy="eyrie"] [data-cy="pick-fill"]')).toBeInTheDocument();
  expect(container.querySelector('[data-cy="duchy"] [data-cy="pick-fill"]')).toBeInTheDocument();
  expect(container.querySelector('[data-cy="hundreds"] [data-cy="pick-fill"]')).toBeInTheDocument();
  expect(container.querySelectorAll('[data-cy="pick-locked"]')).toHaveLength(1);
  expect(container.querySelectorAll('[data-cy="pick-fill"]')).toHaveLength(3);
});

test('random fill persists fillGeneratedNames for refresh', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(screen.getByRole('button', { name: /fill random factions/i }));

  const stored = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY));
  expect(stored.fillGeneratedNames).toHaveLength(3);
  expect(stored.fillGeneratedNames).not.toContain('marquise');
  expect(stored.factionStatuses.marquise).toBe(IS_PICKED);
  for (const name of stored.fillGeneratedNames) {
    expect(stored.factionStatuses[name]).toBe(IS_PICKED);
  }
});

test('expansion sections render with Exclude controls (Base has none)', () => {
  const { container } = render(<App />);
  expect(container.querySelector('[data-cy="expansion-base"]')).toBeInTheDocument();
  expect(container.querySelector('[data-cy="exclude-base"]')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /exclude marauder expansion/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /exclude homeland expansion/i })).toBeInTheDocument();
});

test('exclude expansion bans all of its factions and persists preference', () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /exclude marauder expansion/i }));

  expect(container.querySelector('[data-cy="hundreds"] [data-testid="NotInterestedOutlinedIcon"]'))
    .toBeInTheDocument();
  expect(container.querySelector('[data-cy="keepers"] [data-testid="NotInterestedOutlinedIcon"]'))
    .toBeInTheDocument();
  expect(screen.getByRole('button', { name: /include marauder expansion/i })).toBeInTheDocument();

  const prefs = JSON.parse(window.localStorage.getItem(EXPANSION_STORAGE_KEY));
  expect(prefs).toEqual(['marauder']);

  const session = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY));
  expect(session.factionStatuses.hundreds).toBe(IS_BANNED);
  expect(session.factionStatuses.keepers).toBe(IS_BANNED);
});

test('include expansion clears those bans', () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /exclude underworld expansion/i }));
  fireEvent.click(screen.getByRole('button', { name: /include underworld expansion/i }));

  expect(container.querySelector('[data-cy="duchy"] [data-testid="NotInterestedOutlinedIcon"]'))
    .not.toBeInTheDocument();
  expect(container.querySelector('[data-cy="corvid"] [data-testid="NotInterestedOutlinedIcon"]'))
    .not.toBeInTheDocument();
  expect(JSON.parse(window.localStorage.getItem(EXPANSION_STORAGE_KEY) || '[]')).toEqual([]);
});

test('reset clears picks but re-applies excluded expansion bans', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(screen.getByRole('button', { name: /exclude homeland expansion/i }));
  fireEvent.click(screen.getByRole('button', { name: /reset/i }));

  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 0 / 21+');
  expect(container.querySelector('[data-cy="marquise"] [data-cy="pick-locked"]')).not.toBeInTheDocument();
  expect(container.querySelector('[data-cy="lilypad"] [data-testid="NotInterestedOutlinedIcon"]'))
    .toBeInTheDocument();
  expect(container.querySelector('[data-cy="knaves"] [data-testid="NotInterestedOutlinedIcon"]'))
    .toBeInTheDocument();
  expect(JSON.parse(window.localStorage.getItem(EXPANSION_STORAGE_KEY))).toEqual(['homeland']);
});

test('unbanning a faction clears its expansion from excluded preferences', () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /exclude marauder expansion/i }));
  fireEvent.click(container.querySelector('[data-cy="hundreds"]'));

  expect(container.querySelector('[data-cy="hundreds"] [data-testid="NotInterestedOutlinedIcon"]'))
    .not.toBeInTheDocument();
  expect(JSON.parse(window.localStorage.getItem(EXPANSION_STORAGE_KEY) || '[]')).toEqual([]);
  expect(screen.getByRole('button', { name: /exclude marauder expansion/i })).toBeInTheDocument();
});
