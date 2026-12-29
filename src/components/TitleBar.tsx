export function TitleBar() {
  return (
    <header className="titlebar">
      <svg className="file-icon" viewBox="0 0 20 24" aria-hidden="true">
        <path fill="currentColor" d="M2 0h11l7 7v15a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2Z" />
        <path fill="#79ba99" d="M13 0v7h7Z" />
        <path fill="none" stroke="var(--ink)" strokeWidth="1.5" d="M4 10h12v9H4zM4 14.5h12M9 10v9" />
      </svg>
      <h1 className="filename">Q4_Final_Review_v3_FINAL.xlsx</h1>
    </header>
  )
}
