import { IS_AVAILABLE, IS_BANNED, IS_NOT_AVAILABLE, IS_PICKED } from './constants';
import {
  applyAllExcludedExpansions,
  applyExpansionExclusion,
  nextStatusOnLongPress,
  nextStatusOnTap,
} from './factionSelection';

describe('nextStatusOnTap', () => {
  test('cycles available → picked → banned → available', () => {
    expect(nextStatusOnTap(IS_AVAILABLE)).toBe(IS_PICKED);
    expect(nextStatusOnTap(IS_PICKED)).toBe(IS_BANNED);
    expect(nextStatusOnTap(IS_BANNED)).toBe(IS_AVAILABLE);
  });

  test('does not pick not-available (illegal)', () => {
    expect(nextStatusOnTap(IS_NOT_AVAILABLE)).toBeNull();
  });

  test('unknown status is a no-op', () => {
    expect(nextStatusOnTap('SOMETHING_ELSE')).toBeNull();
  });
});

describe('nextStatusOnLongPress', () => {
  test('bans available, picked, and not-available', () => {
    expect(nextStatusOnLongPress(IS_AVAILABLE)).toBe(IS_BANNED);
    expect(nextStatusOnLongPress(IS_PICKED)).toBe(IS_BANNED);
    expect(nextStatusOnLongPress(IS_NOT_AVAILABLE)).toBe(IS_BANNED);
  });

  test('clears banned back to available', () => {
    expect(nextStatusOnLongPress(IS_BANNED)).toBe(IS_AVAILABLE);
  });
});

describe('applyExpansionExclusion', () => {
  test('exclude bans every named faction including picks', () => {
    const factions = {
      hundreds: { status: IS_PICKED },
      keepers: { status: IS_AVAILABLE },
      eyrie: { status: IS_AVAILABLE },
    };
    const next = applyExpansionExclusion(factions, ['hundreds', 'keepers'], true);
    expect(next.hundreds.status).toBe(IS_BANNED);
    expect(next.keepers.status).toBe(IS_BANNED);
    expect(next.eyrie.status).toBe(IS_AVAILABLE);
  });

  test('include clears bans only', () => {
    const factions = {
      hundreds: { status: IS_BANNED },
      keepers: { status: IS_PICKED },
    };
    const next = applyExpansionExclusion(factions, ['hundreds', 'keepers'], false);
    expect(next.hundreds.status).toBe(IS_AVAILABLE);
    expect(next.keepers.status).toBe(IS_PICKED);
  });
});

describe('applyAllExcludedExpansions', () => {
  test('applies bans for each excluded id', () => {
    const factions = {
      hundreds: { status: IS_AVAILABLE },
      keepers: { status: IS_AVAILABLE },
      lilypad: { status: IS_AVAILABLE },
    };
    const next = applyAllExcludedExpansions(
      factions,
      ['marauder'],
      (id) => (id === 'marauder' ? ['hundreds', 'keepers'] : [])
    );
    expect(next.hundreds.status).toBe(IS_BANNED);
    expect(next.keepers.status).toBe(IS_BANNED);
    expect(next.lilypad.status).toBe(IS_AVAILABLE);
  });
});
