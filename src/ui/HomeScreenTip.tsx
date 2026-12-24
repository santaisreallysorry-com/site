export default function HomeScreenTip({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="title-tip" role="note">
      <span className="title-tip-text">For full screen: tap Share, then Add to Home Screen.</span>
      <button type="button" className="title-tip-close" aria-label="Dismiss tip" onClick={onDismiss}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 4 L12 12 M12 4 L4 12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )
}
