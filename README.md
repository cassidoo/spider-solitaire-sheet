# Spider Solitaire Sheet

[Play Spider Solitaire Sheet](https://cassidoo.github.io/spider-solitaire-sheet/)

`Q4_Final_Review_v3_FINAL.xlsx` is a one-suit Spider Solitaire web game disguised as a spreadsheet. AG Grid Community renders the ten tableau columns, pinned stock and completed runs, score, and the victory cascade. It's a web page, not an Excel file.

```sh
npm ci
npm run dev
```

Select a face-up card to pick up the descending stack below it. Click or tap another column to put it on the next higher rank or into an empty pile. For keyboard play, navigate the grid with the arrow keys, use Enter or Space to pick up and place, and Escape to clear a selection. Use the pinned **Stock** cell to deal one card to each column; all columns must be occupied. Complete eight king-to-ace runs to win. **Undo** reverses the last move or deal, including any automatic flips and collections.

Open **How to play** beside **Sheet1** for instructions. Switch back to **Sheet1** to resume your game.

For recording, click **pretend I won**, select the ace at **C2**, then choose column **H**. That real move completes the eighth run and starts the grid-cell cascade. With reduced motion enabled, the win is shown without animation. **New game** returns to a normal shuffled deal.

Use Node.js 24+ for `npm test`. Run `npm run lint` and `npm run build` for source and production build checks.

Pushes to `main` run the checks and deploy `dist` to GitHub Pages. To reproduce the Pages build locally, run `npm run build -- --base=/spider-solitaire-sheet/`.
