'use client';

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  if (!message) return null;
  return (
    <div className="error-notice" role="alert" aria-live="assertive">
      <span className="error-notice-icon" aria-hidden="true">!</span>
      <p>{message}</p>
      {onRetry && <button type="button" className="error-retry" onClick={onRetry}>Try again</button>}
    </div>
  );
}
