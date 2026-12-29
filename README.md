# Spider Solitaire... in a spreadsheet

[Play Spider Solitaire Sheet](https://cassidoo.github.io/spider-solitaire-sheet/)

This is a one-suit Spider Solitaire web game disguised as a spreadsheet. [AG Grid](https://www.ag-grid.com/) renders the ten tableau columns, pinned stock and completed runs, score, and the victory cascade.

Click a cell for a card and then click another column to put it in that column (standard Spider Solitaire rules apply). Open the **How to play** tab next to **Sheet1** for more detailed instructions!

## Run locally

```sh
npm ci
npm run dev
```

Use Node.js 24+ for `npm test`. Run `npm run lint` and `npm run build` for source and production build checks.
