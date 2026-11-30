import { IS_AVAILABLE, IS_BANNED, IS_NOT_AVAILABLE, IS_PICKED } from './constants';

/**
 * Tap cycle: available → picked → banned → available.
 * Not-available cannot be picked (returns null); ban via long-press instead.
 */
export function nextStatusOnTap(currentStatus) {
    if (currentStatus === IS_AVAILABLE) return IS_PICKED;
    if (currentStatus === IS_PICKED) return IS_BANNED;
    if (currentStatus === IS_BANNED) return IS_AVAILABLE;
    if (currentStatus === IS_NOT_AVAILABLE) return null;
    return null;
}

/**
 * Long-press: ban if not already banned; clear banned back to available.
 * Works on available, picked, and not-available (prior ban affordance).
 */
export function nextStatusOnLongPress(currentStatus) {
    if (currentStatus === IS_BANNED) return IS_AVAILABLE;
    return IS_BANNED;
}

/**
 * Ban or clear bans for every named faction in an expansion.
 * Exclude → IS_BANNED (including former picks). Include → banned → available only.
 * @param {Record<string, { status: string }>} factions
 * @param {string[]} factionNames
 * @param {boolean} exclude
 * @returns {Record<string, { status: string }>}
 */
export function applyExpansionExclusion(factions, factionNames, exclude) {
    const next = { ...factions };
    for (const name of factionNames) {
        if (!next[name]) continue;
        if (exclude) {
            next[name] = { ...next[name], status: IS_BANNED };
        } else if (next[name].status === IS_BANNED) {
            next[name] = { ...next[name], status: IS_AVAILABLE };
        }
    }
    return next;
}

/**
 * Apply bans for every currently excluded expansion (init / reset).
 * @param {Record<string, { status: string }>} factions
 * @param {string[]} excludedIds
 * @param {(expansionId: string) => string[]} namesForExpansion
 * @returns {Record<string, { status: string }>}
 */
export function applyAllExcludedExpansions(factions, excludedIds, namesForExpansion) {
    let next = factions;
    for (const expansionId of excludedIds) {
        next = applyExpansionExclusion(next, namesForExpansion(expansionId), true);
    }
    return next;
}
