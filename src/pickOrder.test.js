import { IS_AVAILABLE, IS_BANNED, IS_PICKED } from './constants';
import {
    applyFillToSeats,
    applyStatusToSeats,
    assignSeat,
    freeSeatNumbers,
    lowestFreeSeat,
    normalizeSeats,
    playerNumberFor,
    releaseSeat,
    shuffleNames,
} from './pickOrder';

describe('stable seat helpers', () => {
    test('assignSeat uses lowest free seat and does not renumber others', () => {
        expect(assignSeat({}, 'marquise')).toEqual({ marquise: 1 });
        expect(assignSeat({ marquise: 1 }, 'eyrie')).toEqual({ marquise: 1, eyrie: 2 });
        // Hole at seat 1: new pick reclaims P1, P2 stays P2
        expect(assignSeat({ eyrie: 2 }, 'duchy')).toEqual({ eyrie: 2, duchy: 1 });
        expect(assignSeat({ marquise: 1 }, 'marquise')).toEqual({ marquise: 1 });
    });

    test('releaseSeat frees a seat without renumbering others', () => {
        expect(releaseSeat({ marquise: 1, eyrie: 2, duchy: 3 }, 'marquise')).toEqual({
            eyrie: 2,
            duchy: 3,
        });
        expect(releaseSeat({ marquise: 1 }, 'eyrie')).toEqual({ marquise: 1 });
    });

    test('applyStatusToSeats assigns on pick and releases when leaving pick', () => {
        expect(
            applyStatusToSeats({ marquise: 1 }, 'eyrie', IS_PICKED, IS_AVAILABLE)
        ).toEqual({ marquise: 1, eyrie: 2 });
        expect(
            applyStatusToSeats({ marquise: 1, eyrie: 2 }, 'marquise', IS_BANNED, IS_PICKED)
        ).toEqual({ eyrie: 2 });
        expect(
            applyStatusToSeats({ marquise: 1 }, 'eyrie', IS_BANNED, IS_AVAILABLE)
        ).toEqual({ marquise: 1 });
    });

    test('applyFillToSeats keeps locked seats and randomly maps fill onto free seats', () => {
        const rng = () => 0;
        const seats = applyFillToSeats(
            { marquise: 1, corvid: 2, alliance: 3 },
            ['corvid', 'alliance'],
            ['duchy', 'hundreds'],
            rng
        );
        expect(seats.marquise).toBe(1);
        // rng=0 reverses ['duchy','hundreds'] → hundreds then duchy onto free [2,3]
        expect(seats.hundreds).toBe(2);
        expect(seats.duchy).toBe(3);
        expect(seats.corvid).toBeUndefined();
        expect(seats.alliance).toBeUndefined();
    });

    test('applyFillToSeats reuses holes from unpicked seats', () => {
        // P1 vacated; locked P2/P3; fill one → should take seat 1
        const seats = applyFillToSeats(
            { eyrie: 2, duchy: 3 },
            [],
            ['marquise'],
            () => 0
        );
        expect(seats).toEqual({ eyrie: 2, duchy: 3, marquise: 1 });
    });

    test('applyFillToSeats skips fill names already kept as locked', () => {
        const seats = applyFillToSeats(
            { marquise: 1 },
            [],
            ['marquise', 'eyrie'],
            () => 0
        );
        expect(seats).toEqual({ marquise: 1, eyrie: 2 });
    });

    test('freeSeatNumbers and lowestFreeSeat skip occupied seats', () => {
        expect(lowestFreeSeat({ eyrie: 2, duchy: 3 })).toBe(1);
        expect(freeSeatNumbers({ marquise: 1 }, 3)).toEqual([2, 3, 4]);
    });

    test('shuffleNames uses rng so catalog order is not hard-wired', () => {
        const catalogish = ['marquise', 'eyrie', 'duchy', 'hundreds'];
        expect(shuffleNames(catalogish, () => 0)).toEqual([
            'eyrie',
            'duchy',
            'hundreds',
            'marquise',
        ]);
        expect(shuffleNames(catalogish, () => 0.999)).toEqual(catalogish);
    });

    test('normalizeSeats accepts seat maps and legacy pickOrder arrays', () => {
        expect(
            normalizeSeats(
                { eyrie: 1, marquise: 2, nope: 9 },
                ['marquise', 'eyrie', 'duchy'],
                ['marquise', 'eyrie', 'duchy', 'corvid']
            )
        ).toEqual({ eyrie: 1, marquise: 2, duchy: 3 });

        expect(
            normalizeSeats(
                ['eyrie', 'marquise'],
                ['marquise', 'eyrie'],
                ['marquise', 'eyrie', 'duchy']
            )
        ).toEqual({ eyrie: 1, marquise: 2 });

        expect(
            normalizeSeats(undefined, ['duchy', 'marquise'], ['marquise', 'eyrie', 'duchy'])
        ).toEqual({ marquise: 1, duchy: 2 });
    });

    test('playerNumberFor reads stable seats', () => {
        expect(playerNumberFor({ marquise: 1, eyrie: 2 }, 'eyrie')).toBe(2);
        expect(playerNumberFor({ marquise: 1 }, 'eyrie')).toBeNull();
    });
});
