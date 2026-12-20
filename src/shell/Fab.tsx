export function Fab({ onClick, left }: { onClick: () => void; left: boolean }) {
  return (
    <button className={`fab ${left ? "fab-left" : ""}`} onClick={onClick} aria-label="Open controls">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
        <path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="7" r="2" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="10" cy="17" r="2" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    </button>
  );
}
