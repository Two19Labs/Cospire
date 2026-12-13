import Link from "next/link";

// Previous / next, as plain links. `href` builds the destination from a parsed
// page number, never from a supplied string.
export function Pager({ href, page, pageCount }: { href: (page: number) => string; page: number; pageCount: number }) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pagination" className="pagination">
      <span className="pagination__count">Page {page} of {pageCount}</span>
      {page > 1 ? <Link href={href(page - 1)} rel="prev">Previous</Link> : null}
      {page < pageCount ? <Link href={href(page + 1)} rel="next">Next</Link> : null}
    </nav>
  );
}
