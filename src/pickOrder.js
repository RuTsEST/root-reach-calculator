import { FACTION_CATALOG } from './data/factions';
import { IS_PICKED } from './constants';

const CATALOG_NAMES = Object.keys(FACTION_CATALOG);

/**
 * Fisher–Yates shuffle. `rng` is () => [0,1) (injectable for tests).
 * @param {string[]} items
 * @param {() => number} [rng]
 * @returns {string[]}
 */
export function shuffleNames(items, rng = Math.random) {
    const next = items.slice();
    for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = next[i];
        next[i] = next[j];
        next[j] = tmp;
    }
    return next;
}

/**
 * Lowest positive integer seat not already used.
 * @param {Record<string, number>} seats
 * @returns {number}
 */
export function lowestFreeSeat(seats) {
    const used = new Set(Object.values(seats));
    let seat = 1;
    while (used.has(seat)) seat += 1;
    return seat;
}

/**
 * Assign the lowest free seat to a newly picked faction. No-op if already seated.
 * Other players keep their seat numbers.
 * @param {Record<string, number>} seats
 * @param {string} factionName
 * @returns {Record<string, number>}
 */
export function assignSeat(seats, factionName) {
    if (seats[factionName] != null) return seats;
    return { ...seats, [factionName]: lowestFreeSeat(seats) };
}

/**
 * Free a faction's seat without renumbering anyone else.
 * @param {Record<string, number>} seats
 * @param {string} factionName
 * @returns {Record<string, number>}
 */
export function releaseSeat(seats, factionName) {
    if (seats[factionName] == null) return seats;
    const next = { ...seats };
    delete next[factionName];
    return next;
}

/**
 * Update seats when a faction's status changes via tap/long-press.
 * @param {Record<string, number>} seats
 * @param {string} factionName
 * @param {string|null} nextStatus
 * @param {string} prevStatus
 * @returns {Record<string, number>}
 */
export function applyStatusToSeats(seats, factionName, nextStatus, prevStatus) {
    if (nextStatus === IS_PICKED && prevStatus !== IS_PICKED) {
        return assignSeat(seats, factionName);
    }
    if (prevStatus === IS_PICKED && nextStatus !== IS_PICKED) {
        return releaseSeat(seats, factionName);
    }
    return seats;
}

/**
 * Collect the next `count` unused positive seat numbers.
 * @param {Record<string, number>} seats
 * @param {number} count
 * @returns {number[]}
 */
export function freeSeatNumbers(seats, count) {
    const used = new Set(Object.values(seats));
    const free = [];
    for (let s = 1; free.length < count; s += 1) {
        if (!used.has(s)) free.push(s);
    }
    return free;
}

/**
 * After a random fill: drop previous fill-generated seats, assign new fill names
 * onto free seat numbers (shuffled) so grid/catalog order does not bias seats.
 * Locked (manual) picks keep their seat numbers; holes from unpicked seats are reused.
 * @param {Record<string, number>} seats
 * @param {string[]} previousFillNames
 * @param {string[]} newFillNames
 * @param {() => number} [rng]
 * @returns {Record<string, number>}
 */
export function applyFillToSeats(
    seats,
    previousFillNames,
    newFillNames,
    rng = Math.random
) {
    const next = { ...seats };
    for (const name of previousFillNames) {
        delete next[name];
    }

    const keptSet = new Set(Object.keys(next));
    const toAssign = newFillNames.filter((name) => !keptSet.has(name));
    const freeSeats = freeSeatNumbers(next, toAssign.length);
    const shuffledNames = shuffleNames(toAssign, rng);

    shuffledNames.forEach((name, i) => {
        next[name] = freeSeats[i];
    });
    return next;
}

/**
 * Validate / repair seat map against currently picked names.
 * Accepts a seat map, or a legacy pickOrder string[] (index+1 → seat).
 * Missing picks get the lowest free seats in catalog order.
 * @param {unknown} rawSeatsOrOrder
 * @param {string[]} pickedNames
 * @param {string[]} [knownNames]
 * @returns {Record<string, number>}
 */
export function normalizeSeats(rawSeatsOrOrder, pickedNames, knownNames = CATALOG_NAMES) {
    const knownSet = new Set(knownNames);
    const pickedSet = new Set(pickedNames);
    const seats = {};
    const usedSeatNums = new Set();

    const tryAssign = (name, seat) => {
        if (typeof name !== 'string' || !knownSet.has(name) || !pickedSet.has(name)) return;
        if (seats[name] != null) return;
        if (typeof seat !== 'number' || !Number.isInteger(seat) || seat < 1) return;
        if (usedSeatNums.has(seat)) return;
        seats[name] = seat;
        usedSeatNums.add(seat);
    };

    if (Array.isArray(rawSeatsOrOrder)) {
        // Legacy pickOrder: position implies seat (compact list).
        rawSeatsOrOrder.forEach((name, index) => tryAssign(name, index + 1));
    } else if (rawSeatsOrOrder && typeof rawSeatsOrOrder === 'object') {
        for (const [name, seat] of Object.entries(rawSeatsOrOrder)) {
            tryAssign(name, seat);
        }
    }

    for (const name of knownNames) {
        if (pickedSet.has(name) && seats[name] == null) {
            let seat = 1;
            while (usedSeatNums.has(seat)) seat += 1;
            seats[name] = seat;
            usedSeatNums.add(seat);
        }
    }

    return seats;
}

/**
 * 1-based seat for a faction, or null if unassigned.
 * @param {Record<string, number>} seats
 * @param {string} factionName
 * @returns {number|null}
 */
export function playerNumberFor(seats, factionName) {
    const seat = seats[factionName];
    return typeof seat === 'number' ? seat : null;
}
