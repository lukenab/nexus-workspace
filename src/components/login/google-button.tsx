type Props = { label: string; loading: boolean; onClick: () => void };

/** "Sign in with Google" (G logo in its own colors). While loading the G becomes a spinner and clicks do nothing. */
export function GoogleButton({ label, loading, onClick }: Props) {
  return (
    <button type="button" className="lg-gbtn" aria-busy={loading} onClick={() => !loading && onClick()}>
      {loading ? (
        <svg className="lg-spin" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" opacity=".18" />
          <path d="M12 3a9 9 0 1 1-9 9" />
        </svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.2 5.4-4.6 7.1l7.4 5.7c4.3-4 7-9.9 7-17.3z" />
          <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2 1.4-4.9 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
        </svg>
      )}
      <span>{label}</span>
    </button>
  );
}
