export type Column<T> = {
  head: string;
  cell: (row: T) => React.ReactNode;
  right?: boolean;
  /** On phones each row is a card: "title" is its heading, "corner" sits top right, "hide" is left out. */
  phone?: "title" | "corner" | "hide";
};

/**
 * The one table for the whole app. Wide screens get a normal table; phones get a card per row with
 * every value named, so nobody has to scroll sideways. Rows arrive one after another.
 * The roles are written out because browsers drop them when a table is laid out as cards.
 */
export function DataTable<T>({
  label,
  columns,
  rows,
  keyOf,
  rowClass,
}: {
  label: string;
  columns: Column<T>[];
  rows: T[];
  keyOf: (row: T) => string;
  rowClass?: (row: T) => string;
}) {
  return (
    <table role="table" aria-label={label} className="data-table w-full text-left text-sm">
      <thead role="rowgroup">
        <tr role="row">
          {columns.map((c) => (
            <th key={c.head} role="columnheader" scope="col" className={c.right ? "text-right" : ""}>{c.head}</th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map((row, i) => (
          <tr key={keyOf(row)} role="row" className={`data-row ${rowClass?.(row) ?? ""}`} style={{ "--d": `${Math.min(i, 12) * 45}ms` } as React.CSSProperties}>
            {columns.map((c) => {
              const content = c.cell(row);
              return (
                <td key={c.head} role="cell" data-head={c.head} data-phone={c.phone} data-empty={content ? undefined : true} className={c.right ? "text-right" : ""}>
                  <div>{content}</div>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
