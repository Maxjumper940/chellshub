export function EmptyState({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="empty-state">
      <p className="empty-mark" aria-hidden="true">
        ○
      </p>
      <h2>{title}</h2>
      <p>{detail}</p>
      {action ? (
        <a className="button" href={action.href}>
          {action.label}
        </a>
      ) : null}
    </div>
  );
}
