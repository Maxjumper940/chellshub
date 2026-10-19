export function SiteFooter({ owner }: { owner: boolean }) {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <p>ChellsHub · Prices in Nigerian naira (₦)</p>
        {owner ? <a href="/admin">Your products</a> : <a href="/admin/login">Owner login</a>}
      </div>
    </footer>
  );
}
