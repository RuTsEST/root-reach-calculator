import * as React from 'react';
import { Stack, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { playerCountFromKey, playerCountKeyFromCount } from '../data/reachThresholds';

const PLAYER_OPTIONS = ['2', '3', '4', '5', '6'];

const groupSx = {
    flexShrink: 1,
    minWidth: 0,
    alignItems: 'center',
    '& .MuiToggleButton-root': {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        px: { xs: 0.4, sm: 1.1 },
        py: 0,
        minWidth: { xs: '1.35rem', sm: '2.25rem' },
        height: { xs: '1.9rem', sm: '2.35rem' },
        minHeight: { xs: '1.9rem', sm: '2.35rem' },
        fontSize: { xs: '0.72rem', sm: '0.875rem' },
        lineHeight: 1,
    },
};

export const PlayerCountButtons = ({ playerCountKey, onPlayerCountChange }) => {
    const players = playerCountFromKey(playerCountKey);

    const handlePlayersChange = (_, newPlayers) => {
        if (newPlayers === null) return;
        const nextPlayers = Number(newPlayers);
        if (nextPlayers === players) return;
        if (nextPlayers < 2 || nextPlayers > 6) return;
        onPlayerCountChange(playerCountKeyFromCount(nextPlayers));
    };

    return (
        <Stack
            className="player-count-bar"
            direction="row"
            sx={{
                flex: '0 0 auto',
                flexWrap: 'nowrap',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: 0,
                maxWidth: '100%',
                px: { xs: 0.15, sm: 0.5 },
                py: { xs: 0.35, sm: 0.65 },
            }}
        >
            <span className="player-count-label" aria-hidden="true">
                Players
            </span>
            <ToggleButtonGroup
                exclusive
                size="small"
                value={String(players)}
                onChange={handlePlayersChange}
                aria-label="Players"
                sx={groupSx}
            >
                {PLAYER_OPTIONS.map((count) => {
                    const n = Number(count);
                    return (
                        <ToggleButton
                            key={count}
                            value={count}
                            aria-label={`${n} player${n === 1 ? '' : 's'}`}
                        >
                            {count}
                        </ToggleButton>
                    );
                })}
            </ToggleButtonGroup>
        </Stack>
    );
};
