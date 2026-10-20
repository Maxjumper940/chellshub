export default function Loading() {
  return (
    <main className="page" aria-busy="true" aria-live="polite">
      <div className="narrow">
        <div className="skeleton skeleton-title" />
        <div className="skeleton-stack">
          <div className="skeleton skeleton-card" />
          <div className="skeleton skeleton-line" />
        </div>
      </div>
    </main>
  );
}
