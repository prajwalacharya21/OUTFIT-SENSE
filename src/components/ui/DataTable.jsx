import { EmptyState } from './EmptyState';
import { LoadingState } from './LoadingState';
import { Pagination } from './Pagination';

export function DataTable({
  columns,
  rows,
  rowKey = (row) => row.id,
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'There are no items matching the current view.',
  emptyAction = null,
  page = 1,
  pageSize = 20,
  total = 0,
  onPageChange = null,
}) {
  if (loading) {
    return <LoadingState />;
  }

  if (!rows || rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }

  return (
    <div className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-5 shadow-[var(--shadow-card)]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase tracking-wider text-[var(--os-stone-600)]">
              {columns.map((col) => (
                <th key={col.key} className={`py-3 pr-4 font-semibold ${col.className || ''}`}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--os-sand-200)]">
            {rows.map((row) => (
              <tr key={rowKey(row)} className="hover:bg-[var(--os-ivory-50)]">
                {columns.map((col) => (
                  <td key={col.key} className={`py-3.5 pr-4 align-middle ${col.className || ''}`}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {onPageChange && (
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={onPageChange} />
      )}
    </div>
  );
}
