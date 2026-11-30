import {
  EXCLUDABLE_IDS,
  STORAGE_KEY,
  isExpansionExcluded,
  loadExcludedExpansions,
  saveExcludedExpansions,
  setExpansionExcluded,
} from './expansionPreferences';

beforeEach(() => {
  window.localStorage.clear();
});

describe('expansionPreferences', () => {
  test('defaults to empty', () => {
    expect(loadExcludedExpansions()).toEqual([]);
  });

  test('round-trips excludable ids only', () => {
    saveExcludedExpansions(['marauder', 'base', 'homeland', 'nope']);
    expect(loadExcludedExpansions()).toEqual(['marauder', 'homeland']);
  });

  test('setExpansionExcluded adds and removes', () => {
    expect(setExpansionExcluded([], 'riverfolk', true)).toEqual(['riverfolk']);
    expect(setExpansionExcluded(['riverfolk', 'marauder'], 'riverfolk', false)).toEqual([
      'marauder',
    ]);
    expect(setExpansionExcluded([], 'base', true)).toEqual([]);
  });

  test('isExpansionExcluded', () => {
    expect(isExpansionExcluded(['homeland'], 'homeland')).toBe(true);
    expect(isExpansionExcluded(['homeland'], 'marauder')).toBe(false);
  });

  test('STORAGE_KEY and EXCLUDABLE_IDS are stable', () => {
    expect(STORAGE_KEY).toBe('root-reach-calculator-expansions');
    expect(EXCLUDABLE_IDS.has('marauder')).toBe(true);
    expect(EXCLUDABLE_IDS.has('base')).toBe(false);
  });
});
