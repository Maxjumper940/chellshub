export function OrderLookupNotice({ title, message }: { title: string; message: string }) {
  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">ChellsHub</p>
        <h1>{title}</h1>
        <p className="lede">{message}</p>
      </div>
    </main>
  );
}
