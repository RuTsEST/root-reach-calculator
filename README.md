# Root Reach Calculator

A faction picker for the [Root](https://ledergames.com/products/root-a-game-of-woodland-might-and-right) board game that tracks reach values and shows which factions are still viable for the current player count.

Live at **https://rutsest.github.io/root-reach-calculator/**

> Unofficial fan-made tool, not affiliated with Leder Games or [Root](https://ledergames.com/products/root-a-game-of-woodland-might-and-right). Released under the [MIT License](./LICENSE).

## How to use

- **Pick / ban** — Tap a faction to cycle available → picked → banned. Long-press bans (or clears a ban), including grayed-out factions. Picked factions add reach; banned ones stay out of the draft.
- **Expansions** — Factions are grouped by box. Use **Exclude** on an expansion you don’t own to ban all of its factions at once (remembered across visits). **Excluded** turns them back on. Reset clears picks/bans but keeps your exclusions.
- **Players** — Choose a player count (2–6). The reach target follows [Law of Root](https://ledergames.com/products/root-a-game-of-woodland-might-and-right) Viable Reach Sums (17 / 18 / 21 / 25 / 28). Clockwork bots are out of scope — official guidance is that bots have no reach and reach checks do not apply to bot setups.
- **Encoded special rules** — Second Vagabond is only available after the first is picked; Knaves of the Deepwood and either Vagabond are mutually exclusive. Factions that cannot still meet the reach target are grayed out.
- **Feedback** — Ideas and feature requests go in [GitHub Discussions → Ideas](https://github.com/RuTsEST/root-reach-calculator/discussions/categories/ideas) (same link as the quiet footer control in the app).

## Development

Uses [Vite](https://vitejs.dev/). Works on modern Node (including current releases) without OpenSSL workarounds. `.nvmrc` pins an LTS for CI consistency.

```bash
npm start        # Vite dev server (base path /root-reach-calculator/)
npm test         # unit tests (Jest)
npm run lint     # ESLint on src/
npm run build    # production build → dist/
```

## Deploy

Pushes to `master` build with Vite and deploy to GitHub Pages via GitHub Actions (`.github/workflows/deploy-pages.yml`). You can also run the workflow manually from the Actions tab (`workflow_dispatch`).

`vite.config.js` sets `base: '/root-reach-calculator/'` so asset paths stay correct for the project site.

### Manual fallback

If you need to publish from a laptop without waiting on Actions:

```bash
npm run build && npx gh-pages -d dist
```

Build explicitly first — the `predeploy` hook is unreliable when the dev server is running. Verify faction images are under `dist/assets/` before deploying. GitHub Pages CDN can take a few minutes to propagate.

## Analytics

Privacy-friendly visit tracking via [GoatCounter](https://www.goatcounter.com/) (no cookies, no consent banner). Dashboard: https://ruts.goatcounter.com
