import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { EmptyState, LoadingState } from "./states";
import type { TableColumn, PaginationState } from "@/types";

// ============================================================
// DATA TABLE
// ============================================================

interface DataTableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  pagination?: PaginationState;
  onPageChange?: (page: number) => void;
  onSort?: (key: string, direction: "asc" | "desc") => void;
  sortKey?: string;
  sortDirection?: "asc" | "desc";
  selectable?: boolean;
  selectedIds?: string[];
  onSelect?: (ids: string[]) => void;
  getRowId?: (row: T) => string;
  className?: string;
  onRowClick?: (row: T) => void;
}

function DataTable<T>({
  columns,
  data,
  loading,
  emptyTitle = "No data found",
  emptyDescription,
  pagination,
  onPageChange,
  onSort,
  sortKey,
  sortDirection,
  selectable,
  selectedIds = [],
  onSelect,
  getRowId,
  className,
  onRowClick,
}: DataTableProps<T>) {
  const [dense, setDense] = React.useState(false);

  const handleSortClick = (key: string, sortable?: boolean) => {
    if (!sortable || !onSort) return;
    const dir =
      sortKey === key && sortDirection === "asc" ? "desc" : "asc";
    onSort(key, dir);
  };

  const handleSelectAll = () => {
    if (!getRowId || !onSelect) return;
    const allIds = data.map(getRowId);
    const allSelected = allIds.every((id) => selectedIds.includes(id));
    onSelect(allSelected ? [] : allIds);
  };

  const handleRowSelect = (id: string) => {
    if (!onSelect) return;
    const next = selectedIds.includes(id)
      ? selectedIds.filter((s) => s !== id)
      : [...selectedIds, id];
    onSelect(next);
  };

  const allSelected =
    getRowId && data.length > 0 && data.every((r) => selectedIds.includes(getRowId(r)));

  const cellPad = dense ? "px-3.5 py-2.5" : "px-4 py-3.5";

  return (
    <div className={cn("flex flex-col", className)}>
      <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] shadow-[var(--card-shadow)] overflow-hidden">
        {data.length > 0 && (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[var(--card-border)] bg-gradient-to-r from-[#881326]/10 via-[#C59B4E]/12 to-transparent text-xs text-[var(--foreground)]">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#C59B4E]" />
              <span className="font-bold">
                {pagination ? `${pagination.total} total records` : `${data.length} records`}
              </span>
              {selectedIds.length > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--primary)] text-white font-bold">
                  {selectedIds.length} selected
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setDense((d) => !d)}
              className="px-3 py-1 rounded-lg border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--foreground)] transition-colors cursor-pointer"
              title="Toggle table row density"
            >
              {dense ? "Comfortable Rows" : "Compact Rows"}
            </button>
          </div>
        )}

        <div className="overflow-x-auto max-h-[70vh]">
          <table className="ledger-table w-full text-[13px] border-collapse">
            <thead>
              <tr>
                {selectable && (
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={!!allSelected}
                      onChange={handleSelectAll}
                      className="rounded border-[var(--border)] accent-[var(--primary)] cursor-pointer"
                      aria-label="Select all rows"
                    />
                  </th>
                )}
                {columns.map((col) => {
                  const isSorted = col.sortable && sortKey === String(col.key);
                  return (
                    <th
                      key={String(col.key)}
                      className={cn(
                        "px-4 py-3 text-left font-bold uppercase tracking-[0.06em] text-[11.5px]",
                        col.sortable && "cursor-pointer hover:text-[#E6CA8B] select-none",
                        col.width
                      )}
                      onClick={() => handleSortClick(String(col.key), col.sortable)}
                      aria-sort={
                        isSorted
                          ? sortDirection === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={isSorted ? "text-[#E6CA8B]" : undefined}>{col.header}</span>
                        {col.sortable && (
                          <span
                            className={cn(
                              "inline-flex items-center justify-center rounded px-1.5 py-0.5 text-[10px]",
                              isSorted
                                ? "bg-[#C59B4E]/30 text-[#FFFBF4] font-bold"
                                : "text-white/60"
                            )}
                          >
                            {isSorted ? (sortDirection === "asc" ? "↑" : "↓") : "↕"}
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={columns.length + (selectable ? 1 : 0)}
                    className="text-center py-0"
                  >
                    <LoadingState size="md" />
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + (selectable ? 1 : 0)}
                    className="text-center py-0"
                  >
                    <EmptyState title={emptyTitle} description={emptyDescription} size="md" />
                  </td>
                </tr>
              ) : (
                data.map((row, rowIndex) => {
                  const rowId = getRowId ? getRowId(row) : String(rowIndex);
                  const isSelected = selectedIds.includes(rowId);
                  return (
                    <tr
                      key={rowId}
                      className={cn(
                        "border-b border-[var(--card-border)] last:border-0 transition-colors",
                        isSelected && "!bg-[var(--primary-subtle)] shadow-[inset_3px_0_0_var(--primary)]",
                        onRowClick && "cursor-pointer"
                      )}
                      onClick={() => onRowClick?.(row)}
                    >
                      {selectable && (
                        <td
                          className={cn("w-10", cellPad)}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRowSelect(rowId);
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleRowSelect(rowId)}
                            className="rounded border-[var(--border)] accent-[var(--primary)] cursor-pointer"
                            aria-label={`Select row ${rowIndex + 1}`}
                          />
                        </td>
                      )}
                      {columns.map((col) => {
                        const rawValue = (row as Record<string, unknown>)[String(col.key)];
                        return (
                          <td
                            key={String(col.key)}
                            className={cn(cellPad, "text-[var(--foreground)]", col.width)}
                          >
                            {col.render
                              ? col.render(rawValue, row)
                              : rawValue != null
                              ? String(rawValue)
                              : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination inside ledger footer */}
        {pagination && onPageChange && (
          <div className="px-4 py-3 border-t border-[var(--card-border)] bg-[var(--muted)]/40">
            <Pagination {...pagination} onPageChange={onPageChange} />
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// PAGINATION
// ============================================================

interface PaginationProps extends PaginationState {
  onPageChange: (page: number) => void;
  className?: string;
}

const Pagination = ({
  page,
  pageSize,
  total,
  onPageChange,
  className,
}: PaginationProps) => {
  const totalPages = Math.ceil(total / pageSize);
  const start = Math.min((page - 1) * pageSize + 1, total);
  const end = Math.min(page * pageSize, total);

  if (totalPages <= 1) return null;

  const pages: (number | "...")[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push("...");
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
    if (page < totalPages - 2) pages.push("...");
    pages.push(totalPages);
  }

  return (
    <div className={cn("flex items-center justify-between", className)}>
      <p className="text-[13px] text-[var(--foreground-muted)]">
        Showing {start}–{end} of {total} results
      </p>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon-sm"
          disabled={page === 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Button>
        {pages.map((p, i) =>
          p === "..." ? (
            <span key={`ellipsis-${i}`} className="px-2 text-[var(--foreground-muted)] text-[13px]">
              …
            </span>
          ) : (
            <Button
              key={p}
              variant={p === page ? "primary" : "ghost"}
              size="icon-sm"
              onClick={() => onPageChange(p as number)}
              aria-label={`Page ${p}`}
              aria-current={p === page ? "page" : undefined}
            >
              {p}
            </Button>
          )
        )}
        <Button
          variant="outline"
          size="icon-sm"
          disabled={page === totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </Button>
      </div>
    </div>
  );
};

export { DataTable, Pagination };
export type { DataTableProps, TableColumn };
