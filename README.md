# Spider Solitaire... in a spreadsheet

[Play Spider Solitaire Sheet](https://cassidoo.github.io/spider-solitaire-sheet/)

This is a one-suit Spider Solitaire web game disguised as a spreadsheet. [AG Grid](https://www.ag-grid.com/) renders the ten tableau columns, pinned stock and completed runs, score, and the victory cascade.

There's also an [AG Studio dashboard edition](https://cassidoo.github.io/spider-solitaire-sheet/studio/), where the game is a custom widget on a live dashboard. Score, moves, runs filed, an activity log of every move, and a donut of face-down versus face-up cards update as you play. Select **Edit dashboard** to rearrange it or build your own widgets from the game data.

Click a cell for a card and then click another column to put it in that column (standard Spider Solitaire rules apply). Open the **How to play** tab next to **Sheet1** for more detailed instructions!

## Run locally

```sh
npm ci
npm run dev
```

The classic sheet is at `/` and the Studio dashboard at `/studio/`. AG Studio runs without a licence key but shows a watermark; to remove it locally, put `VITE_AG_STUDIO_LICENSE_KEY=<your key>` in a git-ignored `.env.local`. The Pages workflow reads the key from the `AG_STUDIO_LICENSE_KEY` Actions secret.

Use Node.js 24+ for `npm test`. Run `npm run lint` and `npm run build` for source and production build checks.
