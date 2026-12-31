type HowToPlayProps = {
  hidden?: boolean
  /** The sheet tab that labels these instructions when they are shown as a tab panel. */
  labelledBy?: string
}

export function HowToPlay({ hidden, labelledBy }: HowToPlayProps) {
  return (
    <section
      className="instructions"
      id={labelledBy && 'help'}
      role={labelledBy && 'tabpanel'}
      aria-labelledby={labelledBy}
      tabIndex={0}
      hidden={hidden}
    >
      <h2>How to play</h2>
      <ul>
        <li>Standard rules for spider solitaire apply! Make columns of card sequences in order. King through Ace is a finished column.</li>
        <li>Click a face-up card to pick up a single card or stack, then click where you want that card or stack to go.</li>
        <li>You can also use arrow keys to move between cells, and Enter or Space to select/place cards.</li>
        <li>Click <strong>Stock</strong> to deal one card to each column.</li>
      </ul>
      <h2>About</h2>
      <p>
        This project was lovingly built by <a href="https://cassidoo.co" target="_blank" rel="noopener noreferrer">@cassidoo</a> and
        is open source on <a href="https://github.com/cassidoo/spider-solitaire-sheet" target="_blank" rel="noopener noreferrer">GitHub</a>!
      </p>
    </section>
  )
}
