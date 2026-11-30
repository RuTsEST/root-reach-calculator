const STORAGE_KEY = 'root-reach-calculator-expansions';

const EXCLUDABLE_IDS = new Set(['riverfolk', 'underworld', 'marauder', 'homeland']);

/**
 * @returns {string[]}
 */
export function loadExcludedExpansions() {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(
            (id) => typeof id === 'string' && EXCLUDABLE_IDS.has(id)
        );
    } catch {
        return [];
    }
}

/**
 * @param {string[]} excludedIds
 */
export function saveExcludedExpansions(excludedIds) {
    try {
        const next = excludedIds.filter((id) => EXCLUDABLE_IDS.has(id));
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
        // Ignore quota / private-mode failures
    }
}

export function isExpansionExcluded(excludedIds, expansionId) {
    return excludedIds.includes(expansionId);
}

export function setExpansionExcluded(excludedIds, expansionId, excluded) {
    if (!EXCLUDABLE_IDS.has(expansionId)) return excludedIds.slice();
    const set = new Set(excludedIds);
    if (excluded) set.add(expansionId);
    else set.delete(expansionId);
    return Array.from(set);
}

export { STORAGE_KEY, EXCLUDABLE_IDS };
