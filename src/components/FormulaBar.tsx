type FormulaBarProps = { hidden?: boolean; name: string; formula: string }

export function FormulaBar({ hidden, name, formula }: FormulaBarProps) {
  return (
    <div className="formula-bar" aria-label="Formula bar" hidden={hidden}>
      <span className="name-box" aria-label="Cell reference">{name}</span>
      <span className="function-mark" aria-hidden="true">ƒx</span>
      <output className="formula" aria-live="off">{formula}</output>
    </div>
  )
}
