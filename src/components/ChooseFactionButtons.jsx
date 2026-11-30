import {Box, Button} from "@mui/material";
import * as React from 'react';
import {IS_AVAILABLE, IS_BANNED, IS_NOT_AVAILABLE, IS_PICKED} from "../constants";
import {
    createInitialFactions,
    EXPANSIONS,
    expansionIdForFaction,
    factionNamesForExpansion,
} from "../data/factions";
import {loadSession, saveSession} from "../sessionStorage";
import {
    loadExcludedExpansions,
    saveExcludedExpansions,
    setExpansionExcluded,
} from "../expansionPreferences";
import {recomputeAvailability} from "../availability";
import {
    fillDisabledReason,
    pickRandomCompletion,
    statusesToFillArgs,
    totalReachForNames,
} from "../randomFill";
import {
    applyAllExcludedExpansions,
    applyExpansionExclusion,
    nextStatusOnLongPress,
    nextStatusOnTap,
} from "../factionSelection";
import {
    applyFillToSeats,
    applyStatusToSeats,
    normalizeSeats,
    playerNumberFor,
} from "../pickOrder";
import {ChooseFactionButton} from "./ChooseFactionButton";

const VALID_STATUSES = new Set([IS_PICKED, IS_BANNED, IS_AVAILABLE, IS_NOT_AVAILABLE]);

function factionsFromSession() {
    const factions = createInitialFactions();
    const { factionStatuses } = loadSession();
    for (const key of Object.keys(factionStatuses)) {
        if (factions[key] && VALID_STATUSES.has(factionStatuses[key])) {
            // Only restore explicit picks/bans; availability is recomputed below.
            if (factionStatuses[key] === IS_PICKED || factionStatuses[key] === IS_BANNED) {
                factions[key].status = factionStatuses[key];
            }
        }
    }
    return applyAllExcludedExpansions(
        factions,
        loadExcludedExpansions(),
        factionNamesForExpansion
    );
}

function seatsFromSession(factions) {
    const { seatByFaction } = loadSession();
    const pickedNames = Object.keys(factions).filter(
        (name) => factions[name].status === IS_PICKED
    );
    return normalizeSeats(seatByFaction, pickedNames);
}

/** Restore fill-generated names that are still picked (drop stale / unknown). */
function fillGeneratedFromSession(factions) {
    const { fillGeneratedNames } = loadSession();
    return fillGeneratedNames.filter(
        (name) => factions[name] && factions[name].status === IS_PICKED
    );
}

function persistFactionState(factions, seats, fillGeneratedNames) {
    const factionStatuses = {};
    for (const key of Object.keys(factions)) {
        const status = factions[key].status;
        if (status === IS_PICKED || status === IS_BANNED) {
            factionStatuses[key] = status;
        }
    }
    const pickedNames = Object.keys(factionStatuses).filter(
        (name) => factionStatuses[name] === IS_PICKED
    );
    const pickedSet = new Set(pickedNames);
    saveSession({
        factionStatuses,
        seatByFaction: normalizeSeats(seats, pickedNames),
        // Only persist fill names that are still picked.
        fillGeneratedNames: fillGeneratedNames.filter((name) => pickedSet.has(name)),
    });
}

function fillStateFromFactions(factions, playerCount, requiredReach, fillGeneratedNames) {
    const args = statusesToFillArgs(
        factions,
        playerCount,
        requiredReach,
        fillGeneratedNames
    );
    const reason = fillDisabledReason({
        ...args,
        fillGeneratedNames,
    });
    return {
        disabled: Boolean(reason),
        reason: reason || '',
    };
}

/** CSS gridColumn for a cell inside a section (12-col parent). */
function sectionGridColumn(index, count) {
    // Base (4): one row. Triples: one row. Pairs: centered.
    if (count === 4) return 'span 3';
    if (count === 2) return `${index * 4 + 3} / span 4`;
    return 'span 4';
}

function syncSeatsAfterExpansionChange(seats, prevFactions, nextFactions, factionNames) {
    let nextSeats = seats;
    for (const name of factionNames) {
        const prevStatus = prevFactions[name]?.status;
        const nextStatus = nextFactions[name]?.status;
        if (prevStatus == null || nextStatus == null || prevStatus === nextStatus) continue;
        nextSeats = applyStatusToSeats(nextSeats, name, nextStatus, prevStatus);
    }
    return nextSeats;
}

export const ChooseFactionButtons = ({
    playerCount,
    setReach,
    requiredReach,
    actionsRef,
    onFillStateChange,
}) => {
    const [factions, setFactions] = React.useState(() => factionsFromSession());
    const [seats, setSeats] = React.useState(() => seatsFromSession(factions));
    // Picks created by the last Fill; re-roll clears only these and keeps manual picks.
    const [fillGeneratedNames, setFillGeneratedNames] = React.useState(() =>
        fillGeneratedFromSession(factions)
    );
    const [excludedExpansions, setExcludedExpansions] = React.useState(() =>
        loadExcludedExpansions()
    );

    const factionsRef = React.useRef(factions);
    const fillGeneratedNamesRef = React.useRef(fillGeneratedNames);
    const seatsRef = React.useRef(seats);
    factionsRef.current = factions;
    fillGeneratedNamesRef.current = fillGeneratedNames;
    seatsRef.current = seats;

    React.useEffect(() => {
        setFactions((prev) =>
            recomputeAvailability(prev, { playerCount, requiredReach })
        );
    }, [playerCount, requiredReach]);

    React.useEffect(() => {
        if (!onFillStateChange) return;
        onFillStateChange(
            fillStateFromFactions(factions, playerCount, requiredReach, fillGeneratedNames)
        );
    }, [factions, fillGeneratedNames, onFillStateChange, playerCount, requiredReach]);

    const applyFactionStatus = (factionName, nextStatus) => {
        if (nextStatus == null) return;

        const prevStatus = factions[factionName].status;
        let newFactions = {
            ...factions,
            [factionName]: { ...factions[factionName], status: nextStatus },
        };

        // Manual edits: drop this name from the last fill set (it is now user-controlled).
        const nextFillGenerated = fillGeneratedNames.filter((name) => name !== factionName);
        const nextSeats = applyStatusToSeats(
            seats,
            factionName,
            nextStatus,
            prevStatus
        );

        let nextExcluded = excludedExpansions;
        // Playing a faction from an excluded box clears that ownership exclude.
        if (nextStatus !== IS_BANNED) {
            const expansionId = expansionIdForFaction(factionName);
            if (expansionId && nextExcluded.includes(expansionId)) {
                nextExcluded = setExpansionExcluded(nextExcluded, expansionId, false);
                setExcludedExpansions(nextExcluded);
                saveExcludedExpansions(nextExcluded);
            }
        }

        newFactions = recomputeAvailability(newFactions, { playerCount, requiredReach });
        setFactions(newFactions);
        setFillGeneratedNames(nextFillGenerated);
        setSeats(nextSeats);
        persistFactionState(newFactions, nextSeats, nextFillGenerated);
    };

    const onFactionTap = (factionName) => {
        applyFactionStatus(factionName, nextStatusOnTap(factions[factionName].status));
    };

    const onFactionLongPress = (factionName) => {
        applyFactionStatus(factionName, nextStatusOnLongPress(factions[factionName].status));
    };

    const onToggleExpansion = (expansionId) => {
        const names = factionNamesForExpansion(expansionId);
        const exclude = !excludedExpansions.includes(expansionId);
        const nextExcluded = setExpansionExcluded(excludedExpansions, expansionId, exclude);
        const prevFactions = factions;
        let newFactions = applyExpansionExclusion(factions, names, exclude);
        let nextSeats = syncSeatsAfterExpansionChange(seats, prevFactions, newFactions, names);
        const nameSet = new Set(names);
        const nextFillGenerated = fillGeneratedNames.filter((name) => !nameSet.has(name));

        newFactions = recomputeAvailability(newFactions, { playerCount, requiredReach });
        setExcludedExpansions(nextExcluded);
        saveExcludedExpansions(nextExcluded);
        setFactions(newFactions);
        setFillGeneratedNames(nextFillGenerated);
        setSeats(nextSeats);
        persistFactionState(newFactions, nextSeats, nextFillGenerated);
    };

    const runFill = React.useCallback(() => {
        const currentFactions = factionsRef.current;
        const currentFillGenerated = fillGeneratedNamesRef.current;
        const args = statusesToFillArgs(
            currentFactions,
            playerCount,
            requiredReach,
            currentFillGenerated
        );
        const result = pickRandomCompletion(args, Math.random, {
            excludeFillNames: currentFillGenerated,
        });
        if (!result.ok) {
            if (onFillStateChange) {
                onFillStateChange(
                    fillStateFromFactions(
                        currentFactions,
                        playerCount,
                        requiredReach,
                        currentFillGenerated
                    )
                );
            }
            return;
        }

        let newFactions = { ...currentFactions };
        // Clear previous fill-generated picks so re-roll only reshuffles unlocked seats.
        for (const name of currentFillGenerated) {
            if (newFactions[name] && newFactions[name].status === IS_PICKED) {
                newFactions[name] = { ...newFactions[name], status: IS_AVAILABLE };
            }
        }
        for (const name of result.fillNames) {
            if (newFactions[name]) {
                newFactions[name] = { ...newFactions[name], status: IS_PICKED };
            }
        }

        const nextSeats = applyFillToSeats(
            seatsRef.current,
            currentFillGenerated,
            result.fillNames
        );

        newFactions = recomputeAvailability(newFactions, { playerCount, requiredReach });
        setFactions(newFactions);
        setFillGeneratedNames(result.fillNames);
        setSeats(nextSeats);
        persistFactionState(newFactions, nextSeats, result.fillNames);
    }, [playerCount, requiredReach, onFillStateChange]);

    const runReset = React.useCallback(() => {
        const excluded = loadExcludedExpansions();
        let cleared = applyAllExcludedExpansions(
            createInitialFactions(),
            excluded,
            factionNamesForExpansion
        );
        cleared = recomputeAvailability(cleared, {
            playerCount,
            requiredReach,
        });
        setExcludedExpansions(excluded);
        setFactions(cleared);
        setFillGeneratedNames([]);
        setSeats({});
        persistFactionState(cleared, {}, []);
    }, [playerCount, requiredReach]);

    React.useImperativeHandle(actionsRef, () => ({
        fill: runFill,
        reset: runReset,
    }), [runFill, runReset]);

    React.useEffect(() => {
        const pickedNames = Object.keys(factions).filter(
            (name) => factions[name].status === IS_PICKED
        );
        setReach(totalReachForNames(pickedNames));
    }, [setReach, factions])

    const fillGeneratedSet = new Set(fillGeneratedNames);

    return (
        <Box className="faction-sections">
            {EXPANSIONS.map((expansion) => {
                const sectionFactions = expansion.factionNames
                    .map((name) => factions[name])
                    .filter(Boolean);
                const count = sectionFactions.length;
                const isExcluded = excludedExpansions.includes(expansion.id);

                return (
                    <Box
                        key={expansion.id}
                        className="faction-section"
                        data-cy={`expansion-${expansion.id}`}
                    >
                        <Box className="faction-section-head">
                            <span className="faction-section-label">{expansion.label}</span>
                            {expansion.excludable ? (
                                <Button
                                    className={
                                        isExcluded
                                            ? "faction-section-exclude faction-section-exclude--active"
                                            : "faction-section-exclude"
                                    }
                                    variant="text"
                                    size="small"
                                    onClick={() => onToggleExpansion(expansion.id)}
                                    aria-pressed={isExcluded}
                                    aria-label={
                                        isExcluded
                                            ? `Include ${expansion.label} expansion`
                                            : `Exclude ${expansion.label} expansion`
                                    }
                                    data-cy={`exclude-${expansion.id}`}
                                >
                                    {isExcluded ? "Excluded" : "Exclude"}
                                </Button>
                            ) : null}
                        </Box>
                        <Box className="faction-grid">
                            {sectionFactions.map((faction, index) => {
                                const isLockedPick =
                                    faction.status === IS_PICKED &&
                                    !fillGeneratedSet.has(faction.name);
                                const playerNumber = playerNumberFor(seats, faction.name);
                                return (
                                    <Box
                                        key={faction.name}
                                        sx={{
                                            display: "flex",
                                            justifyContent: "center",
                                            alignItems: "center",
                                            gridColumn: sectionGridColumn(index, count),
                                        }}
                                    >
                                        <ChooseFactionButton
                                            onFactionTap={onFactionTap}
                                            onFactionLongPress={onFactionLongPress}
                                            faction={faction}
                                            isLockedPick={isLockedPick}
                                            playerNumber={playerNumber}
                                        />
                                    </Box>
                                );
                            })}
                        </Box>
                    </Box>
                );
            })}
        </Box>
    );
};
