const STORAGE_KEY = 'root-reach-calculator-session';

const DEFAULT_SESSION = {
    playerCountKey: 'player4',
    factionStatuses: {},
    seatByFaction: {},
    fillGeneratedNames: [],
};

function readPlayerCountKey(parsed) {
    if (typeof parsed.playerCountKey === 'string') return parsed.playerCountKey;
    // Migrate legacy selectedValue from earlier sessions.
    if (typeof parsed.selectedValue === 'string') return parsed.selectedValue;
    return DEFAULT_SESSION.playerCountKey;
}

function readNameList(parsed, key) {
    if (!Array.isArray(parsed[key])) return [];
    return parsed[key].filter((name) => typeof name === 'string');
}

/**
 * Prefer seatByFaction map; fall back to legacy pickOrder / array forms (caller normalizes).
 * @returns {Record<string, number>|string[]}
 */
function readSeatsOrLegacyOrder(parsed) {
    if (parsed.seatByFaction && typeof parsed.seatByFaction === 'object' && !Array.isArray(parsed.seatByFaction)) {
        const seats = {};
        for (const [name, seat] of Object.entries(parsed.seatByFaction)) {
            if (typeof name === 'string' && typeof seat === 'number' && Number.isInteger(seat) && seat >= 1) {
                seats[name] = seat;
            }
        }
        return seats;
    }
    // Legacy compact pick order (or a mis-saved array under seatByFaction).
    if (Array.isArray(parsed.seatByFaction)) {
        return parsed.seatByFaction.filter((name) => typeof name === 'string');
    }
    if (Array.isArray(parsed.pickOrder)) {
        return parsed.pickOrder.filter((name) => typeof name === 'string');
    }
    return {};
}

export function loadSession() {
    try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY);
        if (!raw) {
            return {
                ...DEFAULT_SESSION,
                seatByFaction: {},
                fillGeneratedNames: [],
            };
        }
        const parsed = JSON.parse(raw);
        return {
            playerCountKey: readPlayerCountKey(parsed),
            factionStatuses:
                parsed.factionStatuses && typeof parsed.factionStatuses === 'object'
                    ? parsed.factionStatuses
                    : {},
            // May be a map or legacy string[] — normalizeSeats handles both.
            seatByFaction: readSeatsOrLegacyOrder(parsed),
            fillGeneratedNames: readNameList(parsed, 'fillGeneratedNames'),
        };
    } catch {
        return {
            ...DEFAULT_SESSION,
            seatByFaction: {},
            fillGeneratedNames: [],
        };
    }
}

export function saveSession(partial) {
    try {
        const current = loadSession();
        const next = { ...current, ...partial };
        // Persist only the new key; drop legacy selectedValue / isBanMode / pickOrder on write.
        delete next.selectedValue;
        delete next.isBanMode;
        delete next.pickOrder;
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
        // Ignore quota / private-mode failures
    }
}

export function clearSession() {
    try {
        window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
        // Ignore
    }
}

export { STORAGE_KEY, DEFAULT_SESSION };
