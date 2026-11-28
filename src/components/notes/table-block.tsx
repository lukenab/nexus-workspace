"use client";

import { Icon } from "@/components/icon";
import { AutoText } from "@/components/notes/auto-text";
import { NOTE_ICONS, TOOLBAR_COPY } from "@/config/notes";
import { TABLE_CELL_MAX, TABLE_COLS_MAX, TABLE_ROWS_MAX, tableAddCol, tableAddRow, tableRemoveCol, tableRemoveRow, tableSetCell } from "@/lib/note-blocks";
import { cn } from "@/lib/utils";

const TOOL = "grid size-6 place-items-center rounded-md border-0 bg-transparent p-0 text-muted hover:bg-hover hover:text-ink";
const ADD = "inline-flex min-h-8 items-center gap-1 rounded-lg border-0 bg-transparent px-2 text-[13px] font-semibold text-muted hover:text-ink disabled:opacity-40";

/**
 * A table: every cell is a text box with no frame (the lines are the table's), the first row is the header. Rows and columns are
 * added with the buttons under it and removed with the small cross at the end of the row or above the column.
 */
export function TableBlock({ rows, onChange, focusFirst }: { rows: string[][]; onChange: (rows: string[][]) => void; focusFirst: boolean }) {
  const cols = rows[0]?.length ?? 0;
  return (
    <div className="group/table flex flex-col gap-1">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[320px] border-collapse text-sm">
          <thead className="sr-only">
            <tr>
              {Array.from({ length: cols }, (_, c) => (
                <th key={c}>{`${TOOLBAR_COPY.table} ${c + 1}`}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cols > 1 && (
              <tr aria-hidden={false}>
                {Array.from({ length: cols }, (_, c) => (
                  <td key={c} className="h-6 text-center">
                    <button type="button" onClick={() => onChange(tableRemoveCol(rows, c))} aria-label={TOOLBAR_COPY.removeCol(c + 1)} title={TOOLBAR_COPY.removeCol(c + 1)} className={cn(TOOL, "opacity-0 group-focus-within/table:opacity-100 group-hover/table:opacity-100")}>
                      <Icon d={NOTE_ICONS.trash} size={12} />
                    </button>
                  </td>
                ))}
                <td />
              </tr>
            )}
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c} className={cn("min-w-[96px] border border-card-line align-top", r === 0 && "bg-track font-bold")}>
                    <AutoText
                      value={cell}
                      maxLength={TABLE_CELL_MAX}
                      autoFocus={focusFirst && r === 0 && c === 0}
                      aria-label={TOOLBAR_COPY.cell(r + 1, c + 1)}
                      onChange={(e) => onChange(tableSetCell(rows, r, c, e.target.value))}
                      className="px-2.5 py-1.5 leading-snug"
                    />
                  </td>
                ))}
                <td className="w-7 pl-1 align-middle">
                  {rows.length > 1 && (
                    <button type="button" onClick={() => onChange(tableRemoveRow(rows, r))} aria-label={TOOLBAR_COPY.removeRow(r + 1)} title={TOOLBAR_COPY.removeRow(r + 1)} className={cn(TOOL, "opacity-0 group-focus-within/table:opacity-100 group-hover/table:opacity-100")}>
                      <Icon d={NOTE_ICONS.trash} size={12} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-1">
        <button type="button" disabled={rows.length >= TABLE_ROWS_MAX} onClick={() => onChange(tableAddRow(rows))} className={ADD}>
          <Icon d={NOTE_ICONS.plus} size={13} strokeWidth={2.2} />
          {TOOLBAR_COPY.addRow}
        </button>
        <button type="button" disabled={cols >= TABLE_COLS_MAX} onClick={() => onChange(tableAddCol(rows))} className={ADD}>
          <Icon d={NOTE_ICONS.plus} size={13} strokeWidth={2.2} />
          {TOOLBAR_COPY.addCol}
        </button>
      </div>
    </div>
  );
}
