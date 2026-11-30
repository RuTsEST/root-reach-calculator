import eyrieImage from '../faction-images/eyrie.png';
import corvidImage from '../faction-images/corvid.png';
import allianceImage from '../faction-images/alliance.png';
import cultImage from '../faction-images/cult.png';
import duchyImage from '../faction-images/duchy.png';
import riverfolkImage from '../faction-images/riverfolk.png';
import marquiseImage from '../faction-images/marquise.png';
import vagabondImage from '../faction-images/vagabond.png';
import vagabond2Image from '../faction-images/vagabond2.png';
import hundredsImage from '../faction-images/hundreds.png';
import keepersImage from '../faction-images/keepers.png';
import lilypadImage from '../faction-images/lilypad.png';
import twilightImage from '../faction-images/twilight.png';
import knavesImage from '../faction-images/knaves.png';
import { IS_AVAILABLE, IS_NOT_AVAILABLE } from '../constants';

/** Ordered expansion boxes for section UI and ownership excludes. */
export const EXPANSIONS = [
    { id: 'base', label: 'Base', excludable: false, factionNames: ['marquise', 'eyrie', 'alliance', 'vagabond1'] },
    { id: 'riverfolk', label: 'Riverfolk', excludable: true, factionNames: ['riverfolk', 'cult', 'vagabond2'] },
    { id: 'underworld', label: 'Underworld', excludable: true, factionNames: ['corvid', 'duchy'] },
    { id: 'marauder', label: 'Marauder', excludable: true, factionNames: ['hundreds', 'keepers'] },
    { id: 'homeland', label: 'Homeland', excludable: true, factionNames: ['lilypad', 'twilight', 'knaves'] },
];

const EXPANSION_BY_FACTION = {};
for (const expansion of EXPANSIONS) {
    for (const name of expansion.factionNames) {
        EXPANSION_BY_FACTION[name] = expansion.id;
    }
}

/** Static faction catalog: identity, art, and base reach. Status is applied at init. */
export const FACTION_CATALOG = {
    marquise: {
        name: 'marquise',
        label: 'Marquise',
        image: marquiseImage,
        reach: 10,
        expansion: 'base',
        defaultStatus: IS_AVAILABLE,
    },
    eyrie: {
        name: 'eyrie',
        label: 'Eyrie',
        image: eyrieImage,
        reach: 7,
        expansion: 'base',
        defaultStatus: IS_AVAILABLE,
    },
    alliance: {
        name: 'alliance',
        label: 'Alliance',
        image: allianceImage,
        reach: 3,
        expansion: 'base',
        defaultStatus: IS_AVAILABLE,
    },
    vagabond1: {
        name: 'vagabond1',
        label: 'Vagabond',
        image: vagabondImage,
        reach: 5,
        expansion: 'base',
        defaultStatus: IS_NOT_AVAILABLE,
    },
    riverfolk: {
        name: 'riverfolk',
        label: 'Riverfolk',
        image: riverfolkImage,
        reach: 5,
        expansion: 'riverfolk',
        defaultStatus: IS_NOT_AVAILABLE,
    },
    cult: {
        name: 'cult',
        label: 'Cult',
        image: cultImage,
        reach: 2,
        expansion: 'riverfolk',
        defaultStatus: IS_NOT_AVAILABLE,
    },
    corvid: {
        name: 'corvid',
        label: 'Corvid',
        image: corvidImage,
        reach: 3,
        expansion: 'underworld',
        defaultStatus: IS_AVAILABLE,
    },
    duchy: {
        name: 'duchy',
        label: 'Duchy',
        image: duchyImage,
        reach: 8,
        expansion: 'underworld',
        defaultStatus: IS_AVAILABLE,
    },
    vagabond2: {
        name: 'vagabond2',
        label: 'Vagabond 2',
        image: vagabond2Image,
        reach: 2,
        expansion: 'riverfolk',
        defaultStatus: IS_NOT_AVAILABLE,
    },
    hundreds: {
        name: 'hundreds',
        label: 'Hundreds',
        image: hundredsImage,
        reach: 9,
        expansion: 'marauder',
        defaultStatus: IS_AVAILABLE,
    },
    keepers: {
        name: 'keepers',
        label: 'Keepers',
        image: keepersImage,
        reach: 8,
        expansion: 'marauder',
        defaultStatus: IS_AVAILABLE,
    },
    lilypad: {
        name: 'lilypad',
        label: 'Lilypad',
        image: lilypadImage,
        reach: 7,
        expansion: 'homeland',
        defaultStatus: IS_AVAILABLE,
    },
    twilight: {
        name: 'twilight',
        label: 'Twilight',
        image: twilightImage,
        reach: 4,
        expansion: 'homeland',
        defaultStatus: IS_AVAILABLE,
    },
    knaves: {
        name: 'knaves',
        label: 'Knaves',
        image: knavesImage,
        reach: 4,
        expansion: 'homeland',
        defaultStatus: IS_AVAILABLE,
    },
};

export function expansionIdForFaction(factionName) {
    return EXPANSION_BY_FACTION[factionName] || null;
}

export function factionNamesForExpansion(expansionId) {
    const expansion = EXPANSIONS.find((entry) => entry.id === expansionId);
    return expansion ? expansion.factionNames.slice() : [];
}

/** Build a mutable factions map with status set to each faction's default. */
export function createInitialFactions() {
    const factions = {};
    for (const key of Object.keys(FACTION_CATALOG)) {
        const { defaultStatus, ...rest } = FACTION_CATALOG[key];
        factions[key] = { ...rest, status: defaultStatus };
    }
    return factions;
}
