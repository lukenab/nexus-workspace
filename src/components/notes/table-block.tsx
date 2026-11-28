"use client";

import { useRef, type KeyboardEvent } from "react";
import { Icon } from "@/components/icon";
import { AutoText } from "@/components/notes/auto-text";
import { NOTE_ICONS, TOOLBAR_COPY } from "@/config/notes";
import { useFocusField } from "@/hooks/use-focus-field";
import { TABLE_CELL_MAX, TABLE_COLS_MAX, TABLE_ROWS_MAX, tableAddCol, tableAddRow, tableRemoveCol, tableRemoveRow, tableSetCell } from "@/lib/note-blocks";
import { cn } from "@/lib/utils";

const ADD = "inline-flex min-h-8 items-center gap-1 rounded-lg border-0 bg-transparent px-2 text-[13px] font-semibold text-muted hover:text-ink disabled:opacity-40";

/**
 * A table: every cell is a text box with no frame (the lines are the table's), the first row is the header. Rows and columns are
 * added with the buttons under it. Nothing has a button to remove it: Backspace in an empty cell removes its row when the whole row
 * is empty, its column when the whole column is empty, and the table itself when every cell is empty.
 */
export function TableBlock({ rows, onChange, onRemove }: { rows: string[][]; onChange: (rows: string[][]) => void; onRemove: () => void }) {
  const cols = rows[0]?.length ?? 0;
  const box = useRef<HTMLDivElement>(null);
  const focusField = useFocusField(box);

  const onKey = (r: number, c: number) => (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Backspace" || e.nativeEvent.isComposing || rows[r][c] !== "") return;
    if (rows.every((row) => row.every((cell) => cell === ""))) {
      e.preventDefault();
      onRemove();
    } else if (rows.length > 1 && rows[r].every((cell) => cell === "")) {
      e.preventDefault();
      onChange(tableRemoveRow(rows, r));
      focusField(Math.max(0, r - 1) * cols + c, true);
    } else if (cols > 1 && rows.every((row) => row[c] === "")) {
      e.preventDefault();
      onChange(tableRemoveCol(rows, c));
      focusField(r * (cols - 1) + Math.max(0, c - 1), true);
    }
  };

  return (
    <div ref={box} className="flex flex-col gap-1">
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
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c} className={cn("min-w-[96px] border border-card-line align-top", r === 0 && "bg-track font-bold")}>
                    <AutoText
                      value={cell}
                      maxLength={TABLE_CELL_MAX}
                      aria-label={TOOLBAR_COPY.cell(r + 1, c + 1)}
                      onChange={(e) => onChange(tableSetCell(rows, r, c, e.target.value))}
                      onKeyDown={onKey(r, c)}
                      className="px-2.5 py-1.5 leading-snug"
                    />
                  </td>
                ))}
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
