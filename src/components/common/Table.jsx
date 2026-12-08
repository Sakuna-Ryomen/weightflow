export function Table({ columns = [], data = [], emptyMessage = 'No records available.' }) {
  return (
    <div className="overflow-hidden rounded-lg border border-[var(--wf-border)] bg-[var(--wf-bg-card)]">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-[var(--wf-border)] bg-[var(--wf-bg-sidebar)]/80 text-[12px] font-semibold text-[var(--wf-text-secondary)]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-2.5 ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--wf-border)]">
            {data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-8 text-center text-[13px] text-[var(--wf-text-secondary)]"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row, rowIndex) => (
                <tr key={row.id ?? rowIndex} className="hover:bg-[var(--wf-bg-primary)]">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-4 py-2.5 text-[var(--wf-text-primary)] ${
                        col.align === 'right' ? 'text-right tabular-nums' : 'text-left'
                      }`}
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
